import type { CommissionTier } from './ranks';
import type { DA } from './money';

export type Track = 'COURSE' | 'PRODUCT';

/** Activation fee added to the first purchase on a track (or after expiry). */
export const ACTIVATION_FEE: Record<Track, DA> = { COURSE: 3000, PRODUCT: 1500 };
export const ACTIVATION_DAYS = 365;

/**
 * Commission plan (unilevel, confirmed by owner 2026-12-16 from the official table).
 * Same percentages for courses and products.
 *
 *  Level 1 (direct sponsor): rank table [sponsorTier][buyerTier]
 *  Level 2..10: 9, 7, 5, 4, 3, 2, 2, 1, 1 %
 *  Level 11+ ("الصف مفتوح" open levels): 1 % each, unlimited depth
 */
export const LEVEL1_BP: Record<CommissionTier, Record<CommissionTier, number>> = {
  FREE: { FREE: 0, BRONZE: 0, SILVER: 0, GOLD: 0 },
  BRONZE: { FREE: 2500, BRONZE: 2500, SILVER: 2000, GOLD: 1500 },
  SILVER: { FREE: 2500, BRONZE: 2500, SILVER: 2500, GOLD: 2000 },
  GOLD: { FREE: 2500, BRONZE: 2500, SILVER: 2500, GOLD: 2500 },
};

/** Index 0 = level 2. */
export const UPLINE_BP: readonly number[] = [900, 700, 500, 400, 300, 200, 200, 100, 100];

/** Rate for every level deeper than UPLINE_BP (open levels). */
export const OPEN_LEVEL_BP = 100;

/** null = unlimited (owner's choice). Set a number to cap total depth. */
export const MAX_LEVELS: number | null = null;

export function levelBp(level: number, sponsorTier: CommissionTier, buyerTier: CommissionTier): number {
  if (level < 1) throw new Error('level must be >= 1');
  if (level === 1) return LEVEL1_BP[sponsorTier][buyerTier];
  return UPLINE_BP[level - 2] ?? OPEN_LEVEL_BP;
}

/** Rank thresholds by lifetime approved course spend (DA, activation fees excluded). */
export const RANK_THRESHOLDS = { BRONZE_ABOVE: 100, SILVER_MIN: 10_000, GOLD_MIN: 30_000 } as const;
