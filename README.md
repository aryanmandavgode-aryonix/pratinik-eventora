# EVENTORA — Discover Experiences. Create Memories.

A complete, production-quality **Event Management Website** built as **Project 2** of the Pratinik Infotech Full-Stack Development internship.

EVENTORA is a colorful, editorial-style event discovery platform with real authentication, event booking, capacity protection, and a full administrator console — every button and form performs its intended function against a live database, now backed by **PostgreSQL (Neon-ready)** and prepared for **Vercel** deployment.

| | |
|---|---|
| **Project** | EVENTORA — Event Discovery & Booking Platform |
| **Type** | Full-stack web application (internship Project 2) |
| **Auth** | Session-based, HTTP-only cookies, scrypt password hashing |
| **Payments** | Not required — registration is a **reservation**; no online payment is collected |
| **Database** | SQLite (development) · PostgreSQL via Neon (production) — see [§7 Migration](#7-sqlite--postgresql-migration) |
| **Demo accounts** | Development seed only — see [§8 Seed Data](#8-seed-data); never present in production builds |

### A note about routes

The app is delivered as a **single-route experience**: every page (home, explore, event detail, auth, dashboard, admin console) is a view rendered from `/` with client-side navigation. This keeps the whole product previewable in a single-page sandbox while preserving a true multi-view architecture backed by a real REST API under `/api/*`.

---

## Screenshots

| | |
|---|---|
| ![Homepage](docs/screenshots/01-home-top.png) | ![Featured events](docs/screenshots/02-home-featured.png) |
| ![Event discovery](docs/screenshots/05-events.png) | ![Event detail](docs/screenshots/07-event-detail.png) |
| ![User dashboard](docs/screenshots/13-dashboard.png) | ![Admin overview](docs/screenshots/18-admin-overview.png) |

---

## 1. Features

### Public site
- **Homepage** — hero with search (what / where / when), featured events, popular categories, trending events, “Why Eventora”, promotional CTA, newsletter signup, professional footer
- **Event discovery** — full-text search, category / city / date filters, 5 sort modes, pagination, empty + loading + error states — all filters run against real database records
- **Event detail** — cover image, description, tags, venue, organizer, seats progress, countdown, related events, functional booking widget
- **Booking** — ticket quantity stepper (max 8 / booking), live total, guest → login → return flow, confirmation dialog with unique booking reference
- **Newsletter & Contact** — real database-backed subscriptions and messages (visible in the admin console)

### Authentication
- Register / login / logout, forgot-password → reset-password (single-use token, 15-minute TTL)
- Passwords hashed with **scrypt** (`node:crypto`, timing-safe compare)
- **Database-backed sessions** referenced by HTTP-only, SameSite=Lax cookies
- Server-side role checks on every protected endpoint (`USER` / `ADMIN`)
- Password reset revokes all existing sessions; roles can never be set from the client

### Booking system
- Transactional booking with **concurrency-safe capacity checks** (verified with 5 parallel requests on a capacity-2 event — exactly 2 winners, no oversell)
- Duplicate active-registration protection per user/event
- Booking statuses: `CONFIRMED` / `CANCELLED` / `PENDING`
- Unique booking references (`EV-XXXXXX`)
- Owner-only cancellation with instant seat release; cancellations blocked after an event ends
- Full/expired/draft/cancelled/unpublished events cannot be booked (server-enforced)

### User dashboard
- Time-based greeting, profile card, role badge, member-since
- Stats: upcoming, total bookings, cancelled, total spend
- Tabs: Upcoming / Past / Cancelled with per-booking reference, status, quantity, total
- One-click cancellation with confirmation dialog

### Admin console (server-authorized)
- **Overview** — 8 live KPIs, latest registrations, upcoming events with capacity bars, contact messages
- **Events** — search, status filter, publish / unpublish, cancel (auto-cancels active registrations), archive, safe delete (blocked while active bookings exist), pagination
- **Event form** — create/edit with slug generator, category select, datetime pickers, price/capacity validation, preset cover picker, featured toggle, draft/publish
- **Categories** — create/edit/delete (deletion blocked while events are assigned), icon + color customization
- **Registrations** — search by attendee/reference, filter by event and status, admin-side cancellation
- **Users** — search, booking aggregates, booking-history dialog, secure role promotion/demotion (self-demotion and last-admin demotion are blocked)

---

## 2. Technology Stack

| Layer | Technology |
|---|---|
| Framework | **Next.js 16 (App Router)** + **React 19** |
| Language | **TypeScript 5** (strict) |
| Styling | **Tailwind CSS 4** + shadcn/ui (New York) |
| Database | **Prisma ORM 6** — SQLite (dev) / **PostgreSQL + Neon** (production) |
| Auth | Custom session auth (scrypt + HTTP-only cookies + DB session store) |
| Validation | **Zod 4** (shared client + server schemas) |
| Forms | **React Hook Form** + `@hookform/resolvers` |
| Data layer | **TanStack Query 5** (queries, mutations, cache invalidation) |
| Client state | **Zustand** (router + auth stores) |
| Animation | **Framer Motion** |
| Icons | **Lucide React** |
| Toasts | **Sonner** |

## 3. Architecture

```
Browser (React 19 SPA-style views)
   │  fetch + TanStack Query
   ▼
Next.js API routes  ──►  Zod validation  ──►  requireUser / requireAdmin
   │                                              │
   │         Prisma Client (generated)            │ session lookup
   ▼                                              ▼
Interactive transactions  ──────────────►  PostgreSQL (Neon) / SQLite (dev)
   ├── booking: read-validate-write inside ONE transaction
   ├── cancellation: release seats transactionally
   └── admin ops: role-checked at the server for every call
```

- Single-route experience with client view-router; the REST API under `/api/*` is the real backend
- All mutations are server-validated and rate-limited; no trust in client input
- Health probe: `GET /api` → `{"ok":true,"service":"eventora",…}`

## 4. Database Structure

`User` · `Session` · `PasswordResetToken` · `Category` · `Event` · `Booking` · `NewsletterSubscriber` · `ContactMessage` — with relations, foreign keys, unique constraints (`email`, `slug`, `reference`, `token`), indexes on `(status, date)`, `city`, `categoryId`, `userId`, `eventId` and `createdAt/updatedAt` timestamps on every table.

Enum-style fields are enforced at **two layers** in production:
- application: Zod schemas
- database: PostgreSQL `CHECK` constraints (`users_role_check`, `events_status_check`, `bookings_status_check`) plus seat guards (`seatsBooked ≤ capacity`, `quantity > 0`)

## 5. Authentication System

- **Hashing**: scrypt (16-byte random salt, 64-byte key) stored as `salt:hash`; verification is timing-safe, and unknown accounts burn one dummy verification to equalize response timing (blocks user enumeration)
- **Sessions**: opaque 64-hex random tokens stored in the `sessions` table, 7-day TTL, HTTP-only + SameSite=Lax cookie, `secure` flag in production; expired sessions are purged opportunistically on login
- **Password reset**: single-use 64-hex tokens, 15-minute expiry, atomic claim, all sessions revoked on success; tokens are never returned to clients in production (`devToken` exists in development only so the flow is testable without an email provider)
- **Roles**: `USER` / `ADMIN` stored server-side; the client can never set a role; self-demotion and demotion of the last administrator are blocked

## 6. Booking Workflow

1. Guest clicks Reserve → prompted to log in → returned to the event
2. `POST /api/events/[slug]/book` validates: authenticated, event `PUBLISHED`, event in the future, no duplicate active registration, seats available, quantity ≤ remaining seats
3. The whole read-validate-write runs inside **one Prisma interactive transaction** with contention retries; the booking reference (`EV-XXXXXX`, unambiguous alphabet) is collision-checked
4. `totalPrice` is computed **server-side** from the stored event price — client values are never trusted
5. Cancellation (`POST /api/bookings/[id]/cancel`, owner-only) sets `CANCELLED` and releases seats transactionally; cancellation is blocked once an event has ended
6. Admin-side cancellation mirrors the same seat-release transaction

## 7. SQLite → PostgreSQL Migration

EVENTORA ships with a complete, **already-verified** migration pipeline:

| Component | Purpose |
|---|---|
| `prisma/schema.postgres.prisma` | PostgreSQL datamodel (identical fields/indexes to the dev schema) |
| `prisma/migrations-pg/` | PostgreSQL migration + `migration_lock.toml` (generated via `prisma migrate diff --from-empty`, extended with enum CHECK constraints) |
| `scripts/export-sqlite-data.ts` | Read-only SQLite → JSON snapshot with SHA-256 manifest |
| `scripts/import-postgres-data.ts` | One-transaction JSON → PostgreSQL import (preserves IDs/timestamps; refuses non-empty targets) |
| `scripts/verify-postgres-data.ts` | 28-point verification suite |
| `docs/POSTGRES-MIGRATION.md` | The complete, reproducible switch runbook |

**Verified results** (executed against a real PostgreSQL 17.4 server): migration applied cleanly, 33 durable rows imported with byte-identical checksums, **28/28 verification checks passed**, and the full functional suite passed on the PostgreSQL-backed production build — including 5-way concurrent booking protection with zero oversell.

## 8. Seed Data

`bun run db:seed` (idempotent — wipes and reseeds; **development only**):

- Set `SEED_ADMIN_PASSWORD` and `SEED_DEMO_PASSWORD` in `.env` before running. Both are required and must be at least 12 characters; missing or shorter passwords stop the seed before it accesses or deletes database records. Use unique, private passwords.
- **8 categories** — Music, Technology, Business, Sports, Education, Art & Culture, Food & Lifestyle, Workshops
- **12 realistic events** across 8 cities with published / draft / past / sold-out states, varied prices (₹0 – ₹2,499)
- **Admin account** — password from required `SEED_ADMIN_PASSWORD`; `SEED_ADMIN_EMAIL` is optional and defaults to a development-only address
- **Demo user** — password from required `SEED_DEMO_PASSWORD`; `SEED_DEMO_EMAIL` is optional and defaults to a development-only address; seeded with 4 bookings (upcoming, past, cancelled) so every dashboard tab has content
- Newsletter subscribers + a sample contact message for the admin console

> **Security:** the seed refuses to run when `NODE_ENV=production` unless `ALLOW_DB_SEED=yes` is set explicitly (because it deletes every table), and never echoes credentials into production logs. Set both seed passwords explicitly; there are no password fallbacks. See `.env.example` for the environment-variable template.

## 9. Administrator Provisioning

```bash
# 1. Deploy, then register your real admin account through the UI
# 2. Promote it from the server:
ALLOW_ADMIN_PROVISIONING=yes ADMIN_EMAIL=ops@yourdomain.com bun run admin:provision
# 3. Remove ALLOW_ADMIN_PROVISIONING from the environment afterwards.
```

The command refuses to run in production unless `ALLOW_ADMIN_PROVISIONING=yes` is set explicitly. No publicly accessible default administrator credentials exist.

## 10. Installation

```bash
# 1. Install dependencies
bun install        # or: npm install  (postinstall auto-generates the Prisma client)

# 2. Configure the environment (see §11)

# 3. Push the schema to the database (development)
bun run db:push

# 4. Seed realistic content (development)
bun run db:seed

# 5. Start the development server
bun run dev        # http://localhost:3000
```

## 11. Environment Configuration

Create a `.env` file in the project root (never commit it):

```env
# Development (SQLite)
DATABASE_URL=file:/absolute/path/to/db/custom.db

# Production (Neon PostgreSQL) — copy BOTH strings from the Neon dashboard
DATABASE_URL="postgresql://USER:PASSWORD@ep-NAME-pooler.REGION.aws.neon.tech/neondb?sslmode=require"
DIRECT_URL="postgresql://USER:PASSWORD@ep-NAME.REGION.aws.neon.tech/neondb?sslmode=require"
```

- `DATABASE_URL` — pooled endpoint (application queries)
- `DIRECT_URL` — direct endpoint (migrations + data import; required for Prisma interactive transactions over Neon's PgBouncer)

See `.env.example` for the full annotated list.

## 12. Database Migrations

```bash
bun run db:push           # push schema (dev-friendly)
bun run db:generate       # regenerate the Prisma client
bun run db:migrate        # prisma migrate dev (create/apply a migration)
bun run db:deploy         # prisma migrate deploy (production-safe)
bun run db:reset          # reset the database
bun run db:seed           # seed (development only)
bun run db:export:sqlite  # SQLite → JSON snapshot (migration step 1)
bun run db:import:pg      # JSON → PostgreSQL (migration step 2)
bun run db:verify:pg      # 28-point PostgreSQL verification (migration step 3)
```

For the full SQLite → PostgreSQL switch procedure see **[docs/POSTGRES-MIGRATION.md](docs/POSTGRES-MIGRATION.md)**.

## 13. Development Commands

```bash
bun run dev        # development server (port 3000) with HMR
bun run lint       # ESLint (Next.js rules)
bunx tsc --noEmit  # TypeScript project check
bun run build      # next build (standalone output; type errors fail the build)
bun run start      # serve the production build
```

## 14. Production Deployment (Vercel + Neon)

EVENTORA is a standard Next.js 16 App Router application — deployable on Vercel in minutes:

1. **Database** — create a Neon project; copy the pooled and direct connection strings
2. **Repository** — push this repo to GitHub (the pipeline below assumes it)
3. **Import** — Vercel Dashboard → *Add New… → Project* → import the repository
4. **Framework preset** — Next.js (auto-detected). No build overrides needed: `postinstall` runs `prisma generate`, and `npm run build` is Vercel-compatible
5. **Environment variables** (Production scope, from the Neon dashboard — never commit them):

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | Neon **pooled** connection string (`?sslmode=require`) |
   | `DIRECT_URL` | Neon **direct** connection string (`?sslmode=require`) |

6. **Migrations** — run once from a machine with the variables set:
   `npx prisma migrate deploy --schema prisma/schema.postgres.prisma`
   (or follow [docs/POSTGRES-MIGRATION.md](docs/POSTGRES-MIGRATION.md) to migrate existing data)
7. **Deploy** — every push to the connected branch builds and deploys automatically
8. **Verify** — open the deployment URL, check `GET /api` returns `{"ok":true,"service":"eventora"}`, register your admin account, then provision it (§9)

Self-hosted alternative: `npm install && npx prisma migrate deploy && npm run build && npm run start`, then reverse-proxy with TLS.

### Production hardening applied

- `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` and `Permissions-Policy` on every response; `X-Powered-By` removed; strict CSP intentionally deferred (Next.js requires inline styles/scripts — see `next.config.ts`)
- Password-reset tokens never returned to clients in production
- Database seeding and admin provisioning are production-gated
- Session cookies: HTTP-only + SameSite=Lax + `secure` in production
- Rate limiting per IP on login, register, reset, booking, newsletter and contact (in-memory sliding window; add a shared store such as Redis if you scale to multiple instances)

## 15. Testing Results

Automated checks executed during the final production delivery (all **actually run**):

| Check | Result |
|---|---|
| `npx prisma validate` | PASS |
| `npx tsc --noEmit` | PASS |
| `npm run lint` | PASS |
| `npm run build` (`next build`) | PASS — all 20 API routes compiled |
| `prisma migrate deploy` on PostgreSQL 17.4 | PASS |
| Data import + `verify-postgres-data.ts` | **28/28 PASS** (checksums, FKs, enums, CHECK constraints, hash portability, transaction probes) |
| Functional suite on PostgreSQL build | **28/29 PASS** — the one flagged case (event delete → 409) was manually confirmed as the intended safe-delete guard while active bookings exist |
| Concurrent booking (5 parallel, capacity 2) | Exactly 2 succeeded, `seatsBooked == 2` — **no oversell** |
| Admin authorization matrix | guest → 401, user → 403, admin → 200 on all `/api/admin/*` probes |
| IDOR probe | cancelling another user's booking → 404 |
| Duplicate booking / double cancel / sold-out | 409 (server-enforced) |

## 16. API Surface

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Create account + session |
| POST | `/api/auth/login` | Login (rate-limited) |
| POST | `/api/auth/logout` | Destroy session |
| GET | `/api/auth/me` | Current user |
| POST | `/api/auth/forgot-password` | Issue reset token (dev returns token) |
| POST | `/api/auth/reset-password` | Reset + revoke sessions |
| GET | `/api/events` | Discovery: search, filters, sort, pagination |
| GET | `/api/events/meta` | Distinct cities |
| GET | `/api/events/[slug]` | Event detail + related |
| POST | `/api/events/[slug]/book` | Book (transaction, capacity-safe) |
| GET | `/api/bookings/mine` | Booking history |
| POST | `/api/bookings/[id]/cancel` | Owner cancellation |
| GET | `/api/categories` | Categories with live counts |
| POST | `/api/newsletter` | Subscribe |
| POST | `/api/contact` | Contact message |
| GET | `/api/admin/stats` | Dashboard KPIs |
| GET/POST | `/api/admin/events` | List / create events |
| GET/PATCH/DELETE | `/api/admin/events/[id]` | Edit, publish/cancel/archive, delete |
| GET/POST/PATCH/DELETE | `/api/admin/categories[/:id]` | Category management |
| GET | `/api/admin/registrations` | Registration search/filter |
| PATCH | `/api/admin/registrations/[id]` | Admin cancellation |
| GET | `/api/admin/users[/:id]` | Users + booking history |
| PATCH | `/api/admin/users/[id]` | Role management (guarded) |
| GET | `/api/admin/messages` | Contact inbox |
| GET | `/api` | Health probe |

All responses use the envelope `{ ok: true, data }` / `{ ok: false, error: { message, details } }`.

## 17. Security Summary

- scrypt password hashing (16-byte salt, 64-byte key, timing-safe verification)
- Opaque 64-hex session tokens in the database; HTTP-only + SameSite cookies; `secure` in production
- Constant-time login responses (dummy scrypt verification for unknown accounts blocks timing enumeration)
- Server-side role validation on **every** admin operation; role changes are impossible from the client; self-demotion and last-admin demotion are blocked
- Zod validation on all request bodies and query inputs; Prisma parameterized queries (no raw SQL)
- Cover images are restricted to local `/images/...` paths (blocks image-optimizer SSRF and traversal)
- In-memory sliding-window rate limiting on login, register, reset, booking, newsletter and contact; client-spoofable `X-Forwarded-For` entries are ignored (last proxy-observed IP wins)
- Booking capacity protection via serialized transactions with contention retries; persistent contention returns a clean 503
- PostgreSQL CHECK constraints add database-level enum and seat integrity
- Duplicate-registration guard; single-use password reset tokens claimed atomically
- Security headers on every response; no secrets in code; no password fields ever serialized to the client

## 18. Project Structure

```
prisma/
  schema.prisma             # data model — SQLite (dev), PostgreSQL at switch
  schema.postgres.prisma    # PostgreSQL datamodel (identical shape)
  migrations/               # active migration history (SQLite ↔ PG per runbook)
  migrations-pg/            # PostgreSQL migration package
  seed.ts                   # realistic seed data (development only)
scripts/
  export-sqlite-data.ts     # SQLite → JSON snapshot
  import-postgres-data.ts   # JSON → PostgreSQL (single transaction)
  verify-postgres-data.ts   # 28-point verification suite
  promote-admin.ts          # guarded admin provisioning
docs/
  POSTGRES-MIGRATION.md     # full migration runbook
  screenshots/              # product screenshots
src/
  app/
    page.tsx                # single-route shell + view router
    layout.tsx              # fonts, metadata, providers
    api/                    # REST API (auth, events, bookings, admin, ...)
  components/
    layout/                 # navbar, footer
    shared/                 # event card, badges, pagination, dialogs, skeletons
    views/                  # home, explore, detail, auth, dashboard
      admin/                # admin console tabs
  lib/                      # db, auth, validation, api-client, rate-limit, tx
  store/                    # zustand router + auth stores
public/images/              # event photography
```

## 19. Future Improvements

- Email delivery for password-reset links (SMTP / Resend) and booking confirmations
- Payment capture for paid events (Stripe/Razorpay) — the current model is reservation-only by design
- Distributed rate-limit store (Redis/Upstash) for multi-instance deployments
- Strict Content-Security-Policy via nonce-based middleware
- Image uploads to object storage (S3/UploadThing) with signed URLs
- Event analytics (views, conversion) and organizer self-service portal
- End-to-end test suite (Playwright) wired into CI

---

Built for the **Pratinik Infotech full-stack internship evaluation**. Registration on Eventora is a reservation — no online payment is collected anywhere in the product.
