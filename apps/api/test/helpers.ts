import { INestApplication } from '@nestjs/common';
import { PrismaClient, Track } from '@prisma/client';
import request from 'supertest';
import { createApp } from '../src/main';
import { hashPassword } from '../src/common/password';
import { OutboxService } from '../src/outbox/outbox.service';
import { MailerService } from '../src/notifications/mailer.service';

export const prisma = new PrismaClient();

export async function bootApp() {
  const app = await createApp();
  await app.init();
  return app;
}

/** Wipe everything except seeded ranks. */
export async function resetDb() {
  await prisma.$executeRawUnsafe(`
    TRUNCATE "AuditLog","OutboxEvent","Notification","DeviceToken","PasswordResetCode","RefreshToken",
      "LedgerEntry","Withdrawal","Order","Membership","Product","Course","User","Admin" CASCADE`);
  await prisma.rankDefinition.deleteMany({ where: { builtIn: false } });
}

export const http = (app: INestApplication) => request(app.getHttpServer());
export const drain = (app: INestApplication) => app.get(OutboxService).drain();
export const mailbox = (app: INestApplication) => app.get(MailerService).sent;

let phoneSeq = 10_000_000;
export const nextPhone = () => `05${String(phoneSeq++).padStart(8, '0')}`;

const DAY = 86_400_000;

/** Insert a member directly (fast), optionally active on tracks with a given rank. */
export async function makeUser(opts: { id: string; sponsorId?: string | null; rank?: 'FREE' | 'BRONZE' | 'SILVER' | 'GOLD'; active?: Track[]; expired?: Track[]; password?: string }) {
  const u = await prisma.user.create({
    data: {
      id: opts.id,
      username: `user ${opts.id}`,
      phone: nextPhone(),
      passwordHash: await hashPassword(opts.password ?? 'password123'),
      sponsorId: opts.sponsorId ?? null,
      rankCode: opts.rank ?? 'FREE',
    },
  });
  const now = Date.now();
  for (const t of opts.active ?? []) {
    await prisma.membership.create({ data: { userId: u.id, track: t, startsAt: new Date(now - DAY), expiresAt: new Date(now + 300 * DAY), source: 'ADMIN' } });
  }
  for (const t of opts.expired ?? []) {
    await prisma.membership.create({ data: { userId: u.id, track: t, startsAt: new Date(now - 400 * DAY), expiresAt: new Date(now - 35 * DAY), source: 'ADMIN' } });
  }
  return u;
}

/** Chain U1 (top) ← U2 ← ... ← Un, everyone active BRONZE. Returns ids top→bottom. */
export async function makeChain(n: number, prefix = 'C', overrides: Record<number, Partial<Parameters<typeof makeUser>[0]>> = {}) {
  const ids: string[] = [];
  let sponsor: string | null = null;
  for (let i = 1; i <= n; i++) {
    const id = `${prefix}${i}`;
    await makeUser({ id, sponsorId: sponsor, rank: 'BRONZE', active: ['COURSE', 'PRODUCT'], ...(overrides[i] ?? {}) });
    ids.push(id);
    sponsor = id;
  }
  return ids;
}

export async function makeAdmin(role: 'SUPER_ADMIN' | 'ADMIN' | 'VIEWER' = 'SUPER_ADMIN', username = `admin_${role.toLowerCase()}`) {
  await prisma.admin.create({ data: { username, email: `${username}@test.dz`, role, passwordHash: await hashPassword('admin-password-1') } });
  return username;
}

export async function adminToken(app: INestApplication, username: string) {
  const r = await http(app).post('/v1/admin/auth/login').send({ username, password: 'admin-password-1' }).expect(200);
  return r.body.accessToken as string;
}

export async function userToken(app: INestApplication, userId: string, password = 'password123') {
  const u = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const r = await http(app).post('/v1/auth/login').send({ phone: u.phone, password }).expect(200);
  return r.body.accessToken as string;
}

export const makeCourse = (price: number, title = 'Course') =>
  prisma.course.create({ data: { title, description: 'd', author: 'a', price, imageUrl: 'https://img/x.png', contentUrl: 'https://videos/list.json' } });

export const makeProduct = (price: number, extra: Partial<{ colors: string[]; sizes: string[]; stock: number | null }> = {}) =>
  prisma.product.create({ data: { code: `p${Math.floor(Math.random() * 1e9)}`, title: 'Product', description: 'd', category: 'sports', price, images: [], colors: [], sizes: [], shoeSizes: [], ...extra } });

export const RECEIPT = 'https://res.example.com/receipt.png';

export async function balances(ids: string[]) {
  const rows = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, balance: true } });
  return ids.map((id) => rows.find((r) => r.id === id)!.balance);
}
