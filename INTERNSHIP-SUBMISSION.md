# INTERNSHIP PROJECT SUBMISSION REPORT

| | |
|---|---|
| **Project Title** | EVENTORA — Event Discovery & Booking Platform |
| **Organization** | Pratinik Infotech |
| **Project Number** | Project 2 — Full-Stack Development Internship |
| **Project Type** | Full-stack web application |
| **Live Artifacts** | Source repository + production deployment (Vercel) + managed PostgreSQL (Neon) |
| **Companion Document** | [README.md](README.md) — technical reference and deployment guide |

---

## 1. Problem Statement

Discovering local events and managing registrations is fragmented: event information lives in scattered social posts, registration is handled through ad-hoc forms or messaging apps, and organizers have no consolidated view of attendees or capacity. There is a need for a single platform where:

- attendees can discover events by category, city, date and interest, and reserve seats reliably;
- capacity is never exceeded, even under concurrent demand;
- organizers (administrators) can manage events, categories, registrations and users from one console;
- accounts, sessions and personal data are handled with production-grade security.

## 2. Objectives

1. Build a complete event management platform with real authentication, booking and an administrator console — every UI element functional against a live database.
2. Guarantee booking integrity: capacity protection, duplicate-registration prevention, server-computed totals and transactional seat release on cancellation.
3. Implement role-based administration (USER / ADMIN) with server-side authorization on every protected operation.
4. Ship production-quality engineering: validation, rate limiting, security headers, safe deployment configuration, and a reproducible database migration pipeline.
5. Prepare professional delivery artifacts: repository, professional README, deployment documentation and this submission report.

## 3. Scope

**In scope**
- Event discovery (search, category/city/date filters, sorting, pagination)
- Event detail pages with related events and countdown
- Account registration, login, logout, password reset (single-use, expiring tokens)
- Booking with quantity selection (reservation model — no payment collection)
- Booking cancellation with instant seat release; per-user booking history dashboard
- Administrator console: overview KPIs, event CRUD with publish lifecycle, category management, registration management, user role management, contact inbox
- Newsletter subscription and contact form stored in the database
- Production readiness: PostgreSQL migration pipeline, environment configuration, security review

**Out of scope (documented as future work)**
- Online payment processing (the product is reservation-only by design — no payment is collected anywhere)
- Email delivery for reset links and confirmations (token issuance is implemented; delivery requires an email provider)
- Organizer self-service portal (organizers are managed by administrators)
- Native mobile applications

## 4. Technologies Used

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router), React 19 |
| Language | TypeScript 5 (strict mode) |
| Styling / UI | Tailwind CSS 4, shadcn/ui (New York), Lucide icons, Framer Motion |
| Database / ORM | PostgreSQL 17 (Neon-ready) via Prisma ORM 6; SQLite for local development |
| Auth | Custom session authentication — scrypt hashing, DB session store, HTTP-only cookies |
| Validation | Zod 4 (shared client + server schemas) |
| Forms | React Hook Form + @hookform/resolvers |
| Data fetching | TanStack Query 5; Zustand for client state |
| Tooling | ESLint 9 (Next.js config), Prisma Migrate, custom migration scripts |

## 5. Functional Modules

1. **Public site module** — homepage (hero search, featured events, categories, trending), event discovery, event detail, newsletter, contact
2. **Authentication module** — register, login, logout, forgot/reset password
3. **Booking module** — reservation with capacity checks, duplicate guard, references, cancellation
4. **User dashboard module** — profile, stats, bookings by status (Upcoming / Past / Cancelled)
5. **Administrator console module** — overview, events, categories, registrations, users, messages
6. **Operations module** — health endpoint, guarded seed, guarded admin provisioning, migration tooling

## 6. Database Design

Eight tables modeled in Prisma with enforced relations:

| Table | Purpose | Key constraints |
|---|---|---|
| `users` | Accounts | `email` unique; indexed `role` |
| `sessions` | Server-side session store | `token` unique; FK → users (cascade) |
| `password_reset_tokens` | Single-use reset tokens | `token` unique; 15-min expiry; `usedAt` claim |
| `categories` | Event taxonomy | `name`, `slug` unique; FK-restrict from events |
| `events` | Event records | `slug` unique; indexed `(status, date)`, `city`, `categoryId`, `featured` |
| `bookings` | Reservations | `reference` unique; FKs → users, events (cascade); indexed status/createdAt |
| `newsletter_subscribers` | Subscriptions | `email` unique |
| `contact_messages` | Contact inbox | indexed `createdAt` |

**Integrity design**
- Foreign keys with explicit delete behaviour (`Cascade` for owned data, `Restrict` for referenced taxonomy)
- Enum-style fields enforced by Zod **and**, on PostgreSQL, by CHECK constraints: `users_role_check`, `events_status_check`, `bookings_status_check`
- Seat integrity guards: `seatsBooked` must satisfy `0 ≤ seatsBooked ≤ capacity`; `quantity > 0`
- All mutations run inside Prisma interactive transactions with contention retries

**Migration pipeline (SQLite → PostgreSQL)**
- `scripts/export-sqlite-data.ts` — read-only JSON snapshot with SHA-256 manifest
- `scripts/import-postgres-data.ts` — single-transaction import preserving IDs/timestamps; refuses non-empty targets
- `scripts/verify-postgres-data.ts` — 28-point verification (counts, checksums, FK orphans, enums, constraints, hash portability, transaction probes)
- PostgreSQL migration generated with `prisma migrate diff --from-empty` (reproducible, not schema-push)
- Result: 33 durable rows migrated with byte-identical checksums; 28/28 verification checks passed

## 7. Frontend Implementation

- **Architecture**: single-route experience (`/`) with a client-side view router — home, explore, detail, auth, dashboard and admin console are views over one Next.js App Router shell, backed by a real REST API under `/api/*`
- **State management**: TanStack Query for server state (queries, mutations, cache invalidation); Zustand stores for routing and auth
- **Forms**: React Hook Form + Zod resolvers — identical validation rules on client and server
- **Design system**: Tailwind CSS 4 + shadcn/ui; brand palette (deep purple `#5425C7`, vibrant violet `#8055E8`, coral `#FF6B6B`, orange `#FF9F43`, warm background `#FFF9F3`)
- **UX completeness**: loading skeletons, empty states, error boundaries (`error.tsx`, `global-error.tsx`), 404 page, toasts, confirmation dialogs, mobile navigation, responsive layouts from 360 px upward
- **Accessibility**: semantic landmarks, labelled controls, keyboard-navigable dialogs and menus

## 8. Backend Implementation

- **API layer**: 20 REST endpoints (route handlers) with a consistent envelope `{ ok, data } / { ok, error }`
- **Validation**: every body and query parameter parsed by Zod; invalid input returns 422 with field-level details
- **Authorization**: `requireUser` / `requireAdmin` guards resolve the DB session from the HTTP-only cookie; role checks are server-side only
- **Booking transaction**: read-validate-write inside one interactive transaction (capacity check → duplicate check → reference generation → create + seat increment); transient contention errors retried; persistent contention returns 503
- **Cancellation**: owner-only; sets `CANCELLED`, releases seats transactionally, blocked after event end
- **Admin operations**: event lifecycle (draft → published → cancelled → archived), safe delete (blocked while active bookings exist), guarded role promotion/demotion (self-demotion and last-admin demotion blocked)
- **Rate limiting**: in-memory sliding window per IP on login, register, reset, booking, newsletter and contact; proxy-trusting IP extraction (last `X-Forwarded-For` entry)
- **Health probe**: `GET /api` for uptime checks

## 9. Admin Panel

| Tab | Capabilities |
|---|---|
| Overview | 8 live KPIs, latest registrations, upcoming events with capacity bars, recent contact messages |
| Events | Search, status filter, publish/unpublish, cancel (auto-cancels active registrations), archive, safe delete, pagination |
| Event form | Create/edit with slug generator, category select, datetime pickers, price/capacity validation, preset cover picker, featured toggle |
| Categories | Create/edit/delete (deletion blocked while events assigned), icon + color customization |
| Registrations | Search by attendee/reference, filter by event and status, admin-side cancellation with seat release |
| Users | Search, booking aggregates, booking-history dialog, guarded role promotion/demotion |
| Messages | Contact inbox with handled flag |

Access control: unauthenticated → 401; authenticated non-admin → 403; admin → 200. Verified across all `/api/admin/*` endpoints.

## 10. Security Implementation

- **Password storage**: scrypt (16-byte random salt, 64-byte key), timing-safe comparison; dummy verification for unknown accounts equalizes login timing (anti-enumeration)
- **Sessions**: opaque 64-hex tokens stored server-side; HTTP-only, SameSite=Lax, `secure` in production; 7-day TTL with opportunistic purge
- **Password reset**: single-use tokens, 15-minute expiry, atomic claim, session revocation on success; tokens never disclosed to clients in production
- **Authorization**: role checks on every admin endpoint; client-side role manipulation impossible (role never accepted from client input)
- **Injection**: Prisma parameterized queries only; Zod validation on all inputs
- **Rate limiting**: sliding-window per IP on all sensitive endpoints
- **Headers**: `X-Content-Type-Options`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`; `X-Powered-By` removed
- **Image handling**: cover images restricted to local `/images/...` paths (SSRF/traversal prevention)
- **Data hygiene**: seed and admin-provisioning tools refuse to run in production unless explicitly overridden; development session/reset tokens are never migrated; demo credentials never exist in production unless the guarded seed is deliberately run
- **Database integrity**: PostgreSQL CHECK constraints for enums and seat bounds; FK-verified migration with checksum verification

## 11. Testing Methodology

**Static quality gates** (all executed during delivery):
- `npx prisma validate` — PASS
- `npx tsc --noEmit` (strict TypeScript) — PASS
- `npm run lint` (ESLint 9, Next.js rules) — PASS
- `npm run build` (production build; type errors fail the build) — PASS

**Database migration verification** (against a real PostgreSQL 17.4 server):
- `prisma migrate deploy` applied cleanly
- Import checksums byte-identical to the SQLite source (33 durable rows)
- `verify-postgres-data.ts` — 28/28 checks passed (counts, checksums, FK orphans, enums, CHECK constraints, hash portability, Prisma read/write/transaction probes)

**Functional API suite** (against the PostgreSQL-backed production build, 28/29 automated checks passed; the one flagged case was manually verified as intended behaviour):
- Health, discovery (search/city/total), registration (incl. duplicate rejection), login (demo/admin/bad-password), session resolution
- Booking creation, server-computed totals, duplicate rejection (409), guest rejection (401)
- Owner cancellation with seat release (170 → 168), double-cancel rejection (409), IDOR probe (404)
- Admin authorization matrix (401/403/200), event create/edit/delete, admin-side cancellation
- **Concurrency probe**: 5 parallel bookings on a capacity-2 event — exactly 2 succeeded, `seatsBooked == 2`, no oversell
- Safe-delete guard: deletion blocked (409) while active bookings exist — verified as designed

**Manual browser QA** (performed during development): full flows for discovery, booking, cancellation, dashboard, admin console and responsive layouts at mobile/tablet/desktop widths.

## 12. Deployment Details

- **Target platform**: Vercel (Next.js native) with **Neon PostgreSQL**
- **Configuration**: `DATABASE_URL` (pooled endpoint) + `DIRECT_URL` (direct endpoint) set as Vercel Production environment variables; never committed to the repository
- **Build pipeline**: `postinstall` runs `prisma generate`; `next build` produces the production bundle; type errors fail the build
- **Migrations**: `prisma migrate deploy` (production-safe, non-destructive) applied against Neon via `DIRECT_URL`
- **Data migration**: export → import → verify pipeline (see §6) preserves all existing accounts, events, categories, bookings and subscribers
- **Environment separation**: SQLite locally; PostgreSQL in production; development seed/provisioning tools production-gated
- **Operations**: `GET /api` health probe; rollout documented in `README.md §14` and `docs/POSTGRES-MIGRATION.md`

## 13. Project Outcomes

- A fully functional event management platform covering discovery → booking → administration end-to-end, with every UI element operating against a real database
- Verified booking integrity under concurrency (zero oversell in a 5-way race) and complete authorization coverage
- A reproducible, verified SQLite → PostgreSQL migration (28/28 integrity checks) with rollback safety
- Production-grade security posture (hashing, sessions, tokens, rate limiting, headers, DB constraints) validated by functional probes
- Professional delivery artifacts: clean repository (no secrets), professional README, migration runbook and this report

## 14. Future Scope

1. Email delivery (password-reset links, booking confirmations) via SMTP/Resend
2. Payment capture for paid events (Stripe/Razorpay) — the reservation-only model is intentionally retained for this submission
3. Distributed rate limiting (Redis/Upstash) for multi-instance deployments
4. Strict Content-Security-Policy via nonce-based middleware
5. Object-storage image uploads with signed URLs
6. Organizer self-service portal and event analytics
7. End-to-end browser test suite (Playwright) wired into CI

---

*Submitted for the Pratinik Infotech Full-Stack Development Internship evaluation — Project 2.*
*Note: EVENTORA uses reservation-only bookings; no payment processing is implemented or claimed.*
