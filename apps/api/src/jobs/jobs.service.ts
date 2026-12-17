import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { OutboxService } from '../outbox/outbox.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class JobsService {
  private readonly log = new Logger('Jobs');
  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
  ) {}

  /** Daily 09:00 (Algeria): remind members whose activation ends in 7 days (window = 1 day → sent once). */
  @Cron('0 9 * * *', { timeZone: 'Africa/Algiers' })
  async expiryReminders(now = new Date()) {
    const from = new Date(now.getTime() + 6 * 86_400_000);
    const to = new Date(now.getTime() + 7 * 86_400_000);
    // Latest membership per user+track expiring in the window (and not already renewed beyond it).
    // Skips members already reminded for that track in the last 3 days, so a repeated run
    // (cron retry, two instances) never sends twice.
    const rows = await this.prisma.$queryRaw<{ userId: string; track: 'COURSE' | 'PRODUCT' }[]>`
      SELECT m."userId", m."track" FROM "Membership" m
      GROUP BY m."userId", m."track"
      HAVING MAX(m."expiresAt") > ${from} AND MAX(m."expiresAt") <= ${to}
        AND NOT EXISTS (
          SELECT 1 FROM "Notification" n
          WHERE n."userId" = m."userId" AND n."createdAt" > ${new Date(now.getTime() - 3 * 86_400_000)}
            AND n."data"->>'type' = 'membership' AND n."data"->>'track' = m."track"::text)`;
    if (!rows.length) return 0;
    await this.prisma.$transaction((tx) =>
      this.outbox.enqueue(
        tx,
        ...rows.map((r) => ({
          type: 'notify' as const,
          payload: {
            userIds: [r.userId],
            title: 'اشتراكك ينتهي قريبا',
            message: `ينتهي تفعيل حسابك (${r.track === 'COURSE' ? 'الدورات' : 'المنتجات'}) خلال 7 أيام. جدد اشتراكك لتستمر في ربح العمولات.`,
            data: { type: 'membership', track: r.track },
          },
        })),
      ),
    );
    this.log.log(`queued ${rows.length} expiry reminders`);
    return rows.length;
  }

  /** Old rate-limit windows and delivered outbox events (kept 30 days for support). */
  @Cron('30 3 * * *', { timeZone: 'Africa/Algiers' })
  async purge(now = new Date()) {
    const [rate, outbox] = await Promise.all([
      this.prisma.rateLimit.deleteMany({ where: { expiresAt: { lt: new Date(now.getTime() - 3_600_000) }, OR: [{ blockedUntil: null }, { blockedUntil: { lt: now } }] } }),
      this.prisma.outboxEvent.deleteMany({ where: { processedAt: { lt: new Date(now.getTime() - 30 * 86_400_000) } } }),
    ]);
    return { rateLimits: rate.count, outbox: outbox.count };
  }
}
