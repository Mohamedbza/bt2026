import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().url(),
  JWT_ACCESS_SECRET: z.string().min(16),
  JWT_ACCESS_TTL: z.string().default('15m'),
  REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(30),
  /** 32-byte key, base64. Encrypts bank details (RIP) at rest. */
  DATA_ENCRYPTION_KEY: z.string().refine((s) => Buffer.from(s, 'base64').length === 32, 'must be 32 bytes base64'),
  CORS_ORIGINS: z.string().default(''),
  MIN_WITHDRAWAL: z.coerce.number().int().positive().default(1000),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  MAIL_FROM: z.string().default('Business Titans <no-reply@businesstitans.pro>'),
  /** Cloudflare R2. Without these, uploads are disabled (dev/tests accept any https URL). */
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_PUBLIC_BUCKET: z.string().default('bt-media'),
  R2_PRIVATE_BUCKET: z.string().default('bt-private'),
  /** Public base URL of the public bucket (r2.dev URL or custom domain), no trailing slash. */
  R2_PUBLIC_BASE_URL: z.string().url().optional(),
  EXPO_ACCESS_TOKEN: z.string().optional(),
  OUTBOX_INTERVAL_MS: z.coerce.number().int().positive().default(3000),
  /** Set by Vercel. Serverless mode: no timers; outbox drained after each write request + by cron. */
  VERCEL: z.string().optional(),
  /** Vercel Cron sends "Authorization: Bearer <CRON_SECRET>". */
  CRON_SECRET: z.string().optional(),
});

export type Env = z.infer<typeof schema> & { SERVERLESS: boolean };

let cached: Env | null = null;
export function env(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error('Invalid environment:\n' + parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n'));
  }
  const e = parsed.data;
  if (e.NODE_ENV === 'production') {
    // Without R2, upload checks fall back to "any https URL" (dev only); without real secrets, tokens are forgeable.
    const missing = (['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_PUBLIC_BASE_URL'] as const).filter((k) => !e[k]);
    if (missing.length) throw new Error(`Production needs uploads configured: ${missing.join(', ')}`);
    if (e.VERCEL && (!e.CRON_SECRET || e.CRON_SECRET.length < 16)) throw new Error('CRON_SECRET (16+ chars) is required on Vercel');
    for (const k of ['JWT_ACCESS_SECRET'] as const) {
      const v = (e as Record<string, unknown>)[k];
      if (typeof v === 'string' && v.length < 32) throw new Error(`${k} must be at least 32 random characters in production`);
    }
  }
  cached = { ...e, SERVERLESS: !!e.VERCEL };
  return cached;
}
/** For tests. */
export const resetEnvCache = () => {
  cached = null;
};
