/**
 * Development-only administrator provisioning.
 * Usage: bun run admin:provision <email>
 *
 * Promotes an existing registered account to ADMIN. Refuses to run in
 * production unless ALLOW_ADMIN_PROVISIONING=yes is set explicitly.
 */
import { PrismaClient } from '@prisma/client'

const db = new PrismaClient()

async function main() {
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_ADMIN_PROVISIONING !== 'yes') {
    console.error('Refusing to run: admin provisioning is a development-only command.')
    console.error('Set ALLOW_ADMIN_PROVISIONING=yes to override in production.')
    process.exit(1)
  }

  const argEmail = process.argv[2]?.trim().toLowerCase()
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const email = argEmail || envEmail

  if (!email) {
    console.error('Usage: bun run admin:provision <email>')
    process.exit(1)
  }

  const user = await db.user.findUnique({ where: { email } })
  if (!user) {
    console.error(`No account found for ${email}. Register the account first, then run this command.`)
    process.exit(1)
  }

  await db.user.update({ where: { id: user.id }, data: { role: 'ADMIN' } })
  console.log(`Done. ${email} is now an ADMIN.`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
