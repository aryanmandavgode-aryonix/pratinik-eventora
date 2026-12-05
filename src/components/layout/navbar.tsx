'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { CalendarDays, LayoutDashboard, LogOut, Menu, ShieldCheck, Ticket } from 'lucide-react'
import Image from 'next/image'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { useAppStore, type RouteName } from '@/store/app'
import { useAuthStore } from '@/store/auth'
import { initials } from '@/lib/format'
import { cn } from '@/lib/utils'

const NAV_LINKS: Array<{ label: string; route: RouteName; params?: RouteParameters }> = [
  { label: 'Home', route: 'home' },
  { label: 'Explore Events', route: 'events' },
  { label: 'Categories', route: 'home', params: { scrollTo: 'categories' } },
  { label: 'About', route: 'about' },
  { label: 'Contact', route: 'contact' },
]

type RouteParameters = Record<string, string | undefined>

export function Navbar() {
  const navigate = useAppStore((s) => s.navigate)
  const routeName = useAppStore((s) => s.route.name)
  const { user, status, logout } = useAuthStore()
  const [mobileOpen, setMobileOpen] = useState(false)

  const go = (link: (typeof NAV_LINKS)[number]) => {
    setMobileOpen(false)
    navigate(link.route, link.params)
  }

  const active = (link: (typeof NAV_LINKS)[number]) =>
    routeName === link.route && !link.params?.scrollTo

  return (
    <header className="sticky top-0 z-50 border-b border-border/70 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => navigate('home')}
          className="flex items-center gap-2.5"
          aria-label="Eventora home"
        >
          <Image
            src="/eventora-mark.svg"
            alt=""
            width={34}
            height={34}
            className="size-8 rounded-lg"
          />
          <span className="font-display text-xl font-bold tracking-tight text-brand-ink">
            EVENTORA
          </span>
        </button>

        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => (
            <button
              key={link.label}
              type="button"
              onClick={() => go(link)}
              className={cn(
                'rounded-full px-3.5 py-2 text-sm font-medium transition-colors',
                active(link)
                  ? 'bg-secondary text-brand-purple'
                  : 'text-muted-foreground hover:bg-muted hover:text-brand-ink',
              )}
            >
              {link.label}
            </button>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          {status === 'loading' ? (
            <>
              <Skeleton className="h-9 w-16 rounded-full" />
              <Skeleton className="h-9 w-20 rounded-full" />
            </>
          ) : user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-2 rounded-full border border-border bg-card py-1 pl-1 pr-3 transition-colors hover:bg-muted"
                  aria-label="Account menu"
                >
                  <Avatar className="size-8">
                    <AvatarFallback className="bg-brand-purple text-xs font-bold text-white">
                      {initials(user.name)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="max-w-32 truncate text-sm font-medium text-brand-ink">
                    {user.name.split(' ')[0]}
                  </span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel>
                  <p className="text-sm font-semibold text-brand-ink">{user.name}</p>
                  <p className="text-xs font-normal text-muted-foreground">{user.email}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate('dashboard')}>
                  <Ticket className="mr-2 size-4 text-brand-violet" aria-hidden />
                  My bookings
                </DropdownMenuItem>
                {user.role === 'ADMIN' && (
                  <DropdownMenuItem onClick={() => navigate('admin', { tab: 'overview' })}>
                    <ShieldCheck className="mr-2 size-4 text-brand-coral" aria-hidden />
                    Admin dashboard
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => void logout()}
                  className="text-destructive focus:text-destructive"
                >
                  <LogOut className="mr-2 size-4" aria-hidden />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button
                variant="ghost"
                className="rounded-full"
                onClick={() => navigate('login')}
              >
                Log in
              </Button>
              <Button
                className="rounded-full bg-brand-purple hover:bg-brand-violet"
                onClick={() => navigate('register')}
              >
                Sign up free
              </Button>
            </>
          )}
        </div>

        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="rounded-full lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="size-5" aria-hidden />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-80 p-0">
            <SheetHeader className="border-b border-border p-5 text-left">
              <SheetTitle className="flex items-center gap-2 font-display text-lg text-brand-ink">
                <Image src="/eventora-mark.svg" alt="" width={28} height={28} />
                EVENTORA
              </SheetTitle>
            </SheetHeader>
            <motion.div
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              className="flex h-[calc(100%-76px)] flex-col justify-between p-5"
            >
              <nav aria-label="Mobile" className="flex flex-col gap-1">
                {NAV_LINKS.map((link) => (
                  <button
                    key={link.label}
                    type="button"
                    onClick={() => go(link)}
                    className={cn(
                      'rounded-xl px-4 py-3 text-left text-sm font-medium transition-colors',
                      active(link)
                        ? 'bg-secondary text-brand-purple'
                        : 'text-muted-foreground hover:bg-muted hover:text-brand-ink',
                    )}
                  >
                    {link.label}
                  </button>
                ))}
              </nav>
              <div className="flex flex-col gap-2">
                {status === 'loading' ? (
                  <Skeleton className="h-11 w-full rounded-full" />
                ) : user ? (
                  <>
                    <div className="mb-2 flex items-center gap-3 rounded-2xl border border-border bg-card p-3">
                      <Avatar className="size-10">
                        <AvatarFallback className="bg-brand-purple text-sm font-bold text-white">
                          {initials(user.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-brand-ink">{user.name}</p>
                        <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      className="justify-start rounded-full"
                      onClick={() => {
                        setMobileOpen(false)
                        navigate('dashboard')
                      }}
                    >
                      <Ticket className="mr-2 size-4" aria-hidden />
                      My bookings
                    </Button>
                    {user.role === 'ADMIN' && (
                      <Button
                        variant="outline"
                        className="justify-start rounded-full"
                        onClick={() => {
                          setMobileOpen(false)
                          navigate('admin', { tab: 'overview' })
                        }}
                      >
                        <ShieldCheck className="mr-2 size-4" aria-hidden />
                        Admin dashboard
                      </Button>
                    )}
                    <Button
                      variant="destructive"
                      className="justify-start rounded-full"
                      onClick={() => {
                        setMobileOpen(false)
                        void logout()
                      }}
                    >
                      <LogOut className="mr-2 size-4" aria-hidden />
                      Log out
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      variant="outline"
                      className="rounded-full"
                      onClick={() => {
                        setMobileOpen(false)
                        navigate('login')
                      }}
                    >
                      Log in
                    </Button>
                    <Button
                      className="rounded-full bg-brand-purple hover:bg-brand-violet"
                      onClick={() => {
                        setMobileOpen(false)
                        navigate('register')
                      }}
                    >
                      <LayoutDashboard className="mr-2 size-4" aria-hidden />
                      Sign up free
                    </Button>
                  </>
                )}
                <p className="mt-2 flex items-center gap-1.5 px-1 text-[11px] text-muted-foreground">
                  <CalendarDays className="size-3.5" aria-hidden />
                  Registration is a reservation — no online payment collected.
                </p>
              </div>
            </motion.div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  )
}
