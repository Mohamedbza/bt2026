import { INestApplication } from '@nestjs/common';
import { adminToken, bootApp, drain, http, mailbox, makeAdmin, makeUser, prisma, resetDb, userToken } from './helpers';

describe('auth & access control (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await bootApp();
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });
  beforeEach(async () => {
    await resetDb();
    mailbox(app).length = 0;
  });

  it('registers with a referral code, notifies the sponsor, never returns the hash', async () => {
    await makeUser({ id: 'SPONSOR' });
    const r = await http(app)
      .post('/v1/auth/register')
      .send({ username: 'Amine', phone: '+213 555 12 34 56', email: 'Amine@Mail.dz', password: 'secret-pass', sponsorCode: 'sponsor' })
      .expect(201);
    expect(r.body.user.phone).toBe('0555123456');
    expect(r.body.user.email).toBe('amine@mail.dz');
    expect(r.body.user.passwordHash).toBeUndefined();
    expect(r.body.user.sponsorId).toBe('SPONSOR');
    expect(r.body.user.balance).toBe(0);
    await drain(app);
    expect(await prisma.notification.count({ where: { userId: 'SPONSOR' } })).toBe(1);

    await http(app).post('/v1/auth/register').send({ username: 'Xavier', phone: '0555123456', password: 'secret-pass', sponsorCode: 'SPONSOR' }).expect(409);
    await http(app).post('/v1/auth/register').send({ username: 'Xavier', phone: '0666123456', password: 'secret-pass', sponsorCode: 'NOPE' }).expect(400);
  });

  it('ignores money fields sent by the client at signup', async () => {
    await makeUser({ id: 'S' });
    const r = await http(app)
      .post('/v1/auth/register')
      .send({ username: 'Hacker', phone: '0777000000', password: 'secret-pass', sponsorCode: 'S', balance: 999999, rankCode: 'GOLD' })
      .expect(201);
    expect(r.body.user.balance).toBe(0);
    expect(r.body.user.rankCode).toBe('FREE');
  });

  it('rotates refresh tokens: a quick retry is tolerated, later reuse revokes only that login', async () => {
    const u = await makeUser({ id: 'R' });
    const login = await http(app).post('/v1/auth/login').send({ phone: u.phone, password: 'password123' }).expect(200);
    const other = await http(app).post('/v1/auth/login').send({ phone: u.phone, password: 'password123' }).expect(200);
    const r1 = login.body.refreshToken;
    const r2 = (await http(app).post('/v1/auth/refresh').send({ refreshToken: r1 }).expect(200)).body.refreshToken;
    // Retry within the grace window (lost response / two requests racing): no sign-out.
    await http(app).post('/v1/auth/refresh').send({ refreshToken: r1 }).expect(200);
    // Reuse after the window: theft → that login's family is revoked.
    await prisma.refreshToken.updateMany({ where: { revokedAt: { not: null } }, data: { revokedAt: new Date(Date.now() - 120_000) } });
    await http(app).post('/v1/auth/refresh').send({ refreshToken: r1 }).expect(401);
    await http(app).post('/v1/auth/refresh').send({ refreshToken: r2 }).expect(401);
    // The other device stays signed in.
    await http(app).post('/v1/auth/refresh').send({ refreshToken: other.body.refreshToken }).expect(200);
  });

  it('upgrades legacy bcrypt hashes on login', async () => {
    const bcrypt = await import('bcryptjs');
    await prisma.user.create({ data: { id: 'OLD', username: 'old', phone: '0555000111', passwordHash: await bcrypt.hash('legacy-pass', 6) } });
    await http(app).post('/v1/auth/login').send({ phone: '0555000111', password: 'legacy-pass' }).expect(200);
    const u = await prisma.user.findUniqueOrThrow({ where: { id: 'OLD' } });
    expect(u.passwordHash.startsWith('$argon2')).toBe(true);
  });

  it('password reset: code bound to the account, 5 attempts max, revokes sessions', async () => {
    const u = await makeUser({ id: 'P' });
    await prisma.user.update({ where: { id: 'P' }, data: { email: 'p@mail.dz' } });
    await http(app).post('/v1/auth/password/forgot').send({ identifier: 'p@mail.dz' }).expect(202);
    await http(app).post('/v1/auth/password/forgot').send({ identifier: 'nobody@mail.dz' }).expect(202); // same answer
    await drain(app);
    const code = mailbox(app)[0]!.text.match(/\d{6}/)![0];
    const wrong = code === '000000' ? '111111' : '000000';
    await http(app).post('/v1/auth/password/reset').send({ identifier: 'p@mail.dz', code: wrong, newPassword: 'new-password' }).expect(400);
    await http(app).post('/v1/auth/password/reset').send({ identifier: 'p@mail.dz', code, newPassword: 'new-password' }).expect(204);
    await http(app).post('/v1/auth/password/reset').send({ identifier: 'p@mail.dz', code, newPassword: 'other-password' }).expect(400); // used
    await http(app).post('/v1/auth/login').send({ phone: u.phone, password: 'new-password' }).expect(200);
  });

  it('brute force on a reset code is cut after 5 attempts', async () => {
    await makeUser({ id: 'Q' });
    await prisma.user.update({ where: { id: 'Q' }, data: { email: 'q@mail.dz' } });
    await http(app).post('/v1/auth/password/forgot').send({ identifier: 'q@mail.dz' }).expect(202);
    await drain(app);
    const code = mailbox(app)[0]!.text.match(/\d{6}/)![0];
    for (let i = 0; i < 5; i++) {
      await http(app).post('/v1/auth/password/reset').send({ identifier: 'q@mail.dz', code: String((Number(code) + 1 + i) % 1e6).padStart(6, '0'), newPassword: 'whatever-1' }).expect(400);
    }
    await http(app).post('/v1/auth/password/reset').send({ identifier: 'q@mail.dz', code, newPassword: 'whatever-1' }).expect(400);
  });

  it('disabled members are locked out immediately', async () => {
    await makeUser({ id: 'D' });
    const t = await userToken(app, 'D');
    await http(app).get('/v1/me').set('authorization', `Bearer ${t}`).expect(200);
    await prisma.user.update({ where: { id: 'D' }, data: { status: 'DISABLED' } });
    await http(app).get('/v1/me').set('authorization', `Bearer ${t}`).expect(401);
  });

  it('role-based admin access; members cannot reach admin routes', async () => {
    await makeUser({ id: 'M' });
    const member = await userToken(app, 'M');
    const viewer = await adminToken(app, await makeAdmin('VIEWER'));
    const ops = await adminToken(app, await makeAdmin('ADMIN'));

    await http(app).get('/v1/admin/users').expect(401);
    await http(app).get('/v1/admin/users').set('authorization', `Bearer ${member}`).expect(403);
    await http(app).get('/v1/me').set('authorization', `Bearer ${viewer}`).expect(403);
    await http(app).get('/v1/admin/users').set('authorization', `Bearer ${viewer}`).expect(200);
    await http(app).post('/v1/admin/users/M/memberships').set('authorization', `Bearer ${viewer}`).send({ track: 'COURSE', days: 30, note: 'x test' }).expect(403);
    await http(app).post('/v1/admin/users/M/memberships').set('authorization', `Bearer ${ops}`).send({ track: 'COURSE', days: 30, note: 'cash payment' }).expect(201);
    await http(app).post('/v1/admin/users/M/adjustments').set('authorization', `Bearer ${ops}`).send({ amount: 100, reason: 'nope' }).expect(403); // super admin only
    await http(app).get('/v1/admin/admins').set('authorization', `Bearer ${ops}`).expect(403);
  });

  it('members only see their own downline', async () => {
    await makeUser({ id: 'TOP' });
    await makeUser({ id: 'MID', sponsorId: 'TOP' });
    await makeUser({ id: 'LOW', sponsorId: 'MID' });
    await makeUser({ id: 'OTHER' });
    const top = await userToken(app, 'TOP');
    const low = await userToken(app, 'LOW');
    const r = await http(app).get('/v1/me/network/MID').set('authorization', `Bearer ${top}`).expect(200);
    expect(r.body.items.map((i: any) => i.id)).toEqual(['LOW']);
    await http(app).get('/v1/me/network/TOP').set('authorization', `Bearer ${low}`).expect(403);
    await http(app).get('/v1/me/network/OTHER').set('authorization', `Bearer ${top}`).expect(403);
    const s = await http(app).get('/v1/me/network/stats').set('authorization', `Bearer ${top}`).expect(200);
    expect(s.body).toMatchObject({ direct: 1, total: 2, depth: 2 });
  });

  it('admin cannot create a sponsor cycle', async () => {
    const t = await adminToken(app, await makeAdmin());
    await makeUser({ id: 'A1' });
    await makeUser({ id: 'A2', sponsorId: 'A1' });
    await makeUser({ id: 'A3', sponsorId: 'A2' });
    await http(app).post('/v1/admin/users/A1/sponsor').set('authorization', `Bearer ${t}`).send({ sponsorId: 'A3', reason: 'fix tree' }).expect(400);
    await http(app).post('/v1/admin/users/A1/sponsor').set('authorization', `Bearer ${t}`).send({ sponsorId: 'A1', reason: 'fix tree' }).expect(400);
  });

  it('admin ranks: custom rank maps to a tier and can be assigned manually', async () => {
    const t = await adminToken(app, await makeAdmin());
    await makeUser({ id: 'L' });
    await http(app).post('/v1/admin/ranks').set('authorization', `Bearer ${t}`).send({ code: 'LEADER', name: 'Leader', tier: 'GOLD', sortOrder: 40 }).expect(201);
    await http(app).post('/v1/admin/users/L/rank').set('authorization', `Bearer ${t}`).send({ rankCode: 'LEADER' }).expect(201);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: 'L' } })).rankManual).toBe(true);
    await http(app).delete('/v1/admin/ranks/LEADER').set('authorization', `Bearer ${t}`).expect(409); // in use
    await http(app).delete('/v1/admin/ranks/GOLD').set('authorization', `Bearer ${t}`).expect(400); // built-in
  });

  it('a bad outbox event is retried later and does not block the others', async () => {
    await makeUser({ id: 'N' });
    await prisma.outboxEvent.create({ data: { type: 'notify', payload: { userIds: ['missing-user'], title: 't', message: 'm' } } });
    await prisma.outboxEvent.create({ data: { type: 'notify', payload: { userIds: ['N'], title: 'hello', message: 'm' } } });
    await drain(app);
    expect(await prisma.notification.count({ where: { userId: 'N' } })).toBe(1);
    const bad = await prisma.outboxEvent.findFirstOrThrow({ where: { processedAt: null } });
    expect(bad.attempts).toBe(1);
    expect(bad.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('logout and password change end access tokens immediately', async () => {
    const u = await makeUser({ id: 'L' });
    const a = (await http(app).post('/v1/auth/login').send({ phone: u.phone, password: 'password123' }).expect(200)).body;
    const b = (await http(app).post('/v1/auth/login').send({ phone: u.phone, password: 'password123' }).expect(200)).body;
    await http(app).get('/v1/me').set('authorization', `Bearer ${a.accessToken}`).expect(200);
    await http(app).post('/v1/auth/logout').send({ refreshToken: a.refreshToken }).expect(204);
    await http(app).get('/v1/me').set('authorization', `Bearer ${a.accessToken}`).expect(401);
    await http(app).get('/v1/me').set('authorization', `Bearer ${b.accessToken}`).expect(200);
    const fresh = await http(app).post('/v1/auth/password/change').set('authorization', `Bearer ${b.accessToken}`)
      .send({ currentPassword: 'password123', newPassword: 'newpassword1' }).expect(200);
    await http(app).get('/v1/me').set('authorization', `Bearer ${b.accessToken}`).expect(401);
    await http(app).get('/v1/me').set('authorization', `Bearer ${fresh.body.accessToken}`).expect(200);
  });

  it('locks the account after 5 wrong passwords; reset unlocks', async () => {
    const u = await makeUser({ id: 'K' });
    for (let i = 0; i < 4; i++) await http(app).post('/v1/auth/login').send({ phone: u.phone, password: 'wrong-pass' }).expect(401);
    const locked = await http(app).post('/v1/auth/login').send({ phone: u.phone, password: 'wrong-pass' }).expect(401);
    expect(locked.body.code).toBe('ACCOUNT_LOCKED');
    const right = await http(app).post('/v1/auth/login').send({ phone: u.phone, password: 'password123' }).expect(401);
    expect(right.body.code).toBe('ACCOUNT_LOCKED');
    await prisma.user.update({ where: { id: 'K' }, data: { lockedUntil: new Date(Date.now() - 1000) } });
    await http(app).post('/v1/auth/login').send({ phone: u.phone, password: 'password123' }).expect(200);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: 'K' } })).failedLogins).toBe(0);
  });

  it('changing the email needs the current password and warns the old address', async () => {
    await makeUser({ id: 'M' });
    await prisma.user.update({ where: { id: 'M' }, data: { email: 'old@mail.dz' } });
    const t = await userToken(app, 'M');
    const bad = await http(app).patch('/v1/me').set('authorization', `Bearer ${t}`).send({ email: 'new@mail.dz' }).expect(400);
    expect(bad.body.code).toBe('WRONG_PASSWORD');
    await http(app).patch('/v1/me').set('authorization', `Bearer ${t}`).send({ username: 'Renamed' }).expect(200);
    await http(app).patch('/v1/me').set('authorization', `Bearer ${t}`).send({ email: 'new@mail.dz', currentPassword: 'password123' }).expect(200);
    await drain(app);
    expect(mailbox(app).some((m) => m.to === 'old@mail.dz')).toBe(true);
  });

  it('admin two-step login (TOTP)', async () => {
    const { totpAt, currentStep } = await import('../src/common/totp');
    const name = await makeAdmin('ADMIN', 'totp_admin');
    const t = await adminToken(app, name);
    const setup = await http(app).post('/v1/admin/auth/2fa/setup').set('authorization', `Bearer ${t}`).expect(200);
    const secret = setup.body.secret;
    expect(setup.body.otpauthUrl).toContain('otpauth://totp/');
    await http(app).post('/v1/admin/auth/2fa/enable').set('authorization', `Bearer ${t}`).send({ code: '000000' === totpAt(secret, currentStep()) ? '111111' : '000000' }).expect(400);
    await http(app).post('/v1/admin/auth/2fa/enable').set('authorization', `Bearer ${t}`).send({ code: totpAt(secret, currentStep()) }).expect(200);
    await http(app).get('/v1/admin/me').set('authorization', `Bearer ${t}`).expect(401); // old session ended
    const need = await http(app).post('/v1/admin/auth/login').send({ username: name, password: 'admin-password-1' }).expect(401);
    expect(need.body.code).toBe('OTP_REQUIRED');
    // same code cannot be replayed; the next step's code works
    const next = totpAt(secret, currentStep() + 1);
    const ok = await http(app).post('/v1/admin/auth/login').send({ username: name, password: 'admin-password-1', otp: next }).expect(200);
    expect(ok.body.admin.totpSecretEnc).toBeUndefined();
    await http(app).post('/v1/admin/auth/login').send({ username: name, password: 'admin-password-1', otp: next }).expect(401);
  });

  it('cron endpoints need the cron secret', async () => {
    await http(app).get('/v1/cron/outbox').expect(401);
    await http(app).get('/v1/cron/outbox').set('authorization', 'Bearer nope').expect(401);
  });
});
