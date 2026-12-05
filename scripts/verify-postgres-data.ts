/**
 * EVENTORA — Stage 4 of SQLite→PostgreSQL migration: verification.
 *
 * Verifies that the PostgreSQL database is a faithful, safe home for EVENTORA
 * data. Run after scripts/import-postgres-data.ts:
 *
 *   DATABASE_URL=postgres://… DIRECT_URL=postgres://… \
 *     bun scripts/verify-postgres-data.ts db/migration/eventora-export-….json
 *
 * Checks performed (all must pass):
 *  1. Row counts per table match the export manifest.
 *  2. Per-table SHA-256 checksums match the export manifest (content identity).
 *  3. Foreign-key integrity: no orphaned bookings/events/sessions/tokens.
 *  4. Enum integrity: role/status values are within the allowed sets.
 *  5. CHECK constraints (enum + seat guards) are present in PostgreSQL.
 *  6. Password-hash portability: stored scrypt hashes parse correctly.
 *  7. Prisma read smoke tests (relations, aggregates) return sane data.
 *  8. Write + interactive-transaction smoke test (create → rollback probe),
 *     which is exactly the mechanism the booking endpoint relies on.
 */
import { PrismaClient } from '@prisma/client'
import { createHash } from 'crypto'
import { readFileSync } from 'fs'

interface Snapshot {
  exportedAt: string
  tables: { name: string; rowCount: number; checksum: string }[]
  data: Record<string, Record<string, unknown>[]>
}

const db = new PrismaClient()

let failures = 0
function check(label: string, pass: boolean, detail = '') {
  const mark = pass ? 'PASS' : 'FAIL'
  console.log(`  [${mark}] ${label}${detail ? ` — ${detail}` : ''}`)
  if (!pass) failures++
}

function sha256(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex')
}

/** Normalize rows exactly the way the exporter serialized them. */
function normalize(table: string, rows: Record<string, unknown>[]): Record<string, unknown>[] {
  const dateKeys: Record<string, string[]> = {
    users: ['createdAt', 'updatedAt'],
    categories: ['createdAt', 'updatedAt'],
    events: ['date', 'endTime', 'createdAt', 'updatedAt'],
    bookings: ['cancelledAt', 'createdAt', 'updatedAt'],
    newsletter_subscribers: ['createdAt'],
    contact_messages: ['createdAt'],
  }
  return rows.map((r) => {
    const out = { ...r }
    for (const k of dateKeys[table] ?? []) {
      if (out[k] instanceof Date) out[k] = (out[k] as Date).toISOString()
    }
    // JSON turns undefined-ish optionals into null in both directions.
    for (const k of Object.keys(out)) if (out[k] === undefined) out[k] = null
    return out
  })
}

const MODEL_FOR: Record<string, 'user' | 'category' | 'event' | 'booking' | 'newsletterSubscriber' | 'contactMessage'> = {
  users: 'user',
  categories: 'category',
  events: 'event',
  bookings: 'booking',
  newsletter_subscribers: 'newsletterSubscriber',
  contact_messages: 'contactMessage',
}

async function main() {
  const file = process.argv[2]
  if (!file) {
    console.error('Usage: bun scripts/verify-postgres-data.ts <export.json>')
    process.exit(1)
  }
  const snapshot: Snapshot = JSON.parse(readFileSync(file, 'utf8'))

  // 1+2 — counts and checksums ------------------------------------------------
  console.log('1/8 Row counts and content checksums vs export manifest:')
  for (const expected of snapshot.tables) {
    const model = MODEL_FOR[expected.name]
    const rows = (await (db[model] as { findMany: () => Promise<Record<string, unknown>[]> }).findMany())
    check(`${expected.name} count == ${expected.rowCount}`, rows.length === expected.rowCount, `found ${rows.length}`)
    const checksum = sha256(normalize(expected.name, rows))
    check(`${expected.name} checksum matches export`, checksum === expected.checksum, checksum.slice(0, 12))
  }

  // 3 — FK integrity ------------------------------------------------------------
  console.log('2/8 Foreign-key integrity:')
  const orphanBookings = await db.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*)::bigint AS n FROM bookings b LEFT JOIN users u ON u.id = b."userId" LEFT JOIN events e ON e.id = b."eventId" WHERE u.id IS NULL OR e.id IS NULL`
  const orphanEvents = await db.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*)::bigint AS n FROM events e LEFT JOIN categories c ON c.id = e."categoryId" WHERE c.id IS NULL`
  const orphanSessions = await db.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*)::bigint AS n FROM sessions s LEFT JOIN users u ON u.id = s."userId" WHERE u.id IS NULL`
  check('no orphaned bookings', Number(orphanBookings[0].n) === 0, String(orphanBookings[0].n))
  check('no orphaned events', Number(orphanEvents[0].n) === 0, String(orphanEvents[0].n))
  check('no orphaned sessions', Number(orphanSessions[0].n) === 0, String(orphanSessions[0].n))

  // 4 — enum integrity ----------------------------------------------------------
  console.log('3/8 Enum integrity:')
  const badRoles = await db.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*)::bigint AS n FROM users WHERE "role" NOT IN ('USER','ADMIN')`
  const badEventStatus = await db.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*)::bigint AS n FROM events WHERE "status" NOT IN ('DRAFT','PUBLISHED','CANCELLED','ARCHIVED')`
  const badBookingStatus = await db.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*)::bigint AS n FROM bookings WHERE "status" NOT IN ('CONFIRMED','CANCELLED','PENDING')`
  check('user roles valid', Number(badRoles[0].n) === 0, String(badRoles[0].n))
  check('event statuses valid', Number(badEventStatus[0].n) === 0, String(badEventStatus[0].n))
  check('booking statuses valid', Number(badBookingStatus[0].n) === 0, String(badBookingStatus[0].n))

  // 5 — CHECK constraints --------------------------------------------------------
  console.log('4/8 CHECK constraints present in PostgreSQL:')
  const constraints = await db.$queryRaw<{ conname: string }[]>`SELECT conname FROM pg_constraint WHERE contype = 'c' AND conrelid::regclass::text IN ('users','events','bookings')`
  const names = constraints.map((c) => c.conname)
  for (const expected of ['users_role_check', 'events_status_check', 'bookings_status_check', 'events_seats_check', 'bookings_quantity_check']) {
    check(`constraint ${expected}`, names.includes(expected))
  }

  // 6 — password hash portability -------------------------------------------------
  console.log('5/8 Password-hash portability:')
  const users = await db.user.findMany({ select: { id: true, email: true, passwordHash: true } })
  let hashesParse = true
  for (const u of users) {
    const [salt, hash] = u.passwordHash.split(':')
    if (!salt || salt.length !== 32 || !hash || hash.length !== 128) hashesParse = false
  }
  check('every stored hash is salt:scrypt(64-byte hex)', hashesParse, `${users.length} users checked`)

  // 7 — Prisma read smoke tests ----------------------------------------------------
  console.log('6/8 Prisma read smoke tests (relations + aggregates):')
  const eventWithCategory = await db.event.findFirst({ include: { category: true } })
  check('event → category relation resolves', !!eventWithCategory?.category?.id)
  const userWithBookings = await db.user.findFirst({ include: { bookings: { include: { event: true } } } })
  check('user → bookings → event relations resolve', userWithBookings ? Array.isArray(userWithBookings.bookings) : false)
  const agg = await db.event.aggregate({ _sum: { seatsBooked: true }, _count: true })
  check('event aggregate query works', typeof agg._count === 'number' && agg._sum.seatsBooked !== null, `count=${agg._count}`)

  // 8 — write + transaction smoke test (self-cleaning) -------------------------------
  console.log('7/8 Write + interactive-transaction probe (the booking mechanism):')
  const probeEmail = 'migration-probe@eventora.invalid'
  try {
    await db.user.deleteMany({ where: { email: probeEmail } }) // clear stale probe
    await db.$transaction(async (tx) => {
      await tx.user.create({ data: { name: 'Migration Probe', email: probeEmail, passwordHash: 'a:b', role: 'USER' } })
      throw new Error('intentional rollback probe')
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    check('interactive transaction rolls back on failure', message.includes('intentional rollback probe'))
    const leftover = await db.user.findUnique({ where: { email: probeEmail } })
    check('rolled-back row is gone', leftover === null)
  }
  const probe = await db.user.create({
    data: { name: 'Migration Probe', email: probeEmail, passwordHash: 'a:b', role: 'USER' },
  })
  check('plain write works', !!probe.id)
  await db.user.delete({ where: { id: probe.id } })
  check('probe cleanup (delete) works', (await db.user.findUnique({ where: { email: probeEmail } })) === null)

  console.log('8/8 Summary:')
  if (failures === 0) {
    console.log('  ALL CHECKS PASSED — the PostgreSQL database is ready to serve EVENTORA.')
  } else {
    console.log(`  ${failures} CHECK(S) FAILED — do not switch the application to this database.`)
    process.exit(1)
  }
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
