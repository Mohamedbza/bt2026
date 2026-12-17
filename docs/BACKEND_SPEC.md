# Backend Spec — Business Titans
Derived from the frontends: Flutter member app (`buisinees_titans/lib`, branch `fix/android16-app-bugs`),
web storefront (`apps/web`), admin dashboard (`apps/admin`). Backend under review: `apps/api` (NestJS 11 + Prisma + Postgres).
Status: DRAFT (awaiting approval). Process: backend-forge, run as an **audit of an existing backend**
(the API was built before this spec; this document is the contract the API is checked against).

Business: MLM referral platform in Algeria. Members buy courses and products, pay by bank transfer
(BaridiMob/CCP) and upload a receipt; an admin approves the order manually; approval pays
commissions to the buyer's upline (unilevel plan). Members withdraw their balance to a bank
account (RIP); an admin approves and marks it paid. Currency: integer DA everywhere.

## 1. Screen-by-screen analysis

### Member app (Flutter) and web storefront (same flows; web route in brackets)

| Screen | Displays | Mutates | Loading / empty / error | Auth |
|---|---|---|---|---|
| Splash / onboarding | — | — | restores session; offline must not sign out | — |
| Auth choice | — | — | — | public |
| Sign up [/register] | — | username, phone (DZ), email (optional), password ≥ 8, referral code (= sponsor id, prefilled from link) | field errors: phone taken, email taken, bad referral code, weak password | public |
| Login [/login] | — | phone + password | wrong credentials, disabled account, rate limited | public |
| Forgot / reset password [/forgot] | — | identifier (email or phone) → 6-digit code by email → new password | uniform "code sent"; invalid/expired code; too many attempts | public |
| Home [/] | carousel, categories with counts, trending (best rated), latest products, notification badge (unread count), cart badge | — | skeleton/spinner; per-section error + retry; empty category | public catalogue, badge needs session |
| Category / shop [/shop] | paged products of a category; total count | — | load more; empty category | public |
| Search | paged products filtered by text, category, price range, sort (newest, price asc/desc, rating) | — | "searching…", no results | public |
| Product detail [/product/:id] | images (gallery, fullscreen), title, price, rating, description, colours (hex swatches or names), sizes, shoe sizes, stock, activation-fee note | add to cart, buy now | missing option prompts; out of stock | public; buy needs session |
| Cart sheet [/cart] | lines with options and quantities (max 20), subtotal | quantity, remove, checkout | — | local state |
| Checkout sheet | **server quote**: lines, activation fee once per track, total; company bank info PDF; shipping address (products) | upload receipt image, submit order | quote error + retry; upload/submit progress; "order sent" dialog | member |
| Courses [/courses] | paged courses, search by title | — | empty/error | public |
| Course detail [/course/:id] | poster, author, episodes, hours, rating, price, description; owned / pending state | buy (checkout sheet) | already owned → "open in library"; pending order → disabled | public; buy needs session |
| Library [/account/library] | owned courses (approved orders) with purchase date | — | empty library | member |
| Course videos | ordered video list (signed R2 links valid 6 h, or the legacy external list), watched marks (local) | — | video load error | member, owner only |
| Profile → earnings tab [/account/earnings] | balance, total earned, withdrawn/held, split courses/products × direct/upline, adjustments, memberships with expiry, rank | — | — | member |
| Profile → network tab [/account/network] | referral code (only if active), network stats (direct, total, active, depth), paged direct members with rank / active flags / their count; tap → that member's members | — | empty network | member, downline only |
| Profile → activity / notifications | paged notifications, unread highlight | mark all read on leave, delete all (confirm) | empty, error | member |
| Withdrawal [/account/withdraw] | available balance, minimum, my withdrawals with status and masked RIP | amount (int ≤ balance, ≥ minimum), full name, RIP (10–20 digits), key (2 digits), address | insufficient balance, pending withdrawal exists | member |
| Orders [/account/orders] (web; app: pending state only) | my orders with status, reject reason | cancel a pending order | — | member |
| Edit profile [/account/profile] | username, email, shipping address, avatar | same + avatar upload | email taken | member |
| Change password | — | current + new password | wrong current password | member |
| Settings, help, report problem, terms, developer info | static | report-problem form (currently mail/WhatsApp link, no API) | — | — |

### Admin dashboard (`apps/admin`)

| Page | Displays | Mutates | Role |
|---|---|---|---|
| Login | — | username + password | public |
| Dashboard | KPIs: revenue, pending orders/withdrawals, payouts, new members, top sponsors | — | any admin |
| Orders | queue by status/track, receipt image (signed), commission preview before approval | approve, reject (reason) | ADMIN+ (VIEWER read-only) |
| Members / member | search; profile, upline, network, ledger, memberships | edit profile/status, change sponsor (reason, cycle-checked), set rank, grant membership days, balance adjustment (SUPER_ADMIN), reset password, create member | ADMIN+, adjustments SUPER_ADMIN |
| Withdrawals | queue, decrypted RIP for payment, CSV export | approve, mark paid, reject (releases hold) | ADMIN+ |
| Catalog | courses & products | create/edit/unpublish/delete, image upload | ADMIN+ |
| Ranks | built-in + custom ranks mapped to a tier | create/edit/delete custom ranks | SUPER_ADMIN |
| Notify | — | send notification to all or selected members (+push) | ADMIN+ |
| Admins | admins & roles | create, change role, disable, reset password | SUPER_ADMIN |
| Audit | admin action log with before/after | — | any admin |

## 2. Features & workflows

### Purchase (course or products)
- Flow: browse → (cart) → quote → pay by transfer outside the app → upload receipt → submit checkout → admin reviews → approve/reject → notification.
- State machine `Order.status`: `PENDING → APPROVED` (admin), `PENDING → REJECTED` (admin, reason), `PENDING → CANCELLED` (member). Terminal otherwise. Transitions are compare-and-swap (`WHERE status='PENDING'`).
- Price: computed by the server from the catalogue at checkout (never from the client). Activation fee 3000 DA (course) / 1500 DA (product) added once per track per checkout when the member has no active membership on that track.
- On approval (one transaction): membership created/extended 365 days, stock decremented, commissions written to the ledger (idempotency key per order × beneficiary × level), balances updated, rank recomputed, audit row, notifications via outbox.
- Race/idempotency: double approve → one effect (CAS + unique ledger key). Two pending orders for the same course → blocked. Double-tap on submit → **open: no idempotency key on checkout** (§10 Q1). Stock: checked at checkout, decremented at approval.
- Failure paths: upload failed → nothing sent; checkout failed → receipt object orphaned (cleanup job? §10 Q5); rejected → member notified with reason.

### Commissions (rules confirmed by the owner)
- L1 (direct sponsor): rank table [sponsorTier][buyerTier] 25/20/15 %; L2–L10: 9,7,5,4,3,2,2,1,1 %; L11+: 1 % unlimited depth. Same % for courses and products. Base = item price (activation fee excluded). **The buyer tier is the buyer's rank before this purchase** (owner decision, 2026-12-17).
- Only active (membership on the matching track) and non-FREE beneficiaries earn; ineligible ancestor is skipped. Ranks above Gold earn Gold %. No commission on a course re-buy. Gold threshold 30,000 DA. **Eligibility (membership active) is judged on the payment date** — when the order was sent with its receipt — not on the review date (owner decision, 2026-12-17). A hand-set rank is a floor; promotions still apply. Renewal: fee-only order, opens 30 days before expiry, adds 365 days to the current end.

### Withdrawal
- State machine: `PENDING → APPROVED → PAID`, `PENDING|APPROVED → REJECTED`. Request inserts `WITHDRAWAL_HOLD` (−amount) under a row lock on the user; reject inserts `WITHDRAWAL_RELEASE` (+amount). One pending withdrawal at a time. RIP encrypted at rest, masked to the member.

### Session
- Access JWT 15 min + rotating refresh token (hashed, 30 days); reuse of a consumed refresh token revokes the family; logout revokes. Old Express tokens are not accepted (members sign in again; bcrypt hashes migrated).

### Password reset
- Code: 6 digits, hashed with the user id, 10 min, 5 attempts, max N per hour, previous codes invalidated, sent by email through the outbox; uniform response.

### Memberships expiry
- Checked at query time (`expiresAt > now()`); daily 09:00 Africa/Algiers reminder job before expiry.

## 3. Entity model
`User` (legacy ids kept, sponsorId tree, rankCode, balance cache) · `RankDefinition` · `Admin` · `Membership(userId, track, expiresAt)` · `Course` · `Product` · `Order(checkoutId, userId, track, item, quantity, unitPrice, activationFee, total, options, receiptUrl, status, reviewedBy)` · `LedgerEntry` (append-only, signed amount, unique idempotencyKey) · `Withdrawal` (RIP encrypted) · `Notification` · `OutboxEvent` · `RefreshToken` · `PasswordResetCode` · `DeviceToken` · `AuditLog`. Ownership column for member data: `userId`.

## 4. API contracts (all under `/v1`, errors `{code, message, issues?}`)

| Endpoint | Auth | Used by | Idempotent / race guard | Side effects |
|---|---|---|---|---|
| POST /auth/register, /auth/login | public, rate-limited 10/min/IP | app, web | unique phone/email | — |
| POST /auth/refresh, /auth/logout | refresh token | app, web, admin | rotation + reuse detection | — |
| POST /auth/password/forgot (5/min), /reset (10/min) | public | app, web | single-use code | email (outbox) |
| POST /auth/password/change | member | app, web | — | — |
| GET /courses, /courses/:id, /products, /products/categories, /products/:id | public | all | paged (max 100) | — |
| GET /me, PATCH /me | member | app, web | avatarUrl must be an own upload | — |
| GET /me/earnings, /me/ledger, /me/network/stats, /me/network, /me/network/:nodeId | member (downline only) | app, web | — | — |
| GET/POST/DELETE /me/notifications(/read) | member | app, web | — | — |
| POST/DELETE /me/devices | member | (app, not wired yet) | — | — |
| GET /me/library, /me/library/:courseId | member, owner | app, web | — | signed URLs |
| POST /me/orders/quote, POST /me/orders, GET /me/orders, POST /me/orders/:id/cancel | member | app, web | CAS on cancel; **no idempotency key on POST** | — |
| POST /uploads/sign | member | app, web | type/size limits, per-user key prefix | — |
| POST/GET /me/withdrawals | member | app, web | row lock, one pending | — |
| /admin/** (auth, dashboard, users, orders, withdrawals, catalog, ranks, admins, notifications, audit, uploads, ledger/verify) | admin roles per §8 | admin | CAS transitions, unique ledger keys | outbox notifications, audit log |
| GET /health | public | infra | — | — |

## 5. Realtime channels
None. Notification badge refreshes on app open and pull-to-refresh; order status arrives as a notification (+push when device tokens are wired). Polling is enough at this scale.

## 6. Background jobs
On Vercel these run through Vercel Cron (`apps/api/vercel.json`); on a long-running server through `@nestjs/schedule` + the outbox timer.
- Outbox: `email`, `notify` (in-app + Expo push). One transaction per event; failures retry after 30 s, 2 min, 8 min, 32 min, then stay as dead letters (`OutboxService.deadLetters()`). Delivered emails keep no code.
- Daily membership expiry reminders.
- Daily purge: old rate-limit windows, outbox events delivered more than 30 days ago.

## 7. Webhooks
None (payments are manual transfers with receipt review).

## 8. Auth matrix

| Resource | Public | Member (own) | VIEWER | ADMIN | SUPER_ADMIN |
|---|---|---|---|---|---|
| Catalogue read | ✓ | ✓ | ✓ | ✓ | ✓ |
| Catalogue write | | | | ✓ | ✓ |
| Own profile / earnings / ledger / notifications / library | | ✓ | | | |
| Downline of self | | ✓ (read) | ✓ | ✓ | ✓ |
| Own orders create/cancel | | ✓ | | | |
| Orders review | | | read | ✓ | ✓ |
| Own withdrawals | | ✓ | | | |
| Withdrawals review / export | | | read | ✓ | ✓ (export ADMIN+) |
| Member edit, sponsor, rank, memberships, password | | | | ✓ | ✓ |
| Balance adjustments | | | | | ✓ |
| Ranks, admins, ledger verify | | | read ranks | read ranks | ✓ |
| Audit log | | | ✓ | ✓ | ✓ |

## 9. Module map
auth · users · network · catalog · orders · commissions (pure engine) · ledger · memberships · withdrawals · notifications · outbox · jobs · uploads · audit · admin · health · common (guards, errors filter, zod pipe, crypto, throttle) · config · prisma.

### Patterns from the skill and whether they earn their place here
- Idempotency keys on checkout and withdrawal request — **needed** (mobile double-tap; money).
- Redis response cache for the public catalogue — useful once traffic grows; not needed for ~600 products. Rate-limit storage in Redis — **needed** as soon as more than one API process runs.
- BullMQ — the Postgres outbox already gives durable, retried side effects; BullMQ only if volume grows.
- Bloom filter — skip: no availability-as-you-type.
- RLS — defence in depth; optional (§10 Q4).
- Observability (pino + correlation id, /health/ready, metrics), Docker + CI/CD to the VPS — **needed** for go-live (hosting not decided yet).

## 10. Decisions and open questions
Decided:
1. **Double-tap / duplicate checkout:** one transfer receipt pays for one checkout (`RECEIPT_REUSED` / `ALREADY_SUBMITTED`), and receipts live in the member's own upload folder. This covers checkout without an `Idempotency-Key` header. Withdrawals were already safe: only one pending request per member (`WITHDRAWAL_PENDING`) under a row lock.
2. **Hosting: Vercel** (owner decision, 2026-12-17). Consequences, all implemented:
   - API runs as one serverless function (`apps/api/api/index.js` → `dist/serverless.js`), config in `apps/api/vercel.json`.
   - No timers: the outbox is drained at the end of every write request (`OutboxInterceptor`) and by Vercel Cron (`/v1/cron/outbox`, `/v1/cron/daily`, protected by `CRON_SECRET`).
   - Rate limits are stored in Postgres (`RateLimit` table) and keyed on Vercel's `x-real-ip`, so they hold across instances.
   - Postgres must be reached through a pooler (Neon / Supabase pooled URL with `pgbouncer=true&connection_limit=1`); migrations run in the Vercel build (`prisma migrate deploy`) and need the direct URL if the pooler is in transaction mode.
   - Hobby plan allows crons at most daily; on Pro, set `/v1/cron/outbox` to every minute.
4. **RLS:** not enabled. Every member query is scoped by the token's user id (verified route by route in the security review); revisit if other services ever get direct DB access.

Open:
3. Should the member app list "my orders" with status (web has it)?
5. Clean up receipt uploads that were never attached to an order (R2 lifecycle rule on `receipts/` older than 30 days without an order)?
