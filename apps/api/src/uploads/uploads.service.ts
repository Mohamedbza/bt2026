import { BadRequestException, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../config/env';

export type UploadPurpose = 'receipt' | 'avatar' | 'product' | 'course';

const FOLDERS: Record<UploadPurpose, string> = {
  receipt: 'receipts',
  avatar: 'avatars',
  product: 'products',
  course: 'courses',
};
const IMAGE_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const RECEIPT_TYPES: Record<string, string> = { ...IMAGE_TYPES, 'application/pdf': 'pdf' };
const MAX_BYTES = 10 * 1024 * 1024;
const VIDEO = /\.(mp4|mov|mkv|webm)$/i;

/**
 * Files live in Cloudflare R2:
 *  - public bucket (R2_PUBLIC_BUCKET, served from R2_PUBLIC_BASE_URL): product/course images, avatars
 *  - private bucket (R2_PRIVATE_BUCKET): payment receipts, course videos. Stored as their S3 URL
 *    (https://<account>.r2.cloudflarestorage.com/<bucket>/<key>), which is not readable without a signature;
 *    the API hands out short-lived signed GET URLs to the people allowed to see them.
 * Uploads go straight from the client to R2 with a presigned PUT; the API never streams files.
 */
@Injectable()
export class UploadsService {
  private client: S3Client | null = null;

  private cfg() {
    const e = env();
    if (!e.R2_ACCOUNT_ID || !e.R2_ACCESS_KEY_ID || !e.R2_SECRET_ACCESS_KEY || !e.R2_PUBLIC_BASE_URL) return null;
    return {
      endpoint: `https://${e.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      publicBucket: e.R2_PUBLIC_BUCKET,
      privateBucket: e.R2_PRIVATE_BUCKET,
      publicBase: e.R2_PUBLIC_BASE_URL.replace(/\/+$/, ''),
      accessKeyId: e.R2_ACCESS_KEY_ID,
      secretAccessKey: e.R2_SECRET_ACCESS_KEY,
    };
  }

  private s3() {
    const c = this.cfg();
    if (!c) throw new BadRequestException({ code: 'UPLOADS_DISABLED', message: 'Uploads are not configured' });
    this.client ??= new S3Client({
      region: 'auto',
      endpoint: c.endpoint,
      credentials: { accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey },
    });
    return { s3: this.client, c };
  }

  /**
   * Presigned PUT. Member uploads go under a folder named after the member (ownerId), so a
   * checkout or profile can only use files that member uploaded.
   */
  async sign(purpose: UploadPurpose, contentType: string, size: number, ownerId?: string) {
    const { s3, c } = this.s3();
    const types = purpose === 'receipt' ? RECEIPT_TYPES : IMAGE_TYPES;
    const ext = types[contentType];
    if (!ext) throw new BadRequestException({ code: 'INVALID_FILE_TYPE', message: 'Unsupported file type' });
    if (size <= 0 || size > MAX_BYTES) throw new BadRequestException({ code: 'FILE_TOO_LARGE', message: 'File too large (max 10 MB)' });
    const isPrivate = purpose === 'receipt';
    const bucket = isPrivate ? c.privateBucket : c.publicBucket;
    const d = new Date();
    const key = `${FOLDERS[purpose]}/${ownerId ? `${ownerId}/` : ''}${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${randomUUID()}.${ext}`;
    const uploadUrl = await getSignedUrl(
      s3,
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        ContentType: contentType,
        ContentLength: size,
        CacheControl: isPrivate ? undefined : 'public, max-age=31536000, immutable',
      }),
      { expiresIn: 600 },
    );
    return {
      method: 'PUT' as const,
      uploadUrl,
      headers: { 'Content-Type': contentType, ...(isPrivate ? {} : { 'Cache-Control': 'public, max-age=31536000, immutable' }) },
      url: isPrivate ? `${c.endpoint}/${bucket}/${key}` : `${c.publicBase}/${key}`,
      maxBytes: MAX_BYTES,
    };
  }

  /**
   * Throws unless url points at our bucket and folder for this purpose (and, with ownerId, that
   * member's own folder). Without R2 configured (dev/tests): any https URL.
   */
  assertOwnedUrl(url: string, purpose: UploadPurpose, ownerId?: string) {
    let u: URL;
    try {
      u = new URL(url);
    } catch {
      throw new BadRequestException({ code: 'INVALID_UPLOAD', message: 'Invalid file URL' });
    }
    if (u.protocol !== 'https:') throw new BadRequestException({ code: 'INVALID_UPLOAD', message: 'Invalid file URL' });
    const c = this.cfg();
    if (!c) return;
    const base = purpose === 'receipt' ? `${c.endpoint}/${c.privateBucket}` : c.publicBase;
    const folder = `${base}/${FOLDERS[purpose]}/${ownerId ? `${ownerId}/` : ''}`;
    if (!url.startsWith(folder) || url.includes('..')) {
      throw new BadRequestException({ code: 'INVALID_UPLOAD', message: 'File must be uploaded through the app' });
    }
  }

  /** Private-bucket key for a stored URL, or null when the URL is public / not ours. */
  private privateKey(url: string | null | undefined) {
    const c = this.cfg();
    const prefix = c ? `${c.endpoint}/${c.privateBucket}/` : null;
    return prefix && url?.startsWith(prefix) ? decodeURIComponent(url.slice(prefix.length)) : null;
  }

  /** URL a browser can open: a signed GET for private files (default 1 h), unchanged otherwise. */
  async viewUrl(url: string, expiresIn = 3600) {
    const key = this.privateKey(url);
    if (!key) return url;
    const { s3, c } = this.s3();
    return getSignedUrl(s3, new GetObjectCommand({ Bucket: c.privateBucket, Key: key }), { expiresIn });
  }

  /**
   * Course content stored as a private-bucket folder URL (…/bt-private/courses/<course>/): list its videos,
   * name-sorted like the old list.php, each with a signed URL valid for `expiresIn` seconds.
   * Returns null when contentUrl is not an R2 folder (legacy external link).
   */
  async courseVideos(contentUrl: string, expiresIn = 6 * 3600) {
    const prefix = this.privateKey(contentUrl);
    if (prefix === null || !prefix.endsWith('/')) return null;
    const { s3, c } = this.s3();
    const keys: string[] = [];
    let token: string | undefined;
    do {
      const r = await s3.send(new ListObjectsV2Command({ Bucket: c.privateBucket, Prefix: prefix, ContinuationToken: token }));
      keys.push(...(r.Contents ?? []).map((o) => o.Key!).filter((k) => VIDEO.test(k)));
      token = r.IsTruncated ? r.NextContinuationToken : undefined;
    } while (token);
    keys.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    return Promise.all(
      keys.map(async (k) => ({
        name: k.slice(prefix.length),
        url: await getSignedUrl(s3, new GetObjectCommand({ Bucket: c.privateBucket, Key: k }), { expiresIn }),
      })),
    );
  }
}
