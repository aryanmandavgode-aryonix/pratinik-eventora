/** Number & date formatting helpers (client-side, en-IN locale). */

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

export function formatINR(amount: number): string {
  return inrFormatter.format(amount)
}

export function formatPrice(amount: number): string {
  return amount === 0 ? 'Free' : formatINR(amount)
}

export function formatDate(value: string | Date): string {
  const date = new Date(value)
  return date.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function formatTime(value: string | Date): string {
  const date = new Date(value)
  return date.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

export function formatDateTime(value: string | Date): string {
  return `${formatDate(value)} · ${formatTime(value)}`
}

export interface DateBadgeParts {
  day: string
  month: string
  weekday: string
  year: string
}

export function dateParts(value: string | Date): DateBadgeParts {
  const date = new Date(value)
  return {
    day: String(date.getDate()).padStart(2, '0'),
    month: date.toLocaleString('en-IN', { month: 'short' }).toUpperCase(),
    weekday: date.toLocaleString('en-IN', { weekday: 'short' }).toUpperCase(),
    year: String(date.getFullYear()),
  }
}

export function isUpcoming(value: string | Date): boolean {
  return new Date(value).getTime() > Date.now()
}

export function daysUntil(value: string | Date): number {
  const diff = new Date(value).getTime() - Date.now()
  return Math.ceil(diff / (24 * 60 * 60 * 1000))
}

export function countdownLabel(value: string | Date): string {
  const days = daysUntil(value)
  if (days < 0) return 'Event ended'
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  if (days <= 30) return `In ${days} days`
  if (days <= 60) return `In ~${Math.round(days / 7)} weeks`
  return `In ~${Math.round(days / 30)} months`
}

export function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-IN').format(value)
}
