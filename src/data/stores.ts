import { create } from 'zustand'
import { STORAGE_KEYS } from './storageKeys'

export type ThemePreference = 'system' | 'dark' | 'light'
export type ResolvedTheme = 'dark' | 'light'
export type LanguageCode = 'pt-BR' | 'en-US' | 'es-ES'

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Ignora falhas de storage privado/bloqueado
  }
}

/* ---------- Preferências (Tema Claro/Escuro/Sistema & Idioma pt-BR/en-US/es-ES) ---------- */

export function resolveThemeMode(pref: ThemePreference): ResolvedTheme {
  if (pref === 'light' || pref === 'dark') return pref
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  return 'light'
}

export function applyThemeToDom(pref: ThemePreference): ResolvedTheme {
  const resolved = resolveThemeMode(pref)
  document.documentElement.setAttribute('data-theme', resolved)
  document.documentElement.style.colorScheme = resolved
  return resolved
}

export function applyLanguageToDom(language: LanguageCode): void {
  document.documentElement.setAttribute('lang', language)
}

function getInitialThemePreference(): ThemePreference {
  const saved = readStorage(STORAGE_KEYS.theme)
  if (saved === 'light' || saved === 'dark' || saved === 'system') return saved
  return 'light'
}

function getInitialLanguage(): LanguageCode {
  const saved = readStorage(STORAGE_KEYS.language)
  if (saved === 'en-US' || saved === 'es-ES' || saved === 'pt-BR') return saved
  return 'pt-BR'
}

interface PreferencesState {
  theme: ThemePreference
  resolvedTheme: ResolvedTheme
  language: LanguageCode
  setTheme: (theme: ThemePreference) => void
  syncSystemTheme: () => void
  setLanguage: (language: LanguageCode) => void
}

const initialThemePref = getInitialThemePreference()

export const usePreferencesStore = create<PreferencesState>((set, get) => ({
  theme: initialThemePref,
  resolvedTheme: resolveThemeMode(initialThemePref),
  language: getInitialLanguage(),
  setTheme: (theme) => {
    writeStorage(STORAGE_KEYS.theme, theme)
    const resolvedTheme = applyThemeToDom(theme)
    set({ theme, resolvedTheme })
  },
  syncSystemTheme: () => {
    const current = get().theme
    if (current !== 'system') return
    const resolvedTheme = applyThemeToDom('system')
    set({ resolvedTheme })
  },
  setLanguage: (language) => {
    writeStorage(STORAGE_KEYS.language, language)
    applyLanguageToDom(language)
    set({ language })
  },
}))

/* ---------- Filtros Globais Persistentes (Regra de Ouro nº 1) ---------- */

export interface GlobalFilters {
  period: 'all' | '12m' | 'ytd' | '6m'
  assetClass: 'all' | 'acoes' | 'fiis' | 'tesouro' | 'rf'
  institution: string
  liquidity: 'all' | 'd2' | '30d' | 'vencimento'
  search: string
}

export const DEFAULT_GLOBAL_FILTERS: GlobalFilters = {
  period: 'all',
  assetClass: 'all',
  institution: 'all',
  liquidity: 'all',
  search: '',
}

function loadSavedFilters(): GlobalFilters {
  const raw = readStorage(STORAGE_KEYS.filters)
  if (!raw) return DEFAULT_GLOBAL_FILTERS
  try {
    const parsed = JSON.parse(raw) as Partial<GlobalFilters>
    return {
      period:
        parsed.period === '12m' ||
        parsed.period === 'ytd' ||
        parsed.period === '6m' ||
        parsed.period === 'all'
          ? parsed.period
          : 'all',
      assetClass:
        parsed.assetClass === 'acoes' ||
        parsed.assetClass === 'fiis' ||
        parsed.assetClass === 'tesouro' ||
        parsed.assetClass === 'rf' ||
        parsed.assetClass === 'all'
          ? parsed.assetClass
          : 'all',
      institution: typeof parsed.institution === 'string' ? parsed.institution : 'all',
      liquidity:
        parsed.liquidity === 'd2' ||
        parsed.liquidity === '30d' ||
        parsed.liquidity === 'vencimento' ||
        parsed.liquidity === 'all'
          ? parsed.liquidity
          : 'all',
      search: typeof parsed.search === 'string' ? parsed.search : '',
    }
  } catch {
    return DEFAULT_GLOBAL_FILTERS
  }
}

interface FilterState {
  filters: GlobalFilters
  setFilter: <K extends keyof GlobalFilters>(key: K, value: GlobalFilters[K]) => void
  resetFilters: () => void
  countActiveFilters: () => number
}

export const useFilterStore = create<FilterState>((set, get) => ({
  filters: loadSavedFilters(),
  setFilter: (key, value) => {
    const next = { ...get().filters, [key]: value }
    writeStorage(STORAGE_KEYS.filters, JSON.stringify(next))
    set({ filters: next })
  },
  resetFilters: () => {
    writeStorage(STORAGE_KEYS.filters, JSON.stringify(DEFAULT_GLOBAL_FILTERS))
    set({ filters: DEFAULT_GLOBAL_FILTERS })
  },
  countActiveFilters: () => {
    const f = get().filters
    let count = 0
    if (f.period !== 'all') count++
    if (f.assetClass !== 'all') count++
    if (f.institution !== 'all') count++
    if (f.liquidity !== 'all') count++
    if (f.search.trim() !== '') count++
    return count
  },
}))

/* ---------- UI Shell, Ajuda e Toasts ---------- */

export interface ToastMessage {
  readonly id: string
  readonly message: string
  readonly undoLabel?: string
  readonly onUndo?: () => void
}

interface UiState {
  sidebarOpen: boolean
  helpOpen: boolean
  pendingDeParaCount: number
  toasts: readonly ToastMessage[]
  setSidebarOpen: (open: boolean) => void
  toggleSidebar: () => void
  openHelp: () => void
  closeHelp: () => void
  setPendingDeParaCount: (count: number) => void
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void
  dismissToast: (id: string) => void
}

export const useUiStore = create<UiState>((set) => ({
  sidebarOpen: false,
  helpOpen: false,
  pendingDeParaCount: 3,
  toasts: [],
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  openHelp: () => set({ helpOpen: true }),
  closeHelp: () => set({ helpOpen: false }),
  setPendingDeParaCount: (count) => set({ pendingDeParaCount: count }),
  pushToast: (toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }))
    window.setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))
    }, 5000)
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))
