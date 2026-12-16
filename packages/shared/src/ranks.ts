/**
 * Built-in commission tiers. Every rank (built-in or admin-defined) maps to one tier,
 * and the tier decides the level-1 percentage.
 * Admin-defined ranks (above GOLD) live in the RankDefinition table and map to a tier (usually GOLD).
 */
export const TIERS = ['FREE', 'BRONZE', 'SILVER', 'GOLD'] as const;
export type CommissionTier = (typeof TIERS)[number];

export const tierIndex = (t: CommissionTier): number => TIERS.indexOf(t);
export const maxTier = (a: CommissionTier, b: CommissionTier): CommissionTier =>
  tierIndex(a) >= tierIndex(b) ? a : b;

/** Built-in rank codes seeded in RankDefinition (code = tier). */
export const BUILTIN_RANKS: { code: string; name: string; tier: CommissionTier; sortOrder: number }[] = [
  { code: 'FREE', name: 'Free', tier: 'FREE', sortOrder: 0 },
  { code: 'BRONZE', name: 'Bronze', tier: 'BRONZE', sortOrder: 10 },
  { code: 'SILVER', name: 'Silver', tier: 'SILVER', sortOrder: 20 },
  { code: 'GOLD', name: 'Gold', tier: 'GOLD', sortOrder: 30 },
];

/** Legacy (Mongo) rank strings → tier. Legacy ranks above Gold map to GOLD. */
export function legacyRankToTier(r: string | null | undefined): CommissionTier {
  switch ((r ?? '').trim().toLowerCase()) {
    case 'bronze':
      return 'BRONZE';
    case 'silver':
      return 'SILVER';
    case '':
    case 'free':
    case 'null':
      return 'FREE';
    case 'gold':
    default:
      return 'GOLD';
  }
}
