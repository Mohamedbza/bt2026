# Business Titans

E-commerce (courses + products) with a unilevel MLM commission plan.

```
apps/api         NestJS 11 + Prisma + PostgreSQL         (done)
apps/admin       SolidJS admin dashboard (Arabic, RTL)    (done)
apps/web         SolidJS + Tailwind online store          (done)
apps/mobile      Flutter mobile app on the v1 API         (released 7.0.5+25)
packages/shared  business rules, zod schemas, money utils
```

The Flutter app is not part of the pnpm workspace: build it from `apps/mobile` with
`flutter pub get` then `flutter run`. Release signing reads `apps/mobile/android/key.properties`
and the keystore, which stay out of git.

## Run locally

```bash
pnpm install
pnpm db:up                                  # Postgres on :5433 (docker)
cp apps/api/.env.example apps/api/.env      # then edit secrets
pnpm --filter @bt/shared build
cd apps/api
npx prisma migrate deploy
pnpm admin:create -- superadmin you@mail.dz "a-long-password"
pnpm dev                                    # http://localhost:3000, docs at /docs
```

Admin dashboard (API must be running):

```bash
pnpm --filter @bt/admin dev                 # http://127.0.0.1:5173 (proxies /v1 to :3000)
pnpm --filter @bt/api seed:dev              # optional demo data, created through the API
```

Tests: `pnpm test` (engine unit tests) and `pnpm test:e2e` (full API against a real Postgres test DB).

## Commission plan (owner-confirmed)

Same percentages for courses and products, always on **this order's** price (activation fee excluded).

| Level | Rate |
|---|---|
| 1 (direct sponsor) | rank table below |
| 2 → 10 | 9, 7, 5, 4, 3, 2, 2, 1, 1 % |
| 11 + (open levels) | 1 % each, unlimited depth (`MAX_LEVELS` in `packages/shared/src/rules.ts`) |

Level-1 table `[sponsor][buyer]`: Bronze 25/20/15, Silver 25/25/20, Gold 25/25/25. Custom ranks map to a tier.

- Only members with an **active membership on that track** and a non-FREE rank earn; ineligible members are skipped (no compression).
- Activation fee: 3000 DA (courses) / 1500 DA (products), once, valid 365 days, added by the server.
- Rank (auto, never demotes): course spend > 100 → Bronze, ≥ 10,000 → Silver, ≥ 30,000 → Gold; any approved order → at least Bronze.
- Re-buying an owned course is refused.

## Money guarantees

- Integer DA only. Balance = SUM(ledger); `User.balance` is a cache updated in the same transaction; DB `CHECK (balance >= 0)`.
- Approval is a compare-and-swap + unique idempotency keys → exactly once, even with concurrent clicks.
- Withdrawals hold the amount at request time (row lock), reject releases it.
- `GET /v1/admin/ledger/verify` must always return `[]`.

## Migration from the legacy MongoDB

```bash
MONGO_URI=... MONGO_DB=BusinessTitansDB DATABASE_URL=<fresh empty db> pnpm --filter @bt/api migrate:mongo --out ./migration-report
```

Reads Mongo read-only, replays every approved order chronologically through the engine, and writes
`reconciliation.csv` (old vs new balance per member), `issues.csv` and `summary.json` for review before cutover.
