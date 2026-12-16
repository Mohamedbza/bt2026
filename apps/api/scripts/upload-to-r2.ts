/**
 * Upload a local folder to an R2 bucket, keeping relative paths as object keys.
 *
 *   pnpm tsx scripts/upload-to-r2.ts <localDir> <public|private> [keyPrefix] [--only=ext,ext] [--skip=ext,ext]
 *
 * Idempotent: an object that already exists with the same size is skipped, so the script can be re-run
 * after an interruption. Big files go up as multipart uploads.
 */
import 'dotenv/config';
import { readdirSync, statSync, createReadStream } from 'node:fs';
import { join, relative, extname, sep } from 'node:path';
import { S3Client, HeadObjectCommand } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';

const [dir, which, prefixArg = ''] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const flag = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1]?.split(',').map((s) => s.toLowerCase());
const only = flag('only');
const skip = flag('skip');
if (!dir || !['public', 'private'].includes(which ?? '')) {
  console.error('usage: upload-to-r2.ts <localDir> <public|private> [keyPrefix] [--only=mp4] [--skip=mp4]');
  process.exit(1);
}
const need = (k: string) => process.env[k] ?? (console.error(`missing ${k} in .env`), process.exit(1));
const bucket = which === 'public' ? need('R2_PUBLIC_BUCKET') : need('R2_PRIVATE_BUCKET');
const s3 = new S3Client({
  region: 'auto',
  endpoint: `https://${need('R2_ACCOUNT_ID')}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: need('R2_ACCESS_KEY_ID'), secretAccessKey: need('R2_SECRET_ACCESS_KEY') },
});

const TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif',
  '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.mp4': 'video/mp4', '.json': 'application/json',
};
const IGNORE = new Set(['.php', '.ds_store', '.db', '.htaccess', '']);

function walk(d: string): string[] {
  return readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const files = walk(dir).filter((f) => {
  const ext = extname(f).toLowerCase();
  if (IGNORE.has(ext) || f.toLowerCase().endsWith('thumbs.db')) return false;
  if (only && !only.includes(ext.slice(1))) return false;
  if (skip && skip.includes(ext.slice(1))) return false;
  return true;
});

async function exists(key: string, size: number) {
  try {
    const h = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return h.ContentLength === size;
  } catch {
    return false;
  }
}

let done = 0, skipped = 0, bytes = 0;
const failed: string[] = [];
const prefix = prefixArg.replace(/^\/+|\/+$/g, '');
const queue = [...files];
const total = files.reduce((s, f) => s + statSync(f).size, 0);
console.log(`${files.length} files, ${(total / 1e6).toFixed(1)} MB -> ${bucket}/${prefix}`);

async function worker() {
  for (let f = queue.shift(); f; f = queue.shift()) {
    const rel = relative(dir, f).split(sep).join('/');
    const key = prefix ? `${prefix}/${rel}` : rel;
    const size = statSync(f).size;
    try {
      if (await exists(key, size)) { skipped++; continue; }
      await new Upload({
        client: s3,
        params: {
          Bucket: bucket, Key: key, Body: createReadStream(f),
          ContentType: TYPES[extname(f).toLowerCase()] ?? 'application/octet-stream',
          CacheControl: which === 'public' ? 'public, max-age=31536000, immutable' : undefined,
        },
        partSize: 32 * 1024 * 1024,
        queueSize: 4,
      }).done();
      done++; bytes += size;
      if (done % 50 === 0 || size > 50e6) console.log(`  ${done + skipped}/${files.length} ${key}`);
    } catch (e) {
      failed.push(`${key}: ${(e as Error).message}`);
    }
  }
}

async function main() {
  const big = files.some((f) => statSync(f).size > 100e6);
  await Promise.all(Array.from({ length: big ? 2 : 8 }, worker));
  console.log(`uploaded ${done} (${(bytes / 1e6).toFixed(1)} MB), already there ${skipped}, failed ${failed.length}`);
  failed.forEach((f) => console.log('  FAIL', f));
  process.exit(failed.length ? 1 : 0);
}
void main();
