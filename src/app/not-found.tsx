import Link from 'next/link'
import { Compass, Home } from 'lucide-react'
import { Button } from '@/components/ui/button'

/**
 * 404 page for direct URL access (the app itself routes views from `/`).
 */
export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-6 px-6 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-secondary text-brand-purple">
        <Compass className="size-7" aria-hidden />
      </div>
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-brand-violet">404</p>
        <h1 className="font-display text-3xl font-semibold text-brand-ink">
          This page took a different route.
        </h1>
        <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
          The page you are looking for does not exist. Head back to the homepage to keep
          exploring experiences.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link href="/">
          <Button className="h-11 rounded-full bg-brand-purple px-6 text-white hover:bg-brand-violet">
            <Home className="size-4" aria-hidden />
            Back home
          </Button>
        </Link>
      </div>
    </div>
  )
}
