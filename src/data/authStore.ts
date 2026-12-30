import type { User } from '@supabase/supabase-js'
import { create } from 'zustand'
import i18n from '../i18n'
import {
  processPkceCallbackBeforeRouter,
  signOutCurrentUser,
} from './authService'
import type { DataError } from './errors'
import { getUsuarioProfile, type UsuarioRow } from './repositories'
import {
  clearSessionMetadata,
  getPendingEmail,
  touchSessionActivity,
  validateSessionMetadata,
} from './sessionManager'
import { useUiStore } from './stores'
import { supabase } from './supabaseClient'

export type AuthStatus = 'booting' | 'authenticated' | 'unauthenticated'

interface AuthState {
  status: AuthStatus
  user: User | null
  profile: UsuarioRow | null
  sessionExpiredNotice: boolean
  pkceError: DataError | null
  pendingEmail: string
  bootstrap: () => Promise<void>
  setAuthenticatedUser: (user: User) => Promise<void>
  setPendingEmail: (email: string) => void
  clearSessionExpiredNotice: () => void
  clearPkceError: () => void
  logout: (expired?: boolean) => Promise<void>
}

let bootStarted = false
let authListenerBound = false

export const useAuthStore = create<AuthState>((set, get) => ({
  status: 'booting',
  user: null,
  profile: null,
  sessionExpiredNotice: false,
  pkceError: null,
  pendingEmail: getPendingEmail(),

  setPendingEmail: (email) => set({ pendingEmail: email }),
  clearSessionExpiredNotice: () => set({ sessionExpiredNotice: false }),
  clearPkceError: () => set({ pkceError: null }),

  setAuthenticatedUser: async (user) => {
    let profile: UsuarioRow | null = null
    try {
      profile = await getUsuarioProfile(user.id)
    } catch {
      profile = null
    }
    set({
      status: 'authenticated',
      user,
      profile,
      sessionExpiredNotice: false,
      pkceError: null,
    })
  },

  logout: async (expired = false) => {
    try {
      await signOutCurrentUser()
    } catch {
      clearSessionMetadata()
    }
    set({
      status: 'unauthenticated',
      user: null,
      profile: null,
      sessionExpiredNotice: expired,
    })
  },

  bootstrap: async () => {
    if (bootStarted) return
    bootStarted = true

    if (!supabase) {
      set({ status: 'unauthenticated', user: null, profile: null })
      return
    }

    // 1. Processa retorno PKCE (?code=... ou ?error=...) ANTES do router (§5)
    const pkce = await processPkceCallbackBeforeRouter()
    if (pkce.status === 'confirmed') {
      await get().setAuthenticatedUser(pkce.user)
      useUiStore.getState().pushToast({ message: i18n.t('toasts.emailConfirmed') })
      bindListeners()
      return
    }
    if (pkce.status === 'error') {
      set({
        status: 'unauthenticated',
        user: null,
        profile: null,
        pkceError: pkce.error.data,
      })
      bindListeners()
      return
    }

    // 2. Verifica sessão existente + política de versão e validade (§6)
    const { data } = await supabase.auth.getSession()
    const session = data.session

    if (session?.user) {
      const validation = validateSessionMetadata()
      const isConfirmed = Boolean(session.user.email_confirmed_at)

      if (!validation.valid || !isConfirmed) {
        await supabase.auth.signOut()
        clearSessionMetadata()
        set({
          status: 'unauthenticated',
          user: null,
          profile: null,
          sessionExpiredNotice: !validation.valid,
        })
      } else {
        touchSessionActivity()
        await get().setAuthenticatedUser(session.user)
      }
    } else {
      clearSessionMetadata()
      set({ status: 'unauthenticated', user: null, profile: null })
    }

    bindListeners()
  },
}))

function bindListeners(): void {
  if (authListenerBound || !supabase) return
  authListenerBound = true

  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || !session?.user) {
      clearSessionMetadata()
      useAuthStore.setState({
        status: 'unauthenticated',
        user: null,
        profile: null,
      })
    }
  })

  // Renovação de atividade (throttle de 30s) + checagem de inatividade de 30 min
  const handleActivity = () => {
    if (useAuthStore.getState().status !== 'authenticated') return
    const check = validateSessionMetadata()
    if (!check.valid) {
      void useAuthStore.getState().logout(true)
      return
    }
    touchSessionActivity()
  }

  window.addEventListener('pointerdown', handleActivity, { passive: true })
  window.addEventListener('keydown', handleActivity, { passive: true })

  window.setInterval(() => {
    if (useAuthStore.getState().status !== 'authenticated') return
    const check = validateSessionMetadata()
    if (!check.valid) {
      void useAuthStore.getState().logout(true)
    }
  }, 30_000)
}
