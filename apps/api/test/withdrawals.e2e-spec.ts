import { INestApplication } from '@nestjs/common';
import { adminToken, balances, bootApp, http, makeAdmin, makeUser, prisma, resetDb, userToken } from './helpers';

const BANK = { fullName: 'Ali Ben Ali', ripNumber: '00799999001234567890', ripKey: '12', address: 'Oran' };

describe('withdrawals (e2e)', () => {
  let app: INestApplication;
  let admin: string;
  let user: string;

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
    await makeUser({ id: 'W' });
    // give W 5000 DA through the ledger (admin adjustment), never by editing balance
    await http(app).post('/v1/admin/users/W/adjustments').set('authorization', `Bearer ${admin}`).send({ amount: 5000, reason: 'test credit' }).expect(201);
    user = await userToken(app, 'W');
  });

  const req = (amount: number) => http(app).post('/v1/me/withdrawals').set('authorization', `Bearer ${user}`).send({ ...BANK, amount });
  const act = (id: string, action: string, body?: object) =>
    http(app).post(`/v1/admin/withdrawals/${id}/${action}`).set('authorization', `Bearer ${admin}`).send(body ?? {});

  it('holds the amount immediately and masks bank details for the member', async () => {
    const r = await req(3000).expect(201);
    expect(r.body.ripNumberMasked).toBe('•••• 7890');
    expect(r.body.ripNumberEnc).toBeUndefined();
    expect(await balances(['W'])).toEqual([2000]);
    const list = await http(app).get('/v1/admin/withdrawals?status=PENDING').set('authorization', `Bearer ${admin}`).expect(200);
    expect(list.body.items[0].ripNumber).toBe(BANK.ripNumber);
    // stored encrypted
    const row = await prisma.withdrawal.findFirstOrThrow();
    expect(row.ripNumberEnc).not.toContain('0079');
  });

  it('refuses more than the balance, below minimum, and a second pending request', async () => {
    await req(6000).expect(400);
    await req(100).expect(400);
    await req(1000).expect(201);
    await req(1000).expect(409);
  });

  it('parallel requests can never overdraw', async () => {
    const rs = await Promise.all(Array.from({ length: 10 }, () => req(4000)));
    expect(rs.filter((r) => r.status === 201)).toHaveLength(1);
    expect(await balances(['W'])).toEqual([1000]);
  });

  it('approve → paid; invalid transitions are refused', async () => {
    const id = (await req(2000).expect(201)).body.id;
    await act(id, 'paid').expect(409); // must be approved first
    await act(id, 'approve').expect(201);
    await act(id, 'approve').expect(409);
    await act(id, 'paid').expect(201);
    await act(id, 'reject', { reason: 'too late' }).expect(409);
    expect(await balances(['W'])).toEqual([3000]);
    const s = await http(app).get('/v1/me/earnings').set('authorization', `Bearer ${user}`).expect(200);
    expect(s.body.withdrawn).toBe(2000);
  });

  it('reject releases the amount exactly once', async () => {
    const id = (await req(2000).expect(201)).body.id;
    const rs = await Promise.all([1, 2, 3, 4, 5].map(() => act(id, 'reject', { reason: 'bad RIP' })));
    expect(rs.filter((r) => r.status === 201)).toHaveLength(1);
    expect(await balances(['W'])).toEqual([5000]);
    const v = await http(app).get('/v1/admin/ledger/verify').set('authorization', `Bearer ${admin}`).expect(200);
    expect(v.body).toEqual([]);
  });

  it('exports approved withdrawals as CSV', async () => {
    const id = (await req(1500).expect(201)).body.id;
    await act(id, 'approve').expect(201);
    const csv = await http(app).get('/v1/admin/withdrawals/export.csv').set('authorization', `Bearer ${admin}`).expect(200);
    expect(csv.text).toContain(BANK.ripNumber);
    expect(csv.text.split('\n')).toHaveLength(2);
  });

  it('read-only admins see bank details masked; CSV cells cannot run formulas', async () => {
    await http(app).post('/v1/me/withdrawals').set('authorization', `Bearer ${user}`).send({ ...BANK, fullName: '=HYPERLINK("x")', amount: 1500 }).expect(201);
    const viewer = await adminToken(app, await makeAdmin('VIEWER', 'viewer1'));
    const list = await http(app).get('/v1/admin/withdrawals').set('authorization', `Bearer ${viewer}`).expect(200);
    expect(list.body.items[0].ripNumber).toBe('•••• 7890');
    expect(list.body.items[0].ripKey).toBe('••');
    const id = list.body.items[0].id;
    await act(id, 'approve').expect(201);
    const csv = await http(app).get('/v1/admin/withdrawals/export.csv').set('authorization', `Bearer ${admin}`).expect(200);
    expect(csv.text).toContain(`"'=HYPERLINK(""x"")"`);
  });

  it('rejecting an approved withdrawal needs confirmation that it was not paid', async () => {
    const id = (await req(1500).expect(201)).body.id;
    await act(id, 'approve').expect(201);
    await act(id, 'reject', { reason: 'bank refused' }).expect(409).expect((r) => expect(r.body.code).toBe('CONFIRM_NOT_PAID'));
    await act(id, 'reject', { reason: 'bank refused', confirmNotPaid: true }).expect(201);
    expect(await balances(['W'])).toEqual([5000]);
  });

  it('an adjustment sent twice with the same key is recorded once', async () => {
    const send = () => http(app).post('/v1/admin/users/W/adjustments').set('authorization', `Bearer ${admin}`).send({ amount: 700, reason: 'bonus', idempotencyKey: 'form-abc-123' });
    await send().expect(201);
    expect((await send()).body.code).toBe('ALREADY_APPLIED');
    expect(await balances(['W'])).toEqual([5700]);
  });
});
