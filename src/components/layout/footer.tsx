'use client'

import { useQuery } from '@tanstack/react-query'
import { Mail, MapPin, ShieldCheck } from 'lucide-react'
import Image from 'next/image'
import { api } from '@/lib/api-client'
import { useAppStore } from '@/store/app'
import { useAuthStore } from '@/store/auth'
import { CategoryIcon } from '@/components/shared/category-icon'
import type { CategoryDto } from '@/lib/types'

export function Footer() {
  const navigate = useAppStore((s) => s.navigate)
  const user = useAuthStore((s) => s.user)
  const currentYear = new Date().getFullYear()

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api<CategoryDto[]>('/api/categories'),
  })

  return (
    <footer className="mt-auto bg-brand-ink text-brand-cream/80">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="flex items-center gap-2.5"
              aria-label="Eventora home"
            >
              <Image src="/eventora-mark.svg" alt="" width={32} height={32} className="rounded-lg" />
              <span className="font-display text-xl font-bold tracking-tight text-white">
                EVENTORA
              </span>
            </button>
            <p className="max-w-xs text-sm leading-relaxed text-brand-cream/60">
              Discover extraordinary events, connect with people, and experience unforgettable
              moments across India.
            </p>
            <p className="inline-flex items-start gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs leading-relaxed text-brand-cream/70">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-orange" aria-hidden />
              Registrations are reservations. No online payment is collected on Eventora.
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">Discover</h3>
            <ul className="space-y-2 text-sm">
              {(
                [
                  ['Home', 'home', {}],
                  ['Explore Events', 'events', {}],
                  ['About Eventora', 'about', {}],
                  ['Contact Us', 'contact', {}],
                ] as const
              ).map(([label, routeName, params]) => (
                <li key={label}>
                  <button
                    type="button"
                    onClick={() => navigate(routeName, params)}
                    className="transition-colors hover:text-white"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">Categories</h3>
            <ul className="space-y-2 text-sm">
              {(categories ?? []).slice(0, 6).map((category) => (
                <li key={category.id}>
                  <button
                    type="button"
                    onClick={() => navigate('events', { category: category.slug })}
                    className="inline-flex items-center gap-2 transition-colors hover:text-white"
                  >
                    <CategoryIcon name={category.icon} className="size-3.5" />
                    {category.name}
                  </button>
                </li>
              ))}
              {!categories && (
                <>
                  <li className="h-4 w-24 animate-pulse rounded bg-white/10" />
                  <li className="h-4 w-20 animate-pulse rounded bg-white/10" />
                </>
              )}
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
              {user ? 'Your account' : 'Get started'}
            </h3>
            <ul className="space-y-2 text-sm">
              {user ? (
                <>
                  <li>
                    <button
                      type="button"
                      onClick={() => navigate('dashboard')}
                      className="transition-colors hover:text-white"
                    >
                      My bookings
                    </button>
                  </li>
                  {user.role === 'ADMIN' && (
                    <li>
                      <button
                        type="button"
                        onClick={() => navigate('admin', { tab: 'overview' })}
                        className="transition-colors hover:text-white"
                      >
                        Admin dashboard
                      </button>
                    </li>
                  )}
                </>
              ) : (
                <>
                  <li>
                    <button
                      type="button"
                      onClick={() => navigate('register')}
                      className="transition-colors hover:text-white"
                    >
                      Create an account
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => navigate('login')}
                      className="transition-colors hover:text-white"
                    >
                      Log in
                    </button>
                  </li>
                </>
              )}
              <li className="pt-1">
                <a
                  href="mailto:hello@eventora.in"
                  className="inline-flex items-center gap-2 transition-colors hover:text-white"
                >
                  <Mail className="size-4 text-brand-coral" aria-hidden />
                  hello@eventora.in
                </a>
              </li>
              <li className="inline-flex items-center gap-2 text-brand-cream/60">
                <MapPin className="size-4 text-brand-violet" aria-hidden />
                Bengaluru · Mumbai · Delhi NCR
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-brand-cream/50 sm:flex-row">
          <p>© {currentYear} Eventora. All rights reserved.</p>
          <p>
            Built as Project 2 for the{' '}
            <span className="font-medium text-brand-cream/80">Pratinik Infotech</span> full-stack
            internship.
          </p>
        </div>
      </div>
    </footer>
  )
}
