import { Monitor, Moon, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../data/authStore'
import { upsertPreferencias } from '../data/repositories'
import {
  usePreferencesStore,
  type LanguageCode,
  type ThemePreference,
} from '../data/stores'

/**
 * Seletores de Tema (Sistema / Escuro / Claro) e Idioma (pt-BR / en-US / es-ES).
 * Funcionam sem login (persistidos em localStorage) e, quando logado,
 * sincronizam `tb_preferencias.col_tema` e `col_idioma` em segundo plano.
 */
export function PreferencesControls() {
  const { t, i18n } = useTranslation()
  const theme = usePreferencesStore((s) => s.theme)
  const setTheme = usePreferencesStore((s) => s.setTheme)
  const language = usePreferencesStore((s) => s.language)
  const setLanguage = usePreferencesStore((s) => s.setLanguage)
  const authUser = useAuthStore((s) => s.user)

  const handleThemeChange = (next: ThemePreference) => {
    setTheme(next)
    if (authUser?.id) {
      void upsertPreferencias({
        col_usuario_id: authUser.id,
        col_tema: next,
        col_idioma: language.toLowerCase().slice(0, 5),
      }).catch(() => {
        // Persistência local já garantida
      })
    }
  }

  const handleLanguageChange = (next: LanguageCode) => {
    setLanguage(next)
    void i18n.changeLanguage(next)
    if (authUser?.id) {
      void upsertPreferencias({
        col_usuario_id: authUser.id,
        col_tema: theme,
        col_idioma: next.toLowerCase().slice(0, 5),
      }).catch(() => {
        // Persistência local já garantida
      })
    }
  }

  return (
    <>
      <label
        style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
        title={t('prefs.themeLabel')}
      >
        <span aria-hidden="true" style={{ display: 'inline-flex', color: 'var(--text-2)' }}>
          {theme === 'light' ? (
            <Sun size={15} />
          ) : theme === 'dark' ? (
            <Moon size={15} />
          ) : (
            <Monitor size={15} />
          )}
        </span>
        <select
          className="select select-sm"
          aria-label={t('prefs.themeLabel')}
          value={theme}
          onChange={(e) => handleThemeChange(e.target.value as ThemePreference)}
        >
          <option value="system">{t('prefs.themeSystem')}</option>
          <option value="dark">{t('prefs.themeDark')}</option>
          <option value="light">{t('prefs.themeLight')}</option>
        </select>
      </label>

      <select
        className="select select-sm"
        aria-label={t('prefs.languageLabel')}
        value={language}
        onChange={(e) => handleLanguageChange(e.target.value as LanguageCode)}
      >
        <option value="pt-BR">PT-BR</option>
        <option value="en-US">EN-US</option>
        <option value="es-ES">ES</option>
      </select>
    </>
  )
}
