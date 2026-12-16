import { Injectable } from '@nestjs/common';
import { ACTIVATION_DAYS, Track } from '@bt/shared';
import { MembershipSource } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { Tx } from '../prisma/tx';

const DAY = 86_400_000;

@Injectable()
export class MembershipsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Current expiry per track (null = never active / expired), for one user. */
  async status(userId: string, now = new Date(), db: Tx | PrismaService = this.prisma) {
    const rows = await db.membership.groupBy({ by: ['track'], where: { userId, startsAt: { lte: now } }, _max: { expiresAt: true } });
    const exp = (t: Track) => rows.find((r) => r.track === t)?._max.expiresAt ?? null;
    const out = (t: Track) => {
      const e = exp(t);
      return { active: !!e && e > now, expiresAt: e };
    };
    return { COURSE: out('COURSE'), PRODUCT: out('PRODUCT') };
  }

  /** Max expiry per track for many users (one query). */
  async expiriesFor(tx: Tx, userIds: string[], asOf = new Date()): Promise<Map<string, Partial<Record<Track, Date>>>> {
    const map = new Map<string, Partial<Record<Track, Date>>>();
    if (!userIds.length) return map;
    const rows = await tx.membership.groupBy({
      by: ['userId', 'track'],
      where: { userId: { in: userIds }, startsAt: { lte: asOf } },
      _max: { expiresAt: true },
    });
    for (const r of rows) {
      const m = map.get(r.userId) ?? {};
      if (r._max.expiresAt) m[r.track] = r._max.expiresAt;
      map.set(r.userId, m);
    }
    return map;
  }

  /**
   * Start or extend a membership. If still active, the new period is appended to the current expiry
   * (renewing early never loses days); otherwise it starts now.
   */
  async grant(
    tx: Tx,
    args: { userId: string; track: Track; days?: number; source: MembershipSource; sourceOrderId?: string; note?: string; now?: Date },
  ) {
    const now = args.now ?? new Date();
    const current = await tx.membership.aggregate({
      where: { userId: args.userId, track: args.track },
      _max: { expiresAt: true },
    });
    const cur = current._max.expiresAt;
    const startsAt = cur && cur > now ? cur : now;
    const expiresAt = new Date(startsAt.getTime() + (args.days ?? ACTIVATION_DAYS) * DAY);
    return tx.membership.create({
      data: {
        userId: args.userId,
        track: args.track,
        startsAt,
        expiresAt,
        source: args.source,
        sourceOrderId: args.sourceOrderId,
        note: args.note,
      },
    });
  }
}
