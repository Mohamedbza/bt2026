import type { CommissionTier } from '@bt/shared';
import { verifyPassword } from '../common/password';
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { z } from 'zod';
import type {
  adminCreateUserSchema, adminGrantMembershipSchema, adminUpdateUserSchema, adminUserListQuerySchema, updateProfileSchema,
} from '@bt/shared';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { recomputeTier } from '../commissions/engine';
import { AuthService, publicUser } from '../auth/auth.service';
import { TokensService } from '../auth/tokens.service';
import { hashPassword } from '../common/password';
import { page, skipTake } from '../common/pagination';
import { LedgerService } from '../ledger/ledger.service';
import { MembershipsService } from '../memberships/memberships.service';
import { NetworkService } from '../network/network.service';
import { OutboxService } from '../outbox/outbox.service';
import { PrismaService } from '../prisma/prisma.service';
import { UploadsService } from '../uploads/uploads.service';

const PROFILE_SELECT = {
  id: true, username: true, phone: true, email: true, status: true, rankCode: true, rankManual: true, sponsorId: true,
  shippingAddress: true, avatarUrl: true, balance: true, createdAt: true,
  rank: { select: { code: true, name: true, tier: true } },
  sponsor: { select: { id: true, username: true } },
} satisfies Prisma.UserSelect;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly memberships: MembershipsService,
    private readonly network: NetworkService,
    private readonly ledger: LedgerService,
    private readonly audit: AuditService,
    private readonly auth: AuthService,
    private readonly tokens: TokensService,
    private readonly outbox: OutboxService,
    private readonly uploads: UploadsService,
  ) {}

  async profile(userId: string) {
    const u = await this.prisma.user.findUnique({ where: { id: userId }, select: PROFILE_SELECT });
    if (!u) throw new NotFoundException({ code: 'NOT_FOUND', message: 'User not found' });
    return { ...u, memberships: await this.memberships.status(userId) };
  }

  async updateProfile(userId: string, input: z.infer<typeof updateProfileSchema>) {
    const { currentPassword, ...data } = input;
    if (data.avatarUrl) this.uploads.assertOwnedUrl(data.avatarUrl, 'avatar', userId);
    const before = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true, passwordHash: true, username: true } });
    const emailChanges = data.email !== undefined && (data.email ?? null) !== (before.email ?? null);
    if (emailChanges) {
      // Password resets go to this address: changing it takes the password, not just a session.
      if (!currentPassword || !(await verifyPassword(before.passwordHash, currentPassword)).ok) {
        throw new BadRequestException({
          code: 'WRONG_PASSWORD',
          message: 'Enter your current password to change the email',
          issues: [{ path: ['currentPassword'], message: 'Current password required' }],
        });
      }
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data });
      if (emailChanges && before.email) {
        await this.outbox.enqueue(tx, {
          type: 'email',
          payload: {
            to: before.email,
            subject: 'Business Titans — تغيير البريد الإلكتروني',
            text: `تم تغيير البريد الإلكتروني لحسابك (${before.username}) إلى ${data.email ?? 'لا شيء'}.
إذا لم تقم بذلك، اتصل بالدعم فورًا.`,
          },
        });
      }
    });
    return this.profile(userId);
  }

  /** A member may browse only their own downline. */
  async assertInDownline(viewerId: string, nodeId: string) {
    if (viewerId === nodeId) return;
    const chain = await this.network.upline(this.prisma, nodeId);
    if (!chain.some((c) => c.id === viewerId)) throw new ForbiddenException({ code: 'NOT_IN_NETWORK', message: 'Not in your network' });
  }

  // ---------------- admin ----------------

  async list(q: z.infer<typeof adminUserListQuerySchema>) {
    const term = q.q?.trim();
    const where: Prisma.UserWhereInput = {
      ...(q.status ? { status: q.status } : {}),
      ...(q.rankCode ? { rankCode: q.rankCode } : {}),
      ...(term
        ? {
            OR: [
              { id: { equals: term, mode: 'insensitive' } },
              { phone: { contains: term.replace(/\s/g, '') } },
              { username: { contains: term, mode: 'insensitive' } },
              { email: { contains: term.toLowerCase() } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        ...skipTake(q),
        select: {
          ...PROFILE_SELECT,
          _count: { select: { downline: true } },
          memberships: { where: { expiresAt: { gt: new Date() } }, select: { track: true, expiresAt: true } },
        },
      }),
      this.prisma.user.count({ where }),
    ]);
    return page(items, total, q);
  }

  async detail(userId: string) {
    const [profile, stats, earnings, memberships, orders, withdrawals] = await Promise.all([
      this.profile(userId),
      this.network.stats(userId),
      this.ledger.summary(userId),
      this.prisma.membership.findMany({ where: { userId }, orderBy: { startsAt: 'desc' } }),
      this.prisma.order.groupBy({ by: ['status'], where: { userId }, _count: true, _sum: { total: true } }),
      this.prisma.withdrawal.groupBy({ by: ['status'], where: { userId }, _count: true, _sum: { amount: true } }),
    ]);
    return { profile, network: stats, earnings, membershipHistory: memberships, orders, withdrawals };
  }

  async create(adminId: string, input: z.infer<typeof adminCreateUserSchema>) {
    return this.prisma.$transaction(async (tx) => {
      const u = await this.auth.createUser({ ...input, sponsorId: input.sponsorCode ?? null }, tx);
      await this.audit.log(tx, { adminId, action: 'user.create', entity: 'User', entityId: u.id, after: publicUser(u) });
      return publicUser(u);
    });
  }

  async update(adminId: string, userId: string, data: z.infer<typeof adminUpdateUserSchema>) {
    const res = await this.prisma.$transaction(async (tx) => {
      const before = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: PROFILE_SELECT });
      const after = await tx.user.update({ where: { id: userId }, data, select: PROFILE_SELECT });
      await this.audit.log(tx, { adminId, action: 'user.update', entity: 'User', entityId: userId, before, after });
      return after;
    });
    if (data.status === 'DISABLED') await this.tokens.revokeAll('user', userId);
    return res;
  }

  async setSponsor(adminId: string, userId: string, sponsorId: string | null, reason: string) {
    // Legacy member IDs are mixed-case (e.g. "TAHhew"): resolve whatever the admin typed to the stored ID.
    let sid: string | null = null;
    if (sponsorId?.trim()) {
      const s = await this.prisma.user.findFirst({ where: { id: { equals: sponsorId.trim(), mode: 'insensitive' } }, select: { id: true } });
      if (!s) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Sponsor not found' });
      sid = s.id;
    }
    return this.prisma.$transaction(async (tx) => {
      // One tree change at a time: two crossed changes (A under B, B under A) checked in
      // parallel would each pass the cycle check.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('sponsor-tree'))`;
      if (sid && (await this.network.wouldCycle(userId, sid, tx))) {
        throw new BadRequestException({ code: 'CYCLE', message: "Sponsor is inside this member's downline" });
      }
      const before = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { sponsorId: true } });
      await tx.user.update({ where: { id: userId }, data: { sponsorId: sid } });
      await this.audit.log(tx, { adminId, action: 'user.sponsor', entity: 'User', entityId: userId, before, after: { sponsorId: sid, reason } });
      return { sponsorId: sid };
    });
  }

  async setRank(adminId: string, userId: string, rankCode: string | null) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { rankCode: true, rankManual: true, rank: { select: { tier: true } } } });
      let data: Prisma.UserUpdateInput;
      if (rankCode === null) {
        // Back to automatic: recompute from course spend.
        const [spendRow] = await tx.$queryRaw<{ spend: number }[]>`
          SELECT COALESCE(SUM("unitPrice" * "quantity"), 0)::int AS spend FROM "Order"
          WHERE "userId" = ${userId} AND "track" = 'COURSE' AND "status" = 'APPROVED'`;
        const any = await tx.order.count({ where: { userId, status: 'APPROVED' } });
        // Never demotes: start from the current tier (legacy ranks have no order history here).
        const tier = recomputeTier(before.rank.tier as CommissionTier, spendRow?.spend ?? 0, any > 0);
        data = { rankManual: false, rank: { connect: { code: tier === before.rank.tier ? before.rankCode : tier } } };
      } else {
        const r = await tx.rankDefinition.findUnique({ where: { code: rankCode } });
        if (!r) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Rank not found' });
        data = { rankManual: true, rank: { connect: { code: rankCode } } };
      }
      const after = await tx.user.update({ where: { id: userId }, data, select: { rankCode: true, rankManual: true } });
      await this.audit.log(tx, { adminId, action: 'user.rank', entity: 'User', entityId: userId, before, after });
      return after;
    });
  }

  grantMembership(adminId: string, userId: string, input: z.infer<typeof adminGrantMembershipSchema>) {
    return this.prisma.$transaction(async (tx) => {
      await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { id: true } });
      const m = await this.memberships.grant(tx, { userId, track: input.track, days: input.days, source: 'ADMIN', note: input.note });
      await this.audit.log(tx, { adminId, action: 'user.membership', entity: 'User', entityId: userId, after: m });
      return m;
    });
  }

  adjust(adminId: string, userId: string, amount: number, reason: string, idempotencyKey?: string) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
      const key = idempotencyKey
        ? `adjustment:${userId}:${idempotencyKey}`
        : `adjustment:${userId}:${Date.now()}:${Math.random().toString(36).slice(2)}`;
      if (idempotencyKey && (await tx.ledgerEntry.findUnique({ where: { idempotencyKey: key }, select: { id: true } }))) {
        throw new ConflictException({ code: 'ALREADY_APPLIED', message: 'This adjustment was already recorded' });
      }
      await this.ledger.post(tx, [{ userId, type: 'ADJUSTMENT', amount, note: reason, createdByAdmin: adminId, idempotencyKey: key }]);
      await this.audit.log(tx, { adminId, action: 'user.adjust', entity: 'User', entityId: userId, after: { amount, reason } });
      await this.outbox.enqueue(tx, {
        type: 'notify',
        payload: {
          userIds: [userId],
          title: 'تعديل في الرصيد',
          message: `${amount > 0 ? 'أضيف' : 'خصم'} ${Math.abs(amount).toLocaleString('fr-DZ')} دج ${amount > 0 ? 'إلى' : 'من'} رصيدك. ${reason}`,
        },
      });
      return tx.user.findUniqueOrThrow({ where: { id: userId }, select: { balance: true } });
    });
  }

  async resetPassword(adminId: string, userId: string, newPassword: string) {
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(newPassword) } });
      await this.audit.log(tx, { adminId, action: 'user.password_reset', entity: 'User', entityId: userId });
    });
    await this.tokens.revokeAll('user', userId);
  }
}

