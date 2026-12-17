/**
 * Legacy MongoDB → Postgres migration with full commission replay.
 *
 *   MONGO_URI=... MONGO_DB=BusinessTitansDB DATABASE_URL=postgres://... \
 *   pnpm --filter @bt/api migrate:mongo [--out ./migration-report]
 *
 * - Reads Mongo READ-ONLY. Target Postgres must be empty (fresh `prisma migrate deploy`).
 * - Re-computes every balance from history with the owner-confirmed rules (no trust in legacy
 *   earnings fields, which were corrupted by the cumulative-total and string-amount bugs).
 * - Writes reconciliation.csv (one row per member, old vs new) + issues.csv + summary.json.
 */
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { legacyRankToTier, parseLegacyAmount } from '@bt/shared';
import { MongoClient } from 'mongodb';
import type { OrderStatus } from '@prisma/client';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { AppModule } from '../src/app.module';
import { encrypt } from '../src/common/crypto';
import { LedgerService } from '../src/ledger/ledger.service';
import { OrdersService } from '../src/orders/orders.service';
import { PrismaService } from '../src/prisma/prisma.service';

type Doc = Record<string, any>;
const DAY = 86_400_000;

const issues: { kind: string; ref: string; detail: string }[] = [];
const issue = (kind: string, ref: unknown, detail: string) => issues.push({ kind, ref: String(ref), detail });

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));
const date = (v: unknown, fallback: Date) => {
  const d = v ? new Date(v as string) : null;
  return d && !Number.isNaN(d.getTime()) ? d : fallback;
};
const int = (v: unknown) => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? Math.round(n) : 0;
};

/** Legacy phones were stored as Number (leading 0 lost). */
export function normalizePhone(v: unknown): string | null {
  let s = str(v).replace(/[\s.\-+]/g, '');
  if (s.startsWith('00213')) s = '0' + s.slice(5);
  else if (s.startsWith('213') && s.length === 12) s = '0' + s.slice(3);
  if (/^[5-7]\d{8}$/.test(s)) s = '0' + s;
  return /^0\d{9}$/.test(s) ? s : null;
}

async function main() {
  const outDir = resolve(process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1]! : './migration-report');
  const mongoUri = process.env.MONGO_URI;
  const mongoDb = process.env.MONGO_DB ?? 'BusinessTitansDB';
  // Owner accounts that stay active on both tracks forever (comma-separated member ids).
  const alwaysActive = new Set((process.env.ALWAYS_ACTIVE_MEMBERS ?? '').split(',').map((x) => x.trim()).filter(Boolean));
  const honorUntil = process.env.HONOR_LEGACY_ACTIVATION_UNTIL ? new Date(process.env.HONOR_LEGACY_ACTIVATION_UNTIL) : null;
  if (honorUntil && Number.isNaN(honorUntil.getTime())) throw new Error('HONOR_LEGACY_ACTIVATION_UNTIL must be a date, e.g. 2027-01-31');
  if (!mongoUri) throw new Error('MONGO_URI is required');

  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  const prisma = app.get(PrismaService);
  const orders = app.get(OrdersService);
  const ledger = app.get(LedgerService);

  if ((await prisma.user.count()) > 0) throw new Error('Target database is not empty. Use a fresh database.');

  const mongo = await MongoClient.connect(mongoUri, { readPreference: 'secondaryPreferred' });
  const db = mongo.db(mongoDb);
  const [clients, courses, products, courseReqs, productReqs, withdrawals] = await Promise.all([
    db.collection('clients').find().toArray(),
    db.collection('courses').find().toArray(),
    db.collection('products').find().toArray(),
    db.collection('purchasecourserequests').find().toArray().catch(() => [] as Doc[]),
    db.collection('purchaseproductrequests').find().toArray().catch(() => [] as Doc[]),
    db.collection('withdrawalrequests').find().toArray().catch(() => [] as Doc[]),
  ]);
  console.log(`mongo: ${clients.length} clients, ${courses.length} courses, ${products.length} products, ` +
    `${courseReqs.length} course requests, ${productReqs.length} product requests, ${withdrawals.length} withdrawals`);
  const now = new Date();

  // ---------------- 1. users ----------------
  const ids = new Set(clients.map((c) => String(c._id)));
  const phones = new Map<string, string>();
  const emails = new Set<string>();
  const sorted = [...clients].sort((a, b) => date(a.creationDate, now).getTime() - date(b.creationDate, now).getTime());

  // Members deleted from Mongo but still referenced (as sponsor, buyer or withdrawer) come back as
  // DISABLED placeholders: their downline stays grouped and their order/withdrawal history is kept.
  // Disabled members never earn, so this changes no one's balance. Their own sponsor is unknown
  // (sponsors' children lists were cleaned too), so they sit at the root.
  const refs = new Map<string, { kids: number; orders: number; withdrawals: number; first: Date }>();
  const ref = (id: string, kind: 'kids' | 'orders' | 'withdrawals', at: Date) => {
    if (!id || ids.has(id)) return;
    const r = refs.get(id) ?? { kids: 0, orders: 0, withdrawals: 0, first: at };
    r[kind]++;
    if (at < r.first) r.first = at;
    refs.set(id, r);
  };
  for (const c of clients) if (c.father && String(c.father) !== String(c._id)) ref(String(c.father), 'kids', date(c.creationDate, now));
  for (const r of courseReqs) ref(str(r.clientId), 'orders', date(r.createdAt, now));
  for (const w of withdrawals) ref(str(w.clientId), 'withdrawals', date(w.createdAt, now));
  for (const [id, r] of refs) {
    await prisma.user.create({
      data: {
        id,
        username: `عضو محذوف (${id})`,
        phone: `deleted-${id}`,
        passwordHash: '!',
        status: 'DISABLED',
        createdAt: r.first,
      },
    });
    ids.add(id);
    issue('DELETED_MEMBER_PLACEHOLDER', id, `deleted from Mongo but referenced by ${r.kids} members, ${r.orders} course orders, ${r.withdrawals} withdrawals; recreated as a disabled placeholder at the root`);
  }

  for (const c of sorted) {
    const id = String(c._id);
    let phone = normalizePhone(c.phone);
    if (!phone) {
      issue('INVALID_PHONE', id, `phone "${str(c.phone)}" unusable; member must be given a phone by an admin`);
      phone = `invalid-${id}`;
    } else if (phones.has(phone)) {
      issue('DUPLICATE_PHONE', id, `phone ${phone} already used by ${phones.get(phone)}; login disabled until fixed`);
      phone = `dup-${phone}-${id}`;
    }
    phones.set(phone, id);
    let email: string | null = str(c.email).trim().toLowerCase() || null;
    if (email && (emails.has(email) || !/^\S+@\S+\.\S+$/.test(email))) {
      issue('EMAIL_DROPPED', id, `email "${email}" duplicate or invalid`);
      email = null;
    }
    if (email) emails.add(email);
    const father = c.father ? String(c.father) : null;
    if (father && !ids.has(father)) issue('ORPHAN', id, `sponsor ${father} does not exist; member placed at root`);
    if (father === id) issue('SELF_SPONSOR', id, 'member was their own sponsor; placed at root');
    const hash = str(c.password);
    if (!/^\$2[aby]\$/.test(hash)) issue('NO_PASSWORD', id, 'password hash missing/invalid; admin must reset password');

    await prisma.user.create({
      data: {
        id,
        username: str(c.username).trim() || id,
        phone,
        email,
        passwordHash: hash || '!',
        // Start at FREE so the replay sees each buyer's rank as it was before every purchase
        // (owner rule for level 1). The legacy rank is restored afterwards if it is higher
        // (it may come from purchases that no longer exist in the data): nobody is demoted.
        rankCode: 'FREE',
        sponsorId: null, // linked after all users exist
        shippingAddress: c.shippingAddress ?? null,
        avatarUrl: c.profilePictureUrl ?? null,
        createdAt: date(c.creationDate, now),
      },
    });
  }
  for (const c of clients) {
    const id = String(c._id);
    const father = c.father ? String(c.father) : null;
    if (father && father !== id && ids.has(father)) await prisma.user.update({ where: { id }, data: { sponsorId: father } });
  }
  // break any sponsor cycles
  const cycles = await prisma.$queryRaw<{ id: string }[]>`
    WITH RECURSIVE up AS (
      SELECT u."id" AS start, u."sponsorId" AS cur, ARRAY[u."id"] AS path FROM "User" u WHERE u."sponsorId" IS NOT NULL
      UNION ALL
      SELECT up.start, s."sponsorId", up.path || s."id" FROM up JOIN "User" s ON s."id" = up.cur
      WHERE NOT s."id" = ANY(up.path) AND s."sponsorId" IS NOT NULL
    ) SELECT DISTINCT start AS id FROM up WHERE cur = start`;
  for (const c of cycles) {
    issue('CYCLE', c.id, 'sponsor cycle detected; member placed at root');
    await prisma.user.update({ where: { id: c.id }, data: { sponsorId: null } });
  }

  // ---------------- 2. catalog ----------------
  const courseMap = new Map<string, string>();
  for (const c of courses) {
    const row = await prisma.course.create({
      data: {
        legacyId: String(c._id),
        title: str(c.title) || 'Course',
        description: str(c.description) || '-',
        author: str(c.author) || '-',
        price: Math.max(0, int(c.price)),
        imageUrl: str(c.urlPicture) || 'https://placehold.co/600x400',
        rating: Math.min(5, Math.max(0, Number(c.rating) || 0)),
        episodes: int(c.episodesNumber),
        totalHours: Number(c.totalHours) || 0,
        category: c.category ? String(c.category) : null,
        contentUrl: str(c.cloudLink) || 'https://invalid.local/none',
        createdAt: date(c.additionDate, now),
      },
    });
    courseMap.set(String(c._id), row.id);
  }
  // The old app never stored product photos in Mongo: it listed them from the PHP host per product code.
  const legacyImages = process.argv.includes('--no-legacy-images')
    ? new Map<string, string[]>()
    : await fetchLegacyProductImages(products.map((p) => str(p.customId).toLowerCase()).filter(Boolean));
  const productByTitle = new Map<string, { id: string; price: number }>();
  let maxCode = 0;
  for (const p of products) {
    const code = str(p.customId).toLowerCase() || `legacy${String(p._id).slice(-6)}`;
    const n = /^p(\d+)$/.exec(code);
    if (n) maxCode = Math.max(maxCode, Number(n[1]));
    const row = await prisma.product.create({
      data: {
        code,
        legacyId: String(p._id),
        title: str(p.title) || code,
        description: str(p.description) || '-',
        category: str(p.category) || 'other',
        price: Math.max(0, int(p.price)),
        images: legacyImages.get(code)?.length
          ? legacyImages.get(code)!
          : /^https?:\/\//.test(str(p.assetsLink)) ? [str(p.assetsLink)] : [],
        colors: (p.colors ?? []).map(String),
        sizes: (p.sizes ?? []).map(String),
        shoeSizes: (p.pointures ?? []).map(String),
        rating: Math.min(5, Math.max(0, Number(p.rating) || 0)),
        createdAt: date(p.createdAt, now),
      },
    });
    productByTitle.set(row.title.trim().toLowerCase(), { id: row.id, price: row.price });
  }
  if (maxCode) await prisma.$executeRawUnsafe(`SELECT setval('product_code_seq', ${maxCode})`);

  // ---------------- 3. memberships from legacy activation dates ----------------
  for (const c of clients) {
    const id = String(c._id);
    for (const [track, active, start, end] of [
      ['COURSE', c.activation, c.activationDate, c.activationExpires],
      ['PRODUCT', c.activationOfProducts, c.activationDateOfProducts, c.activationExpiresOfProducts],
    ] as const) {
      if (!start && !active) continue;
      const startsAt = date(start, date(c.creationDate, now));
      let expiresAt = date(end, new Date(startsAt.getTime() + 365 * DAY));
      // The old system never ran its expiry, so members it still flags active kept earning after
      // their 365 days. HONOR_LEGACY_ACTIVATION_UNTIL keeps those members active up to that date.
      if (honorUntil && active === true && expiresAt < honorUntil) {
        issue('ACTIVATION_HONORED', id, `${track} activation expired ${expiresAt.toISOString().slice(0, 10)} but legacy still active; kept active until ${honorUntil.toISOString().slice(0, 10)}`);
        expiresAt = honorUntil;
      }
      await prisma.membership.create({ data: { userId: id, track, startsAt, expiresAt, source: 'MIGRATION', note: 'legacy activation' } });
    }
  }

  for (const id of alwaysActive) {
    const c = clients.find((x) => String(x._id) === id);
    if (!c) throw new Error(`ALWAYS_ACTIVE_MEMBERS: no member ${id}`);
    for (const track of ['COURSE', 'PRODUCT'] as const) {
      await prisma.membership.create({
        data: { userId: id, track, startsAt: date(c.creationDate, now), expiresAt: new Date('2100-01-01T00:00:00Z'), source: 'MIGRATION', note: 'owner account: always active' },
      });
    }
    issue('ALWAYS_ACTIVE', id, 'owner account: active on courses and products with no expiry');
  }

  // ---------------- 4. orders ----------------
  type Pending = { data: Parameters<typeof prisma.order.create>[0]['data']; at: Date };
  const toCreate: Pending[] = [];
  const owned = new Set<string>(); // userId:courseId approved
  const statusOf = (s: unknown): OrderStatus =>
    ({ waiting: 'PENDING', approved: 'APPROVED', rejected: 'REJECTED' } as Record<string, OrderStatus>)[str(s)] ?? 'PENDING';

  for (const r of courseReqs) {
    const userId = str(r.clientId);
    const courseId = courseMap.get(str(r.courseId));
    if (!ids.has(userId) || !courseId) {
      issue('COURSE_REQUEST_SKIPPED', r._id, `unknown client ${userId} or course ${str(r.courseId)}`);
      continue;
    }
    let status = statusOf(r.status);
    const key = `${userId}:${courseId}`;
    if ((status === 'APPROVED' || status === 'PENDING') && owned.has(key)) {
      issue('DUPLICATE_COURSE_ORDER', r._id, `${key} bought twice; duplicate cancelled, paid no commission`);
      status = 'CANCELLED';
    }
    if (status === 'APPROVED' || status === 'PENDING') owned.add(key);
    const price = Math.max(0, int(r.coursePrice ?? courses.find((c) => String(c._id) === str(r.courseId))?.price));
    const at = date(r.updatedAt ?? r.createdAt, now);
    toCreate.push({
      at,
      data: {
        legacyId: String(r._id), checkoutId: String(r._id), userId, track: 'COURSE', courseId, itemTitle: str(r.courseName) || 'Course',
        quantity: 1, unitPrice: price, activationFee: 0, total: price, receiptUrl: str(r.versementUrlpic) || 'https://invalid.local/none',
        status, createdAt: date(r.createdAt, at), reviewedAt: status === 'APPROVED' ? at : null,
      },
    });
  }
  // courses recorded on the client but with no surviving request (legacy rejects deleted requests; old data)
  for (const c of clients) {
    for (const p of c.purchases ?? []) {
      const courseId = courseMap.get(str(p.purchaseId));
      if (!courseId) continue;
      const key = `${String(c._id)}:${courseId}`;
      if (owned.has(key)) continue;
      owned.add(key);
      const course = courses.find((x) => String(x._id) === str(p.purchaseId))!;
      const at = date(c.activationDate, date(c.creationDate, now));
      const price = Math.max(0, int(p.price ?? course.price));
      issue('SYNTHESIZED_ORDER', c._id, `course ${course.title} owned without a request; approved order created at ${at.toISOString()}`);
      toCreate.push({
        at,
        data: {
          checkoutId: `synth-${String(c._id)}-${courseId}`, userId: String(c._id), track: 'COURSE', courseId, itemTitle: str(course.title),
          quantity: 1, unitPrice: price, activationFee: 0, total: price, receiptUrl: 'https://invalid.local/legacy', status: 'APPROVED',
          createdAt: at, reviewedAt: at,
        },
      });
    }
  }
  // Product requests only carry the buyer's phone. Members without a usable phone (or sharing one)
  // must never match: they would all collapse onto one key and receive other people's purchases.
  const byPhone = new Map<string, string>();
  const ambiguous = new Set<string>();
  for (const c of clients) {
    const p = normalizePhone(c.phone);
    if (!p) continue;
    if (byPhone.has(p)) ambiguous.add(p);
    else byPhone.set(p, String(c._id));
  }
  for (const r of productReqs) {
    const phone = normalizePhone(r.clientPhoneNumber);
    const userId = phone && !ambiguous.has(phone) ? byPhone.get(phone) : undefined;
    if (phone && ambiguous.has(phone)) {
      issue('PRODUCT_REQUEST_AMBIGUOUS', r._id, `phone ${phone} belongs to several members (${str(r.clientName)}); not attributed`);
      continue;
    }
    if (!userId) {
      issue('PRODUCT_REQUEST_UNMATCHED', r._id, `no member with phone ${str(r.clientPhoneNumber)} (${str(r.clientName)})`);
      continue;
    }
    let product = productByTitle.get(str(r.productName).trim().toLowerCase());
    if (!product) {
      const row = await prisma.product.create({
        data: { code: `legacy-${String(r._id).slice(-8)}`, title: str(r.productName) || 'Legacy product', description: '-', category: 'legacy', price: 0, images: [], colors: [], sizes: [], shoeSizes: [], published: false },
      });
      product = { id: row.id, price: 0 };
      productByTitle.set(str(r.productName).trim().toLowerCase(), product);
      issue('PRODUCT_PLACEHOLDER', r._id, `product "${str(r.productName)}" not in catalog; unpublished placeholder created`);
    }
    const qty = Math.max(1, int(r.quantity) || 1);
    const paid = Math.max(0, int(r.price));
    // Legacy app sent price = product*qty (+1500 if not activated, sometimes + delivery).
    // Only the product price is commission base; the fee and any extra never are.
    let fee = 0;
    let unit: number;
    const catalog = product.price * qty;
    if (product.price <= 0) {
      // Unknown catalog price: paying commissions on the whole amount would include fee/delivery.
      unit = 0;
      issue('PRODUCT_NEEDS_REVIEW', r._id, `"${str(r.productName)}" has no catalog price; paid ${paid} DA; no commission paid — review and adjust by hand if due`);
    } else if (paid >= catalog + 1500) {
      fee = 1500;
      unit = product.price;
      const extra = paid - catalog - 1500;
      if (extra > 0) issue('PRODUCT_EXTRA_PAID', r._id, `paid ${paid} = ${catalog} product + 1500 fee + ${extra} extra (delivery?); base = ${catalog}`);
    } else if (paid >= catalog) {
      unit = product.price;
      if (paid > catalog) issue('PRODUCT_EXTRA_PAID', r._id, `paid ${paid} for ${qty} × ${product.price}; extra ${paid - catalog} not in base`);
    } else {
      unit = Math.floor(paid / qty);
      issue('PRODUCT_PRICE_MISMATCH', r._id, `paid ${paid} for ${qty} × ${product.price} (less than catalog); commission base = ${unit * qty}`);
    }
    const status = statusOf(r.status);
    const at = date(r.updatedAt ?? r.createdAt, now);
    toCreate.push({
      at,
      data: {
        legacyId: String(r._id), checkoutId: String(r._id), userId, track: 'PRODUCT', productId: product.id, itemTitle: str(r.productName),
        // total = price × qty + fee (DB rule); any extra paid (delivery?) is listed in the report only.
        quantity: qty, unitPrice: unit, activationFee: fee, total: unit * qty + fee, color: r.productColor ? String(r.productColor) : null,
        size: r.size ?? null, shoeSize: r.pointure ?? null, shippingAddress: r.shippingAddress ?? null,
        receiptUrl: str(r.versementUrlpic) || 'https://invalid.local/none', status, createdAt: date(r.createdAt, at),
        reviewedAt: status === 'APPROVED' ? at : null,
      },
    });
  }

  // ---------------- 5. chronological replay ----------------
  toCreate.sort((a, b) => a.at.getTime() - b.at.getTime());
  let replayed = 0;
  for (const o of toCreate) {
    const order = await prisma.order.create({ data: o.data });
    if (order.status !== 'APPROVED') continue;
    await prisma.$transaction((tx) => orders.applyApproval(tx, order, o.at, { adminId: null, replay: true }), { timeout: 60_000 });
    replayed++;
  }
  // Restore legacy ranks that are above what the replay reached.
  const rankOrder = new Map((await prisma.rankDefinition.findMany({ select: { code: true, sortOrder: true } })).map((x) => [x.code, x.sortOrder]));
  for (const c of clients) {
    const id = String(c._id);
    if (!ids.has(id)) continue;
    const legacy = legacyRankToTier(c.rank);
    const u = await prisma.user.findUnique({ where: { id }, select: { rankCode: true } });
    if (u && (rankOrder.get(legacy) ?? 0) > (rankOrder.get(u.rankCode) ?? 0)) {
      await prisma.user.update({ where: { id }, data: { rankCode: legacy } });
      issue('RANK_FROM_LEGACY', id, `replay reached ${u.rankCode}; legacy rank ${legacy} kept`);
    }
  }

  // ---------------- 6. withdrawals ----------------
  const wsorted = [...withdrawals].sort((a, b) => date(a.createdAt, now).getTime() - date(b.createdAt, now).getTime());
  for (const w of wsorted) {
    const userId = str(w.clientId);
    if (!ids.has(userId)) {
      issue('WITHDRAWAL_SKIPPED', w._id, `unknown client ${userId}`);
      continue;
    }
    const amount = parseLegacyAmount(w.amount);
    if (!amount) {
      issue('WITHDRAWAL_BAD_AMOUNT', w._id, `amount "${str(w.amount)}" unparseable; skipped`);
      continue;
    }
    const legacy = str(w.status);
    let status: 'PAID' | 'REJECTED' | 'PENDING' = legacy === 'Approved' ? 'PAID' : legacy === 'Rejected' ? 'REJECTED' : 'PENDING';
    let rejectReason: string | null = status === 'REJECTED' ? 'legacy' : null;
    const at = date(w.createdAt, now);
    if (status === 'PENDING') {
      const { balance } = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { balance: true } });
      if (balance < amount) {
        // Never fund an unpaid request with migration money: reject it and let the member re-request.
        issue('PENDING_REJECTED', userId, `pending withdrawal ${amount} DA exceeds recomputed balance ${balance} DA; rejected`);
        status = 'REJECTED';
        rejectReason = 'migration: amount exceeds recomputed balance';
      }
    }
    await prisma.$transaction(async (tx) => {
      const row = await tx.withdrawal.create({
        data: {
          legacyId: String(w._id), userId, amount, fullName: str(w.fullName) || '-', ripNumberEnc: encrypt(str(w.ripNumber)), ripKeyEnc: encrypt(str(w.key)),
          address: str(w.address) || '-', status, createdAt: at, reviewedAt: status === 'PENDING' ? null : at, paidAt: status === 'PAID' ? at : null,
          rejectReason,
        },
      });
      if (status === 'REJECTED') return;
      const { balance } = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { balance: true } });
      if (balance < amount) {
        const deficit = amount - balance;
        issue('OVERPAID', userId,
          `withdrawal ${amount} DA (${status}) was paid but exceeds recomputed balance ${balance} DA by ${deficit} DA; opening credit added so balance is 0`);
        await ledger.post(tx, [{ userId, type: 'MIGRATION_OPENING', amount: deficit, note: `legacy overpayment cover for withdrawal ${String(w._id)}`, idempotencyKey: `migration:cover:${row.id}` }]);
      }
      await ledger.post(tx, [{ userId, type: 'WITHDRAWAL_HOLD', amount: -amount, withdrawalId: row.id, idempotencyKey: `withdrawal:${row.id}:hold` }]);
    });
  }

  // ---------------- 7. report ----------------
  const users = await prisma.user.findMany({ select: { id: true, username: true, phone: true, balance: true, rankCode: true } });
  const sums = await prisma.ledgerEntry.groupBy({ by: ['userId', 'type'], _sum: { amount: true } });
  const s = (id: string, t: string) => sums.find((x) => x.userId === id && x.type === t)?._sum.amount ?? 0;
  const legacyById = new Map(clients.map((c) => [String(c._id), c]));
  const rows = [['id', 'username', 'phone', 'rank', 'legacyEarningsField', 'legacyWithdrawalsField', 'newEarned', 'newWithdrawn', 'migrationCover', 'newBalance', 'diffVsLegacyEarnings']];
  let totalLegacy = 0;
  let totalNew = 0;
  for (const u of users) {
    const c: Doc = legacyById.get(u.id) ?? {}; // placeholders for deleted members have no legacy doc
    const legacyEarnings = int(c.earnings);
    const earned = s(u.id, 'COMMISSION_DIRECT') + s(u.id, 'COMMISSION_UPLINE');
    totalLegacy += legacyEarnings;
    totalNew += u.balance;
    rows.push([u.id, u.username, u.phone, u.rankCode, legacyEarnings, int(c.withdrawals), earned, -s(u.id, 'WITHDRAWAL_HOLD'), s(u.id, 'MIGRATION_OPENING'), u.balance, u.balance - legacyEarnings].map(String));
  }
  const mismatches = await ledger.verify();
  mkdirSync(outDir, { recursive: true });
  const csv = (r: string[][]) => r.map((l) => l.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
  writeFileSync(join(outDir, 'reconciliation.csv'), '﻿' + csv(rows));
  writeFileSync(join(outDir, 'issues.csv'), '﻿' + csv([['kind', 'ref', 'detail'], ...issues.map((i) => [i.kind, i.ref, i.detail])]));
  const summary = {
    at: now.toISOString(),
    members: users.length,
    ordersReplayed: replayed,
    ordersTotal: toCreate.length,
    withdrawals: withdrawals.length,
    legacyEarningsTotal: totalLegacy,
    newBalancesTotal: totalNew,
    commissionsTotal: await prisma.ledgerEntry.aggregate({ where: { type: { in: ['COMMISSION_DIRECT', 'COMMISSION_UPLINE'] } }, _sum: { amount: true } }).then((r) => r._sum.amount ?? 0),
    migrationCoverTotal: await prisma.ledgerEntry.aggregate({ where: { type: 'MIGRATION_OPENING' }, _sum: { amount: true } }).then((r) => r._sum.amount ?? 0),
    issuesByKind: issues.reduce<Record<string, number>>((m, i) => ({ ...m, [i.kind]: (m[i.kind] ?? 0) + 1 }), {}),
    ledgerMismatches: mismatches.length,
  };
  writeFileSync(join(outDir, 'summary.json'), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary, null, 2));
  console.log(`report written to ${outDir}`);

  await mongo.close();
  await app.close();
}

void main().catch((e) => {
  console.error(e);
  process.exit(1);
});

/** Product photo URLs from the legacy PHP host (get_product_images.php), sorted naturally. */
async function fetchLegacyProductImages(codes: string[]): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  const queue = [...codes];
  let failed = 0;
  const one = async (code: string) => {
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const r = await fetch(
          `https://businesstitans.pro/get_product_images.php?product_id=${encodeURIComponent(code)}`,
          { signal: AbortSignal.timeout(20_000) },
        );
        const j = (await r.json()) as { images?: { url?: string }[] };
        const urls = (j.images ?? [])
          .map((x) => String(x.url ?? ''))
          .filter((u) => u.startsWith('https://businesstitans.pro/products/'))
          .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
        out.set(code, urls);
        return;
      } catch {
        await new Promise((res) => setTimeout(res, 1000 * (attempt + 1)));
      }
    }
    failed++;
  };
  // Two at a time: the PHP host drops requests under more load.
  await Promise.all(
    Array.from({ length: 2 }, async () => {
      while (queue.length) await one(queue.shift()!);
    }),
  );
  const found = [...out.values()].filter((v) => v.length).length;
  console.log(`legacy product images: ${found}/${codes.length} products, ${failed} failed`);
  return out;
}

