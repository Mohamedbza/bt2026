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
    if (env().NODE_ENV === 'test') return; // tests call drain() explicitly
    this.timer = setInterval(() => void this.drain(), env().OUTBOX_INTERVAL_MS);
  }
  onApplicationShutdown() {
    if (this.timer) clearInterval(this.timer);
  }

  /** Process pending events until none are left (or batch limit). Returns processed count. */
  async drain(maxBatches = 20): Promise<number> {
    if (this.running) return 0;
    this.running = true;
    let done = 0;
    try {
      for (let b = 0; b < maxBatches; b++) {
        const n = await this.prisma.$transaction(async (tx) => {
          const rows = await tx.$queryRaw<{ id: string; type: string; payload: unknown; attempts: number }[]>`
            SELECT "id", "type", "payload", "attempts" FROM "OutboxEvent"
            WHERE "processedAt" IS NULL AND "attempts" < ${MAX_ATTEMPTS}
            ORDER BY "createdAt" LIMIT 20 FOR UPDATE SKIP LOCKED`;
          for (const r of rows) {
            try {
              await this.handle(tx, r.type, r.payload);
              await tx.outboxEvent.update({ where: { id: r.id }, data: { processedAt: new Date(), attempts: { increment: 1 } } });
            } catch (e) {
              this.log.warn(`event ${r.id} failed: ${String(e)}`);
              await tx.outboxEvent.update({ where: { id: r.id }, data: { attempts: { increment: 1 }, lastError: String(e).slice(0, 500) } });
            }
          }
          return rows.length;
        }, { timeout: 60_000 });
        done += n;
        if (n === 0) break;
      }
    } finally {
      this.running = false;
    }
    return done;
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
