/**
 * All money is integer Algerian dinars (DA). Never floats.
 * Rates are basis points (1% = 100 bp).
 */
export type DA = number;

export function assertDA(n: number, label = 'amount'): DA {
  if (!Number.isSafeInteger(n)) throw new Error(`${label} must be a safe integer DA, got ${n}`);
  return n;
}

/** floor(amount * bp / 10000) using integer math only. */
export function applyBp(amount: DA, bp: number): DA {
  assertDA(amount);
  assertDA(bp, 'bp');
  if (amount < 0 || bp < 0) throw new Error('applyBp expects non-negative inputs');
  return Math.floor((amount * bp) / 10_000);
}

/** Parse a legacy amount ("1500", "1 500", "1500.50", 1500) into whole DA, or null if unparseable. */
export function parseLegacyAmount(v: unknown): DA | null {
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? Math.floor(v) : null;
  if (typeof v !== 'string') return null;
  const cleaned = v.replace(/[\s\u00a0]/g, '').replace(/,(?=\d{3}\b)/g, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const n = Math.floor(Number(cleaned));
  return Number.isSafeInteger(n) ? n : null;
}

export const formatDA = (n: DA): string => `${n.toLocaleString('fr-DZ')} DA`;
