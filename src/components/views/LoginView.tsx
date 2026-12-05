'use client'

import { useEffect, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { CircleAlert, Eye, EyeOff, Loader2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'
import { AuthShell } from '@/components/views/auth-shell'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api, ApiError } from '@/lib/api-client'
import type { PublicUser } from '@/lib/types'
import { loginSchema } from '@/lib/validation'
import { useAppStore } from '@/store/app'
import { useAuthStore } from '@/store/auth'

type LoginValues = z.infer<typeof loginSchema>

/**
 * Development-only demo quick-fill. Credentials live exclusively inside this
 * dev-gated block: `process.env.NODE_ENV` is replaced at build time, so a
 * production bundle contains neither the strings nor the UI below.
 */
const SHOW_DEMO_ACCOUNTS = process.env.NODE_ENV !== 'production'
const DEMO_USER = { email: 'demo@eventora.in', password: 'Demo@2025!' }
const DEMO_ADMIN = { email: 'admin@eventora.in', password: 'Admin@2025!' }

function firstNameOf(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name
}

export function LoginView() {
  const navigate = useAppStore((s) => s.navigate)
  const setUser = useAuthStore((s) => s.setUser)
  const status = useAuthStore((s) => s.status)
  const [showPassword, setShowPassword] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  // Visitors who open the login page while already signed in skip straight to the dashboard.
  // (After a successful login the view navigates away before this effect can run.)
  useEffect(() => {
    if (status === 'authenticated') {
      navigate('dashboard')
    }
  }, [status, navigate])

  const fillCredentials = (credentials: { email: string; password: string }) => {
    setServerError(null)
    form.clearErrors()
    form.setValue('email', credentials.email)
    form.setValue('password', credentials.password)
  }

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null)
    try {
      const data = await api<{ user: PublicUser }>('/api/auth/login', { method: 'POST', body: values })
      setUser(data.user)
      toast.success(`Welcome back, ${firstNameOf(data.user.name)}`)
      const pending = useAppStore.getState().consumePendingRoute()
      navigate(pending?.name ?? 'dashboard', pending?.params)
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'
      setServerError(message)
      toast.error(message)
    }
  })

  const emailError = form.formState.errors.email
  const passwordError = form.formState.errors.password

  return (
    <AuthShell
      title="Welcome back."
      subtitle="Log in to manage your bookings and events."
      footer={
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
          <span>
            New to Eventora?{' '}
            <button
              type="button"
              onClick={() => navigate('register')}
              className="font-semibold text-brand-purple underline-offset-4 hover:text-brand-violet hover:underline"
            >
              Create an account
            </button>
          </span>
          <button
            type="button"
            onClick={() => navigate('forgot')}
            className="text-left text-muted-foreground underline-offset-4 hover:text-brand-purple hover:underline sm:text-right"
          >
            Forgot password?
          </button>
        </div>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="login-email">Email</Label>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={emailError ? true : undefined}
            {...form.register('email')}
          />
          {emailError ? (
            <p className="text-xs text-destructive" role="alert">
              {emailError.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="login-password">Password</Label>
          <div className="relative">
            <Input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Your password"
              aria-invalid={passwordError ? true : undefined}
              className="pr-11"
              {...form.register('password')}
            />
            <button
              type="button"
              aria-label="Toggle password visibility"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-muted-foreground transition-colors hover:text-brand-ink"
            >
              {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            </button>
          </div>
          {passwordError ? (
            <p className="text-xs text-destructive" role="alert">
              {passwordError.message}
            </p>
          ) : null}
        </div>

        {serverError ? (
          <Alert variant="destructive" className="border-destructive/30 bg-destructive/10">
            <CircleAlert className="size-4" aria-hidden />
            <AlertTitle>Sign in failed</AlertTitle>
            <AlertDescription>{serverError}</AlertDescription>
          </Alert>
        ) : null}

        <Button
          type="submit"
          disabled={form.formState.isSubmitting}
          className="h-11 w-full rounded-full bg-brand-purple text-base text-white hover:bg-brand-violet"
        >
          {form.formState.isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Logging in...
            </>
          ) : (
            'Log in'
          )}
        </Button>

        {SHOW_DEMO_ACCOUNTS ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/60 p-4">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-brand-violet">Demo accounts</p>
            <p className="mt-1.5 text-xs text-muted-foreground">One click fills the form for evaluation. Development builds only.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => fillCredentials(DEMO_USER)}
                className="h-8 rounded-full border border-border bg-card px-3 text-xs hover:bg-accent"
              >
                Fill demo user
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => fillCredentials(DEMO_ADMIN)}
                className="h-8 rounded-full border border-border bg-card px-3 text-xs hover:bg-accent"
              >
                Fill admin
              </Button>
            </div>
          </div>
        ) : null}
      </form>
    </AuthShell>
  )
}
