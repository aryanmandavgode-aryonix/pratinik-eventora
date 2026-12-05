/**
 * EVENTORA — Stage 3 of SQLite→PostgreSQL migration: data import.
 *
 * Loads a JSON snapshot produced by scripts/export-sqlite-data.ts into the
 * PostgreSQL database, preserving primary keys, timestamps and relationships.
 *
 * Safety rules:
 *  - Connects through DIRECT_URL (direct endpoint) so interactive transactions
 *    work even when DATABASE_URL points at a pooled endpoint (e.g. Neon).
 *  - Refuses to run when the target already contains rows, unless
 *    ALLOW_OVERWRITE=yes is set (the script still only ever ADDS rows).
 *  - The whole import runs inside ONE interactive transaction: either every
 *    row lands or nothing changes.
 *
 * Usage:
 *   DATABASE_URL=postgres://… DIRECT_URL=postgres://… \
 *     bun scripts/import-postgres-data.ts db/migration/eventora-export-….json
 */
import { PrismaClient } from '@prisma/client'
import { readFileSync } from 'fs'

interface Snapshot {
  format: string
  exportedAt: string
  tables: { name: string; rowCount: number; checksum: string }[]
  data: Record<string, Record<string, unknown>[]>
}

type Tx = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0]

function reviveDates(row: Record<string, unknown>, keys: string[]): Record<string, unknown> {
  const out = { ...row }
  for (const key of keys) {
    if (out[key] !== null && out[key] !== undefined) out[key] = new Date(out[key] as string)
  }
  return out
}

async function main() {
  const file = process.argv[2]
  if (!file) {
    console.error('Usage: bun scripts/import-postgres-data.ts <export.json>')
    process.exit(1)
  }
  const directUrl = process.env.DIRECT_URL || process.env.DATABASE_URL
  if (!process.env.DATABASE_URL || !process.env.DATABASE_URL.startsWith('postgres')) {
    console.error('Refusing to run: set DATABASE_URL to the PostgreSQL connection string first.')
    process.exit(1)
  }
  if (!directUrl) {
    console.error('Refusing to run: set DIRECT_URL (direct, unpooled endpoint) for the import transaction.')
    process.exit(1)
  }

  // Direct endpoint (bypasses PgBouncer) so the interactive transaction is safe.
  const db = new PrismaClient({ datasources: { db: { url: directUrl } } })
  try {
    await runImport(db, file)
  } finally {
    await db.$disconnect()
  }
}

async function runImport(db: PrismaClient, file: string) {
  const snapshot: Snapshot = JSON.parse(readFileSync(file, 'utf8'))
  if (snapshot.format !== 'eventora-sqlite-export/1') {
    console.error(`Unsupported export format: ${snapshot.format}`)
    process.exit(1)
  }

  console.log(`Snapshot exported at ${snapshot.exportedAt} (${snapshot.tables.length} tables)`)

  // ---- pre-flight: target must be empty ------------------------------------
  const existing = await db.user.count()
  if (existing > 0 && process.env.ALLOW_OVERWRITE !== 'yes') {
    console.error(`Refusing to import: target PostgreSQL database already has ${existing} user(s).`)
    console.error('Run against an empty database, or set ALLOW_OVERWRITE=yes to append anyway.')
    process.exit(1)
  }

  const users = snapshot.data.users.map((r) => reviveDates(r, ['createdAt', 'updatedAt']))
  const categories = snapshot.data.categories.map((r) => reviveDates(r, ['createdAt', 'updatedAt']))
  const events = snapshot.data.events.map((r) => reviveDates(r, ['date', 'endTime', 'createdAt', 'updatedAt']))
  const bookings = snapshot.data.bookings.map((r) => reviveDates(r, ['cancelledAt', 'createdAt', 'updatedAt']))
  const subscribers = snapshot.data.newsletter_subscribers.map((r) => reviveDates(r, ['createdAt']))
  const contacts = snapshot.data.contact_messages.map((r) => reviveDates(r, ['createdAt']))

  console.log('Importing inside a single transaction (users → categories → events → bookings → subscribers → messages)...')

  const result = await db.$transaction(
    async (tx: Tx) => {
      const counts: Record<string, number> = {}
      if (users.length) counts.users = (await tx.user.createMany({ data: users as never })).count
      if (categories.length) counts.categories = (await tx.category.createMany({ data: categories as never })).count
      if (events.length) counts.events = (await tx.event.createMany({ data: events as never })).count
      if (bookings.length) counts.bookings = (await tx.booking.createMany({ data: bookings as never })).count
      if (subscribers.length) counts.newsletter_subscribers = (await tx.newsletterSubscriber.createMany({ data: subscribers as never })).count
      if (contacts.length) counts.contact_messages = (await tx.contactMessage.createMany({ data: contacts as never })).count
      return counts
    },
    { timeout: 60_000, maxWait: 20_000 },
  )

  console.log('Import complete:')
  for (const [table, count] of Object.entries(result)) {
    console.log(`  ${table.padEnd(24)} ${String(count).padStart(6)} rows inserted`)
  }
  console.log('Next step: bun scripts/verify-postgres-data.ts <export.json>')
}

main()
  .catch((error) => {
    console.error('Import failed (transaction rolled back):', error)
    process.exit(1)
  })
