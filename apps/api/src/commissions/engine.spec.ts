import { CommissionTier, Track } from '@bt/shared';
import { computeCommissions, CommissionInput, recomputeTier, UplineMember } from './engine';

const NOW = new Date('2026-12-16T12:00:00Z');
const FUTURE = new Date('2027-06-01T00:00:00Z');
const PAST = new Date('2026-01-01T00:00:00Z');

const m = (id: string, tier: CommissionTier = 'BRONZE', tracks: Track[] = ['COURSE', 'PRODUCT'], exp = FUTURE): UplineMember => ({
  id,
  tier,
  membershipExpiresAt: Object.fromEntries(tracks.map((t) => [t, exp])),
});

const chainOf = (n: number, tier: CommissionTier = 'BRONZE') => Array.from({ length: n }, (_, i) => m(`u${i + 1}`, tier));

const order = (over: Partial<CommissionInput> = {}): CommissionInput => ({
  orderId: 'o1',
  track: 'COURSE',
  basePrice: 4000,
  buyerId: 'buyer',
  buyerTier: 'BRONZE',
  alreadyOwned: false,
  chain: chainOf(1),
  now: NOW,
  ...over,
});

const amounts = (input: CommissionInput) => computeCommissions(input).map((e) => [e.level, e.amount]);

describe('official table (4000 DA example from the owner image)', () => {
  it.each<Track>(['COURSE', 'PRODUCT'])('%s pays 1000, 360, 280, 200, 160, 120, 80, 80, 40, 40, 40, 40', (track) => {
    const entries = computeCommissions(order({ track, chain: chainOf(12), basePrice: 4000 }));
    expect(entries.map((e) => e.amount)).toEqual([1000, 360, 280, 200, 160, 120, 80, 80, 40, 40, 40, 40]);
    expect(entries.map((e) => e.level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(entries[0]!.type).toBe('COMMISSION_DIRECT');
    expect(entries.slice(1).every((e) => e.type === 'COMMISSION_UPLINE')).toBe(true);
  });

  it('open levels continue at 1% with no depth limit', () => {
    const entries = computeCommissions(order({ chain: chainOf(60) }));
    expect(entries).toHaveLength(60);
    expect(entries.slice(10).every((e) => e.rateBp === 100 && e.amount === 40)).toBe(true);
  });
});

describe('level 1 rank table', () => {
  it('uses [sponsor][buyer] tiers', () => {
    const l1 = (s: CommissionTier, b: CommissionTier) => amounts(order({ basePrice: 10_000, chain: [m('s', s)], buyerTier: b }));
    expect(l1('BRONZE', 'BRONZE')).toEqual([[1, 2500]]);
    expect(l1('BRONZE', 'SILVER')).toEqual([[1, 2000]]);
    expect(l1('BRONZE', 'GOLD')).toEqual([[1, 1500]]);
    expect(l1('SILVER', 'SILVER')).toEqual([[1, 2500]]);
    expect(l1('SILVER', 'GOLD')).toEqual([[1, 2000]]);
    expect(l1('GOLD', 'GOLD')).toEqual([[1, 2500]]);
  });

  it('FREE sponsor earns nothing', () => {
    expect(amounts(order({ chain: [m('s', 'FREE')] }))).toEqual([]);
  });
});

describe('eligibility & safety', () => {
  it('floors fractional DA per entry', () => {
    // 999 * 25% = 249.75 → 249 ; 999 * 9% = 89.91 → 89
    expect(amounts(order({ basePrice: 999, chain: chainOf(2) }))).toEqual([
      [1, 249],
      [2, 89],
    ]);
  });

  it('skips (does not compress) an expired upline', () => {
    const chain = [m('u1'), m('u2', 'BRONZE', ['COURSE'], PAST), m('u3')];
    expect(amounts(order({ chain }))).toEqual([
      [1, 1000],
      [3, 280],
    ]);
  });

  it('requires membership on the matching track', () => {
    expect(amounts(order({ track: 'COURSE', chain: [m('u1', 'GOLD', ['PRODUCT'])] }))).toEqual([]);
    expect(amounts(order({ track: 'PRODUCT', chain: [m('u1', 'GOLD', ['PRODUCT'])] }))).toEqual([[1, 1000]]);
  });

  it('re-buy of an owned course pays nothing', () => {
    expect(computeCommissions(order({ alreadyOwned: true, chain: chainOf(5) }))).toEqual([]);
  });

  it('stops at a cycle and never pays the buyer', () => {
    expect(amounts(order({ chain: [m('u1'), m('buyer'), m('u3')] }))).toEqual([[1, 1000]]);
  });

  it('second purchase is NOT based on lifetime total (regression of legacy bug)', () => {
    const a = computeCommissions(order({ orderId: 'a', basePrice: 5000, chain: chainOf(2) }));
    const b = computeCommissions(order({ orderId: 'b', basePrice: 5000, chain: chainOf(2) }));
    expect(b.map((e) => e.amount)).toEqual(a.map((e) => e.amount));
    expect(b[1]!.amount).toBe(450);
  });

  it('idempotency keys are unique per order/user/level', () => {
    const keys = computeCommissions(order({ chain: chainOf(20) })).map((e) => e.idempotencyKey);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('all amounts are integers; rejects non-integer price', () => {
    for (const p of [1, 7, 101, 3333, 123_457]) {
      expect(computeCommissions(order({ basePrice: p, chain: chainOf(30, 'GOLD') })).every((e) => Number.isInteger(e.amount))).toBe(true);
    }
    expect(() => computeCommissions(order({ basePrice: 10.5 }))).toThrow();
  });
});

describe('recomputeTier', () => {
  it('uses course spend thresholds (Gold = 30,000)', () => {
    expect(recomputeTier('FREE', 30_000, true)).toBe('GOLD');
    expect(recomputeTier('FREE', 29_999, true)).toBe('SILVER');
    expect(recomputeTier('FREE', 10_000, true)).toBe('SILVER');
    expect(recomputeTier('FREE', 101, true)).toBe('BRONZE');
    expect(recomputeTier('FREE', 0, false)).toBe('FREE');
  });
  it('any approved product order → at least BRONZE', () => {
    expect(recomputeTier('FREE', 0, true)).toBe('BRONZE');
  });
  it('never demotes', () => {
    expect(recomputeTier('GOLD', 0, true)).toBe('GOLD');
  });
});
