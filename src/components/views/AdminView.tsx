'use client'

import { motion } from 'framer-motion'
import {
  ArrowLeft,
  CalendarPlus,
  CirclePlus,
  ExternalLink,
  LayoutDashboard,
  LockKeyhole,
  Shapes,
  ShieldAlert,
  Ticket,
  Users,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { EmptyState } from '@/components/shared/empty-state'
import { StatCardSkeleton } from '@/components/shared/skeletons'
import { cn } from '@/lib/utils'
import { useAppStore } from '@/store/app'
import { useAuthStore } from '@/store/auth'
import { OverviewTab } from './admin/overview-tab'
import { EventsTab } from './admin/events-tab'
import { EventFormTab } from './admin/event-form-tab'
import { CategoriesTab } from './admin/categories-tab'
import { RegistrationsTab } from './admin/registrations-tab'
import { UsersTab } from './admin/users-tab'

const PRIMARY_BUTTON = 'rounded-full bg-brand-purple text-white hover:bg-brand-violet'

interface NavItem {
  tab: string
  label: string
  icon: LucideIcon
}

const NAV_ITEMS: NavItem[] = [
  { tab: 'overview', label: 'Overview', icon: LayoutDashboard },
  { tab: 'events', label: 'Events', icon: CalendarPlus },
  { tab: 'event-form', label: 'New event', icon: CirclePlus },
  { tab: 'categories', label: 'Categories', icon: Shapes },
  { tab: 'registrations', label: 'Registrations', icon: Ticket },
  { tab: 'users', label: 'Users', icon: Users },
]

function AdminLoadingState() {
  return (
    <div
      className="flex min-h-[60vh] items-center justify-center px-4 py-8"
      aria-busy="true"
      aria-label="Loading admin console"
    >
      <div className="grid w-full max-w-3xl grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCardSkeleton />
        <StatCardSkeleton />
        <StatCardSkeleton />
      </div>
    </div>
  )
}

function SignInPrompt({ tab }: { tab: string }) {
  const navigate = useAppStore((s) => s.navigate)
  const setPendingRoute = useAppStore((s) => s.setPendingRoute)

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-16">
      <EmptyState
        icon={LockKeyhole}
        title="Sign in to continue"
        description="The admin console requires an Eventora account."
        action={
          <Button
            type="button"
            className={PRIMARY_BUTTON}
            onClick={() => {
              setPendingRoute({ name: 'admin', params: { tab } })
              navigate('login')
            }}
          >
            Log in
          </Button>
        }
      />
    </div>
  )
}

function AdminOnlyPrompt() {
  const navigate = useAppStore((s) => s.navigate)

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-16">
      <EmptyState
        icon={ShieldAlert}
        title="Admin access required"
        description="This area is limited to Eventora administrators. If you believe this is a mistake, contact the team."
        action={
          <Button type="button" variant="outline" className="rounded-full" onClick={() => navigate('events')}>
            Back to events
          </Button>
        }
      />
    </div>
  )
}

export function AdminView({ tab }: { tab: string }) {
  const navigate = useAppStore((s) => s.navigate)
  const params = useAppStore((s) => s.route.params)
  const status = useAuthStore((s) => s.status)
  const user = useAuthStore((s) => s.user)

  if (status === 'loading') return <AdminLoadingState />
  if (!user) return <SignInPrompt tab={tab} />
  if (user.role !== 'ADMIN') return <AdminOnlyPrompt />

  const navItems = NAV_ITEMS.map((item) =>
    item.tab === 'event-form' && params.id ? { ...item, label: 'Edit event' } : item,
  )

  const handleTabNavigate = (nextTab: string) => {
    if (nextTab === 'event-form' && params.id) {
      navigate('admin', { tab: nextTab, id: params.id })
    } else {
      navigate('admin', { tab: nextTab })
    }
  }

  function renderTab() {
    switch (tab) {
      case 'events':
        return <EventsTab />
      case 'event-form':
        return <EventFormTab />
      case 'categories':
        return <CategoriesTab />
      case 'registrations':
        return <RegistrationsTab />
      case 'users':
        return <UsersTab />
      default:
        return <OverviewTab />
    }
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid gap-8 lg:grid-cols-[230px_1fr]">
        {/* min-w-0 lets the grid item shrink so the nav scrolls inside, not the page. */}
        <div className="col-span-full min-w-0 lg:hidden">
          <nav
            aria-label="Admin sections"
            className="overflow-x-auto rounded-2xl border bg-card p-2 fancy-scroll"
          >
            <div className="flex gap-2">
              {navItems.map((item) => {
                const Icon = item.icon
                const active = tab === item.tab
                return (
                  <button
                    key={item.tab}
                    type="button"
                    onClick={() => handleTabNavigate(item.tab)}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                      active
                        ? 'bg-secondary text-brand-purple'
                        : 'text-muted-foreground hover:bg-muted hover:text-brand-ink',
                    )}
                  >
                    <Icon className="size-4 shrink-0" aria-hidden />
                    {item.label}
                  </button>
                )
              })}
            </div>
          </nav>
        </div>

        <aside
          aria-label="Admin sections"
          className="hidden flex-col gap-1 self-start lg:sticky lg:top-8 lg:flex"
        >
          <div className="mb-3 px-2">
            <p className="font-display text-lg font-semibold text-brand-ink">Eventora Admin</p>
            <span className="mt-1.5 inline-flex items-center rounded-full bg-secondary px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.22em] text-brand-purple">
              Console
            </span>
          </div>

          <nav className="flex flex-col gap-1" aria-label="Admin navigation">
            {navItems.map((item) => {
              const Icon = item.icon
              const active = tab === item.tab
              return (
                <button
                  key={item.tab}
                  type="button"
                  onClick={() => handleTabNavigate(item.tab)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-colors',
                    active
                      ? 'bg-secondary text-brand-purple'
                      : 'text-muted-foreground hover:bg-muted hover:text-brand-ink',
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden />
                  {item.label}
                </button>
              )
            })}
          </nav>

          <div className="mt-auto pt-6">
            <Separator className="mb-4" />
            <Button
              type="button"
              variant="ghost"
              className="w-full justify-start gap-2.5 rounded-xl px-3.5 text-muted-foreground"
              onClick={() => navigate('home')}
            >
              <ArrowLeft className="size-4" aria-hidden />
              Back to site
            </Button>
            <p className="mt-2 flex items-center gap-1.5 px-3.5 text-xs text-muted-foreground">
              <ExternalLink className="size-3" aria-hidden />
              View public site
            </p>
          </div>
        </aside>

        <main className="min-w-0">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
          >
            {renderTab()}
          </motion.div>
        </main>
      </div>
    </div>
  )
}
