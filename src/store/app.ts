'use client'

import { create } from 'zustand'

/**
 * Lightweight client-side router for the EVENTORA single-app experience.
 * The whole product (marketing, discovery, booking, dashboards, admin) is
 * composed of views rendered from the `/` route; navigation state lives here.
 */

export type RouteName =
  | 'home'
  | 'events'
  | 'event'
  | 'login'
  | 'register'
  | 'forgot'
  | 'reset'
  | 'dashboard'
  | 'admin'
  | 'about'
  | 'contact'

export type RouteParams = Record<string, string | undefined>

export interface AppRoute {
  name: RouteName
  params: RouteParams
}

interface AppState {
  route: AppRoute
  /** Route the user wanted to reach before being asked to authenticate. */
  pendingRoute: AppRoute | null
  navigate: (name: RouteName, params?: RouteParams) => void
  setPendingRoute: (route: AppRoute | null) => void
  consumePendingRoute: () => AppRoute | null
}

function makeRoute(name: RouteName, params?: RouteParams): AppRoute {
  return { name, params: params ?? {} }
}

export const useAppStore = create<AppState>((set, get) => ({
  route: makeRoute('home'),
  pendingRoute: null,
  navigate: (name, params) => set({ route: makeRoute(name, params) }),
  setPendingRoute: (route) => set({ pendingRoute: route }),
  consumePendingRoute: () => {
    const pending = get().pendingRoute
    set({ pendingRoute: null })
    return pending
  },
}))

export function routeKey(route: AppRoute): string {
  const suffix = route.params.slug ?? route.params.tab ?? ''
  return suffix ? `${route.name}:${suffix}` : route.name
}
