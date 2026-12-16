import { BadRequestException, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { env } from '../config/env';

export type UploadPurpose = 'receipt' | 'avatar' | 'product' | 'course';

const FOLDERS: Record<UploadPurpose, string> = {
  receipt: 'bt/receipts',
  avatar: 'bt/avatars',
  product: 'bt/products',
  course: 'bt/courses',
};

/**
 * Direct-to-Cloudinary signed uploads: the API never streams files.
 * The client asks for a signature, uploads to Cloudinary, then sends us the resulting URL,
 * which we verify belongs to our cloud and the right folder.
 */
@Injectable()
export class UploadsService {
  sign(purpose: UploadPurpose) {
    const e = env();
    if (!e.CLOUDINARY_CLOUD_NAME || !e.CLOUDINARY_API_KEY || !e.CLOUDINARY_API_SECRET) {
      throw new BadRequestException({ code: 'UPLOADS_DISABLED', message: 'Uploads are not configured' });
    }
    const timestamp = Math.floor(Date.now() / 1000);
    const params: Record<string, string | number> = {
      folder: FOLDERS[purpose],
      timestamp,
      allowed_formats: purpose === 'receipt' ? 'jpg,jpeg,png,webp,pdf' : 'jpg,jpeg,png,webp',
    };
    const toSign = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
    const signature = createHash('sha1').update(toSign + e.CLOUDINARY_API_SECRET).digest('hex');
    return {
      uploadUrl: `https://api.cloudinary.com/v1_1/${e.CLOUDINARY_CLOUD_NAME}/auto/upload`,
      apiKey: e.CLOUDINARY_API_KEY,
      signature,
      ...params,
      maxBytes: 10 * 1024 * 1024,
    };
  }

  /** Throws unless url is an https URL in our Cloudinary account and folder. Dev/test without Cloudinary: any https URL. */
  assertOwnedUrl(url: string, purpose: UploadPurpose) {
    let u: URL;
    try {
      u = new URL(url);
    } catch {
      throw new BadRequestException({ code: 'INVALID_UPLOAD', message: 'Invalid file URL' });
    }
    if (u.protocol !== 'https:') throw new BadRequestException({ code: 'INVALID_UPLOAD', message: 'Invalid file URL' });
    const cloud = env().CLOUDINARY_CLOUD_NAME;
    if (!cloud) return;
    const ok = u.hostname === 'res.cloudinary.com' && u.pathname.startsWith(`/${cloud}/`) && u.pathname.includes(`/${FOLDERS[purpose]}/`);
    if (!ok) throw new BadRequestException({ code: 'INVALID_UPLOAD', message: 'File must be uploaded through the app' });
  }
}
