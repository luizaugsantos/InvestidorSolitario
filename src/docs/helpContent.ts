import type { LanguageCode } from '../data/stores'
import enDoc from './en-US.json'
import esDoc from './es-ES.json'
import ptDoc from './pt-BR.json'

export interface HelpSection {
  readonly id: string
  readonly title: string
  readonly paragraphs: readonly string[]
}

export interface HelpCatalog {
  readonly title: string
  readonly searchPlaceholder: string
  readonly tocLabel: string
  readonly emptySearch: string
  readonly sections: readonly HelpSection[]
}

/**
 * Conteúdo de Ajuda embutido no bundle (src/docs/*.json — Módulo 10 §1).
 * Funciona offline, sem login, nos 3 idiomas (pt-BR, en-US, es-ES).
 */
export function getHelpCatalog(language: LanguageCode): HelpCatalog {
  if (language === 'en-US') return enDoc
  if (language === 'es-ES') return esDoc
  return ptDoc
}
