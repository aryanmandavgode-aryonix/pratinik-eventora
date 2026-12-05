/**
 * EVENTORA — Stage 2 of SQLite→PostgreSQL migration: data export.
 *
 * Exports every durable table from the current SQLite database into a single
 * JSON snapshot that scripts/import-postgres-data.ts can load into PostgreSQL.
 *
 * Ephemeral tables (sessions, password_reset_tokens) are intentionally NOT
 * exported: a production database must never inherit development session
 * tokens or reset tokens.
 *
 * Usage:  bun scripts/export-sqlite-data.ts [outputPath]
 * Output: db/migration/eventora-export-<timestamp>.json (+ .manifest.json)
 *
 * The export never modifies the source database.
 */
import { PrismaClient } from '@prisma/client'
import { createHash } from 'crypto'
import { mkdirSync, writeFileSync } from 'fs'
import { resolve } from 'path'

const db = new PrismaClient()

interface TableExport<T> {
  name: string
  rows: T[]
}

function sha256(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex')
}

async function main() {
  const outDir = resolve(process.cwd(), 'db/migration')
  mkdirSync(outDir, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
  const outPath = resolve(process.argv[2] ?? `${outDir}/eventora-export-${stamp}.json`)

  console.log('Reading SQLite database (read-only export)...')

  const [users, categories, events, bookings, newsletter, contact] = await Promise.all([
    db.user.findMany({ orderBy: { createdAt: 'asc' } }),
    db.category.findMany({ orderBy: { createdAt: 'asc' } }),
    db.event.findMany({ orderBy: { createdAt: 'asc' } }),
    db.booking.findMany({ orderBy: { createdAt: 'asc' } }),
    db.newsletterSubscriber.findMany({ orderBy: { createdAt: 'asc' } }),
    db.contactMessage.findMany({ orderBy: { createdAt: 'asc' } }),
  ])

  const tables: TableExport<unknown>[] = [
    { name: 'users', rows: users },
    { name: 'categories', rows: categories },
    { name: 'events', rows: events },
    { name: 'bookings', rows: bookings },
    { name: 'newsletter_subscribers', rows: newsletter },
    { name: 'contact_messages', rows: contact },
  ]

  const snapshot = {
    format: 'eventora-sqlite-export/1',
    exportedAt: new Date().toISOString(),
    sourceProvider: 'sqlite',
    targetProvider: 'postgresql',
    tables: tables.map((t) => ({
      name: t.name,
      rowCount: t.rows.length,
      checksum: sha256(t.rows),
    })),
    data: Object.fromEntries(tables.map((t) => [t.name, t.rows])),
  }

  writeFileSync(outPath, JSON.stringify(snapshot, null, 2))

  const manifest = {
    file: outPath,
    exportedAt: snapshot.exportedAt,
    tables: snapshot.tables,
    totalRows: snapshot.tables.reduce((sum, t) => sum + t.rowCount, 0),
  }
  writeFileSync(outPath.replace(/\.json$/, '.manifest.json'), JSON.stringify(manifest, null, 2))

  console.log(`Export written to ${outPath}`)
  for (const t of snapshot.tables) console.log(`  ${t.name.padEnd(24)} ${String(t.rowCount).padStart(6)} rows  sha256=${t.checksum.slice(0, 12)}…`)
  console.log(`  (sessions / password_reset_tokens intentionally excluded)`)
  console.log(`  Total rows: ${manifest.totalRows}`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
