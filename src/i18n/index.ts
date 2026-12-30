import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { STORAGE_KEYS } from '../data/storageKeys'
import enUS from './en-US.json'
import esES from './es-ES.json'
import ptBR from './pt-BR.json'

function getSavedLanguage(): 'pt-BR' | 'en-US' | 'es-ES' {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEYS.language)
    if (saved === 'en-US' || saved === 'es-ES' || saved === 'pt-BR') return saved
    return 'pt-BR'
  } catch {
    return 'pt-BR'
  }
}

void i18n.use(initReactI18next).init({
  resources: {
    'pt-BR': { translation: ptBR },
    'en-US': { translation: enUS },
    'es-ES': { translation: esES },
  },
  lng: getSavedLanguage(),
  fallbackLng: 'pt-BR',
  interpolation: {
    escapeValue: false,
  },
})

export default i18n
