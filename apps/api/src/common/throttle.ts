import { Throttle } from '@nestjs/throttler';

/** Per-route rate limit (requests per minute per IP). Disabled in tests. */
export const RateLimit = (perMinute: number) =>
  Throttle({ default: { limit: process.env.NODE_ENV === 'test' ? 1_000_000 : perMinute, ttl: 60_000 } });
