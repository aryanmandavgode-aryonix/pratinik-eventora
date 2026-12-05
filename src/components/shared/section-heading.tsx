'use client'

import { cn } from '@/lib/utils'

interface SectionHeadingProps {
  kicker?: string
  title: React.ReactNode
  description?: string
  align?: 'left' | 'center'
  className?: string
}

export function SectionHeading({
  kicker,
  title,
  description,
  align = 'left',
  className,
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3',
        align === 'center' && 'items-center text-center',
        className,
      )}
    >
      {kicker && (
        <p className="inline-flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.22em] text-brand-violet">
          {align === 'left' && <span className="h-px w-8 bg-brand-coral" aria-hidden />}
          {kicker}
          {align === 'center' && <span className="h-px w-8 bg-brand-coral" aria-hidden />}
        </p>
      )}
      <h2 className="font-display text-3xl font-semibold leading-tight text-brand-ink sm:text-4xl">
        {title}
      </h2>
      {description && (
        <p
          className={cn(
            'max-w-2xl text-base leading-relaxed text-muted-foreground',
            align === 'center' && 'mx-auto',
          )}
        >
          {description}
        </p>
      )}
    </div>
  )
}
