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
    const rows = await this.prisma.$queryRaw<{ userId: string; track: 'COURSE' | 'PRODUCT' }[]>`
      SELECT "userId", "track" FROM "Membership"
      GROUP BY "userId", "track"
      HAVING MAX("expiresAt") > ${from} AND MAX("expiresAt") <= ${to}`;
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
}
