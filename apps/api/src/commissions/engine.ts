import {
  applyBp,
  assertDA,
  CommissionTier,
  DA,
  levelBp,
  MAX_LEVELS,
  maxTier,
  RANK_THRESHOLDS,
  Track,
} from '@bt/shared';

/** A member of the upline as seen at approval time. */
export interface UplineMember {
  id: string;
  /** Commission tier of the member's rank (admin-defined ranks map to a tier). */
  tier: CommissionTier;
  /** Membership expiry per track; undefined/past = inactive on that track. */
  membershipExpiresAt: Partial<Record<Track, Date>>;
}

export interface CommissionInput {
  orderId: string;
  track: Track;
  /** Commission base: item price × quantity, activation fee excluded. Integer DA. */
  basePrice: DA;
  buyerId: string;
  /** Buyer's tier AFTER this order's rank recompute. */
  buyerTier: CommissionTier;
  /** True if buyer already owned this course before this order → no commissions. */
  alreadyOwned: boolean;
  /** chain[0] = direct sponsor (level 1), chain[1] = grandparent (level 2), ... full depth. */
  chain: UplineMember[];
  now: Date;
}

export type CommissionType = 'COMMISSION_DIRECT' | 'COMMISSION_UPLINE';

export interface LedgerEntryDraft {
  userId: string;
  type: CommissionType;
  amount: DA;
  level: number;
  rateBp: number;
  orderId: string;
  idempotencyKey: string;
}

export function isEligible(m: UplineMember, track: Track, now: Date): boolean {
  if (m.tier === 'FREE') return false;
  const exp = m.membershipExpiresAt[track];
  return exp !== undefined && exp.getTime() > now.getTime();
}

/**
 * Compute every commission entry produced by approving one order.
 * Pure: no I/O, deterministic for a given input.
 *
 * Plan (owner-confirmed 2026-12-16, see @bt/shared rules.ts):
 *  - Same percentages for courses and products; base is THIS order's price (never a lifetime total).
 *  - Level 1 uses the [sponsorTier][buyerTier] table; levels 2..10 fixed; 11+ open at 1 %, unlimited.
 *  - Ineligible members (FREE tier or no active membership on the track) are skipped, not compressed.
 *  - Re-buying an owned course pays nothing.
 */
export function computeCommissions(input: CommissionInput): LedgerEntryDraft[] {
  assertDA(input.basePrice, 'basePrice');
  if (input.alreadyOwned || input.basePrice <= 0) return [];

  const out: LedgerEntryDraft[] = [];
  const seen = new Set<string>([input.buyerId]); // cycle / self-payment guard
  const limit = MAX_LEVELS ?? Number.POSITIVE_INFINITY;

  for (let i = 0; i < input.chain.length && i < limit; i++) {
    const member = input.chain[i]!;
    if (seen.has(member.id)) break; // cycle in tree → stop walking
    seen.add(member.id);

    const level = i + 1;
    if (!isEligible(member, input.track, input.now)) continue;

    const rateBp = levelBp(level, member.tier, input.buyerTier);
    const amount = applyBp(input.basePrice, rateBp);
    if (amount <= 0) continue;

    out.push({
      userId: member.id,
      type: level === 1 ? 'COMMISSION_DIRECT' : 'COMMISSION_UPLINE',
      amount,
      level,
      rateBp,
      orderId: input.orderId,
      idempotencyKey: `order:${input.orderId}:user:${member.id}:level:${level}`,
    });
  }

  return out;
}

/**
 * Tier after an approved order. Never demotes (admin-assigned ranks are kept by the caller).
 *  - lifetime approved course spend ≥ 30,000 → GOLD, ≥ 10,000 → SILVER, > 100 → BRONZE
 *  - any approved purchase (course or product) → at least BRONZE (legacy product behaviour)
 */
export function recomputeTier(current: CommissionTier, lifetimeCourseSpend: DA, hasAnyApprovedOrder: boolean): CommissionTier {
  let computed: CommissionTier = 'FREE';
  if (lifetimeCourseSpend >= RANK_THRESHOLDS.GOLD_MIN) computed = 'GOLD';
  else if (lifetimeCourseSpend >= RANK_THRESHOLDS.SILVER_MIN) computed = 'SILVER';
  else if (lifetimeCourseSpend > RANK_THRESHOLDS.BRONZE_ABOVE || hasAnyApprovedOrder) computed = 'BRONZE';
  return maxTier(current, computed);
}
