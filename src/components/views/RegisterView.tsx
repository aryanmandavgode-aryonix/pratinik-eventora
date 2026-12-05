'use client'

import { useEffect, useRef, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { CheckCircle2, Circle, CircleAlert, Loader2 } from 'lucide-react'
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
import { registerSchema } from '@/lib/validation'
import { useAppStore } from '@/store/app'
import { useAuthStore } from '@/store/auth'

type RegisterValues = z.infer<typeof registerSchema>

function firstNameOf(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name
}

export function RegisterView() {
  const navigate = useAppStore((s) => s.navigate)
  const setUser = useAuthStore((s) => s.setUser)
  const status = useAuthStore((s) => s.status)
  const skipRedirectRef = useRef(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '' },
  })

  // Visitors who open the register page while already signed in skip straight to the dashboard.
  useEffect(() => {
    if (status === 'authenticated' && !skipRedirectRef.current) {
      navigate('dashboard')
    }
  }, [status, navigate])

  const password = form.watch('password')

  const passwordChecks = [
    { label: 'At least 8 characters', met: password.length >= 8 },
    { label: 'At least one letter', met: /[A-Za-z]/.test(password) },
    { label: 'At least one number', met: /[0-9]/.test(password) },
  ]

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null)
    try {
      const data = await api<{ user: PublicUser }>('/api/auth/register', { method: 'POST', body: values })
      skipRedirectRef.current = true
      setUser(data.user)
      toast.success(`Welcome to Eventora, ${firstNameOf(data.user.name)}!`)
      const pending = useAppStore.getState().consumePendingRoute()
      navigate(pending?.name ?? 'dashboard', pending?.params)
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'
      setServerError(message)
      toast.error(message)
    }
  })

  const nameError = form.formState.errors.name
  const emailError = form.formState.errors.email
  const passwordError = form.formState.errors.password

  return (
    <AuthShell
      title="Create your account."
      subtitle="Free forever. Book your first event in minutes."
      footer={
        <span>
          Already have an account?{' '}
          <button
            type="button"
            onClick={() => navigate('login')}
            className="font-semibold text-brand-purple underline-offset-4 hover:text-brand-violet hover:underline"
          >
            Log in
          </button>
        </span>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="register-name">Full name</Label>
          <Input
            id="register-name"
            type="text"
            autoComplete="name"
            placeholder="Aarav Sharma"
            aria-invalid={nameError ? true : undefined}
            {...form.register('name')}
          />
          {nameError ? (
            <p className="text-xs text-destructive" role="alert">
              {nameError.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="register-email">Email</Label>
          <Input
            id="register-email"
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
          <Label htmlFor="register-password">Password</Label>
          <Input
            id="register-password"
            type="password"
            autoComplete="new-password"
            placeholder="Create a password"
            aria-invalid={passwordError ? true : undefined}
            {...form.register('password')}
          />
          <ul className="grid gap-1.5 pt-1" aria-label="Password requirements">
            {passwordChecks.map((check) => (
              <li key={check.label} className="flex items-center gap-2 text-xs">
                {check.met ? (
                  <CheckCircle2 className="size-3.5 shrink-0 text-emerald-500" aria-hidden />
                ) : (
                  <Circle className="size-3.5 shrink-0 text-muted-foreground/50" aria-hidden />
                )}
                <span className={check.met ? 'text-emerald-600' : 'text-muted-foreground'}>{check.label}</span>
              </li>
            ))}
          </ul>
          {passwordError ? (
            <p className="text-xs text-destructive" role="alert">
              {passwordError.message}
            </p>
          ) : null}
        </div>

        {serverError ? (
          <Alert variant="destructive" className="border-destructive/30 bg-destructive/10">
            <CircleAlert className="size-4" aria-hidden />
            <AlertTitle>Registration failed</AlertTitle>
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
              Creating account...
            </>
          ) : (
            'Create account'
          )}
        </Button>
      </form>
    </AuthShell>
  )
}
