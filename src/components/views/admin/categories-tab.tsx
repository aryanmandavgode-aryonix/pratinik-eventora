'use client'

import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  Eye,
  Library,
  Loader2,
  Pencil,
  Plus,
  ServerOff,
  Ticket,
  Trash2,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { CategoryIcon } from '@/components/shared/category-icon'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { EmptyState } from '@/components/shared/empty-state'
import { SectionHeading } from '@/components/shared/section-heading'
import { api, ApiError } from '@/lib/api-client'
import { formatNumber } from '@/lib/format'
import type { AdminCategoryRow } from '@/lib/types'

const ICON_OPTIONS = [
  'Music',
  'Cpu',
  'Briefcase',
  'Trophy',
  'GraduationCap',
  'Palette',
  'UtensilsCrossed',
  'Lightbulb',
  'Sparkles',
  'Mic',
  'Theater',
  'Camera',
  'Globe',
  'HeartPulse',
  'Dumbbell',
] as const

const DEFAULT_COLOR = '#5425C7'

const categoryFormSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters.').max(40, 'Name is too long.'),
  description: z.string().max(200, 'Description is too long.').optional(),
  icon: z.string().min(1, 'Please choose an icon.'),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Pick a valid hex color like #5425C7.'),
})

type CategoryFormValues = z.infer<typeof categoryFormSchema>

interface CategoryDialogState {
  open: boolean
  editing: AdminCategoryRow | null
}

function sanitizeHexInput(value: string): string {
  return `#${value.replace(/[^0-9A-Fa-f]/g, '').slice(0, 6)}`
}

function apiErrorMessage(error: Error): string {
  return error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'
}

export function CategoriesTab() {
  const queryClient = useQueryClient()

  const categoriesQuery = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => {
      const data = await api<{ categories: AdminCategoryRow[] }>('/api/admin/categories')
      return data.categories
    },
  })

  const [dialog, setDialog] = useState<CategoryDialogState>({ open: false, editing: null })
  const [deleteTarget, setDeleteTarget] = useState<AdminCategoryRow | null>(null)

  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: { name: '', description: '', icon: 'Music', color: DEFAULT_COLOR },
  })

  const openCreate = () => {
    form.reset({ name: '', description: '', icon: 'Music', color: DEFAULT_COLOR })
    setDialog({ open: true, editing: null })
  }

  const openEdit = (row: AdminCategoryRow) => {
    form.reset({
      name: row.name,
      description: row.description ?? '',
      icon: row.icon,
      color: row.color,
    })
    setDialog({ open: true, editing: row })
  }

  const saveMutation = useMutation({
    mutationFn: async ({ values, editing }: { values: CategoryFormValues; editing: AdminCategoryRow | null }) => {
      const payload = {
        name: values.name.trim(),
        description: values.description && values.description.trim().length > 0 ? values.description.trim() : undefined,
        icon: values.icon,
        color: values.color,
      }
      return editing
        ? api<{ category: AdminCategoryRow }>(`/api/admin/categories/${editing.id}`, { method: 'PATCH', body: payload })
        : api<{ category: AdminCategoryRow }>('/api/admin/categories', { method: 'POST', body: payload })
    },
    onSuccess: (_data, { editing }) => {
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] })
      queryClient.invalidateQueries({ queryKey: ['categories'] })
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] })
      toast.success(editing ? 'Category updated.' : 'Category created.')
      setDialog({ open: false, editing: null })
    },
    onError: (error: Error) => {
      toast.error(apiErrorMessage(error))
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) =>
      api<{ message: string }>(`/api/admin/categories/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] })
      queryClient.invalidateQueries({ queryKey: ['categories'] })
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] })
      toast.success('Category deleted.')
      setDeleteTarget(null)
    },
    onError: (error: Error) => {
      toast.error(apiErrorMessage(error))
    },
  })

  const stats = useMemo(() => {
    const rows = categoriesQuery.data ?? []
    return {
      categories: rows.length,
      events: rows.reduce((sum, row) => sum + row.totalEvents, 0),
      bookings: rows.reduce((sum, row) => sum + row.activeBookings, 0),
    }
  }, [categoriesQuery.data])

  const onSubmit = form.handleSubmit((values) =>
    saveMutation.mutate({ values, editing: dialog.editing }),
  )

  const categories = categoriesQuery.data ?? []
  const errors = form.formState.errors

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <SectionHeading
          kicker="Catalog"
          title="Categories"
          description="The taxonomy that powers discovery filters across Eventora."
        />
        <Button
          onClick={openCreate}
          className="w-fit shrink-0 rounded-full bg-brand-purple text-white hover:bg-brand-violet"
        >
          <Plus className="size-4" aria-hidden /> New category
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2" aria-live="polite">
        {categoriesQuery.isPending ? (
          <>
            <Skeleton className="h-7 w-28 rounded-full" />
            <Skeleton className="h-7 w-28 rounded-full" />
            <Skeleton className="h-7 w-28 rounded-full" />
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-xs font-semibold text-brand-ink">
              {formatNumber(stats.categories)} categories
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-xs font-semibold text-brand-ink">
              {formatNumber(stats.events)} events total
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-xs font-semibold text-brand-ink">
              {formatNumber(stats.bookings)} active bookings
            </span>
          </>
        )}
      </div>

      {categoriesQuery.isPending ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-28 rounded-3xl" />
          ))}
        </div>
      ) : categoriesQuery.isError ? (
        <EmptyState
          icon={ServerOff}
          title="Could not load categories"
          description="The server did not respond. Check the connection and try again."
          action={
            <Button
              variant="outline"
              className="rounded-full"
              onClick={() => categoriesQuery.refetch()}
            >
              Try again
            </Button>
          }
        />
      ) : categories.length === 0 ? (
        <EmptyState
          icon={Library}
          title="No categories yet"
          description="Create the first category to start organising events and powering discovery filters."
          action={
            <Button
              onClick={openCreate}
              className="rounded-full bg-brand-purple text-white hover:bg-brand-violet"
            >
              <Plus className="size-4" aria-hidden /> New category
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {categories.map((row) => (
            <article
              key={row.id}
              className="flex flex-col gap-4 rounded-3xl border bg-card p-5 shadow-card-sm"
            >
              <div className="flex items-start gap-3">
                <span
                  className="flex size-10 shrink-0 items-center justify-center rounded-xl"
                  style={{ backgroundColor: `${row.color}1A`, color: row.color }}
                  aria-hidden
                >
                  <CategoryIcon name={row.icon} className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate font-display text-lg font-semibold text-brand-ink">
                      {row.name}
                    </h3>
                    <span
                      className="size-3 shrink-0 rounded-full"
                      style={{ backgroundColor: row.color }}
                      aria-hidden
                    />
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                    {row.description ? (
                      row.description
                    ) : (
                      <span className="italic">No description</span>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Library className="size-3.5" aria-hidden /> {formatNumber(row.totalEvents)} events
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Ticket className="size-3.5" aria-hidden /> {formatNumber(row.activeBookings)} active bookings
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Eye className="size-3.5" aria-hidden /> {formatNumber(row.eventCount)} live
                </span>
              </div>

              <div className="mt-auto flex gap-2 border-t border-border pt-4">
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  onClick={() => openEdit(row)}
                >
                  <Pencil className="size-3.5" aria-hidden /> Edit
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-full border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => setDeleteTarget(row)}
                >
                  <Trash2 className="size-3.5" aria-hidden /> Delete
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Dialog
        open={dialog.open}
        onOpenChange={(open) => {
          if (!open && !saveMutation.isPending) setDialog({ open: false, editing: null })
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-brand-ink">
              {dialog.editing ? 'Edit category' : 'New category'}
            </DialogTitle>
            <DialogDescription>
              {dialog.editing
                ? 'Update the name, icon or color. Renaming regenerates the slug.'
                : 'Add a taxonomy entry that powers discovery filters across Eventora.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={onSubmit} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="category-name">Name</Label>
              <Input
                id="category-name"
                placeholder="e.g. Music and Nightlife"
                aria-invalid={errors.name ? true : undefined}
                {...form.register('name')}
              />
              {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="category-description">Description (optional)</Label>
              <Input
                id="category-description"
                placeholder="One line about what belongs here"
                aria-invalid={errors.description ? true : undefined}
                {...form.register('description')}
              />
              {errors.description && (
                <p className="text-xs text-destructive">{errors.description.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="category-icon">Icon</Label>
              <Controller
                name="icon"
                control={form.control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="category-icon" className="w-full rounded-lg">
                      <SelectValue placeholder="Choose an icon" />
                    </SelectTrigger>
                    <SelectContent>
                      {ICON_OPTIONS.map((option) => (
                        <SelectItem key={option} value={option}>
                          <span className="inline-flex items-center gap-2">
                            <CategoryIcon name={option} className="size-4 text-brand-violet" />
                            {option}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.icon && <p className="text-xs text-destructive">{errors.icon.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="category-color-hex">Color</Label>
              <Controller
                name="color"
                control={form.control}
                render={({ field }) => (
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={field.value}
                      onChange={field.onChange}
                      aria-label="Pick a color"
                      className="h-10 w-12 cursor-pointer rounded-lg border border-input bg-transparent p-1"
                    />
                    <Input
                      id="category-color-hex"
                      value={field.value}
                      onChange={(event) => field.onChange(sanitizeHexInput(event.target.value))}
                      placeholder={DEFAULT_COLOR}
                      className="font-mono text-sm uppercase"
                      aria-invalid={errors.color ? true : undefined}
                    />
                  </div>
                )}
              />
              {errors.color && <p className="text-xs text-destructive">{errors.color.message}</p>}
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="ghost"
                className="rounded-full"
                disabled={saveMutation.isPending}
                onClick={() => setDialog({ open: false, editing: null })}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="rounded-full bg-brand-purple text-white hover:bg-brand-violet"
                disabled={saveMutation.isPending}
              >
                {saveMutation.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />}
                {dialog.editing ? 'Save changes' : 'Create category'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !deleteMutation.isPending) setDeleteTarget(null)
        }}
        title={deleteTarget ? `Delete ${deleteTarget.name}?` : 'Delete category?'}
        description={
          deleteTarget
            ? `Categories with events cannot be deleted. The server will refuse if ${deleteTarget.totalEvents} events still use it.`
            : 'Categories with events cannot be deleted.'
        }
        confirmLabel="Delete category"
        destructive
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id)
        }}
      />
    </div>
  )
}
