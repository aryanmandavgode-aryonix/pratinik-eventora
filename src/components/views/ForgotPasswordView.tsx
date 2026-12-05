'use client'

import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { CheckCircle2, CircleAlert, Info, Loader2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'
import { AuthShell } from '@/components/views/auth-shell'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api, ApiError } from '@/lib/api-client'
import { forgotPasswordSchema } from '@/lib/validation'
import { useAppStore } from '@/store/app'

type ForgotValues = z.infer<typeof forgotPasswordSchema>

interface ForgotPasswordResponse {
  message: string
  devToken?: string
}

function truncateToken(token: string): string {
  if (token.length <= 20) return token
  return `${token.slice(0, 12)}...${token.slice(-6)}`
}

export function ForgotPasswordView() {
  const navigate = useAppStore((s) => s.navigate)
  const [result, setResult] = useState<ForgotPasswordResponse | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm<ForgotValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  })

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null)
    try {
      const data = await api<ForgotPasswordResponse>('/api/auth/forgot-password', {
        method: 'POST',
        body: values,
      })
      setResult(data)
      toast.success(data.message)
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'
      setServerError(message)
      toast.error(message)
    }
  })

  const emailError = form.formState.errors.email
  const devToken = result?.devToken

  return (
    <AuthShell
      title="Reset your password."
      subtitle="Enter the email linked to your account and we will help you set a new one."
      footer={
        <span>
          Remembered it?{' '}
          <button
            type="button"
            onClick={() => navigate('login')}
            className="font-semibold text-brand-purple underline-offset-4 hover:text-brand-violet hover:underline"
          >
            Back to login
          </button>
        </span>
      }
    >
      {result ? (
        <div className="space-y-5 rounded-3xl border bg-card p-6 shadow-card-sm">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-emerald-500" aria-hidden />
            <div className="space-y-1">
              <p className="font-display text-lg font-semibold text-brand-ink">Check your inbox</p>
              <p className="text-sm leading-relaxed text-muted-foreground">{result.message}</p>
            </div>
          </div>
          <div className="flex gap-3 rounded-2xl border border-brand-orange/30 bg-accent p-4">
            <Info className="mt-0.5 size-4 shrink-0 text-brand-orange" aria-hidden />
            <p className="text-sm leading-relaxed text-accent-foreground">
              No email provider is configured in this environment &mdash; in development the reset token is
              returned below.
            </p>
          </div>
          {devToken ? (
            <div className="space-y-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.22em] text-brand-violet">
                  Development reset token
                </p>
                <code className="mt-2 block rounded-xl bg-muted px-3 py-2.5 font-mono text-xs break-all text-brand-ink">
                  {truncateToken(devToken)}
                </code>
              </div>
              <Button
                type="button"
                onClick={() => navigate('reset', { token: devToken })}
                className="h-11 w-full rounded-full bg-brand-purple text-white hover:bg-brand-violet"
              >
                Open reset page
              </Button>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              If an account exists for this email, reset instructions will arrive shortly.
            </p>
          )}
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="forgot-email">Email</Label>
            <Input
              id="forgot-email"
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

          {serverError ? (
            <Alert variant="destructive" className="border-destructive/30 bg-destructive/10">
              <CircleAlert className="size-4" aria-hidden />
              <AlertTitle>Request failed</AlertTitle>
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
                Sending...
              </>
            ) : (
              'Send reset instructions'
            )}
          </Button>
        </form>
      )}
    </AuthShell>
  )
}
