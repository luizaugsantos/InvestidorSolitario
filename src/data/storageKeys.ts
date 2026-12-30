/**
 * Prefixo oficial de chaves locais (§8 Módulo 01 e §6 Módulo 03): `investidorsolitario.`
 */
export const STORAGE_KEYS = {
  theme: 'investidorsolitario.tema',
  language: 'investidorsolitario.idioma',
  filters: 'investidorsolitario.filtros',
  sessionVersion: 'investidorsolitario.sessao.versao',
  lastActivity: 'investidorsolitario.ultimo_uso',
  keepSignedIn: 'investidorsolitario.manter',
  absoluteExpiry: 'investidorsolitario.expira_absoluta',
  pendingEmail: 'investidorsolitario.pendente_email',
  resendPrefix: 'investidorsolitario.reenvio.',
  pkceProcessedPrefix: 'investidorsolitario.pkce.',
  tabSessionMarker: 'investidorsolitario.tab_ativa',
} as const

export const CURRENT_SESSION_VERSION = 'v4.1'
