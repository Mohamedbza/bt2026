import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ACTIVATION_FEE, CartItem, CommissionTier, Track, tierIndex } from '@bt/shared';
import type { z } from 'zod';
import type { orderListQuerySchema } from '@bt/shared';
import { Order, Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AuditService } from '../audit/audit.service';
import { computeCommissions, LedgerEntryDraft, recomputeTier } from '../commissions/engine';
import { page, skipTake } from '../common/pagination';
import { LedgerService } from '../ledger/ledger.service';
import { MembershipsService } from '../memberships/memberships.service';
import { NetworkService } from '../network/network.service';
import { OutboxService } from '../outbox/outbox.service';
import { PrismaService } from '../prisma/prisma.service';
import type { Tx } from '../prisma/tx';
import { UploadsService } from '../uploads/uploads.service';

export interface QuoteLine {
  track: Track;
  itemId: string;
  title: string;
  quantity: number;
  unitPrice: number;
  activationFee: number;
  lineTotal: number;
  color?: string;
  size?: string;
  shoeSize?: string;
  /** Membership activation/renewal on its own (no course or product). */
  renewal?: boolean;
}

/** Early renewal is possible this many days before the membership ends. */
export const RENEWAL_WINDOW_DAYS = 30;

export interface Quote {
  lines: QuoteLine[];
  subtotal: number;
  activationFees: number;
  total: number;
  membership: Record<Track, { active: boolean; expiresAt: Date | null }>;
}

const fmt = (n: number) => n.toLocaleString('fr-DZ');

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly memberships: MembershipsService,
    private readonly network: NetworkService,
    private readonly outbox: OutboxService,
    private readonly audit: AuditService,
    private readonly uploads: UploadsService,
  ) {}

  // ======================= pricing =======================

  /** Server-side pricing. Never trusts prices from the client. */
  async quote(userId: string, items: CartItem[], db: Tx | PrismaService = this.prisma, now = new Date()): Promise<Quote> {
    const renewals = items.flatMap((i) => (i.track === 'RENEWAL' ? [i.membership] : []));
    if (new Set(renewals).size !== renewals.length) {
      throw new BadRequestException({ code: 'DUPLICATE_RENEWAL', message: 'One renewal per track' });
    }
    const courseIds = items.flatMap((i) => (i.track === 'COURSE' ? [i.courseId] : []));
    const productIds = items.flatMap((i) => (i.track === 'PRODUCT' ? [i.productId] : []));
    if (new Set(courseIds).size !== courseIds.length) {
      throw new BadRequestException({ code: 'DUPLICATE_COURSE', message: 'A course appears twice in the cart' });
    }

    const [courses, products, activeCourseOrders, pendingFeeTracks, membership] = await Promise.all([
      db.course.findMany({ where: { id: { in: courseIds }, published: true } }),
      db.product.findMany({ where: { id: { in: productIds }, published: true } }),
      db.order.findMany({
        where: { userId, courseId: { in: courseIds }, status: { in: ['PENDING', 'APPROVED'] } },
        select: { courseId: true, status: true },
      }),
      db.order.findMany({
        where: { userId, status: 'PENDING', activationFee: { gt: 0 } },
        select: { track: true },
        distinct: ['track'],
      }),
      this.memberships.status(userId, now, db),
    ]);

    // A track needs the activation fee if the member is not active on it and no pending order already carries it.
    const feeDue = new Set<Track>(
      (['COURSE', 'PRODUCT'] as Track[]).filter((t) => !membership[t].active && !pendingFeeTracks.some((p) => p.track === t)),
    );
    // An explicit renewal carries the fee for its track (so other lines of that track don't).
    for (const t of renewals) {
      if (pendingFeeTracks.some((p) => p.track === t)) {
        throw new ConflictException({ code: 'ORDER_PENDING', message: 'An activation for this track is already waiting for review' });
      }
      const exp = membership[t].expiresAt;
      if (membership[t].active && exp && exp.getTime() - now.getTime() > RENEWAL_WINDOW_DAYS * 86_400_000) {
        throw new BadRequestException({ code: 'RENEWAL_TOO_EARLY', message: `Renewal opens ${RENEWAL_WINDOW_DAYS} days before expiry` });
      }
      feeDue.delete(t);
    }
    // Stock is per product, not per line (two lines of the same product share it).
    const wanted = new Map<string, number>();
    for (const i of items) if (i.track === 'PRODUCT') wanted.set(i.productId, (wanted.get(i.productId) ?? 0) + (i.quantity ?? 1));

    const lines: QuoteLine[] = items.map((item) => {
      if (item.track === 'RENEWAL') {
        const fee = ACTIVATION_FEE[item.membership];
        return {
          track: item.membership,
          itemId: `renewal:${item.membership}`,
          title: item.membership === 'COURSE' ? 'تجديد اشتراك الدورات (سنة)' : 'تجديد اشتراك المنتجات (سنة)',
          quantity: 1,
          unitPrice: 0,
          activationFee: fee,
          lineTotal: fee,
          renewal: true,
        };
      }
      if (item.track === 'COURSE') {
        const c = courses.find((x) => x.id === item.courseId);
        if (!c) throw new NotFoundException({ code: 'ITEM_NOT_FOUND', message: 'Course not available', itemId: item.courseId });
        const existing = activeCourseOrders.find((o) => o.courseId === c.id);
        if (existing?.status === 'APPROVED') throw new ConflictException({ code: 'ALREADY_OWNED', message: 'You already own this course', itemId: c.id });
        if (existing) throw new ConflictException({ code: 'ORDER_PENDING', message: 'You already have a pending order for this course', itemId: c.id });
        const fee = feeDue.delete('COURSE') ? ACTIVATION_FEE.COURSE : 0;
        return { track: 'COURSE', itemId: c.id, title: c.title, quantity: 1, unitPrice: c.price, activationFee: fee, lineTotal: c.price + fee };
      }
      const p = products.find((x) => x.id === item.productId);
      if (!p) throw new NotFoundException({ code: 'ITEM_NOT_FOUND', message: 'Product not available', itemId: item.productId });
      const opt = (val: string | undefined, allowed: string[], name: string) => {
        if (!allowed.length) return undefined;
        if (!val) throw new BadRequestException({ code: 'OPTION_REQUIRED', message: `Choose a ${name}`, itemId: p.id });
        if (!allowed.includes(val)) throw new BadRequestException({ code: 'INVALID_OPTION', message: `Invalid ${name}`, itemId: p.id });
        return val;
      };
      const quantity = item.quantity ?? 1;
      if (p.stock !== null && p.stock < (wanted.get(p.id) ?? quantity)) {
        throw new ConflictException({ code: 'OUT_OF_STOCK', message: 'Not enough stock', itemId: p.id });
      }
      const fee = feeDue.delete('PRODUCT') ? ACTIVATION_FEE.PRODUCT : 0;
      return {
        track: 'PRODUCT',
        itemId: p.id,
        title: p.title,
        quantity,
        unitPrice: p.price,
        activationFee: fee,
        lineTotal: p.price * quantity + fee,
        color: opt(item.color, p.colors, 'color'),
        size: opt(item.size, p.sizes, 'size'),
        shoeSize: opt(item.shoeSize, p.shoeSizes, 'shoe size'),
      };
    });

    const activationFees = lines.reduce((s, l) => s + l.activationFee, 0);
    const total = lines.reduce((s, l) => s + l.lineTotal, 0);
    return { lines, subtotal: total - activationFees, activationFees, total, membership };
  }

  /** Create one order per cart line, all sharing one receipt (the member paid the total in one transfer). */
  async checkout(userId: string, input: { items: CartItem[]; receiptUrl: string; shippingAddress?: string }) {
    this.uploads.assertOwnedUrl(input.receiptUrl, 'receipt', userId);
    return this.prisma.$transaction(async (tx) => {
      // Serialize checkouts of the same member (prevents double activation fee / duplicate course orders).
      const [user] = await tx.$queryRaw<{ shippingAddress: string | null }[]>`
        SELECT "shippingAddress" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
      // One transfer receipt pays for one checkout. This also makes a double-tapped "send" harmless:
      // the second request finds the first checkout's orders and is refused.
      const reused = await tx.order.findFirst({
        where: { receiptUrl: input.receiptUrl, status: { in: ['PENDING', 'APPROVED'] } },
        select: { userId: true },
      });
      if (reused) {
        throw new ConflictException({
          code: reused.userId === userId ? 'ALREADY_SUBMITTED' : 'RECEIPT_REUSED',
          message: reused.userId === userId ? 'This receipt was already sent with another order' : 'This receipt is already used',
        });
      }
      const quote = await this.quote(userId, input.items, tx);
      const shipping = input.shippingAddress?.trim() || user?.shippingAddress || null;
      if (quote.lines.some((l) => l.track === 'PRODUCT' && !l.renewal) && !shipping) {
        throw new BadRequestException({ code: 'SHIPPING_REQUIRED', message: 'Shipping address required for products' });
      }
      const checkoutId = randomUUID();
      const orders: Order[] = [];
      for (const l of quote.lines) {
        orders.push(
          await tx.order.create({
            data: {
              checkoutId,
              userId,
              track: l.track,
              courseId: l.track === 'COURSE' && !l.renewal ? l.itemId : null,
              productId: l.track === 'PRODUCT' && !l.renewal ? l.itemId : null,
              itemTitle: l.title,
              quantity: l.quantity,
              unitPrice: l.unitPrice,
              activationFee: l.activationFee,
              total: l.lineTotal,
              color: l.color,
              size: l.size,
              shoeSize: l.shoeSize,
              shippingAddress: l.track === 'PRODUCT' && !l.renewal ? shipping : null,
              receiptUrl: input.receiptUrl,
            },
          }),
        );
      }
      if (shipping && shipping !== user?.shippingAddress) {
        await tx.user.update({ where: { id: userId }, data: { shippingAddress: shipping } });
      }
      return { checkoutId, total: quote.total, orders };
    });
  }

  async cancel(userId: string, orderId: string) {
    await retryOnConflict(() => this.cancelOnce(userId, orderId));
  }

  private async cancelOnce(userId: string, orderId: string) {
    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
      const { count } = await tx.order.updateMany({
        where: { id: orderId, userId, status: 'PENDING' },
        data: { status: 'CANCELLED' },
      });
      if (!count) throw new ConflictException({ code: 'NOT_CANCELLABLE', message: 'Only pending orders can be cancelled' });
      await this.moveActivationFee(tx, await tx.order.findUniqueOrThrow({ where: { id: orderId } }), null);
    });
  }

  /**
   * The activation fee rides on one order per checkout and track. When that order is cancelled or
   * rejected, the fee moves to another pending order of the same checkout and track (the transfer
   * covered it), so that order activates the member when approved. Orders from other checkouts
   * stay fee-free and cannot be approved while the member is inactive (ACTIVATION_FEE_UNPAID).
   */
  private async moveActivationFee(tx: Tx, closed: Order, adminId: string | null) {
    if (closed.activationFee <= 0) return;
    // Only within the same checkout (one transfer covered the fee) and only if still needed.
    const m = await this.memberships.status(closed.userId, new Date(), tx);
    if (m[closed.track].active) return;
    const next = await tx.order.findFirst({
      where: { userId: closed.userId, track: closed.track, status: 'PENDING', activationFee: 0, checkoutId: closed.checkoutId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    if (!next) return;
    await tx.order.update({
      where: { id: next.id },
      data: { activationFee: closed.activationFee, total: next.total + closed.activationFee },
    });
    await this.audit.log(tx, {
      adminId,
      action: 'order.fee_moved',
      entity: 'Order',
      entityId: next.id,
      before: { total: next.total, activationFee: 0 },
      after: { total: next.total + closed.activationFee, activationFee: closed.activationFee, fromOrder: closed.id },
    });
  }

  // ======================= approval =======================

  /**
   * Everything approval would do, computed without writing. Used by approve() and by the admin preview.
   */
  private async plan(tx: Tx | PrismaService, order: Order, now: Date) {
    const buyer = await tx.user.findUniqueOrThrow({
      where: { id: order.userId },
      select: { id: true, username: true, rankCode: true, rankManual: true, rank: { select: { tier: true } } },
    });

    const [spend, alreadyOwned, membership] = await Promise.all([
      tx.$queryRaw<{ spend: number }[]>`
        SELECT COALESCE(SUM("unitPrice" * "quantity"), 0)::int AS spend FROM "Order"
        WHERE "userId" = ${order.userId} AND "track" = 'COURSE' AND ("status" = 'APPROVED' OR "id" = ${order.id})`,
      order.track === 'COURSE'
        ? tx.order.count({ where: { userId: order.userId, courseId: order.courseId, status: 'APPROVED', id: { not: order.id } } })
        : Promise.resolve(0),
      this.memberships.status(order.userId, now, tx),
    ]);

    const currentTier = buyer.rank.tier as CommissionTier;
    // A rank set by hand is a floor: purchases can still promote above it, never below.
    const newTier = recomputeTier(currentTier, spend[0]!.spend, true);
    const rankChange = tierIndex(newTier) > tierIndex(currentTier) ? newTier : null;

    const chainRows = await this.network.upline(tx, order.userId);
    // Owner decision: eligibility is judged on the day the member paid (order sent with its receipt),
    // so a sponsor does not lose a commission because the review took a few days.
    const paidAt = order.createdAt < now ? order.createdAt : now;
    const expiries = await this.memberships.expiriesFor(tx as Tx, chainRows.map((c) => c.id), paidAt);
    const drafts = computeCommissions({
      orderId: order.id,
      track: order.track,
      basePrice: order.unitPrice * order.quantity,
      buyerId: order.userId,
      // Owner decision: level 1 uses the buyer's rank BEFORE this purchase.
      buyerTier: currentTier,
      alreadyOwned: alreadyOwned > 0,
      chain: chainRows.map((c) => ({
        id: c.id,
        tier: c.status === 'ACTIVE' ? c.tier : 'FREE', // disabled accounts never earn
        membershipExpiresAt: expiries.get(c.id) ?? {},
      })),
      now: paidAt,
    });

    return {
      buyer,
      rankChange,
      drafts,
      grantsMembership: order.activationFee > 0,
      buyerActiveOnTrack: membership[order.track].active,
      alreadyOwned: alreadyOwned > 0,
      chainRows,
      expiries,
    };
  }

  async preview(orderId: string) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Order not found' });
    const p = await this.plan(this.prisma, order, new Date());
    const now = new Date();
    const names = new Map(
      (await this.prisma.user.findMany({ where: { id: { in: p.chainRows.map((c) => c.id) } }, select: { id: true, username: true, rankCode: true } })).map((u) => [u.id, u]),
    );
    const paid = new Map(p.drafts.map((d) => [`${d.userId}:${d.level}`, d]));
    // Whole upline with the reason each member is (not) paid, so support can answer "why didn't I earn?"
    const upline = p.chainRows.map((c) => {
      const d = paid.get(`${c.id}:${c.level}`);
      const exp = p.expiries.get(c.id)?.[order.track];
      const reason = d
        ? null
        : p.alreadyOwned
          ? 'ALREADY_OWNED'
          : c.status !== 'ACTIVE'
            ? 'DISABLED'
            : c.tier === 'FREE'
              ? 'FREE_RANK'
              : !exp || exp <= now
                ? 'NOT_ACTIVE'
                : 'NO_RATE';
      return { userId: c.id, username: names.get(c.id)?.username, rankCode: names.get(c.id)?.rankCode, level: c.level, amount: d?.amount ?? 0, rateBp: d?.rateBp ?? 0, reason };
    });
    return {
      order,
      rankChange: p.rankChange,
      grantsMembership: p.grantsMembership,
      warning:
        !p.grantsMembership && !p.buyerActiveOnTrack
          ? 'Buyer is not active on this track and this order carries no activation fee: approve the order with the fee first (approval will be refused).'
          : null,
      commissions: p.drafts.map((d) => ({ ...d, username: names.get(d.userId)?.username })),
      upline,
      totalCommissions: p.drafts.reduce((s, d) => s + d.amount, 0),
    };
  }

  async approve(adminId: string, orderId: string, now = new Date()) {
    return retryOnConflict(async () => {
      // Cheap early answer for repeated clicks, without holding a pooled connection in a transaction.
      // (The compare-and-swap inside the transaction stays the real guarantee.)
      const o = await this.prisma.order.findUnique({ where: { id: orderId }, select: { status: true } });
      if (!o) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Order not found' });
      if (o.status !== 'PENDING') throw new ConflictException({ code: 'ALREADY_REVIEWED', message: `Order is already ${o.status}` });
      return this.approveOnce(adminId, orderId, now);
    });
  }

  private async approveOnce(adminId: string, orderId: string, now: Date) {
    return this.prisma.$transaction(
      async (tx) => {
        // 1. Compare-and-swap: only one approval can ever win.
        const { count } = await tx.order.updateMany({
          where: { id: orderId, status: 'PENDING' },
          data: { status: 'APPROVED', reviewedById: adminId, reviewedAt: now },
        });
        if (!count) {
          const o = await tx.order.findUnique({ where: { id: orderId }, select: { status: true } });
          if (!o) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Order not found' });
          throw new ConflictException({ code: 'ALREADY_REVIEWED', message: `Order is already ${o.status}` });
        }
        const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
        return this.applyApproval(tx, order, now, { adminId });
      },
      { timeout: 30_000 },
    );
  }

  /**
   * Side effects of an approved order: stock, activation, rank, commissions, audit, notifications.
   * The caller must already have moved the order to APPROVED (CAS). Also used by the Mongo migration replay.
   */
  async applyApproval(tx: Tx, order: Order, now: Date, opts: { adminId: string | null; replay?: boolean }) {
    const adminId = opts.adminId;
    // 2. Serialize all approvals of the same buyer (rank + ownership must be computed one at a time).
    await tx.$executeRaw`SELECT 1 FROM "User" WHERE "id" = ${order.userId} FOR UPDATE`;

    // 2b. Activation fee: a member who is not active on this track can only be approved through the
    // order that carries the fee. (Otherwise: check out twice, cancel the order with the fee, and get
    // the fee-free one approved — never paying activation.)
    if (!opts.replay && order.activationFee === 0) {
      const m = await this.memberships.status(order.userId, now, tx);
      if (!m[order.track].active) {
        throw new ConflictException({
          code: 'ACTIVATION_FEE_UNPAID',
          message: 'Buyer is not active on this track: approve the order that carries the activation fee first',
        });
      }
    }

    // 3. Stock (atomic, never negative).
    if (order.productId && !opts.replay) {
      const n = await tx.$executeRaw`
        UPDATE "Product" SET "stock" = "stock" - ${order.quantity}
        WHERE "id" = ${order.productId} AND "stock" IS NOT NULL AND "stock" >= ${order.quantity}`;
      if (!n) {
        const p = await tx.product.findUnique({ where: { id: order.productId }, select: { stock: true } });
        if (p && p.stock !== null) throw new ConflictException({ code: 'OUT_OF_STOCK', message: 'Not enough stock' });
      }
    }

    // 4. Activation (membership) paid with this order.
    // (replay: memberships come from legacy activation dates instead)
    if (!opts.replay && order.activationFee > 0) {
      await this.memberships.grant(tx, { userId: order.userId, track: order.track, source: 'ORDER', sourceOrderId: order.id, now });
    }

    // 5. Rank + commissions.
    const p = await this.plan(tx, order, now);
    if (p.rankChange) await tx.user.update({ where: { id: order.userId }, data: { rankCode: p.rankChange, rankManual: false } });

    await this.ledger.post(
      tx,
      p.drafts.map((d) => ({
        userId: d.userId,
        type: d.type,
        amount: d.amount,
        idempotencyKey: d.idempotencyKey,
        orderId: d.orderId,
        sourceUserId: order.userId,
        level: d.level,
        rateBp: d.rateBp,
        // Replayed history keeps its real date (dashboards, monthly totals).
        ...(opts.replay ? { createdAt: now } : {}),
      })),
    );

    await this.audit.log(tx, {
      adminId,
      action: 'order.approve',
      entity: 'Order',
      entityId: order.id,
      after: { total: order.total, commissions: p.drafts.length, paid: sum(p.drafts), rankChange: p.rankChange },
    });

    // Replayed history (migration) is not news: no "order accepted" / "new commission" messages.
    if (!opts.replay) await this.outbox.enqueue(
      tx,
      {
        type: 'notify',
        payload: {
          userIds: [order.userId],
          title: 'تم قبول طلبك',
          message: `تمت الموافقة على طلب "${order.itemTitle}".`,
          data: { type: 'order', id: order.id },
        },
      },
      ...p.drafts.map((d) => ({
        type: 'notify' as const,
        payload: {
          userIds: [d.userId],
          title: 'عمولة جديدة',
          message: `ربحت ${fmt(d.amount)} دج من شراء ${p.buyer.username} (المستوى ${d.level}).`,
          data: { type: 'earning', orderId: order.id },
        },
      })),
    );

    return { order, rankChange: p.rankChange, commissions: p.drafts, totalCommissions: sum(p.drafts) };
  }

  async reject(adminId: string, orderId: string, reason: string) {
    return retryOnConflict(() => this.rejectOnce(adminId, orderId, reason));
  }

  private async rejectOnce(adminId: string, orderId: string, reason: string) {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.order.updateMany({
        where: { id: orderId, status: 'PENDING' },
        data: { status: 'REJECTED', reviewedById: adminId, reviewedAt: new Date(), rejectReason: reason },
      });
      if (!count) throw new ConflictException({ code: 'ALREADY_REVIEWED', message: 'Order is not pending' });
      const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
      await tx.$executeRaw`SELECT 1 FROM "User" WHERE "id" = ${order.userId} FOR UPDATE`;
      await this.moveActivationFee(tx, order, adminId);
      await this.audit.log(tx, { adminId, action: 'order.reject', entity: 'Order', entityId: orderId, after: { reason } });
      await this.outbox.enqueue(tx, {
        type: 'notify',
        payload: {
          userIds: [order.userId],
          title: 'تم رفض طلبك',
          message: `تم رفض طلب "${order.itemTitle}". السبب: ${reason}`,
          data: { type: 'order', id: order.id },
        },
      });
      return order;
    });
  }

  // ======================= listing =======================

  async listMine(userId: string, q: z.infer<typeof orderListQuerySchema>) {
    const where: Prisma.OrderWhereInput = { userId, ...(q.status ? { status: q.status } : {}), ...(q.track ? { track: q.track } : {}) };
    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        ...skipTake(q),
        omit: { reviewedById: true },
        include: { course: { select: { imageUrl: true } }, product: { select: { images: true, code: true } } },
      }),
      this.prisma.order.count({ where }),
    ]);
    return page(await this.signReceipts(items), total, q);
  }

  async listAdmin(q: z.infer<typeof orderListQuerySchema>) {
    const where: Prisma.OrderWhereInput = {
      ...(q.status ? { status: q.status } : {}),
      ...(q.track ? { track: q.track } : {}),
      ...(q.userId ? { userId: q.userId } : {}),
      ...(q.q
        ? {
            OR: [
              { itemTitle: { contains: q.q, mode: 'insensitive' } },
              { user: { username: { contains: q.q, mode: 'insensitive' } } },
              { user: { phone: { contains: q.q } } },
              { userId: { equals: q.q.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        orderBy: { createdAt: q.status === 'PENDING' ? 'asc' : 'desc' }, // oldest pending first
        ...skipTake(q),
        include: { user: { select: { id: true, username: true, phone: true, rankCode: true } } },
      }),
      this.prisma.order.count({ where }),
    ]);
    return page(await this.signReceipts(items), total, q);
  }

  private signReceipts<T extends { receiptUrl: string }>(items: T[]) {
    return Promise.all(items.map(async (o) => ({ ...o, receiptUrl: await this.uploads.viewUrl(o.receiptUrl) })));
  }

  async getAdmin(orderId: string) {
    const o = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        user: { select: { id: true, username: true, phone: true, rankCode: true, sponsorId: true } },
        ledger: { select: { userId: true, amount: true, level: true, rateBp: true, type: true, user: { select: { username: true, rankCode: true } } }, orderBy: { level: "asc" } },
      },
    });
    if (!o) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Order not found' });
    const siblings = await this.prisma.order.findMany({
      where: { checkoutId: o.checkoutId, id: { not: o.id } },
      select: { id: true, itemTitle: true, total: true, status: true },
    });
    return { ...o, receiptUrl: await this.uploads.viewUrl(o.receiptUrl), checkoutSiblings: siblings };
  }
}

const sum = (d: LedgerEntryDraft[]) => d.reduce((s, x) => s + x.amount, 0);

/** Postgres deadlock (40P01) / serialization failure (40001): the whole transaction can simply run again. */
function isRetryable(e: unknown) {
  const m = String((e as { message?: string })?.message ?? e);
  // P2028: no pooled connection free in time (burst of clicks / small serverless pool).
  return /40P01|40001|deadlock detected|could not serialize|Unable to start a transaction/i.test(m) || ['P2034', 'P2028'].includes((e as { code?: string })?.code ?? '');
}

export async function retryOnConflict<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (!isRetryable(e)) throw e;
      if (i >= attempts) throw new ConflictException({ code: 'RETRY', message: 'Busy, please try again' });
      await new Promise((r) => setTimeout(r, 20 * i + Math.random() * 50));
    }
  }
}
