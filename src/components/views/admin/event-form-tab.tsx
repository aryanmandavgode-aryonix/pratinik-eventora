'use client'

import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import Image from 'next/image'
import { motion } from 'framer-motion'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Image as ImageIcon,
  Info,
  LoaderCircle,
  ServerOff,
  ShieldAlert,
  TriangleAlert,
  WandSparkles,
} from 'lucide-react'
import { toast } from 'sonner'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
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
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { EmptyState } from '@/components/shared/empty-state'
import { SectionHeading } from '@/components/shared/section-heading'
import { api, ApiError } from '@/lib/api-client'
import { coverImageSchema } from '@/lib/validation'
import { formatPrice } from '@/lib/format'
import type { AdminEventRow, CategoryDto, EventMetaResponse } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useAppStore } from '@/store/app'

const PRIMARY_BUTTON = 'rounded-full bg-brand-purple text-white hover:bg-brand-violet'

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const eventFormSchema = z.object({
  title: z.string().min(4, 'Title must be at least 4 characters.'),
  slug: z
    .string()
    .refine(
      (value) => value === '' || (value.length >= 3 && SLUG_PATTERN.test(value)),
      'Slug must be 3+ lowercase letters, numbers or hyphens.',
    ),
  categoryId: z.string().min(1, 'Please choose a category.'),
  organizer: z.string().min(2, 'Organizer is required.'),
  venue: z.string().min(3, 'Venue is required.'),
  city: z.string().min(2, 'City is required.'),
  date: z.string().min(1, 'Start date and time are required.'),
  endTime: z.string(),
  price: z.coerce
    .number({ message: 'Price must be a number.' })
    .min(0, 'Price cannot be negative.'),
  capacity: z.coerce
    .number({ message: 'Capacity must be a number.' })
    .int('Capacity must be a whole number.')
    .min(2, 'Capacity must be at least 2 seats.'),
  coverImage: coverImageSchema,
  status: z.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']),
  featured: z.boolean(),
  tags: z.string(),
  description: z
    .string()
    .min(30, 'Description must be at least 30 characters.')
    .max(6000, 'Description is too long (6000 characters max).'),
})

type EventFormInput = z.input<typeof eventFormSchema>
type EventFormOutput = z.output<typeof eventFormSchema>

const EVENT_FIELD_KEYS = [
  'title',
  'slug',
  'description',
  'categoryId',
  'organizer',
  'venue',
  'city',
  'date',
  'endTime',
  'price',
  'capacity',
  'coverImage',
  'status',
  'featured',
  'tags',
] as const

type EventFieldKey = (typeof EVENT_FIELD_KEYS)[number]

function isEventFieldKey(value: string): value is EventFieldKey {
  return (EVENT_FIELD_KEYS as readonly string[]).includes(value)
}

interface FieldIssue {
  path: string
  message: string
}

function isFieldIssueArray(value: unknown): value is FieldIssue[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(
      (item): item is FieldIssue =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as { path?: unknown }).path === 'string' &&
        typeof (item as { message?: unknown }).message === 'string',
    )
  )
}

interface EventPayload {
  title: string
  slug?: string
  description: string
  categoryId: string
  organizer: string
  venue: string
  city: string
  date: string
  endTime?: string
  price: number
  capacity: number
  coverImage: string
  status: 'DRAFT' | 'PUBLISHED' | 'CANCELLED'
  featured: boolean
  tags: string
}

function toPayload(values: EventFormOutput): EventPayload {
  return {
    title: values.title.trim(),
    slug: values.slug ? values.slug : undefined,
    description: values.description.trim(),
    categoryId: values.categoryId,
    organizer: values.organizer.trim(),
    venue: values.venue.trim(),
    city: values.city.trim(),
    date: values.date,
    endTime: values.endTime ? values.endTime : undefined,
    price: values.price,
    capacity: values.capacity,
    coverImage: values.coverImage.trim(),
    status: values.status,
    featured: values.featured,
    tags: values.tags.trim(),
  }
}

function slugifyTitle(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function toLocalInputValue(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const COVER_PRESETS = [
  '/images/events/sunburn-arena-electric-nights.jpg',
  '/images/events/techspark-summit-2025.jpg',
  '/images/events/street-food-carnival-delhi.jpg',
  '/images/events/founders-funders-mixer.jpg',
  '/images/events/sunset-marathon-pune.jpg',
  '/images/events/ai-for-everyone-masterclass.jpg',
  '/images/events/jaipur-litfest-preview-evening.jpg',
  '/images/events/startup-pitch-bootcamp.jpg',
  '/images/events/indie-sunset-sessions-goa.jpg',
  '/images/events/hack-the-future-hackathon.jpg',
  '/images/events/comedy-open-mic-mumbai.jpg',
  '/images/events/bengaluru-brew-fest.jpg',
  '/images/hero-concert.jpg',
]

const DEFAULT_EVENT_FORM: EventFormInput = {
  title: '',
  slug: '',
  description: '',
  categoryId: '',
  organizer: '',
  venue: '',
  city: '',
  date: '',
  endTime: '',
  price: 0,
  capacity: 50,
  coverImage: '',
  status: 'DRAFT',
  featured: false,
  tags: '',
}

interface FieldShellProps {
  label: string
  htmlFor: string
  error?: string
  hint?: ReactNode
  children: ReactNode
  className?: string
}

function FieldShell({ label, htmlFor, error, hint, children, className }: FieldShellProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? (
        <p className="text-xs font-medium text-destructive" role="alert">
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  )
}

function AccessDenied() {
  return (
    <EmptyState
      icon={ShieldAlert}
      title="Admin access required"
      description="This area is limited to Eventora administrators. If you believe this is a mistake, contact the team."
    />
  )
}

export function EventFormTab() {
  const navigate = useAppStore((s) => s.navigate)
  const id = useAppStore((s) => s.route.params.id)
  const isEdit = Boolean(id)
  const queryClient = useQueryClient()
  const [serverMessage, setServerMessage] = useState<string | null>(null)

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => api<CategoryDto[]>('/api/categories'),
  })

  const citiesQuery = useQuery({
    queryKey: ['event-meta-cities'],
    queryFn: async () => {
      const data = await api<EventMetaResponse>('/api/events/meta')
      return data.cities
    },
    staleTime: 5 * 60 * 1000,
  })

  const eventQuery = useQuery({
    queryKey: ['admin-event', id],
    queryFn: () => api<{ event: AdminEventRow }>(`/api/admin/events/${id}`),
    enabled: isEdit && Boolean(id),
  })

  const form = useForm<EventFormInput, unknown, EventFormOutput>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: DEFAULT_EVENT_FORM,
    mode: 'onTouched',
  })

  const event = eventQuery.data?.event

  useEffect(() => {
    if (!event) return
    form.reset({
      title: event.title,
      slug: event.slug,
      description: event.description,
      categoryId: event.categoryId,
      organizer: event.organizer,
      venue: event.venue,
      city: event.city,
      date: toLocalInputValue(event.date),
      endTime: event.endTime ? toLocalInputValue(event.endTime) : '',
      price: event.price,
      capacity: event.capacity,
      coverImage: event.coverImage,
      status: event.status === 'ARCHIVED' ? 'DRAFT' : event.status,
      featured: event.featured,
      tags: event.tags.join(', '),
    })
  }, [event, form])

  function handleSaved() {
    void queryClient.invalidateQueries({ queryKey: ['admin-events'] })
    void queryClient.invalidateQueries({ queryKey: ['admin-stats'] })
    void queryClient.invalidateQueries({ queryKey: ['admin-event'] })
    toast.success(isEdit ? 'Event updated.' : 'Event created.')
    navigate('admin', { tab: 'events' })
  }

  function handleSaveError(error: unknown) {
    const message = error instanceof ApiError ? error.message : 'Could not save the event. Please try again.'
    toast.error(message)
    if (!(error instanceof ApiError)) {
      setServerMessage(message)
      return
    }
    if (!isFieldIssueArray(error.details)) {
      setServerMessage(message)
      return
    }
    const other: string[] = []
    for (const issue of error.details) {
      if (isEventFieldKey(issue.path)) {
        form.setError(issue.path, { message: issue.message })
      } else {
        other.push(issue.message)
      }
    }
    setServerMessage(other.length > 0 ? other[0] : null)
  }

  const createMutation = useMutation({
    mutationFn: (body: EventPayload) =>
      api<{ event: AdminEventRow }>('/api/admin/events', { method: 'POST', body }),
    onSuccess: handleSaved,
    onError: handleSaveError,
  })

  const updateMutation = useMutation({
    mutationFn: ({ eventId, body }: { eventId: string; body: EventPayload }) =>
      api<{ event: AdminEventRow }>(`/api/admin/events/${eventId}`, { method: 'PATCH', body }),
    onSuccess: handleSaved,
    onError: handleSaveError,
  })

  const errors = form.formState.errors
  const descriptionValue = form.watch('description')
  const coverImageValue = form.watch('coverImage')
  const priceWatch = form.watch('price')
  const pricePreview =
    typeof priceWatch === 'number' && Number.isFinite(priceWatch) ? formatPrice(priceWatch) : null

  const pending = createMutation.isPending || updateMutation.isPending || form.formState.isSubmitting

  function generateSlug() {
    form.setValue('slug', slugifyTitle(form.getValues('title')), { shouldValidate: true })
  }

  function handleTitleBlur() {
    if (!form.getValues('slug')) {
      form.setValue('slug', slugifyTitle(form.getValues('title')))
    }
  }

  const onSubmit = form.handleSubmit((values) => {
    setServerMessage(null)
    const body = toPayload(values)
    if (isEdit && id) {
      updateMutation.mutate({ eventId: id, body })
    } else {
      createMutation.mutate(body)
    }
  })

  if (isEdit && eventQuery.isPending) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-6" aria-busy="true" aria-label="Loading event">
        <SectionHeading kicker="Edit event" title="Loading…" />
        <Card className="rounded-3xl border-border shadow-card-sm">
          <CardContent className="space-y-5 px-6 py-6">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="h-32 w-full" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
            </div>
            <Skeleton className="h-10 w-44 rounded-full" />
          </CardContent>
        </Card>
      </div>
    )
  }

  if (isEdit && eventQuery.isError) {
    const denied = eventQuery.error instanceof ApiError && eventQuery.error.status === 403
    if (denied) return <AccessDenied />
    return (
      <div className="mx-auto max-w-3xl px-0 py-6">
        <EmptyState
          icon={ServerOff}
          title="Couldn't load this event"
          description="Something went wrong while fetching the event details. Please try again."
          action={
            <Button type="button" className={PRIMARY_BUTTON} onClick={() => void eventQuery.refetch()}>
              Try again
            </Button>
          }
        />
      </div>
    )
  }

  return (
    <motion.div
      className="mx-auto w-full max-w-3xl space-y-6"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
    >
      <SectionHeading
        kicker={isEdit ? 'Edit event' : 'New event'}
        title={isEdit ? (event?.title ?? 'Edit event') : 'Create an event'}
        description={
          isEdit
            ? 'Update the details below and save your changes.'
            : 'Fill in the essentials — you can publish once everything looks right.'
        }
      />

      {categoriesQuery.isError && (
        <Alert variant="destructive" className="rounded-2xl">
          <TriangleAlert aria-hidden />
          <AlertTitle>Couldn't load categories</AlertTitle>
          <AlertDescription>
            <span className="block">
              Category options could not be fetched. You can still edit other fields.
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2 rounded-full"
              onClick={() => void categoriesQuery.refetch()}
            >
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {serverMessage && (
        <Alert variant="destructive" className="rounded-2xl">
          <TriangleAlert aria-hidden />
          <AlertTitle>Could not save the event</AlertTitle>
          <AlertDescription>{serverMessage}</AlertDescription>
        </Alert>
      )}

      <Card className="rounded-3xl border-border shadow-card-sm">
        <CardContent className="px-6 py-6 sm:px-8">
          <form onSubmit={onSubmit} noValidate aria-busy={pending} className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FieldShell
                label="Title"
                htmlFor="title"
                error={errors.title?.message}
                className="sm:col-span-2"
                hint="Keep it catchy — attendees see this first."
              >
                <Input
                  id="title"
                  placeholder="Sunburn Arena: Electric Nights"
                  aria-invalid={Boolean(errors.title)}
                  {...form.register('title', { onBlur: handleTitleBlur })}
                />
              </FieldShell>

              <FieldShell
                label="Slug"
                htmlFor="slug"
                error={errors.slug?.message}
                className="sm:col-span-2"
                hint="Leave empty and Eventora generates one from the title."
              >
                <div className="flex items-center gap-2">
                  <Input
                    id="slug"
                    placeholder="sunburn-arena-electric-nights"
                    aria-invalid={Boolean(errors.slug)}
                    {...form.register('slug')}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    className="shrink-0 rounded-full"
                    onClick={generateSlug}
                  >
                    <WandSparkles className="size-4" aria-hidden />
                    Generate from title
                  </Button>
                </div>
              </FieldShell>

              <FieldShell
                label="Description"
                htmlFor="description"
                error={errors.description?.message}
                className="sm:col-span-2"
                hint={`Minimum 30 characters. ${descriptionValue.length}/6000`}
              >
                <Textarea
                  id="description"
                  rows={6}
                  placeholder="What should attendees expect? Line-up, agenda, highlights…"
                  aria-invalid={Boolean(errors.description)}
                  {...form.register('description')}
                />
              </FieldShell>

              <FieldShell label="Category" htmlFor="categoryId" error={errors.categoryId?.message}>
                <Controller
                  control={form.control}
                  name="categoryId"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger
                        id="categoryId"
                        className="w-full"
                        aria-invalid={Boolean(errors.categoryId)}
                      >
                        <SelectValue
                          placeholder={categoriesQuery.isPending ? 'Loading categories…' : 'Choose a category'}
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {(categoriesQuery.data ?? []).map((category) => (
                          <SelectItem key={category.id} value={category.id}>
                            {category.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </FieldShell>

              <FieldShell label="Organizer" htmlFor="organizer" error={errors.organizer?.message}>
                <Input
                  id="organizer"
                  placeholder="Sunburn Entertainment"
                  aria-invalid={Boolean(errors.organizer)}
                  {...form.register('organizer')}
                />
              </FieldShell>

              <FieldShell label="Venue" htmlFor="venue" error={errors.venue?.message}>
                <Input
                  id="venue"
                  placeholder="DY Patil Stadium"
                  aria-invalid={Boolean(errors.venue)}
                  {...form.register('venue')}
                />
              </FieldShell>

              <FieldShell label="City" htmlFor="city" error={errors.city?.message}>
                <Input
                  id="city"
                  placeholder="Mumbai"
                  list="event-city-suggestions"
                  aria-invalid={Boolean(errors.city)}
                  {...form.register('city')}
                />
                <datalist id="event-city-suggestions">
                  {(citiesQuery.data ?? []).map((city) => (
                    <option key={city} value={city} />
                  ))}
                </datalist>
              </FieldShell>

              <FieldShell label="Starts at" htmlFor="date" error={errors.date?.message}>
                <Input
                  id="date"
                  type="datetime-local"
                  aria-invalid={Boolean(errors.date)}
                  {...form.register('date')}
                />
              </FieldShell>

              <FieldShell
                label="Ends at"
                htmlFor="endTime"
                error={errors.endTime?.message}
                hint="Optional."
              >
                <Input id="endTime" type="datetime-local" {...form.register('endTime')} />
              </FieldShell>

              <FieldShell
                label="Price per seat"
                htmlFor="price"
                error={errors.price?.message}
                hint={pricePreview ? `Currently ${pricePreview}.` : 'Set 0 for a free event.'}
              >
                <div className="relative">
                  <span
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground"
                    aria-hidden
                  >
                    {'\u20B9'}
                  </span>
                  <Input
                    id="price"
                    type="number"
                    step="1"
                    min="0"
                    className="pl-8"
                    aria-invalid={Boolean(errors.price)}
                    {...form.register('price')}
                  />
                </div>
              </FieldShell>

              <FieldShell
                label="Capacity"
                htmlFor="capacity"
                error={errors.capacity?.message}
                hint="Cannot go below the seats already booked."
              >
                <Input
                  id="capacity"
                  type="number"
                  step="1"
                  min="2"
                  aria-invalid={Boolean(errors.capacity)}
                  {...form.register('capacity')}
                />
              </FieldShell>

              <FieldShell
                label="Tags"
                htmlFor="tags"
                error={errors.tags?.message}
                className="sm:col-span-2"
                hint="Comma separated, e.g. edm, weekend, 18+."
              >
                <Input
                  id="tags"
                  placeholder="edm, weekend, 18+"
                  aria-invalid={Boolean(errors.tags)}
                  {...form.register('tags')}
                />
              </FieldShell>

              <div className="space-y-3 sm:col-span-2">
                <FieldShell
                  label="Cover image"
                  htmlFor="coverImage"
                  error={errors.coverImage?.message}
                  hint="Paste a local image path (e.g. /images/hero-concert.jpg) or pick one of the Eventora presets below."
                >
                  <Input
                    id="coverImage"
                    placeholder="/images/hero-concert.jpg"
                    aria-invalid={Boolean(errors.coverImage)}
                    {...form.register('coverImage')}
                  />
                </FieldShell>

                <div>
                  <p className="text-xs font-medium text-muted-foreground">Or pick a preset</p>
                  <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-6">
                    {COVER_PRESETS.map((preset) => {
                      const selected = coverImageValue === preset
                      return (
                        <button
                          key={preset}
                          type="button"
                          aria-pressed={selected}
                          aria-label={`Use preset cover ${preset.split('/').pop() ?? preset}`}
                          onClick={() => form.setValue('coverImage', preset, { shouldValidate: true })}
                          className={cn(
                            'overflow-hidden rounded-lg border-2 transition-all',
                            selected
                              ? 'border-brand-purple ring-2 ring-brand-purple/40'
                              : 'border-transparent hover:border-border',
                          )}
                        >
                          <Image
                            src={preset}
                            alt=""
                            width={80}
                            height={48}
                            className="h-12 w-full object-cover"
                          />
                        </button>
                      )
                    })}
                  </div>
                </div>

                {coverImageValue ? (
                  <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border bg-muted">
                    {coverImageValue.startsWith('/') ? (
                      <Image
                        src={coverImageValue}
                        alt="Cover preview"
                        fill
                        sizes="(max-width: 768px) 100vw, 640px"
                        className="object-cover"
                      />
                    ) : (
                      <img
                        src={coverImageValue}
                        alt="Cover preview"
                        className="absolute inset-0 size-full object-cover"
                      />
                    )}
                  </div>
                ) : (
                  <div className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-muted/50 text-muted-foreground">
                    <ImageIcon className="size-6" aria-hidden />
                    <span className="text-sm">Cover preview appears here</span>
                  </div>
                )}
              </div>

              <FieldShell label="Status" htmlFor="status" error={errors.status?.message}>
                <Controller
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="status" className="w-full" aria-invalid={Boolean(errors.status)}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="DRAFT">Draft</SelectItem>
                        <SelectItem value="PUBLISHED">Published</SelectItem>
                        <SelectItem value="CANCELLED">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </FieldShell>

              <Controller
                control={form.control}
                name="featured"
                render={({ field }) => (
                  <div className="flex items-center gap-3 self-end rounded-2xl border bg-muted/50 p-4">
                    <Switch
                      id="featured"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      aria-label="Feature on homepage"
                    />
                    <div className="min-w-0">
                      <Label htmlFor="featured" className="font-medium">
                        Feature on homepage
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        Featured events appear in the public homepage spotlight.
                      </p>
                    </div>
                  </div>
                )}
              />
            </div>

            <div className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center">
              <Button
                type="submit"
                disabled={pending}
                className={cn('rounded-full', PRIMARY_BUTTON, 'w-full sm:w-auto')}
              >
                {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                {isEdit ? 'Save changes' : 'Create event'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="rounded-full"
                onClick={() => navigate('admin', { tab: 'events' })}
              >
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="flex gap-3 rounded-2xl border border-brand-orange/30 bg-accent p-4">
        <Info className="mt-0.5 size-4 shrink-0 text-brand-orange" aria-hidden />
        <p className="text-sm leading-relaxed text-accent-foreground">
          Cancelling an event from the status dropdown also cancels every active registration automatically.
        </p>
      </div>
    </motion.div>
  )
}
