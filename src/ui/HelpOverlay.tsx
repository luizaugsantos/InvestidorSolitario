import { BookOpen, Search, X } from 'lucide-react'
import { Fragment, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePreferencesStore, useUiStore } from '../data/stores'
import { getHelpCatalog } from '../docs/helpContent'
import { normalizeKey } from '../engine/normalize'

function renderBoldMarkup(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>
    }
    return <Fragment key={idx}>{part}</Fragment>
  })
}

/**
 * Overlay de Ajuda (Módulo 10 §1 e §2):
 * - Sumário clicável + busca em tempo real.
 * - Fecha por X, scrim ou Esc sem perder o estado da tela.
 * - Funciona sem login, no idioma e tema ativos.
 */
export function HelpOverlay() {
  const { t } = useTranslation()
  const helpOpen = useUiStore((s) => s.helpOpen)
  const closeHelp = useUiStore((s) => s.closeHelp)
  const language = usePreferencesStore((s) => s.language)
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!helpOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeHelp()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [helpOpen, closeHelp])

  const catalog = getHelpCatalog(language)

  const filteredSections = useMemo(() => {
    if (!query.trim()) return catalog.sections
    const q = normalizeKey(query)
    return catalog.sections.filter((sec) =>
      normalizeKey(`${sec.title} ${sec.paragraphs.join(' ')}`).includes(q),
    )
  }, [catalog.sections, query])

  if (!helpOpen) return null

  return (
    <div
      className="overlay-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-overlay-title"
      onClick={closeHelp}
    >
      <div
        className="overlay-panel"
        style={{ maxWidth: 860 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="overlay-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <BookOpen size={18} style={{ color: 'var(--c1)' }} aria-hidden="true" />
            <h2 id="help-overlay-title" style={{ fontSize: 16 }}>
              {catalog.title}
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={closeHelp}
            aria-label={t('buttons.close')}
          >
            <X size={18} />
          </button>
        </div>

        <div className="overlay-body">
          {/* Busca */}
          <div style={{ position: 'relative' }}>
            <Search
              size={15}
              style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-3)',
              }}
              aria-hidden="true"
            />
            <input
              type="search"
              className="input"
              style={{ width: '100%', paddingLeft: 34 }}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={catalog.searchPlaceholder}
              aria-label={catalog.searchPlaceholder}
            />
          </div>

          {/* Sumário */}
          <nav aria-label={catalog.tocLabel} style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {filteredSections.map((sec) => (
              <button
                key={sec.id}
                type="button"
                className="chip"
                onClick={() => {
                  const el = document.getElementById(`help-sec-${sec.id}`)
                  el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }}
              >
                {sec.title}
              </button>
            ))}
          </nav>

          {/* Seções */}
          {filteredSections.length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--text-2)' }}>{catalog.emptySearch}</p>
          ) : (
            filteredSections.map((section) => (
              <article
                key={section.id}
                id={`help-sec-${section.id}`}
                className="card"
                style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 6 }}
              >
                <h3 style={{ fontSize: 15 }}>{section.title}</h3>
                {section.paragraphs.map((p, idx) => (
                  <p key={idx} style={{ fontSize: 13, color: 'var(--text-2)', lineHeight: 1.55 }}>
                    {renderBoldMarkup(p)}
                  </p>
                ))}
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
