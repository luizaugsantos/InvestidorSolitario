import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Filter,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../data/authStore'
import {
  countActiveFilterDimensions,
  usePortfolioStore,
} from '../data/portfolioStore'
import { useUiStore } from '../data/stores'
import type { AssetClassCanonical, FilterScope } from '../engine/portfolioEngine'

/**
 * Barra de filtros globais (Módulo 08 §2–§4):
 * - Fixa nas Análises Visuais, oculta em Configurações.
 * - Multi-seleção com AND entre dimensões + chips âmbar removíveis + selo "Filtrado · N".
 * - Modal "Todos os filtros" + Visões salvas (`tb_visoes_salvas`).
 */
export function GlobalFilterBar() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const pushToast = useUiStore((s) => s.pushToast)

  const filters = usePortfolioStore((s) => s.filters)
  const setFilterScope = usePortfolioStore((s) => s.setFilterScope)
  const resetFilters = usePortfolioStore((s) => s.resetFilters)
  const computed = usePortfolioStore((s) => s.computed)
  const visoesSalvas = usePortfolioStore((s) => s.visoesSalvas)
  const saveCurrentView = usePortfolioStore((s) => s.saveCurrentView)
  const applySavedView = usePortfolioStore((s) => s.applySavedView)
  const removeSavedView = usePortfolioStore((s) => s.removeSavedView)

  const [allModalOpen, setAllModalOpen] = useState(false)
  const [mobileExpanded, setMobileExpanded] = useState(false)
  const [viewName, setViewName] = useState('')

  useEffect(() => {
    if (!allModalOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAllModalOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [allModalOpen])

  const activeCount = countActiveFilterDimensions(filters)

  // Opções dinâmicas extraídas dos dados carregados
  const options = useMemo(() => {
    const years = new Set<string>()
    const categories = new Set<string>()
    const brokers = new Set<string>()
    const sectors = new Set<string>()
    const segments = new Set<string>()
    const companies = new Set<string>()
    const tickers = new Set<string>()
    const indexers = new Set<string>()

    for (const tx of computed.allTransactionsEnriched) {
      if (tx.data) years.add(tx.data.slice(0, 4))
      if (tx.categoria) categories.add(tx.categoria)
      if (tx.corretora) brokers.add(tx.corretora)
    }
    for (const a of computed.allAssetsUnfiltered) {
      tickers.add(a.ticker)
      sectors.add(a.setor)
      segments.add(a.segmento)
      companies.add(a.empresa)
      if (a.indexador) indexers.add(a.indexador)
      for (const b of a.brokers) brokers.add(b)
    }

    return {
      years: Array.from(years).sort().reverse(),
      categories: Array.from(categories).sort(),
      brokers: Array.from(brokers).sort(),
      sectors: Array.from(sectors).sort(),
      segments: Array.from(segments).sort(),
      companies: Array.from(companies).sort(),
      tickers: Array.from(tickers).sort(),
      indexers: Array.from(indexers).sort(),
    }
  }, [computed.allAssetsUnfiltered, computed.allTransactionsEnriched])

  const toggleInArray = <K extends keyof FilterScope>(
    key: K,
    value: string,
  ) => {
    const current = filters[key] as readonly string[]
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value]
    setFilterScope({ [key]: next } as Partial<FilterScope>, user?.id)
  }

  const handleReset = () => {
    const previous = { ...filters }
    resetFilters(user?.id)
    pushToast({
      message: t('toasts.filtersCleared'),
      undoLabel: t('buttons.undo'),
      onUndo: () => setFilterScope(previous, user?.id),
    })
  }

  const handleSaveView = async () => {
    if (!user?.id || !viewName.trim()) return
    try {
      await saveCurrentView(user.id, viewName)
      setViewName('')
      pushToast({ message: 'Visão salva com sucesso.' })
    } catch {
      pushToast({ message: 'Não foi possível salvar a visão.' })
    }
  }

  const activeChips: { label: string; onRemove: () => void }[] = []
  for (const y of filters.years) {
    activeChips.push({ label: `Ano: ${y}`, onRemove: () => toggleInArray('years', y) })
  }
  for (const m of filters.months) {
    activeChips.push({ label: `Mês: ${m}`, onRemove: () => toggleInArray('months', m) })
  }
  if (filters.dateFrom) {
    activeChips.push({
      label: `De: ${filters.dateFrom}`,
      onRemove: () => setFilterScope({ dateFrom: '' }, user?.id),
    })
  }
  if (filters.dateTo) {
    activeChips.push({
      label: `Até: ${filters.dateTo}`,
      onRemove: () => setFilterScope({ dateTo: '' }, user?.id),
    })
  }
  for (const c of filters.classes) {
    activeChips.push({ label: `Classe: ${c}`, onRemove: () => toggleInArray('classes', c) })
  }
  for (const b of filters.brokers) {
    activeChips.push({ label: `Corretora: ${b}`, onRemove: () => toggleInArray('brokers', b) })
  }
  for (const s of filters.sectors) {
    activeChips.push({ label: `Setor: ${s}`, onRemove: () => toggleInArray('sectors', s) })
  }
  for (const tk of filters.tickers) {
    activeChips.push({ label: `Ticker: ${tk}`, onRemove: () => toggleInArray('tickers', tk) })
  }
  for (const cat of filters.categories) {
    activeChips.push({ label: `Categoria: ${cat}`, onRemove: () => toggleInArray('categories', cat) })
  }
  for (const idx of filters.indexers) {
    activeChips.push({ label: `Indexador: ${idx}`, onRemove: () => toggleInArray('indexers', idx) })
  }
  for (const mb of filters.maturityBuckets) {
    activeChips.push({
      label: `Venc.: ${mb}`,
      onRemove: () => toggleInArray('maturityBuckets', mb),
    })
  }
  if (filters.search.trim()) {
    activeChips.push({
      label: `Busca: "${filters.search.trim()}"`,
      onRemove: () => setFilterScope({ search: '' }, user?.id),
    })
  }

  return (
    <>
      <div
        className={`filter-bar${activeCount > 0 ? ' filter-bar-active' : ''}`}
        role="region"
        aria-label={t('filters.ariaLabel')}
      >
        {/* Resumo compacto colapsável no mobile (<= 768px — Módulo 12 §2.1) */}
        <div className="filter-mobile-bar">
          <button
            type="button"
            className="btn btn-sm filter-mobile-toggle"
            onClick={() => setMobileExpanded((v) => !v)}
            aria-expanded={mobileExpanded}
          >
            <Filter
              size={14}
              style={{ color: activeCount > 0 ? 'var(--c2)' : 'var(--text-3)' }}
              aria-hidden="true"
            />
            <span>
              {activeCount > 0 ? `Filtros (${activeCount} ativos)` : 'Filtros'}
            </span>
            {mobileExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>

          {activeCount > 0 ? (
            <button type="button" className="btn btn-sm" onClick={handleReset}>
              <RotateCcw size={13} aria-hidden="true" />
              Limpar
            </button>
          ) : null}
        </div>

        <div className={`filter-bar-controls${mobileExpanded ? ' open' : ''}`}>
          <div className="filter-group filter-desktop-badge">
            <Filter
              size={14}
              style={{ color: activeCount > 0 ? 'var(--c2)' : 'var(--text-3)' }}
              aria-hidden="true"
            />
            {activeCount > 0 ? (
              <span className="badge badge-warning">Filtrado · {activeCount}</span>
            ) : null}
          </div>

          {/* Ano */}
          <select
            className="select select-sm"
            aria-label="Ano"
            value={filters.years[0] ?? ''}
            onChange={(e) =>
              setFilterScope({ years: e.target.value ? [e.target.value] : [] }, user?.id)
            }
            style={filters.years.length > 0 ? { borderColor: 'var(--c2)' } : undefined}
          >
            <option value="">Ano: Todos</option>
            {options.years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          {/* Classe */}
          <select
            className="select select-sm"
            aria-label={t('filters.assetClass')}
            value={filters.classes[0] ?? ''}
            onChange={(e) =>
              setFilterScope(
                {
                  classes: e.target.value ? [e.target.value as AssetClassCanonical] : [],
                },
                user?.id,
              )
            }
            style={filters.classes.length > 0 ? { borderColor: 'var(--c2)' } : undefined}
          >
            <option value="">{t('filters.classes.all')}</option>
            <option value="Ações">Ações</option>
            <option value="FIIs">FIIs</option>
            <option value="Renda Fixa">Renda Fixa</option>
            <option value="Tesouro">Tesouro</option>
          </select>

          {/* Corretora */}
          <select
            className="select select-sm"
            aria-label="Corretora"
            value={filters.brokers[0] ?? ''}
            onChange={(e) =>
              setFilterScope({ brokers: e.target.value ? [e.target.value] : [] }, user?.id)
            }
            style={filters.brokers.length > 0 ? { borderColor: 'var(--c2)' } : undefined}
          >
            <option value="">Corretora: Todas</option>
            {options.brokers.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          {/* Setor */}
          <select
            className="select select-sm"
            aria-label="Setor"
            value={filters.sectors[0] ?? ''}
            onChange={(e) =>
              setFilterScope({ sectors: e.target.value ? [e.target.value] : [] }, user?.id)
            }
            style={filters.sectors.length > 0 ? { borderColor: 'var(--c2)' } : undefined}
          >
            <option value="">Setor: Todos</option>
            {options.sectors.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          {/* Busca */}
          <input
            type="search"
            className="input input-sm"
            value={filters.search}
            onChange={(e) => setFilterScope({ search: e.target.value }, user?.id)}
            placeholder={t('filters.searchPlaceholder')}
            aria-label={t('filters.searchPlaceholder')}
            style={{
              minWidth: 160,
              borderColor: filters.search.trim() !== '' ? 'var(--c2)' : undefined,
            }}
          />

          {/* Modal Todos os filtros + Visões salvas */}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setAllModalOpen(true)}
          >
            <SlidersHorizontal size={13} aria-hidden="true" />
            Todos os filtros
          </button>

          {activeCount > 0 ? (
            <button type="button" className="btn btn-sm" onClick={handleReset}>
              <RotateCcw size={13} aria-hidden="true" />
              Limpar todos
            </button>
          ) : null}
        </div>

        {/* Chips âmbar removíveis */}
        {activeChips.length > 0 ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, width: '100%' }}>
            {activeChips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                className="chip chip-active"
                onClick={chip.onRemove}
                title="Remover filtro"
              >
                <span>{chip.label}</span>
                <X size={12} aria-hidden="true" />
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* Modal Todos os filtros & Visões Salvas */}
      {allModalOpen ? (
        <div
          className="overlay-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Todos os filtros"
          onClick={() => setAllModalOpen(false)}
        >
          <div className="overlay-panel" onClick={(e) => e.stopPropagation()}>
            <div className="overlay-header">
              <h2 style={{ fontSize: 16 }}>Todos os filtros e Visões salvas</h2>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setAllModalOpen(false)}
                aria-label={t('buttons.close')}
              >
                <X size={18} />
              </button>
            </div>

            <div className="overlay-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <label className="field">
                  <span className="field-label">Período — De</span>
                  <input
                    type="date"
                    className="input"
                    value={filters.dateFrom}
                    onChange={(e) => setFilterScope({ dateFrom: e.target.value }, user?.id)}
                  />
                </label>
                <label className="field">
                  <span className="field-label">Período — Até</span>
                  <input
                    type="date"
                    className="input"
                    value={filters.dateTo}
                    onChange={(e) => setFilterScope({ dateTo: e.target.value }, user?.id)}
                  />
                </label>
              </div>

              {/* Multi-seleção de Categorias */}
              {options.categories.length > 0 ? (
                <div className="field">
                  <span className="field-label">Categoria de movimentação</span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {options.categories.map((cat) => {
                      const active = filters.categories.includes(cat)
                      return (
                        <button
                          key={cat}
                          type="button"
                          className={`chip${active ? ' chip-active' : ''}`}
                          onClick={() => toggleInArray('categories', cat)}
                        >
                          {cat}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ) : null}

              {/* Faixa de vencimento */}
              <div className="field">
                <span className="field-label">Faixa de vencimento</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {(['<=12m', '1-3a', '>3a'] as const).map((bucket) => {
                    const active = filters.maturityBuckets.includes(bucket)
                    return (
                      <button
                        key={bucket}
                        type="button"
                        className={`chip${active ? ' chip-active' : ''}`}
                        onClick={() => toggleInArray('maturityBuckets', bucket)}
                      >
                        {bucket}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Indexadores */}
              {options.indexers.length > 0 ? (
                <div className="field">
                  <span className="field-label">Indexador</span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {options.indexers.map((idx) => {
                      const active = filters.indexers.includes(idx)
                      return (
                        <button
                          key={idx}
                          type="button"
                          className={`chip${active ? ' chip-active' : ''}`}
                          onClick={() => toggleInArray('indexers', idx)}
                        >
                          {idx}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ) : null}

              {/* Visões salvas */}
              <div className="card" style={{ padding: 14 }}>
                <h3 style={{ fontSize: 14, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Bookmark size={14} aria-hidden="true" />
                  Visões salvas
                </h3>
                <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                  <input
                    type="text"
                    className="input input-sm"
                    style={{ flex: 1 }}
                    value={viewName}
                    onChange={(e) => setViewName(e.target.value)}
                    placeholder="Nome da visão atual..."
                  />
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => void handleSaveView()}
                    disabled={!viewName.trim()}
                  >
                    Salvar visão
                  </button>
                </div>

                {visoesSalvas.length === 0 ? (
                  <p style={{ fontSize: 12, color: 'var(--text-3)' }}>Nenhuma visão salva ainda.</p>
                ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {visoesSalvas.map((v) => (
                      <div key={v.col_id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <button
                          type="button"
                          className="chip"
                          onClick={() => {
                            applySavedView(v, user?.id)
                            setAllModalOpen(false)
                          }}
                        >
                          {v.col_nome}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm btn-icon"
                          onClick={() => void removeSavedView(v.col_id)}
                          aria-label="Remover visão"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
