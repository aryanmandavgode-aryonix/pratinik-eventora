/**
 * Interactive-transaction resilience helpers.
 *
 * SQLite serializes writes through a single database lock. Under concurrent
 * load (e.g. several users booking the last seats simultaneously) Prisma's
 * interactive transactions can exceed their default maxWait/timeout and throw
 * transient contention errors (P1008 "timed out", P2028 "transaction already
 * closed", SQLITE_BUSY). These helpers give contended transactions room to
 * acquire the lock and retry the whole read-validate-write cycle safely.
 */

export const TRANSACTION_OPTIONS = {
  /** How long a queued transaction may wait for a free connection/lock. */
  maxWait: 10_000,
  /** Hard ceiling for the whole transaction once started. */
  timeout: 15_000,
} as const

export function isTransientTxError(error: unknown): boolean {
  const code = (error as { code?: string })?.code
  if (code === 'P1008' || code === 'P2028') return true
  const message = String((error as Error)?.message ?? '')
  return (
    message.includes('database is locked') ||
    message.includes('Transaction already closed') ||
    message.includes('SQLITE_BUSY')
  )
}

/**
 * Runs `fn` (which should start a fresh interactive transaction on every
 * call) up to `attempts` times, retrying only transient contention errors.
 * Non-transient errors and domain errors are rethrown immediately.
 */
export async function withTxRetry<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  let lastError: unknown
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await fn()
    } catch (error) {
      lastError = error
      if (attempt === attempts - 1 || !isTransientTxError(error)) throw error
      await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)))
    }
  }
  throw lastError
}
