import type { ThrottlerStorage } from '@nestjs/throttler';
import type { ThrottlerStorageRecord } from '@nestjs/throttler/dist/throttler-storage-record.interface';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Rate-limit counters in Postgres (fixed window), so limits hold across serverless instances
 * and cold starts. One upsert per request.
 */
export class PgThrottlerStorage implements ThrottlerStorage {
  constructor(private readonly prisma: PrismaService) {}

  async increment(key: string, ttl: number, limit: number, blockDuration: number, throttlerName: string): Promise<ThrottlerStorageRecord> {
    const k = `${throttlerName}:${key}`;
    const [r] = await this.prisma.$queryRaw<{ hits: number; expiresAt: Date; blockedUntil: Date | null }[]>`
      INSERT INTO "RateLimit" ("key", "hits", "expiresAt")
      VALUES (${k}, 1, now() + ${ttl} * interval '1 millisecond')
      ON CONFLICT ("key") DO UPDATE SET
        "hits" = CASE WHEN "RateLimit"."expiresAt" <= now() THEN 1 ELSE "RateLimit"."hits" + 1 END,
        "expiresAt" = CASE WHEN "RateLimit"."expiresAt" <= now() THEN EXCLUDED."expiresAt" ELSE "RateLimit"."expiresAt" END,
        "blockedUntil" = CASE
          WHEN "RateLimit"."blockedUntil" > now() THEN "RateLimit"."blockedUntil"
          WHEN "RateLimit"."expiresAt" > now() AND "RateLimit"."hits" + 1 > ${limit} THEN now() + ${blockDuration} * interval '1 millisecond'
          ELSE NULL END
      RETURNING "hits", "expiresAt", "blockedUntil"`;
    const now = Date.now();
    const blocked = !!r!.blockedUntil && r!.blockedUntil.getTime() > now;
    return {
      totalHits: r!.hits,
      timeToExpire: Math.max(0, Math.ceil((r!.expiresAt.getTime() - now) / 1000)),
      isBlocked: blocked,
      timeToBlockExpire: blocked ? Math.ceil((r!.blockedUntil!.getTime() - now) / 1000) : 0,
    };
  }
}

/**
 * The caller's IP. On Vercel the edge sets x-real-ip (clients cannot forge it); elsewhere the
 * socket address is used, since X-Forwarded-For is client-controlled without a trusted proxy.
 */
export function clientIp(req: { ip?: string; headers: Record<string, string | string[] | undefined> }): string {
  if (process.env.VERCEL) {
    const h = req.headers['x-real-ip'] ?? req.headers['x-vercel-forwarded-for'];
    const v = Array.isArray(h) ? h[0] : h;
    if (v) return v.split(',')[0]!.trim();
  }
  return req.ip ?? 'unknown';
}
