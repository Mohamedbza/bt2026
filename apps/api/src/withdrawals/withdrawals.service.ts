import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { z } from 'zod';
import type { withdrawalListQuerySchema, withdrawalRequestSchema } from '@bt/shared';
import { Prisma, Withdrawal } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { env } from '../config/env';
import { decrypt, encrypt } from '../common/crypto';
import { page, skipTake } from '../common/pagination';
import { LedgerService } from '../ledger/ledger.service';
import { OutboxService } from '../outbox/outbox.service';
import { PrismaService } from '../prisma/prisma.service';

const fmt = (n: number) => n.toLocaleString('fr-DZ');

/**
 * Lifecycle:  PENDING ──approve──▶ APPROVED ──pay──▶ PAID
 *                 │                    │
 *                 └──────reject────────┴──▶ REJECTED (amount released back)
 * The amount leaves the balance at request time (WITHDRAWAL_HOLD), so a member can never
 * request more than they have, even with parallel requests.
 */
@Injectable()
export class WithdrawalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly outbox: OutboxService,
    private readonly audit: AuditService,
  ) {}

  async request(userId: string, input: z.infer<typeof withdrawalRequestSchema>) {
    if (input.amount < env().MIN_WITHDRAWAL) {
      throw new BadRequestException({ code: 'BELOW_MINIMUM', message: `Minimum withdrawal is ${env().MIN_WITHDRAWAL} DA` });
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const [u] = await tx.$queryRaw<{ balance: number }[]>`SELECT "balance" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
        if (!u || u.balance < input.amount) {
          throw new BadRequestException({ code: 'INSUFFICIENT_BALANCE', message: 'Insufficient balance', balance: u?.balance ?? 0 });
        }
        const w = await tx.withdrawal.create({
          data: {
            userId,
            amount: input.amount,
            fullName: input.fullName,
            ripNumberEnc: encrypt(input.ripNumber),
            ripKeyEnc: encrypt(input.ripKey),
            address: input.address,
          },
        });
        await this.ledger.post(tx, [
          { userId, type: 'WITHDRAWAL_HOLD', amount: -input.amount, withdrawalId: w.id, idempotencyKey: `withdrawal:${w.id}:hold` },
        ]);
        return this.toUser(w);
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException({ code: 'WITHDRAWAL_PENDING', message: 'You already have a pending withdrawal' });
      }
      throw e;
    }
  }

  private async transition(
    adminId: string,
    id: string,
    from: Withdrawal['status'][],
    to: Withdrawal['status'],
    extra: Prisma.WithdrawalUpdateManyMutationInput,
    after?: (tx: Prisma.TransactionClient, w: Withdrawal) => Promise<void>,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.withdrawal.updateMany({
        where: { id, status: { in: from } },
        data: { status: to, ...extra },
      });
      if (!count) {
        const w = await tx.withdrawal.findUnique({ where: { id }, select: { status: true } });
        if (!w) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Withdrawal not found' });
        throw new ConflictException({ code: 'INVALID_TRANSITION', message: `Withdrawal is ${w.status}` });
      }
      const w = await tx.withdrawal.findUniqueOrThrow({ where: { id } });
      await after?.(tx, w);
      await this.audit.log(tx, { adminId, action: `withdrawal.${to.toLowerCase()}`, entity: 'Withdrawal', entityId: id, after: { amount: w.amount, ...extra } });
      return this.toAdmin(w, true);
    });
  }

  approve(adminId: string, id: string) {
    return this.transition(adminId, id, ['PENDING'], 'APPROVED', { reviewedById: adminId, reviewedAt: new Date() }, (tx, w) =>
      this.outbox.enqueue(tx, {
        type: 'notify',
        payload: { userIds: [w.userId], title: 'تمت الموافقة على السحب', message: `تمت الموافقة على طلب سحب ${fmt(w.amount)} دج، التحويل قيد التنفيذ.`, data: { type: 'withdrawal', id: w.id } },
      }),
    );
  }

  markPaid(adminId: string, id: string) {
    return this.transition(adminId, id, ['APPROVED'], 'PAID', { paidAt: new Date() }, (tx, w) =>
      this.outbox.enqueue(tx, {
        type: 'notify',
        payload: { userIds: [w.userId], title: 'تم تحويل المبلغ', message: `تم تحويل ${fmt(w.amount)} دج إلى حسابك البنكي.`, data: { type: 'withdrawal', id: w.id } },
      }),
    );
  }

  async reject(adminId: string, id: string, reason: string, confirmNotPaid = false) {
    // An APPROVED withdrawal may already be in an exported bank batch: releasing the money then
    // would pay the member twice. The admin must confirm the transfer did not happen.
    const cur = await this.prisma.withdrawal.findUnique({ where: { id }, select: { status: true } });
    if (cur?.status === 'APPROVED' && !confirmNotPaid) {
      throw new ConflictException({ code: 'CONFIRM_NOT_PAID', message: 'Confirm the bank transfer was not made before rejecting an approved withdrawal' });
    }
    return this.transition(
      adminId,
      id,
      ['PENDING', 'APPROVED'],
      'REJECTED',
      { reviewedById: adminId, reviewedAt: new Date(), rejectReason: reason },
      async (tx, w) => {
        await this.ledger.post(tx, [
          { userId: w.userId, type: 'WITHDRAWAL_RELEASE', amount: w.amount, withdrawalId: w.id, idempotencyKey: `withdrawal:${w.id}:release` },
        ]);
        await this.outbox.enqueue(tx, {
          type: 'notify',
          payload: { userIds: [w.userId], title: 'تم رفض طلب السحب', message: `تم رفض طلب سحب ${fmt(w.amount)} دج وإرجاع المبلغ إلى رصيدك. السبب: ${reason}`, data: { type: 'withdrawal', id: w.id } },
        });
      },
    );
  }

  async listMine(userId: string, q: z.infer<typeof withdrawalListQuerySchema>) {
    const where = { userId, ...(q.status ? { status: q.status } : {}) };
    const [items, total] = await Promise.all([
      this.prisma.withdrawal.findMany({ where, orderBy: { createdAt: 'desc' }, ...skipTake(q) }),
      this.prisma.withdrawal.count({ where }),
    ]);
    return page(items.map((w) => this.toUser(w)), total, q);
  }

  async listAdmin(q: z.infer<typeof withdrawalListQuerySchema>, revealBank = false) {
    const where = { ...(q.status ? { status: q.status } : {}), ...(q.userId ? { userId: q.userId } : {}) };
    const [items, total, sums] = await Promise.all([
      this.prisma.withdrawal.findMany({
        where,
        orderBy: [{ createdAt: q.status === 'PENDING' ? 'asc' : 'desc' }, { id: 'asc' }],
        ...skipTake(q),
        include: { user: { select: { id: true, username: true, phone: true } } },
      }),
      this.prisma.withdrawal.count({ where }),
      this.prisma.withdrawal.aggregate({ where, _sum: { amount: true } }),
    ]);
    return { ...page(items.map((w) => this.toAdmin(w, revealBank)), total, q), totalAmount: sums._sum.amount ?? 0 };
  }

  /** Bank-transfer batch export for APPROVED withdrawals (CSV). */
  async exportApprovedCsv() {
    const rows = await this.prisma.withdrawal.findMany({
      where: { status: 'APPROVED' },
      orderBy: { createdAt: 'asc' },
      include: { user: { select: { id: true, phone: true } } },
    });
    // Quote every cell, and defuse cells a spreadsheet would run as a formula (member-typed names).
    const esc = (s: string | number) => {
      let v = String(s);
      if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
      return `"${v.replace(/"/g, '""')}"`;
    };
    const lines = [['id', 'memberId', 'phone', 'fullName', 'ripNumber', 'ripKey', 'amount', 'requestedAt'].join(',')];
    for (const w of rows) {
      lines.push([w.id, w.user.id, w.user.phone, w.fullName, decrypt(w.ripNumberEnc), decrypt(w.ripKeyEnc), w.amount, w.createdAt.toISOString()].map(esc).join(','));
    }
    return lines.join('\n');
  }

  private toUser(w: Withdrawal) {
    const { ripNumberEnc, ripKeyEnc: _k, reviewedById: _r, ...rest } = w;
    const rip = decrypt(ripNumberEnc);
    return { ...rest, ripNumberMasked: '•••• ' + rip.slice(-4) };
  }

  private toAdmin<T extends Withdrawal>(w: T, revealBank: boolean) {
    const { ripNumberEnc, ripKeyEnc, ...rest } = w;
    const rip = decrypt(ripNumberEnc);
    return revealBank
      ? { ...rest, ripNumber: rip, ripKey: decrypt(ripKeyEnc) }
      : { ...rest, ripNumber: '•••• ' + rip.slice(-4), ripKey: '••' };
  }
}
