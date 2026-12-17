import { BadRequestException, Injectable } from '@nestjs/common';
import { LedgerType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { Tx } from '../prisma/tx';

export interface LedgerWrite {
  userId: string;
  type: LedgerType;
  amount: number;
  idempotencyKey: string;
  orderId?: string;
  withdrawalId?: string;
  sourceUserId?: string;
  level?: number;
  rateBp?: number;
  note?: string;
  createdByAdmin?: string;
  /** Only for replaying history (migration); live entries use now(). */
  createdAt?: Date;
}

/**
 * The ONLY place balances change. Each write inserts ledger rows and applies the
 * same deltas to User.balance in the caller's transaction. The DB CHECK (balance >= 0)
 * makes overdrafts impossible even under races.
 */
@Injectable()
export class LedgerService {
  constructor(private readonly prisma: PrismaService) {}

  async post(tx: Tx, entries: LedgerWrite[]): Promise<void> {
    if (!entries.length) return;
    for (const e of entries) {
      if (!Number.isSafeInteger(e.amount) || e.amount === 0) throw new Error(`Invalid ledger amount ${e.amount}`);
    }
    const deltas = new Map<string, number>();
    for (const e of entries) deltas.set(e.userId, (deltas.get(e.userId) ?? 0) + e.amount);

    // Lock the affected users in a fixed order BEFORE anything touches them (the ledger insert's
    // foreign-key checks lock them too). Two approvals paying the same uplines otherwise lock
    // those rows in different orders and deadlock.
    const ids = [...deltas.keys()].sort();
    await tx.$queryRaw`SELECT 1 FROM "User" WHERE "id" = ANY(${ids}::text[]) ORDER BY "id" FOR UPDATE`;

    // Duplicate idempotency key → unique violation → whole transaction rolls back.
    await tx.ledgerEntry.createMany({ data: entries });

    // One UPDATE for all affected users.
    const rows = [...deltas].map(([id, d]) => Prisma.sql`(${id}, ${d}::int)`);
    try {
      await tx.$executeRaw`
        UPDATE "User" AS u SET "balance" = u."balance" + v.delta, "updatedAt" = now()
        FROM (VALUES ${Prisma.join(rows)}) AS v(id, delta)
        WHERE u."id" = v.id`;
    } catch (err) {
      if (String(err).includes('User_balance_nonnegative')) {
        throw new BadRequestException({ code: 'INSUFFICIENT_BALANCE', message: 'Insufficient balance' });
      }
      throw err;
    }
  }

  /** Recompute balance from ledger for one or all users; returns mismatches (should always be empty). */
  async verify(userId?: string) {
    return this.prisma.$queryRaw<{ id: string; cached: number; actual: number }[]>`
      SELECT u."id", u."balance" AS cached, COALESCE(SUM(l."amount"), 0)::int AS actual
      FROM "User" u LEFT JOIN "LedgerEntry" l ON l."userId" = u."id"
      WHERE ${userId ?? null}::text IS NULL OR u."id" = ${userId ?? null}
      GROUP BY u."id" HAVING u."balance" <> COALESCE(SUM(l."amount"), 0)`;
  }

  /** Earnings breakdown for the app / admin profile. */
  async summary(userId: string) {
    const [byType, byTrack, user] = await Promise.all([
      this.prisma.ledgerEntry.groupBy({ by: ['type'], where: { userId }, _sum: { amount: true }, _count: true }),
      this.prisma.$queryRaw<{ track: string; direct: number; upline: number }[]>`
        SELECT o."track",
          COALESCE(SUM(l."amount") FILTER (WHERE l."type" = 'COMMISSION_DIRECT'), 0)::int AS direct,
          COALESCE(SUM(l."amount") FILTER (WHERE l."type" = 'COMMISSION_UPLINE'), 0)::int AS upline
        FROM "LedgerEntry" l JOIN "Order" o ON o."id" = l."orderId"
        WHERE l."userId" = ${userId} AND l."type" IN ('COMMISSION_DIRECT', 'COMMISSION_UPLINE')
        GROUP BY o."track"`,
      this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { balance: true } }),
    ]);
    const sum = (t: LedgerType) => byType.find((r) => r.type === t)?._sum.amount ?? 0;
    const track = (t: string) => byTrack.find((r) => r.track === t) ?? { direct: 0, upline: 0 };
    const held = -(sum('WITHDRAWAL_HOLD') + sum('WITHDRAWAL_RELEASE'));
    return {
      balance: user.balance,
      totalEarned: sum('COMMISSION_DIRECT') + sum('COMMISSION_UPLINE'),
      direct: sum('COMMISSION_DIRECT'),
      upline: sum('COMMISSION_UPLINE'),
      courses: track('COURSE'),
      products: track('PRODUCT'),
      adjustments: sum('ADJUSTMENT') + sum('MIGRATION_OPENING'),
      /** Withdrawn or currently held for a pending withdrawal. */
      withdrawn: held,
    };
  }

  list(userId: string, skip: number, take: number) {
    return Promise.all([
      this.prisma.ledgerEntry.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
        select: {
          id: true, type: true, amount: true, level: true, rateBp: true, note: true, createdAt: true,
          orderId: true, withdrawalId: true, sourceUserId: true,
          order: { select: { track: true, itemTitle: true } },
        },
      }),
      this.prisma.ledgerEntry.count({ where: { userId } }),
    ]);
  }
}
