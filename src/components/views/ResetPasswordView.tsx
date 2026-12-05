'use client'

import { useEffect, useRef, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { CheckCircle2, CircleAlert, Eye, EyeOff, Info, Loader2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { AuthShell } from '@/components/views/auth-shell'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api, ApiError } from '@/lib/api-client'
import { passwordSchema, resetPasswordSchema } from '@/lib/validation'
import { useAppStore } from '@/store/app'

const resetWithConfirmSchema = z
  .object({
    token: resetPasswordSchema.shape.token,
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })

type ResetValues = z.infer<typeof resetWithConfirmSchema>

export function ResetPasswordView({ token }: { token: string }) {
  const navigate = useAppStore((s) => s.navigate)
  const [serverError, setServerError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const form = useForm<ResetValues>({
    resolver: zodResolver(resetWithConfirmSchema),
    defaultValues: { token, password: '', confirmPassword: '' },
  })

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null)
    try {
      const data = await api<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: { token: values.token, password: values.password },
      })
      setSuccessMessage(data.message)
      toast.success(data.message)
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'
      setServerError(message)
      toast.error(message)
    }
  })

  const tokenError = form.formState.errors.token
  const passwordError = form.formState.errors.password
  const confirmError = form.formState.errors.confirmPassword

  // Return to the login page shortly after a successful reset.
  useEffect(() => {
    if (!successMessage) return
    const timer = window.setTimeout(() => navigate('login'), 1600)
    return () => window.clearTimeout(timer)
  }, [successMessage, navigate])

  return (
    <AuthShell
      title="Choose a new password."
      subtitle="Pick a strong password you have not used elsewhere."
      footer={
        <span>
          Back to sign in?{' '}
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
      {successMessage ? (
        <div className="space-y-3 rounded-3xl border border-emerald-200 bg-emerald-50 p-6 text-center">
          <CheckCircle2 className="mx-auto size-10 text-emerald-500" aria-hidden />
          <p className="font-display text-lg font-semibold text-brand-ink">Password updated</p>
          <p className="text-sm leading-relaxed text-muted-foreground">{successMessage}</p>
          <p className="text-xs text-muted-foreground">Redirecting you to the login page...</p>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-5">
          {token ? null : (
            <>
              <div className="flex gap-3 rounded-2xl border border-brand-orange/30 bg-accent p-4">
                <Info className="mt-0.5 size-4 shrink-0 text-brand-orange" aria-hidden />
                <div className="space-y-1 text-sm leading-relaxed text-accent-foreground">
                  <p className="font-medium text-brand-ink">Open this page from a reset link.</p>
                  <p className="text-xs text-muted-foreground">
                    No token detected. You can also paste it manually below.
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="reset-token">Reset token</Label>
                <Input
                  id="reset-token"
                  type="text"
                  placeholder="Paste your reset token"
                  aria-invalid={tokenError ? true : undefined}
                  className="font-mono text-xs"
                  {...form.register('token')}
                />
                {tokenError ? (
                  <p className="text-xs text-destructive" role="alert">
                    {tokenError.message}
                  </p>
                ) : null}
              </div>
            </>
          )}

          <div className="space-y-2">
            <Label htmlFor="reset-password">New password</Label>
            <div className="relative">
              <Input
                id="reset-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="At least 8 characters, one letter and one number"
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

          <div className="space-y-2">
            <Label htmlFor="reset-confirm">Confirm password</Label>
            <div className="relative">
              <Input
                id="reset-confirm"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Repeat your new password"
                aria-invalid={confirmError ? true : undefined}
                className="pr-11"
                {...form.register('confirmPassword')}
              />
              <button
                type="button"
                aria-label="Toggle confirm password visibility"
                onClick={() => setShowConfirm((value) => !value)}
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-muted-foreground transition-colors hover:text-brand-ink"
              >
                {showConfirm ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
              </button>
            </div>
            {confirmError ? (
              <p className="text-xs text-destructive" role="alert">
                {confirmError.message}
              </p>
            ) : null}
          </div>

          {serverError ? (
            <Alert variant="destructive" className="border-destructive/30 bg-destructive/10">
              <CircleAlert className="size-4" aria-hidden />
              <AlertTitle>Reset failed</AlertTitle>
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
                Updating...
              </>
            ) : (
              'Update password'
            )}
          </Button>
        </form>
      )}
    </AuthShell>
  )
}
