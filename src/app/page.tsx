'use client'

import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Navbar } from '@/components/layout/navbar'
import { Footer } from '@/components/layout/footer'
import { useAppStore, routeKey } from '@/store/app'
import { HomeView } from '@/components/views/HomeView'
import { EventsView } from '@/components/views/EventsView'
import { EventDetailView } from '@/components/views/EventDetailView'
import { LoginView } from '@/components/views/LoginView'
import { RegisterView } from '@/components/views/RegisterView'
import { ForgotPasswordView } from '@/components/views/ForgotPasswordView'
import { ResetPasswordView } from '@/components/views/ResetPasswordView'
import { DashboardView } from '@/components/views/DashboardView'
import { AdminView } from '@/components/views/AdminView'
import { AboutView } from '@/components/views/AboutView'
import { ContactView } from '@/components/views/ContactView'

function CurrentView() {
  const route = useAppStore((s) => s.route)
  switch (route.name) {
    case 'events':
      return <EventsView />
    case 'event':
      return <EventDetailView slug={route.params.slug ?? ''} />
    case 'login':
      return <LoginView />
    case 'register':
      return <RegisterView />
    case 'forgot':
      return <ForgotPasswordView />
    case 'reset':
      return <ResetPasswordView token={route.params.token ?? ''} />
    case 'dashboard':
      return <DashboardView />
    case 'admin':
      return <AdminView tab={route.params.tab ?? 'overview'} />
    case 'about':
      return <AboutView />
    case 'contact':
      return <ContactView />
    case 'home':
    default:
      return <HomeView />
  }
}

export default function Page() {
  const route = useAppStore((s) => s.route)

  useEffect(() => {
    const scrollTo = route.params.scrollTo
    if (scrollTo) {
      // Wait for the incoming view to mount before scrolling to the section.
      const timer = window.setTimeout(() => {
        document.getElementById(scrollTo)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 350)
      return () => window.clearTimeout(timer)
    }
    window.scrollTo({ top: 0, behavior: 'auto' })
    return undefined
  }, [route])

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar />
      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={routeKey(route)}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <CurrentView />
          </motion.div>
        </AnimatePresence>
      </main>
      <Footer />
    </div>
  )
}
