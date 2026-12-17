import { INestApplication } from '@nestjs/common';
import {
  adminToken, balances, bootApp, drain, http, makeAdmin, makeChain, makeCourse, makeProduct, makeUser, prisma, RECEIPT, resetDb, userToken,
} from './helpers';

describe('orders, pricing & commissions (e2e)', () => {
  let app: INestApplication;
  let admin: string;

  beforeAll(async () => {
    app = await bootApp();
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });
  beforeEach(async () => {
    await resetDb();
    admin = await adminToken(app, await makeAdmin());
  });

  let receipts = 0;
  async function buy(userId: string, items: unknown[], status = 201) {
    const t = await userToken(app, userId);
    return http(app).post('/v1/me/orders').set('authorization', `Bearer ${t}`).send({ items, receiptUrl: `${RECEIPT}?n=${++receipts}`, shippingAddress: 'Alger' }).expect(status);
  }
  const approve = (id: string) => http(app).post(`/v1/admin/orders/${id}/approve`).set('authorization', `Bearer ${admin}`);

  it('prices on the server and adds each activation fee once per track', async () => {
    const [top] = await makeChain(1);
    await makeUser({ id: 'B', sponsorId: top });
    const c1 = await makeCourse(4000);
    const c2 = await makeCourse(6000);
    const p = await makeProduct(2500);
    const t = await userToken(app, 'B');
    const q = await http(app)
      .post('/v1/me/orders/quote')
      .set('authorization', `Bearer ${t}`)
      .send({ items: [{ track: 'COURSE', courseId: c1.id }, { track: 'COURSE', courseId: c2.id }, { track: 'PRODUCT', productId: p.id, quantity: 2, price: 1 }] })
      .expect(200);
    expect(q.body.lines.map((l: any) => l.activationFee)).toEqual([3000, 0, 1500]);
    expect(q.body.subtotal).toBe(4000 + 6000 + 5000);
    expect(q.body.total).toBe(15000 + 4500);
  });

  it('pays the official table on a 4000 DA course through a 12-level chain', async () => {
    const chain = await makeChain(12); // C1 top … C12 = direct sponsor
    await makeUser({ id: 'BUYER', sponsorId: chain[11] });
    const course = await makeCourse(4000);
    const r = await buy('BUYER', [{ track: 'COURSE', courseId: course.id }], 201);
    expect(r.body.total).toBe(4000 + 3000);

    const a = await approve(r.body.orders[0].id).expect(200);
    expect(a.body.totalCommissions).toBe(2440); // sum of the official table on 4000 DA
    // level 1 = C12 … level 12 = C1
    expect(await balances([...chain].reverse())).toEqual([1000, 360, 280, 200, 160, 120, 80, 80, 40, 40, 40, 40]);

    const me = await prisma.user.findUniqueOrThrow({ where: { id: 'BUYER' } });
    expect(me.rankCode).toBe('BRONZE');
    const m = await prisma.membership.findMany({ where: { userId: 'BUYER' } });
    expect(m).toHaveLength(1);
    expect(m[0]!.track).toBe('COURSE');

    const v = await http(app).get('/v1/admin/ledger/verify').set('authorization', `Bearer ${admin}`).expect(200);
    expect(v.body).toEqual([]);
  });

  it('second purchase pays on its own price only (legacy cumulative bug is gone)', async () => {
    const [top, sponsor] = await makeChain(2);
    await makeUser({ id: 'B', sponsorId: sponsor });
    const c1 = await makeCourse(4000);
    const c2 = await makeCourse(4000);
    await approve((await buy('B', [{ track: 'COURSE', courseId: c1.id }])).body.orders[0].id).expect(200);
    await approve((await buy('B', [{ track: 'COURSE', courseId: c2.id }])).body.orders[0].id).expect(200);
    expect(await balances([sponsor!, top!])).toEqual([2000, 720]);
  });

  it('approval is exactly-once under 20 concurrent clicks', async () => {
    const [top, sponsor] = await makeChain(2);
    await makeUser({ id: 'B', sponsorId: sponsor });
    const course = await makeCourse(4000);
    const id = (await buy('B', [{ track: 'COURSE', courseId: course.id }])).body.orders[0].id;
    const results = await Promise.all(Array.from({ length: 20 }, () => approve(id)));
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(19);
    expect(await balances([sponsor!, top!])).toEqual([1000, 360]);
    expect(await prisma.ledgerEntry.count()).toBe(2);
  });

  it('skips FREE, expired, disabled and wrong-track members without compressing', async () => {
    const ids = await makeChain(5, 'C', {
      4: { expired: ['COURSE'], active: ['PRODUCT'] }, // level 2: expired on courses
      3: { rank: 'FREE' }, // level 3: FREE
    });
    await prisma.user.update({ where: { id: 'C2' }, data: { status: 'DISABLED' } }); // level 4
    await makeUser({ id: 'B', sponsorId: 'C5' });
    const course = await makeCourse(10_000);
    await approve((await buy('B', [{ track: 'COURSE', courseId: course.id }])).body.orders[0].id).expect(200);
    // Buyer was FREE before this purchase → Bronze sponsor gets 25% (rank table).
    // C5 L1 25% ; C4 expired ; C3 FREE ; C2 disabled ; C1 L5 4% (no compression)
    expect(await balances(['C5', 'C4', 'C3', 'C2', 'C1'])).toEqual([2500, 0, 0, 0, 400]);
    expect(ids).toHaveLength(5);
  });

  it('level 1 uses the buyer rank before the purchase (Free buyer becoming Gold → Bronze sponsor gets 25%)', async () => {
    await makeUser({ id: 'S', rank: 'BRONZE', active: ['COURSE'] });
    await makeUser({ id: 'B', sponsorId: 'S' });
    const big = await makeCourse(30_000);
    await approve((await buy('B', [{ track: 'COURSE', courseId: big.id }])).body.orders[0].id).expect(200);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: 'B' } })).rankCode).toBe('GOLD');
    expect(await balances(['S'])).toEqual([7500]);
    // The next purchase uses Gold → 15%.
    const next = await makeCourse(10_000);
    await approve((await buy('B', [{ track: 'COURSE', courseId: next.id }])).body.orders[0].id).expect(200);
    expect(await balances(['S'])).toEqual([9000]);
  });

  it('eligibility is judged on the payment date, not the review date', async () => {
    await makeUser({ id: 'ES', rank: 'BRONZE', active: ['COURSE'] });
    await makeUser({ id: 'EB', sponsorId: 'ES' });
    const c = await makeCourse(10_000);
    const o = (await buy('EB', [{ track: 'COURSE', courseId: c.id }])).body.orders[0];
    // Paid 3 days ago; the sponsor's membership ended yesterday, before the review.
    await prisma.order.update({ where: { id: o.id }, data: { createdAt: new Date(Date.now() - 3 * 86_400_000) } });
    await prisma.membership.updateMany({ where: { userId: 'ES' }, data: { startsAt: new Date(Date.now() - 30 * 86_400_000), expiresAt: new Date(Date.now() - 86_400_000) } });
    await approve(o.id).expect(200);
    expect(await balances(['ES'])).toEqual([2500]);
  });

  it('products use the same % table and quantity', async () => {
    const [top, sponsor] = await makeChain(2);
    await makeUser({ id: 'B', sponsorId: sponsor });
    const p = await makeProduct(2000, { colors: ['red'], stock: 5 });
    const r = await buy('B', [{ track: 'PRODUCT', productId: p.id, quantity: 2, color: 'red' }], 201);
    expect(r.body.total).toBe(4000 + 1500);
    await approve(r.body.orders[0].id).expect(200);
    expect(await balances([sponsor!, top!])).toEqual([1000, 360]);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: p.id } })).stock).toBe(3);
  });

  it('rejects invalid carts', async () => {
    const [s] = await makeChain(1);
    await makeUser({ id: 'B', sponsorId: s });
    const c = await makeCourse(1000);
    const p = await makeProduct(1000, { colors: ['red'], stock: 1 });
    await buy('B', [{ track: 'COURSE', courseId: c.id }, { track: 'COURSE', courseId: c.id }], 400);
    await buy('B', [{ track: 'PRODUCT', productId: p.id, color: 'blue' }], 400);
    await buy('B', [{ track: 'PRODUCT', productId: p.id }], 400); // color required
    await buy('B', [{ track: 'PRODUCT', productId: p.id, color: 'red', quantity: 2 }], 409); // stock
    const ok = await buy('B', [{ track: 'COURSE', courseId: c.id }], 201);
    await buy('B', [{ track: 'COURSE', courseId: c.id }], 409); // pending
    await approve(ok.body.orders[0].id).expect(200);
    await buy('B', [{ track: 'COURSE', courseId: c.id }], 409); // owned
  });

  it('reject → no money moves; buyer notified; library gating', async () => {
    const [s] = await makeChain(1);
    await makeUser({ id: 'B', sponsorId: s });
    const c = await makeCourse(1000);
    const t = await userToken(app, 'B');
    const id = (await buy('B', [{ track: 'COURSE', courseId: c.id }])).body.orders[0].id;
    await http(app).get(`/v1/me/library/${c.id}`).set('authorization', `Bearer ${t}`).expect(404);
    await http(app).post(`/v1/admin/orders/${id}/reject`).set('authorization', `Bearer ${admin}`).send({ reason: 'receipt unreadable' }).expect(200);
    await approve(id).expect(409);
    expect(await prisma.ledgerEntry.count()).toBe(0);
    await drain(app);
    const n = await http(app).get('/v1/me/notifications').set('authorization', `Bearer ${t}`).expect(200);
    expect(n.body.items[0].message).toContain('receipt unreadable');
    // public course never exposes contentUrl
    const pub = await http(app).get(`/v1/courses/${c.id}`).expect(200);
    expect(pub.body.contentUrl).toBeUndefined();
  });

  it('preview shows exactly what approval will pay', async () => {
    await makeChain(3);
    await makeUser({ id: 'B', sponsorId: 'C3' });
    const c = await makeCourse(4000);
    const id = (await buy('B', [{ track: 'COURSE', courseId: c.id }])).body.orders[0].id;
    const p = await http(app).get(`/v1/admin/orders/${id}/preview`).set('authorization', `Bearer ${admin}`).expect(200);
    const a = await approve(id).expect(200);
    expect(p.body.totalCommissions).toBe(a.body.totalCommissions);
    expect(p.body.commissions.map((c: any) => c.amount)).toEqual([1000, 360, 280]);
  });

  it('preview explains every upline member, paid or skipped', async () => {
    await makeChain(4, 'C', { 1: { rank: 'FREE' }, 2: { active: ['PRODUCT'], expired: ['COURSE'] } });
    await makeUser({ id: 'B', sponsorId: 'C4' });
    const c = await makeCourse(4000);
    const id = (await buy('B', [{ track: 'COURSE', courseId: c.id }])).body.orders[0].id;
    const p = await http(app).get(`/v1/admin/orders/${id}/preview`).set('authorization', `Bearer ${admin}`).expect(200);
    expect(p.body.upline.map((m: any) => [m.userId, m.level, m.amount, m.reason])).toEqual([
      ['C4', 1, 1000, null],
      ['C3', 2, 360, null],
      ['C2', 3, 0, 'NOT_ACTIVE'],
      ['C1', 4, 0, 'FREE_RANK'],
    ]);
  });

  it('activation fee cannot be skipped by cancelling the order that carries it', async () => {
    const [top] = await makeChain(1);
    await makeUser({ id: 'F', sponsorId: top });
    const c1 = await makeCourse(20000);
    const c2 = await makeCourse(15000);
    const c3 = await makeCourse(5000);
    const o1 = (await buy('F', [{ track: 'COURSE', courseId: c1.id }])).body.orders[0];
    const o2 = (await buy('F', [{ track: 'COURSE', courseId: c2.id }])).body.orders[0];
    expect([o1.activationFee, o2.activationFee]).toEqual([3000, 0]);
    // Approving the fee-free order first is refused.
    await approve(o2.id).expect(409).expect((r) => expect(r.body.code).toBe('ACTIVATION_FEE_UNPAID'));
    // Cancelling the fee order does NOT move the fee onto another checkout (its receipt never covered it)…
    const t = await userToken(app, 'F');
    await http(app).post(`/v1/me/orders/${o1.id}/cancel`).set('authorization', `Bearer ${t}`).expect(204);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: o2.id } })).activationFee).toBe(0);
    await approve(o2.id).expect(409);
    // …but inside one checkout it does (one transfer paid the whole cart).
    await http(app).post(`/v1/admin/orders/${o2.id}/reject`).set('authorization', `Bearer ${admin}`).send({ reason: 'pay the fee' }).expect(200);
    const both = (await buy('F', [{ track: 'COURSE', courseId: c2.id }, { track: 'COURSE', courseId: c3.id }])).body.orders;
    expect(both.map((o: any) => o.activationFee)).toEqual([3000, 0]);
    await http(app).post(`/v1/me/orders/${both[0].id}/cancel`).set('authorization', `Bearer ${t}`).expect(204);
    const moved = await prisma.order.findUniqueOrThrow({ where: { id: both[1].id } });
    expect([moved.activationFee, moved.total]).toEqual([3000, 8000]);
    await approve(both[1].id).expect(200);
    const me = await http(app).get('/v1/me').set('authorization', `Bearer ${t}`).expect(200);
    expect(me.body.memberships.COURSE.active).toBe(true);
  });

  it('one receipt pays for one checkout (double-tap and reuse are refused)', async () => {
    await makeUser({ id: 'D' });
    await makeUser({ id: 'E' });
    const p = await makeProduct(2000);
    const send = async (userId: string) =>
      http(app).post('/v1/me/orders').set('authorization', `Bearer ${await userToken(app, userId)}`)
        .send({ items: [{ track: 'PRODUCT', productId: p.id }], receiptUrl: 'https://res.example.com/same.png', shippingAddress: 'Alger' });
    const [a, b] = await Promise.all([send('D'), send('D')]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    expect((await send('E')).body.code).toBe('RECEIPT_REUSED');
    expect(await prisma.order.count({ where: { userId: 'D' } })).toBe(1);
  });

  it('parallel approvals sharing an upline do not deadlock', async () => {
    const chain = await makeChain(6);
    const buyers = await Promise.all(Array.from({ length: 10 }, (_, i) => makeUser({ id: `PB${i}`, sponsorId: chain[chain.length - 1], active: ['COURSE'] })));
    const c = await makeCourse(5000);
    const orders = [] as string[];
    for (const b of buyers) orders.push((await buy(b.id, [{ track: 'COURSE', courseId: c.id }])).body.orders[0].id);
    const res = await Promise.all(orders.map((id) => approve(id)));
    expect(res.map((r) => `${r.status} ${r.body.code ?? ""}`)).toEqual(orders.map(() => "200 "));
    expect(await prisma.$queryRaw`SELECT 1 FROM "User" u LEFT JOIN "LedgerEntry" l ON l."userId" = u."id" GROUP BY u."id" HAVING u."balance" <> COALESCE(SUM(l."amount"), 0)`).toEqual([]);
  });

  it('renewal: fee-only order inside the 30-day window, appended to the current year', async () => {
    await makeUser({ id: 'RN', active: ['COURSE'] });
    const t = await userToken(app, 'RN');
    const q = (items: unknown[]) => http(app).post('/v1/me/orders/quote').set('authorization', `Bearer ${t}`).send({ items });
    await q([{ track: 'RENEWAL', membership: 'COURSE' }]).expect(400).expect((r) => expect(r.body.code).toBe('RENEWAL_TOO_EARLY'));
    await prisma.membership.updateMany({ where: { userId: 'RN' }, data: { expiresAt: new Date(Date.now() + 10 * 86_400_000) } });
    const quote = await q([{ track: 'RENEWAL', membership: 'COURSE' }]).expect(200);
    expect(quote.body.total).toBe(3000);
    const o = (await buy('RN', [{ track: 'RENEWAL', membership: 'COURSE' }])).body.orders[0];
    expect([o.courseId, o.activationFee, o.total]).toEqual([null, 3000, 3000]);
    await approve(o.id).expect(200);
    const me = await http(app).get('/v1/me').set('authorization', `Bearer ${t}`).expect(200);
    const days = (new Date(me.body.memberships.COURSE.expiresAt).getTime() - Date.now()) / 86_400_000;
    expect(Math.round(days)).toBe(375);
    expect(await prisma.ledgerEntry.count({ where: { orderId: o.id } })).toBe(0); // no commission on a fee
    const lib = await http(app).get('/v1/me/library').set('authorization', `Bearer ${t}`).expect(200);
    expect(lib.body.items).toEqual([]);
  });

  it('a hand-set rank is a floor: purchases still promote; back to automatic never demotes', async () => {
    const [top] = await makeChain(1);
    await makeUser({ id: 'MR', sponsorId: top, active: ['COURSE'] });
    await http(app).post('/v1/admin/users/MR/rank').set('authorization', `Bearer ${admin}`).send({ rankCode: 'SILVER' }).expect((r) => expect(r.status).toBeLessThan(300));
    const c = await makeCourse(30000);
    const o = (await buy('MR', [{ track: 'COURSE', courseId: c.id }])).body.orders[0];
    await approve(o.id).expect(200);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: 'MR' } })).rankCode).toBe('GOLD');
    await makeUser({ id: 'LG', rank: 'GOLD' });
    await http(app).post('/v1/admin/users/LG/rank').set('authorization', `Bearer ${admin}`).send({ rankCode: null }).expect((r) => expect(r.status).toBeLessThan(300));
    expect((await prisma.user.findUniqueOrThrow({ where: { id: 'LG' } })).rankCode).toBe('GOLD');
  });

  it('stock is checked per product across cart lines', async () => {
    await makeUser({ id: 'ST' });
    const p = await makeProduct(1000, { stock: 50 });
    const t = await userToken(app, 'ST');
    const r = await http(app).post('/v1/me/orders/quote').set('authorization', `Bearer ${t}`)
      .send({ items: [{ track: 'PRODUCT', productId: p.id, quantity: 30 }, { track: 'PRODUCT', productId: p.id, quantity: 30 }] }).expect(409);
    expect(r.body.code).toBe('OUT_OF_STOCK');
  });
});
