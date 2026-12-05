'use client'

import { create } from 'zustand'
import { api } from '@/lib/api-client'
import type { PublicUser } from '@/lib/types'

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

interface AuthState {
  user: PublicUser | null
  status: AuthStatus
  setUser: (user: PublicUser | null) => void
  refresh: () => Promise<PublicUser | null>
  logout: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  status: 'loading',

  setUser: (user) => set({ user, status: user ? 'authenticated' : 'unauthenticated' }),

  refresh: async () => {
    try {
      const data = await api<{ user: PublicUser }>('/api/auth/me')
      set({ user: data.user, status: 'authenticated' })
      return data.user
    } catch {
      set({ user: null, status: 'unauthenticated' })
      return null
    }
  },

  logout: async () => {
    try {
      await api('/api/auth/logout', { method: 'POST' })
    } catch {
      // Session may already be gone; treat as logged out regardless.
    }
    set({ user: null, status: 'unauthenticated' })
  },
}))
