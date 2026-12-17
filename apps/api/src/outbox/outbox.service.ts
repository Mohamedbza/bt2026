import { Injectable, Logger, OnApplicationShutdown, OnModuleInit } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import type { Tx } from '../prisma/tx';
import { MailerService } from '../notifications/mailer.service';
import { PushService } from '../notifications/push.service';

export type OutboxEvent =
  | { type: 'notify'; payload: { userIds: string[] | 'ALL'; title: string; message: string; data?: Record<string, unknown> } }
  | { type: 'email'; payload: { to: string; subject: string; text: string } };

const MAX_ATTEMPTS = 5;

/**
 * Transactional outbox. Producers enqueue inside their DB transaction, so a notification
 * exists if and only if the business change committed. A poller delivers them.
 * Multi-instance safe (FOR UPDATE SKIP LOCKED).
 */
@Injectable()
export class OutboxService implements OnModuleInit, OnApplicationShutdown {
  private readonly log = new Logger('Outbox');
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
    private readonly mailer: MailerService,
  ) {}

  async enqueue(tx: Tx, ...events: OutboxEvent[]): Promise<void> {
    if (!events.length) return;
    await tx.outboxEvent.createMany({
      data: events.map((e) => ({ type: e.type, payload: e.payload as unknown as Prisma.InputJsonValue })),
    });
  }

  onModuleInit() {
    if (env().NODE_ENV === 'test' || env().SERVERLESS) return; // tests call drain(); serverless: interceptor + cron
    // Never let a delivery problem (or a DB blip) escape the timer: an unhandled rejection kills Node.
    this.timer = setInterval(() => {
      this.drain().catch((e) => this.log.error(`drain failed: ${String(e)}`));
    }, env().OUTBOX_INTERVAL_MS);
  }
  onApplicationShutdown() {
    if (this.timer) clearInterval(this.timer);
  }

  /** Delay before retry n (1-based): 30 s, 2 min, 8 min, 32 min, then dead. */
  static backoffMs(attempt: number) {
    return 30_000 * 4 ** Math.max(0, attempt - 1);
  }

  /**
   * Deliver due events, each in its own transaction so one bad event cannot abort the others.
   * A failure is recorded in a separate statement (attempts + 1, next try later); after
   * MAX_ATTEMPTS the event stays unprocessed as a dead letter (see deadLetters()).
   * Returns the number of events delivered.
   */
  async drain(maxEvents = 400): Promise<number> {
    if (this.running) return 0;
    this.running = true;
    let delivered = 0;
    try {
      for (let i = 0; i < maxEvents; i++) {
        let picked: { id: string; attempts: number } | undefined;
        try {
          const ok = await this.prisma.$transaction(async (tx) => {
            const [r] = await tx.$queryRaw<{ id: string; type: string; payload: unknown; attempts: number }[]>`
              SELECT "id", "type", "payload", "attempts" FROM "OutboxEvent"
              WHERE "processedAt" IS NULL AND "attempts" < ${MAX_ATTEMPTS} AND "nextAttemptAt" <= now()
              ORDER BY "createdAt" LIMIT 1 FOR UPDATE SKIP LOCKED`;
            if (!r) return false;
            picked = r;
            await this.handle(tx, r.type, r.payload);
            await tx.outboxEvent.update({
              where: { id: r.id },
              data: {
                processedAt: new Date(),
                attempts: { increment: 1 },
                // Emails can carry one-time codes: keep no copy once delivered.
                ...(r.type === 'email' ? { payload: { ...(r.payload as object), text: '[delivered]' } } : {}),
              },
            });
            return true;
          }, { timeout: 60_000 });
          if (!ok) break;
          delivered++;
        } catch (e) {
          if (!picked) throw e; // could not even read the queue: let the caller log it
          const attempts = picked.attempts + 1;
          this.log.warn(`event ${picked.id} failed (attempt ${attempts}/${MAX_ATTEMPTS}): ${String(e)}`);
          if (attempts >= MAX_ATTEMPTS) this.log.error(`event ${picked.id} is dead after ${attempts} attempts`);
          await this.prisma.outboxEvent.update({
            where: { id: picked.id },
            data: {
              attempts,
              lastError: String(e).slice(0, 500),
              nextAttemptAt: new Date(Date.now() + OutboxService.backoffMs(attempts)),
            },
          });
        }
      }
    } finally {
      this.running = false;
    }
    return delivered;
  }

  /** Events that ran out of attempts (for the admin / monitoring). */
  deadLetters() {
    return this.prisma.outboxEvent.findMany({
      where: { processedAt: null, attempts: { gte: MAX_ATTEMPTS } },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: { id: true, type: true, attempts: true, lastError: true, createdAt: true },
    });
  }

  private async handle(tx: Tx, type: string, payload: any) {
    if (type === 'notify') {
      const ids: string[] =
        payload.userIds === 'ALL'
          ? (await tx.user.findMany({ where: { status: 'ACTIVE' }, select: { id: true } })).map((u) => u.id)
          : payload.userIds;
      for (let i = 0; i < ids.length; i += 1000) {
        const chunk = ids.slice(i, i + 1000);
        await tx.notification.createMany({
          data: chunk.map((userId) => ({ userId, title: payload.title, message: payload.message, data: payload.data })),
        });
        const tokens = await tx.deviceToken.findMany({ where: { userId: { in: chunk } }, select: { token: true } });
        await this.push.send(tokens.map((t) => t.token), payload.title, payload.message, payload.data);
      }
      return;
    }
    if (type === 'email') return this.mailer.send(payload.to, payload.subject, payload.text);
    throw new Error(`Unknown outbox type ${type}`);
  }
}
