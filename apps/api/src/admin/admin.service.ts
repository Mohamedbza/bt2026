import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { z } from 'zod';
import type { adminInputSchema, adminUpdateSchema, auditQuerySchema, rankInputSchema, rankUpdateSchema } from '@bt/shared';
import { AuditService } from '../audit/audit.service';
import { TokensService } from '../auth/tokens.service';
import { hashPassword } from '../common/password';
import { page, skipTake } from '../common/pagination';
import { OutboxService } from '../outbox/outbox.service';
import { PrismaService } from '../prisma/prisma.service';

const ADMIN_SAFE = { id: true, username: true, email: true, role: true, active: true, lastLoginAt: true, createdAt: true, totpEnabled: true, lockedUntil: true } as const;

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly tokens: TokensService,
    private readonly outbox: OutboxService,
  ) {}

  // ---------- ranks ----------
  async ranks() {
    const [ranks, counts] = await Promise.all([
      this.prisma.rankDefinition.findMany({ orderBy: { sortOrder: 'asc' } }),
      this.prisma.user.groupBy({ by: ['rankCode'], _count: true }),
    ]);
    return ranks.map((r) => ({ ...r, members: counts.find((c) => c.rankCode === r.code)?._count ?? 0 }));
  }
  createRank(adminId: string, data: z.infer<typeof rankInputSchema>) {
    return this.prisma.$transaction(async (tx) => {
      const r = await tx.rankDefinition.create({ data: { ...data, builtIn: false } });
      await this.audit.log(tx, { adminId, action: 'rank.create', entity: 'Rank', entityId: r.code, after: r });
      return r;
    });
  }
  updateRank(adminId: string, code: string, data: z.infer<typeof rankUpdateSchema>) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.rankDefinition.findUniqueOrThrow({ where: { code } });
      if (before.builtIn) throw new BadRequestException({ code: 'BUILTIN_RANK', message: 'Built-in ranks cannot be edited' });
      const after = await tx.rankDefinition.update({ where: { code }, data });
      await this.audit.log(tx, { adminId, action: 'rank.update', entity: 'Rank', entityId: code, before, after });
      return after;
    });
  }
  deleteRank(adminId: string, code: string) {
    return this.prisma.$transaction(async (tx) => {
      const r = await tx.rankDefinition.findUniqueOrThrow({ where: { code } });
      if (r.builtIn) throw new BadRequestException({ code: 'BUILTIN_RANK', message: 'Built-in ranks cannot be deleted' });
      if (await tx.user.count({ where: { rankCode: code } })) throw new ConflictException({ code: 'RANK_IN_USE', message: 'Rank is assigned to members' });
      await tx.rankDefinition.delete({ where: { code } });
      await this.audit.log(tx, { adminId, action: 'rank.delete', entity: 'Rank', entityId: code, before: r });
    });
  }

  // ---------- admins ----------
  admins() {
    return this.prisma.admin.findMany({ orderBy: { createdAt: 'asc' }, select: ADMIN_SAFE });
  }
  async createAdmin(adminId: string, input: z.infer<typeof adminInputSchema>) {
    const passwordHash = await hashPassword(input.password);
    return this.prisma.$transaction(async (tx) => {
      const a = await tx.admin.create({ data: { username: input.username, email: input.email, role: input.role, passwordHash }, select: ADMIN_SAFE });
      await this.audit.log(tx, { adminId, action: 'admin.create', entity: 'Admin', entityId: a.id, after: a });
      return a;
    });
  }
  async updateAdmin(adminId: string, id: string, input: z.infer<typeof adminUpdateSchema>) {
    if (id === adminId && (input.active === false || (input.role && input.role !== 'SUPER_ADMIN'))) {
      throw new BadRequestException({ code: 'SELF_LOCKOUT', message: 'You cannot disable or demote yourself' });
    }
    const res = await this.prisma.$transaction(async (tx) => {
      const before = await tx.admin.findUniqueOrThrow({ where: { id }, select: ADMIN_SAFE });
      const after = await tx.admin.update({
        where: { id },
        data: {
          role: input.role,
          active: input.active,
          ...(input.password ? { passwordHash: await hashPassword(input.password), failedLogins: 0, lockedUntil: null } : {}),
          // Lost phone: a super admin turns two-step login off; the admin sets it up again.
          ...(input.resetTwoFactor ? { totpEnabled: false, totpSecretEnc: null, totpLastStep: null } : {}),
        },
        select: ADMIN_SAFE,
      });
      const supers = await tx.admin.count({ where: { role: 'SUPER_ADMIN', active: true } });
      if (supers === 0) throw new BadRequestException({ code: 'LAST_SUPER_ADMIN', message: 'At least one active super admin is required' });
      await this.audit.log(tx, { adminId, action: 'admin.update', entity: 'Admin', entityId: id, before, after: { ...after, passwordChanged: !!input.password, twoFactorReset: !!input.resetTwoFactor } });
      return after;
    });
    if (input.active === false || input.password || input.role || input.resetTwoFactor) await this.tokens.revokeAll('admin', id);
    return res;
  }

  // ---------- audit ----------
  async auditLog(q: z.infer<typeof auditQuerySchema>) {
    const where = {
      ...(q.entity ? { entity: q.entity } : {}),
      ...(q.entityId ? { entityId: q.entityId } : {}),
      ...(q.adminId ? { adminId: q.adminId } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, ...skipTake(q), include: { admin: { select: { username: true } } } }),
      this.prisma.auditLog.count({ where }),
    ]);
    return page(items, total, q);
  }

  // ---------- notifications ----------
  async sendNotification(adminId: string, input: { title: string; message: string; userIds?: string[] }) {
    return this.prisma.$transaction(async (tx) => {
      if (input.userIds?.length) {
        const n = await tx.user.count({ where: { id: { in: input.userIds } } });
        if (n !== new Set(input.userIds).size) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Some members were not found' });
      }
      await this.outbox.enqueue(tx, { type: 'notify', payload: { userIds: input.userIds?.length ? input.userIds : 'ALL', title: input.title, message: input.message } });
      await this.audit.log(tx, { adminId, action: 'notification.send', entity: 'Notification', entityId: '-', after: { ...input, count: input.userIds?.length ?? 'ALL' } });
      return { queued: true };
    });
  }

  // ---------- dashboard ----------
  async dashboard() {
    const now = new Date();
    const d30 = new Date(now.getTime() - 30 * 86_400_000);
    const [users, newUsers, activeCourse, activeProduct, pendingOrders, pendingWithdrawals, revenue, commissions, payouts, monthly, topEarners] =
      await Promise.all([
        this.prisma.user.count(),
        this.prisma.user.count({ where: { createdAt: { gte: d30 } } }),
        this.prisma.user.count({ where: { memberships: { some: { track: 'COURSE', expiresAt: { gt: now } } } } }),
        this.prisma.user.count({ where: { memberships: { some: { track: 'PRODUCT', expiresAt: { gt: now } } } } }),
        this.prisma.order.groupBy({ by: ['track'], where: { status: 'PENDING' }, _count: true, _sum: { total: true } }),
        this.prisma.withdrawal.groupBy({ by: ['status'], where: { status: { in: ['PENDING', 'APPROVED'] } }, _count: true, _sum: { amount: true } }),
        this.prisma.order.groupBy({ by: ['track'], where: { status: 'APPROVED' }, _sum: { total: true, activationFee: true }, _count: true }),
        this.prisma.ledgerEntry.aggregate({ where: { type: { in: ['COMMISSION_DIRECT', 'COMMISSION_UPLINE'] } }, _sum: { amount: true } }),
        this.prisma.withdrawal.aggregate({ where: { status: 'PAID' }, _sum: { amount: true }, _count: true }),
        this.prisma.$queryRaw<{ month: string; revenue: number; orders: number; commissions: number }[]>`
          WITH m AS (SELECT generate_series(date_trunc('month', now()) - interval '11 months', date_trunc('month', now()), interval '1 month') AS month)
          SELECT to_char(m.month, 'YYYY-MM') AS month,
            COALESCE((SELECT SUM(o."total") FROM "Order" o WHERE o."status" = 'APPROVED' AND date_trunc('month', o."reviewedAt") = m.month), 0)::int AS revenue,
            COALESCE((SELECT COUNT(*) FROM "Order" o WHERE o."status" = 'APPROVED' AND date_trunc('month', o."reviewedAt") = m.month), 0)::int AS orders,
            COALESCE((SELECT SUM(l."amount") FROM "LedgerEntry" l WHERE l."type" IN ('COMMISSION_DIRECT','COMMISSION_UPLINE') AND date_trunc('month', l."createdAt") = m.month), 0)::int AS commissions
          FROM m ORDER BY m.month`,
        this.prisma.$queryRaw<{ id: string; username: string; earned: number }[]>`
          SELECT u."id", u."username", SUM(l."amount")::int AS earned
          FROM "LedgerEntry" l JOIN "User" u ON u."id" = l."userId"
          WHERE l."type" IN ('COMMISSION_DIRECT','COMMISSION_UPLINE') AND l."createdAt" >= ${d30}
          GROUP BY u."id", u."username" ORDER BY earned DESC LIMIT 10`,
      ]);
    return {
      members: { total: users, new30d: newUsers, activeCourse, activeProduct },
      pendingOrders: pendingOrders.map((p) => ({ track: p.track, count: p._count, total: p._sum.total ?? 0 })),
      withdrawals: withdrawalsKpi(pendingWithdrawals, payouts),
      revenue: revenue.map((r) => ({ track: r.track, orders: r._count, total: r._sum.total ?? 0, activationFees: r._sum.activationFee ?? 0 })),
      commissionsPaid: commissions._sum.amount ?? 0,
      monthly,
      topEarners30d: topEarners,
    };
  }
}

function withdrawalsKpi(
  open: { status: string; _count: number; _sum: { amount: number | null } }[],
  paid: { _sum: { amount: number | null }; _count: number },
) {
  const get = (s: string) => open.find((o) => o.status === s);
  return {
    pending: { count: get('PENDING')?._count ?? 0, amount: get('PENDING')?._sum.amount ?? 0 },
    approvedUnpaid: { count: get('APPROVED')?._count ?? 0, amount: get('APPROVED')?._sum.amount ?? 0 },
    paid: { count: paid._count, amount: paid._sum.amount ?? 0 },
  };
}
