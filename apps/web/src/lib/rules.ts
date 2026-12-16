/** Mirror of packages/shared/src/rules.ts (kept in sync by hand; display only — the API computes real amounts). */
export const ACTIVATION_FEE = { COURSE: 3000, PRODUCT: 1500 } as const;
/** Level 1 for a Bronze sponsor and a new (Free/Bronze) buyer, then levels 2..10. Basis points. */
export const LADDER_BP = [2500, 900, 700, 500, 400, 300, 200, 200, 100, 100];
export const OPEN_LEVEL_BP = 100;
export const applyBp = (amount: number, bp: number) => Math.floor((amount * bp) / 10_000);
