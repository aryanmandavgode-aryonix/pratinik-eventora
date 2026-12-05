'use client'

import type { ReactNode } from 'react'

interface AuthShellProps {
  title: string
  subtitle: string
  children: ReactNode
  footer?: ReactNode
}

/**
 * Split-screen shell shared by every auth view: a decorative brand panel on
 * the left (desktop only) and a centered form column on the right.
 */
export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <div className="grid min-h-[calc(100vh-64px)] bg-background lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-brand-ink p-10 text-white lg:flex lg:flex-col xl:p-14">
        <div className="absolute inset-0 bg-grid-violet" aria-hidden />
        <div
          className="pointer-events-none absolute -right-24 top-24 size-80 rounded-full bg-brand-coral/25 blur-3xl"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -left-20 bottom-16 size-72 rounded-full bg-brand-orange/20 blur-3xl"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute right-16 top-1/2 size-56 rounded-full bg-brand-violet/25 blur-3xl"
          aria-hidden
        />
        <div className="relative z-10 flex flex-1 flex-col justify-between gap-12">
          <div className="flex items-center gap-2.5">
            <img src="/eventora-mark.svg" alt="Eventora logo" width={36} height={36} className="size-9" />
            <span className="font-display text-lg font-semibold tracking-[0.2em] text-white">EVENTORA</span>
          </div>
          <div className="space-y-5">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-brand-violet">
              Live moments, zero friction
            </p>
            <p className="font-display text-4xl leading-tight text-white xl:text-5xl">
              Every seat tells a story.
            </p>
            <p className="max-w-sm text-sm leading-relaxed text-white/70">
              Join thousands discovering concerts, conferences and food carnivals across India.
            </p>
          </div>
          <figure className="rounded-2xl border border-white/15 bg-white/10 p-5 text-white/80">
            <blockquote className="text-sm leading-relaxed">
              &ldquo;Booked in under a minute &mdash; the reference arrived instantly. Loved the no-payment
              reservation.&rdquo;
            </blockquote>
            <figcaption className="mt-4 flex items-center gap-3 text-xs">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-violet/60 font-semibold text-white">
                PS
              </span>
              <span>Priya S., Bengaluru</span>
            </figcaption>
          </figure>
        </div>
      </div>
      <div className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <img src="/eventora-mark.svg" alt="Eventora logo" width={32} height={32} className="size-8" />
            <span className="font-display text-base font-semibold tracking-[0.2em] text-brand-ink">EVENTORA</span>
          </div>
          <h1 className="font-display text-3xl font-semibold text-brand-ink">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{subtitle}</p>
          <div className="mt-8">{children}</div>
          {footer ? <div className="mt-8 space-y-2 text-sm text-muted-foreground">{footer}</div> : null}
        </div>
      </div>
    </div>
  )
}
