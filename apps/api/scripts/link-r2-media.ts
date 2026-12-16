/**
 * Point products and courses at the files copied to R2 (after migrate-from-mongo + upload-to-r2).
 *
 *   DATABASE_URL=... pnpm r2:link
 *
 * - Product.images: every image under bt-media/products/<code>/ (folder matched case-insensitively,
 *   natural sort like the old get_product_images.php). Products whose images are already set are left alone.
 * - Course.imageUrl: https://businesstitans.pro/<path> -> <R2_PUBLIC_BASE_URL>/<path> when that object exists.
 * Course videos are not moved: a course's contentUrl stays the link the buyer receives once the order is approved.
 * Safe to re-run.
 */
import 'dotenv/config';
import { S3Client, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { PrismaClient } from '@prisma/client';

const need = (k: string): string => process.env[k] ?? (console.error(`missing ${k}`), process.exit(1));
const s3 = new S3Client({
  region: 'auto',
  endpoint: `https://${need('R2_ACCOUNT_ID')}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: need('R2_ACCESS_KEY_ID'), secretAccessKey: need('R2_SECRET_ACCESS_KEY') },
});
const bucket = need('R2_PUBLIC_BUCKET');
const base = need('R2_PUBLIC_BASE_URL').replace(/\/+$/, '');
const LEGACY = 'https://businesstitans.pro/';
const IMG = /\.(jpe?g|png|webp)$/i;

async function listAll(prefix: string, b = bucket) {
  const keys: string[] = [];
  let token: string | undefined;
  do {
    const r = await s3.send(new ListObjectsV2Command({ Bucket: b, Prefix: prefix, ContinuationToken: token }));
    keys.push(...(r.Contents ?? []).map((o) => o.Key!));
    token = r.IsTruncated ? r.NextContinuationToken : undefined;
  } while (token);
  return keys;
}

const url = (key: string) => `${base}/${key.split('/').map(encodeURIComponent).join('/')}`;
const natural = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

async function main() {
  const prisma = new PrismaClient();
  const all = await listAll('');
  const keySet = new Set(all);

  const byFolder = new Map<string, string[]>();
  for (const k of all) {
    const m = /^products\/([^/]+)\/([^/]+)$/.exec(k);
    if (!m || !IMG.test(m[2]!)) continue;
    const f = m[1]!.toLowerCase();
    byFolder.set(f, [...(byFolder.get(f) ?? []), k]);
  }

  let linked = 0, already = 0;
  const products = await prisma.product.findMany({ select: { id: true, code: true, images: true } });
  for (const p of products) {
    if (p.images.length) { already++; continue; }
    const keys = byFolder.get(p.code.toLowerCase());
    if (!keys?.length) continue;
    keys.sort((a, b) => natural.compare(a.split('/').pop()!, b.split('/').pop()!));
    await prisma.product.update({ where: { id: p.id }, data: { images: keys.map(url) } });
    linked++;
  }
  const codes = new Set(products.map((p) => p.code.toLowerCase()));
  const orphanFolders = [...byFolder.keys()].filter((f) => !codes.has(f));

  let courses = 0;
  const missing: string[] = [];
  for (const c of await prisma.course.findMany({ select: { id: true, title: true, imageUrl: true } })) {
    if (!c.imageUrl.startsWith(LEGACY)) continue;
    const key = decodeURIComponent(c.imageUrl.slice(LEGACY.length));
    if (keySet.has(key)) {
      await prisma.course.update({ where: { id: c.id }, data: { imageUrl: url(key) } });
      courses++;
    } else missing.push(`${c.title}: ${key}`);
  }

  console.log(`products linked ${linked}, already had images ${already}, without a folder ${products.length - linked - already}`);
  console.log(`image folders with no matching product: ${orphanFolders.length}${orphanFolders.length ? ` (${orphanFolders.slice(0, 15).join(', ')}${orphanFolders.length > 15 ? ', …' : ''})` : ''}`);
  console.log(`course covers moved ${courses}${missing.length ? `, not found in R2: ${missing.join('; ')}` : ''}`);
  await prisma.$disconnect();
}
void main();
