'use client'

import { useState } from 'react'
import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import type { Variants } from 'framer-motion'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  AlertCircle,
  ArrowUpRight,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  MapPin,
  Send,
  type LucideIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { SectionHeading } from '@/components/shared/section-heading'
import { contactSchema, type ContactInput } from '@/lib/validation'
import { api, ApiError } from '@/lib/api-client'
import { useAppStore } from '@/store/app'

/* ---------------------------------- data ---------------------------------- */

interface InfoItem {
  icon: LucideIcon
  title: string
  copy: string
  href?: string
}

interface FaqItem {
  question: string
  answer: string
}

const INFO_ITEMS: InfoItem[] = [
  {
    icon: Mail,
    title: 'hello@eventora.in',
    copy: 'We reply within one working day.',
    href: 'mailto:hello@eventora.in',
  },
  {
    icon: MapPin,
    title: 'Bengaluru · Mumbai · Delhi NCR',
    copy: 'Remote-first team across India.',
  },
  {
    icon: Clock,
    title: 'Mon–Sat, 10:00–19:00 IST',
    copy: 'Sundays are for events, not inboxes.',
  },
]

const FAQS: FaqItem[] = [
  {
    question: 'Is Eventora free to browse?',
    answer:
      'Yes. Creating an account, browsing events and reserving seats are all free. Some events themselves are paid, and that price is set by the organizer.',
  },
  {
    question: 'Do I pay online?',
    answer:
      'No — registration is a reservation; you pay the organizer at the venue, and some events are free.',
  },
  {
    question: 'Can I cancel a booking?',
    answer:
      'Yes — cancel any upcoming booking from your dashboard and the seats are released instantly.',
  },
]

const staggerContainer: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08 } },
}

const fadeUpItem: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' } },
}

/* --------------------------------- helpers -------------------------------- */

function describeError(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback
}

function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  )
}

/* ---------------------------------- view ---------------------------------- */

export function ContactView() {
  const navigate = useAppStore((s) => s.navigate)

  const [successNote, setSuccessNote] = useState<string | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)

  const contactForm = useForm<ContactInput>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: '', email: '', subject: '', message: '' },
  })

  const contactMutation = useMutation({
    mutationFn: (values: ContactInput) =>
      api<{ message: string }>('/api/contact', { method: 'POST', body: values }),
    onSuccess: (data) => {
      setSuccessNote(data.message)
      setServerError(null)
      toast.success(data.message)
      contactForm.reset()
    },
    onError: (error) => {
      const message = describeError(
        error,
        'We could not send your message just now. Please try again.',
      )
      setServerError(message)
      toast.error(message)
    },
  })

  const onSubmit = contactForm.handleSubmit((values) => {
    setSuccessNote(null)
    setServerError(null)
    contactMutation.mutate(values)
  })

  const errors = contactForm.formState.errors

  return (
    <div>
      {/* -------------------------------- HERO -------------------------------- */}
      <section className="relative mx-auto max-w-7xl px-4 pt-10 pb-14 sm:px-6 sm:pb-20 lg:px-8">
        <div
          className="pointer-events-none absolute -top-4 -right-4 hidden h-36 w-36 rounded-3xl bg-dots-warm sm:block"
          aria-hidden
        />
        <Reveal className="relative max-w-2xl space-y-5">
          <p className="text-xs font-bold tracking-[0.22em] text-brand-violet uppercase">Contact</p>
          <h1 className="font-display text-4xl font-semibold leading-[1.05] text-brand-ink sm:text-5xl lg:text-6xl">
            Talk to a <em className="italic text-brand-coral">human.</em>
          </h1>
          <p className="text-lg leading-relaxed text-muted-foreground">
            Questions about a booking, help listing your event, or product feedback — send it over. A real
            person from the team replies within one working day.
          </p>
        </Reveal>
      </section>

      {/* ------------------------------- CONTENT ------------------------------- */}
      <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 sm:pb-20 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr]">
          {/* Form card */}
          <Reveal>
            <div className="rounded-3xl border bg-card p-6 shadow-card-sm sm:p-8">
              <h2 className="font-display text-2xl font-semibold text-brand-ink">Send a message</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Fill this in and we will get back to you by email.
              </p>

              {successNote ? (
                <div
                  className="mt-6 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4"
                  role="status"
                >
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-hidden />
                  <div className="space-y-1">
                    <p className="font-semibold text-emerald-800">Message sent</p>
                    <p className="text-sm leading-relaxed text-emerald-700">{successNote}</p>
                  </div>
                </div>
              ) : null}

              {serverError ? (
                <div
                  className="mt-6 flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 p-4"
                  role="alert"
                >
                  <AlertCircle className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
                  <p className="text-sm leading-relaxed text-destructive">{serverError}</p>
                </div>
              ) : null}

              <form onSubmit={onSubmit} noValidate className="mt-6 space-y-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="contact-name">Your name</Label>
                    <Input
                      id="contact-name"
                      placeholder="Aarav Sharma"
                      autoComplete="name"
                      aria-invalid={errors.name ? true : undefined}
                      {...contactForm.register('name')}
                    />
                    {errors.name ? (
                      <p className="text-xs font-medium text-destructive" role="alert">
                        {errors.name.message}
                      </p>
                    ) : null}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="contact-email">Email address</Label>
                    <Input
                      id="contact-email"
                      type="email"
                      placeholder="you@example.com"
                      autoComplete="email"
                      aria-invalid={errors.email ? true : undefined}
                      {...contactForm.register('email')}
                    />
                    {errors.email ? (
                      <p className="text-xs font-medium text-destructive" role="alert">
                        {errors.email.message}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="contact-subject">Subject</Label>
                  <Input
                    id="contact-subject"
                    placeholder="Booking help, listing an event, feedback…"
                    aria-invalid={errors.subject ? true : undefined}
                    {...contactForm.register('subject')}
                  />
                  {errors.subject ? (
                    <p className="text-xs font-medium text-destructive" role="alert">
                      {errors.subject.message}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="contact-message">Message</Label>
                  <Textarea
                    id="contact-message"
                    rows={6}
                    placeholder="Tell us what you need — the more detail, the faster we can help."
                    className="resize-none"
                    aria-invalid={errors.message ? true : undefined}
                    {...contactForm.register('message')}
                  />
                  {errors.message ? (
                    <p className="text-xs font-medium text-destructive" role="alert">
                      {errors.message.message}
                    </p>
                  ) : null}
                </div>

                <Button
                  type="submit"
                  disabled={contactMutation.isPending}
                  className="w-full rounded-full bg-brand-purple hover:bg-brand-violet sm:w-auto"
                >
                  {contactMutation.isPending ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  ) : (
                    <Send className="size-4" aria-hidden />
                  )}
                  {contactMutation.isPending ? 'Sending…' : 'Send message'}
                </Button>
              </form>
            </div>
          </Reveal>

          {/* Info stack */}
          <div className="space-y-5">
            <motion.div
              variants={staggerContainer}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, margin: '-60px' }}
              className="space-y-5"
            >
              {INFO_ITEMS.map((item) => (
                <motion.div
                  key={item.title}
                  variants={fadeUpItem}
                  className="flex gap-4 rounded-3xl border bg-card p-5 shadow-card-sm"
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-brand-purple">
                    <item.icon className="size-5" aria-hidden />
                  </span>
                  <div className="min-w-0 space-y-1">
                    {item.href ? (
                      <a
                        href={item.href}
                        className="font-semibold text-brand-ink transition-colors hover:text-brand-purple"
                      >
                        {item.title}
                      </a>
                    ) : (
                      <p className="font-semibold text-brand-ink">{item.title}</p>
                    )}
                    <p className="text-sm text-muted-foreground">{item.copy}</p>
                  </div>
                </motion.div>
              ))}
            </motion.div>

            <Reveal className="rounded-3xl bg-secondary p-5 sm:p-6">
              <div className="flex gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white text-brand-purple">
                  <CalendarPlus className="size-5" aria-hidden />
                </span>
                <div className="space-y-2.5">
                  <p className="font-display text-lg font-semibold text-brand-ink">
                    Looking for event listing help?
                  </p>
                  <p className="text-sm leading-relaxed text-secondary-foreground/80">
                    Publishing takes minutes. Tell us about your event and we will set you up with an
                    organizer account.
                  </p>
                  <Button
                    variant="outline"
                    className="rounded-full border-transparent bg-white text-brand-purple hover:bg-brand-cream hover:text-brand-purple"
                    onClick={() => navigate('about')}
                  >
                    Explore how it works
                    <ArrowUpRight className="size-4" aria-hidden />
                  </Button>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* --------------------------------- FAQ --------------------------------- */}
      <section className="mx-auto max-w-7xl px-4 pt-0 pb-16 sm:px-6 sm:pb-24 lg:px-8">
        <Reveal>
          <SectionHeading
            kicker="FAQ"
            title="Quick answers"
            description="Everything else — just write to us above."
          />
        </Reveal>
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-60px' }}
          className="mt-8 grid gap-4 md:grid-cols-3"
        >
          {FAQS.map((faq) => (
            <motion.div key={faq.question} variants={fadeUpItem} className="rounded-2xl border bg-card p-5">
              <h3 className="font-display text-lg font-semibold text-brand-ink">{faq.question}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{faq.answer}</p>
            </motion.div>
          ))}
        </motion.div>
      </section>
    </div>
  )
}
