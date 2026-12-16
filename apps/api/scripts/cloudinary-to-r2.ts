/**
 * Copy avatars and payment receipts still hosted on Cloudinary into R2 and repoint the rows.
 *
 *   DATABASE_URL=... pnpm r2:cloudinary
 *
 * Avatars -> public bucket avatars/legacy/<userId>.<ext>; receipts -> private bucket receipts/legacy/<hash>.<ext>
 * (one object per distinct URL: a cart checkout shares one receipt). Rows already on R2 are skipped, so it can be re-run.
 */
import 'dotenv/config';
import { createHash } from 'node:crypto';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { PrismaClient } from '@prisma/client';

const need = (k: string): string => process.env[k] ?? (console.error(`missing ${k}`), process.exit(1));
const account = need('R2_ACCOUNT_ID');
const endpoint = `https://${account}.r2.cloudflarestorage.com`;
const s3 = new S3Client({
  region: 'auto',
  endpoint,
  credentials: { accessKeyId: need('R2_ACCESS_KEY_ID'), secretAccessKey: need('R2_SECRET_ACCESS_KEY') },
});
const publicBucket = need('R2_PUBLIC_BUCKET');
const privateBucket = need('R2_PRIVATE_BUCKET');
const publicBase = need('R2_PUBLIC_BASE_URL').replace(/\/+$/, '');
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'application/pdf': 'pdf' };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchFile(url: string) {
  for (let attempt = 1; ; attempt++) {
    try {
      // Ask for jpeg/png so f_auto transformations don't hand back avif.
      const r = await fetch(url, { headers: { Accept: 'image/jpeg,image/png,image/*;q=0.8,application/pdf,*/*;q=0.5' } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const type = (r.headers.get('content-type') ?? '').split(';')[0]!.trim();
      if (!EXT[type]) throw new Error(`unexpected type ${type || '?'}`);
      return { body: Buffer.from(await r.arrayBuffer()), type };
    } catch (e) {
      if (attempt >= 3 || /HTTP 404/.test(String(e))) throw e;
      await sleep(2000 * attempt);
    }
  }
}

async function put(bucket: string, key: string, f: { body: Buffer; type: string }, cache?: string) {
  await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: f.body, ContentType: f.type, CacheControl: cache }));
}

async function main() {
  const prisma = new PrismaClient();
  const failed: string[] = [];

  const users = await prisma.user.findMany({ where: { avatarUrl: { contains: 'res.cloudinary.com' } }, select: { id: true, avatarUrl: true } });
  let avatars = 0;
  for (const u of users) {
    try {
      const f = await fetchFile(u.avatarUrl!);
      const key = `avatars/legacy/${u.id}.${EXT[f.type]}`;
      await put(publicBucket, key, f, 'public, max-age=31536000, immutable');
      await prisma.user.update({ where: { id: u.id }, data: { avatarUrl: `${publicBase}/${key}` } });
      avatars++;
    } catch (e) {
      failed.push(`avatar ${u.id}: ${(e as Error).message}`);
    }
    await sleep(150);
  }

  const orders = await prisma.order.findMany({ where: { receiptUrl: { contains: 'res.cloudinary.com' } }, select: { id: true, receiptUrl: true } });
  const byUrl = new Map<string, string[]>();
  for (const o of orders) byUrl.set(o.receiptUrl, [...(byUrl.get(o.receiptUrl) ?? []), o.id]);
  let receipts = 0;
  for (const [url, ids] of byUrl) {
    try {
      const f = await fetchFile(url);
      const key = `receipts/legacy/${createHash('sha256').update(url).digest('hex').slice(0, 24)}.${EXT[f.type]}`;
      await put(privateBucket, key, f);
      await prisma.order.updateMany({ where: { id: { in: ids } }, data: { receiptUrl: `${endpoint}/${privateBucket}/${key}` } });
      receipts++;
    } catch (e) {
      failed.push(`receipt for ${ids.join(',')}: ${(e as Error).message}`);
    }
    await sleep(150);
  }

  console.log(`avatars copied ${avatars}/${users.length}; receipts copied ${receipts}/${byUrl.size} distinct files (${orders.length} orders)`);
  failed.forEach((f) => console.log('  FAIL', f));
  await prisma.$disconnect();
}
void main();
