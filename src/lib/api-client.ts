/** Typed fetch client for the EVENTORA API (consistent envelope handling). */

export class ApiError extends Error {
  status: number
  details?: unknown

  constructor(message: string, status: number, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

interface ApiEnvelope<T> {
  ok: boolean
  data?: T
  error?: { message: string; details?: unknown }
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
}

export async function api<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal } = options

  const res = await fetch(path, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
    cache: 'no-store',
    signal,
  })

  let json: ApiEnvelope<T> | null = null
  try {
    json = (await res.json()) as ApiEnvelope<T>
  } catch {
    // Non-JSON response (network error page, proxy failure, etc.)
  }

  if (!res.ok || !json?.ok) {
    throw new ApiError(
      json?.error?.message ?? 'Something went wrong. Please try again.',
      res.status,
      json?.error?.details,
    )
  }

  return json.data as T
}
