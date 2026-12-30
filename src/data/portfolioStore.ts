import { create } from 'zustand'
import {
  DEFAULT_ASSUMPTIONS,
  EMPTY_FILTER_SCOPE,
  computePortfolio,
  type AssetPreferenceRule,
  type ConsolidatedAsset,
  type EngineOutput,
  type FilterScope,
  type PortfolioAssumptions,
  type RawPositionAcao,
  type RawPositionFii,
  type RawPositionRendaFixa,
  type RawPositionTesouro,
  type RawSnapshot,
  type RawTransaction,
} from '../engine/portfolioEngine'
import { parseNumericToCents } from '../engine/precision'
import type { Json } from './db.types'
import { normalizeSupabaseError, type DataError } from './errors'
import {
  createVisaoSalva,
  deleteVisaoSalva,
  getPreferencias,
  listDeParaAtivos,
  listDeParaInstituicoes,
  listDeParaMovimentacoes,
  listPosicaoAcoes,
  listPosicaoFiis,
  listPosicaoRendaFixa,
  listPosicaoTesouro,
  listPreferenciasAtivo,
  listSnapshots,
  listTransacoes,
  listVisoesSalvas,
  upsertDeParaAtivos,
  upsertDeParaInstituicoes,
  upsertDeParaMovimentacoes,
  upsertPreferenciaAtivo,
  upsertPreferencias,
  type DeParaAtivoRow,
  type DeParaInstituicaoRow,
  type DeParaMovimentacaoRow,
  type VisaoSalvaRow,
} from './repositories'
import {
  SEED_DEPARA_ATIVOS,
  SEED_DEPARA_INSTITUICOES,
  SEED_DEPARA_MOVIMENTACOES,
} from './seeds/deParaSeeds'
import { STORAGE_KEYS } from './storageKeys'
import { usePreferencesStore, useUiStore } from './stores'

function readSavedFilters(): FilterScope {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.filters)
    if (!raw) return EMPTY_FILTER_SCOPE
    const parsed = JSON.parse(raw) as Partial<FilterScope>
    return { ...EMPTY_FILTER_SCOPE, ...parsed }
  } catch {
    return EMPTY_FILTER_SCOPE
  }
}

function writeSavedFilters(filters: FilterScope): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.filters, JSON.stringify(filters))
  } catch {
    // Ignora storage bloqueado
  }
}

export function countActiveFilterDimensions(f: FilterScope): number {
  let n = 0
  if (f.years.length > 0) n += f.years.length
  if (f.months.length > 0) n += f.months.length
  if (f.dateFrom) n++
  if (f.dateTo) n++
  if (f.brokers.length > 0) n += f.brokers.length
  if (f.accounts.length > 0) n += f.accounts.length
  if (f.tickers.length > 0) n += f.tickers.length
  if (f.classes.length > 0) n += f.classes.length
  if (f.sectors.length > 0) n += f.sectors.length
  if (f.segments.length > 0) n += f.segments.length
  if (f.companies.length > 0) n += f.companies.length
  if (f.assetTypes.length > 0) n += f.assetTypes.length
  if (f.issuers.length > 0) n += f.issuers.length
  if (f.indexers.length > 0) n += f.indexers.length
  if (f.maturityBuckets.length > 0) n += f.maturityBuckets.length
  if (f.categories.length > 0) n += f.categories.length
  if (f.search.trim()) n++
  return n
}

let filterSyncTimer: number | null = null

interface PortfolioState {
  loading: boolean
  loadedForUserId: string | null
  error: DataError | null

  // Dados crus do Supabase
  acoes: readonly RawPositionAcao[]
  fiis: readonly RawPositionFii[]
  rendaFixa: readonly RawPositionRendaFixa[]
  tesouro: readonly RawPositionTesouro[]
  transacoes: readonly RawTransaction[]
  snapshots: readonly RawSnapshot[]
  deParaAtivos: readonly DeParaAtivoRow[]
  deParaInstituicoes: readonly DeParaInstituicaoRow[]
  deParaMovimentacoes: readonly DeParaMovimentacaoRow[]
  assetPrefs: readonly AssetPreferenceRule[]
  visoesSalvas: readonly VisaoSalvaRow[]
  watchlist: readonly string[]
  assumptions: PortfolioAssumptions
  filters: FilterScope

  // UI interativa (Drawer)
  drawerAssetKey: string | null

  // Resultado calculado do motor puro
  computed: EngineOutput

  // Ações
  loadForUser: (userId: string) => Promise<void>
  clearOnLogout: () => void
  setFilterScope: (patch: Partial<FilterScope>, userId?: string | null) => void
  resetFilters: (userId?: string | null) => void
  updateAssumptions: (patch: Partial<PortfolioAssumptions>, userId: string) => Promise<void>
  updateAssetPref: (
    userId: string,
    chaveAtivo: string,
    patch: { liquidezDiaria?: boolean; percentualDi?: number | null },
  ) => Promise<void>
  toggleWatchlist: (userId: string, ticker: string) => Promise<void>
  reorderWatchlist: (userId: string, nextOrder: readonly string[]) => Promise<void>
  saveCurrentView: (userId: string, nome: string) => Promise<void>
  applySavedView: (visao: VisaoSalvaRow, userId?: string | null) => void
  removeSavedView: (id: string) => Promise<void>
  openAssetDrawer: (assetKey: string) => void
  closeAssetDrawer: () => void
  getDrawerAsset: () => ConsolidatedAsset | null
}

function recompute(state: {
  acoes: readonly RawPositionAcao[]
  fiis: readonly RawPositionFii[]
  rendaFixa: readonly RawPositionRendaFixa[]
  tesouro: readonly RawPositionTesouro[]
  transacoes: readonly RawTransaction[]
  snapshots: readonly RawSnapshot[]
  deParaAtivos: readonly DeParaAtivoRow[]
  deParaInstituicoes: readonly DeParaInstituicaoRow[]
  deParaMovimentacoes: readonly DeParaMovimentacaoRow[]
  assetPrefs: readonly AssetPreferenceRule[]
  assumptions: PortfolioAssumptions
  filters: FilterScope
}): EngineOutput {
  const output = computePortfolio({
    acoes: state.acoes,
    fiis: state.fiis,
    rendaFixa: state.rendaFixa,
    tesouro: state.tesouro,
    transacoes: state.transacoes,
    snapshots: state.snapshots,
    deParaAtivos: state.deParaAtivos.map((r) => ({
      id: r.col_id,
      produto: r.col_produto,
      ticker: r.col_ticker,
      nomeProduto: r.col_nome_produto,
      tipo: r.col_tipo,
      setor: r.col_setor,
      segmento: r.col_segmento,
      empresa: r.col_empresa,
    })),
    deParaInstituicoes: state.deParaInstituicoes.map((r) => ({
      id: r.col_id,
      instituicao: r.col_instituicao,
      corretora: r.col_corretora,
    })),
    deParaMovimentacoes: state.deParaMovimentacoes.map((r) => ({
      id: r.col_id,
      tipo: r.col_tipo,
      movimentacao: r.col_movimentacao,
      categoria: r.col_categoria,
      afetaCaixa: r.col_afeta_caixa,
      afetaQtde: r.col_afeta_qtde,
      afetaPm: r.col_afeta_pm,
      afetaIr: r.col_afeta_ir,
    })),
    assetPrefs: state.assetPrefs,
    assumptions: state.assumptions,
    filters: state.filters,
  })
  useUiStore.getState().setPendingDeParaCount(output.pendingCount)
  return output
}

const initialFilters = readSavedFilters()
const emptyComputed = computePortfolio({
  acoes: [],
  fiis: [],
  rendaFixa: [],
  tesouro: [],
  transacoes: [],
  snapshots: [],
  deParaAtivos: [],
  deParaInstituicoes: [],
  deParaMovimentacoes: [],
  assetPrefs: [],
  assumptions: DEFAULT_ASSUMPTIONS,
  filters: initialFilters,
})

export const usePortfolioStore = create<PortfolioState>((set, get) => ({
  loading: false,
  loadedForUserId: null,
  error: null,
  acoes: [],
  fiis: [],
  rendaFixa: [],
  tesouro: [],
  transacoes: [],
  snapshots: [],
  deParaAtivos: [],
  deParaInstituicoes: [],
  deParaMovimentacoes: [],
  assetPrefs: [],
  visoesSalvas: [],
  watchlist: [],
  assumptions: DEFAULT_ASSUMPTIONS,
  filters: initialFilters,
  drawerAssetKey: null,
  computed: emptyComputed,

  clearOnLogout: () => {
    set({
      loading: false,
      loadedForUserId: null,
      error: null,
      acoes: [],
      fiis: [],
      rendaFixa: [],
      tesouro: [],
      transacoes: [],
      snapshots: [],
      deParaAtivos: [],
      deParaInstituicoes: [],
      deParaMovimentacoes: [],
      assetPrefs: [],
      visoesSalvas: [],
      watchlist: [],
      drawerAssetKey: null,
      computed: emptyComputed,
    })
  },

  loadForUser: async (userId: string) => {
    set({ loading: true, error: null })
    try {
      let [
        acoes,
        fiis,
        rendaFixa,
        tesouro,
        txDomains,
        snapshots,
        deParaAtivos,
        deParaInstituicoes,
        deParaMovimentacoes,
        prefRow,
        assetPrefRows,
        visoesSalvas,
      ] = await Promise.all([
        listPosicaoAcoes(),
        listPosicaoFiis(),
        listPosicaoRendaFixa(),
        listPosicaoTesouro(),
        listTransacoes(),
        listSnapshots(),
        listDeParaAtivos(),
        listDeParaInstituicoes(),
        listDeParaMovimentacoes(),
        getPreferencias(userId),
        listPreferenciasAtivo(),
        listVisoesSalvas(),
      ])

      // Módulo 06 §9: carrega seeds padrão por usuário no primeiro acesso confirmado se vazios
      const seedTasks: Promise<unknown>[] = []
      if (deParaAtivos.length === 0) {
        seedTasks.push(
          upsertDeParaAtivos(
            SEED_DEPARA_ATIVOS.map((s) => ({
              col_usuario_id: userId,
              col_produto: s.produto,
              col_ticker: s.ticker,
              col_nome_produto: s.nomeProduto,
              col_tipo: s.tipo,
              col_setor: s.setor,
              col_segmento: s.segmento,
              col_empresa: s.empresa,
              col_origem: 'seed',
            })),
          ),
        )
      }
      if (deParaInstituicoes.length === 0) {
        seedTasks.push(
          upsertDeParaInstituicoes(
            SEED_DEPARA_INSTITUICOES.map((s) => ({
              col_usuario_id: userId,
              col_instituicao: s.instituicao,
              col_corretora: s.corretora,
              col_origem: 'seed',
            })),
          ),
        )
      }
      if (deParaMovimentacoes.length === 0) {
        seedTasks.push(
          upsertDeParaMovimentacoes(
            SEED_DEPARA_MOVIMENTACOES.map((s) => ({
              col_usuario_id: userId,
              col_ref: s.ref,
              col_tipo: s.tipo,
              col_movimentacao: s.movimentacao,
              col_categoria: s.categoria,
              col_afeta_caixa: s.afetaCaixa,
              col_afeta_qtde: s.afetaQtde,
              col_afeta_pm: s.afetaPm,
              col_afeta_ir: s.afetaIr,
              col_observacao: s.observacao,
              col_origem: 'seed',
            })),
          ),
        )
      }

      if (seedTasks.length > 0) {
        await Promise.all(seedTasks)
        ;[deParaAtivos, deParaInstituicoes, deParaMovimentacoes] = await Promise.all([
          listDeParaAtivos(),
          listDeParaInstituicoes(),
          listDeParaMovimentacoes(),
        ])
      }

      const transacoes: RawTransaction[] = txDomains.map((t, idx) => ({
        id: t.id,
        entradaSaida: t.entradaSaida,
        data: t.data,
        movimentacao: t.movimentacao,
        produto: t.produto,
        instituicao: t.instituicao,
        codigoNegociacao: t.codigoNegociacao,
        ticker: t.ticker,
        quantidade: t.quantidade,
        preco: t.preco,
        valorCents: t.valorCents,
        fator: t.fator,
        fileOrder: idx,
      }))

      const assetPrefs: AssetPreferenceRule[] = assetPrefRows.map((p) => ({
        chaveAtivo: p.col_chave_ativo,
        liquidezDiaria: p.col_liquidez_diaria,
        percentualDi: p.col_percentual_di !== null ? Number(p.col_percentual_di) : null,
      }))

      const assumptions: PortfolioAssumptions = {
        diPct: prefRow?.col_premissa_di ? Number(prefRow.col_premissa_di) : DEFAULT_ASSUMPTIONS.diPct,
        selicPct: prefRow?.col_premissa_selic
          ? Number(prefRow.col_premissa_selic)
          : DEFAULT_ASSUMPTIONS.selicPct,
        despesasMensaisCents: prefRow?.col_despesas_mensais
          ? parseNumericToCents(prefRow.col_despesas_mensais)
          : DEFAULT_ASSUMPTIONS.despesasMensaisCents,
        aporteMensalCents: prefRow?.col_aporte_simulacao
          ? parseNumericToCents(prefRow.col_aporte_simulacao)
          : DEFAULT_ASSUMPTIONS.aporteMensalCents,
        horizonteAnos: prefRow?.col_horizonte_anos ?? DEFAULT_ASSUMPTIONS.horizonteAnos,
        useTesouroLiquido: prefRow?.col_tesouro_valor_liquido ?? false,
        lookThroughFof: prefRow?.col_look_through_fof ?? false,
        targetAcoesPct: prefRow?.col_alvo_acoes
          ? Number(prefRow.col_alvo_acoes)
          : DEFAULT_ASSUMPTIONS.targetAcoesPct,
        targetFiisPct: prefRow?.col_alvo_fiis
          ? Number(prefRow.col_alvo_fiis)
          : DEFAULT_ASSUMPTIONS.targetFiisPct,
        targetRfPct: prefRow?.col_alvo_renda_fixa
          ? Number(prefRow.col_alvo_renda_fixa)
          : DEFAULT_ASSUMPTIONS.targetRfPct,
        targetTesouroPct: prefRow?.col_alvo_tesouro
          ? Number(prefRow.col_alvo_tesouro)
          : DEFAULT_ASSUMPTIONS.targetTesouroPct,
        bandaToleranciaPct: prefRow?.col_banda_tolerancia
          ? Number(prefRow.col_banda_tolerancia)
          : DEFAULT_ASSUMPTIONS.bandaToleranciaPct,
      }

      const watchlist = Array.isArray(prefRow?.col_watchlist)
        ? (prefRow.col_watchlist as unknown[]).filter((x): x is string => typeof x === 'string')
        : []

      // Restaura filtros do banco se local estiver vazio
      let filters = get().filters
      if (
        countActiveFilterDimensions(filters) === 0 &&
        prefRow?.col_filtros &&
        typeof prefRow.col_filtros === 'object' &&
        !Array.isArray(prefRow.col_filtros)
      ) {
        const dbFilters = {
          ...EMPTY_FILTER_SCOPE,
          ...(prefRow.col_filtros as Partial<FilterScope>),
        }
        if (countActiveFilterDimensions(dbFilters) > 0) {
          filters = dbFilters
          writeSavedFilters(filters)
        }
      }

      const nextBase = {
        acoes,
        fiis,
        rendaFixa,
        tesouro,
        transacoes,
        snapshots,
        deParaAtivos,
        deParaInstituicoes,
        deParaMovimentacoes,
        assetPrefs,
        assumptions,
        filters,
      }

      const computed = recompute(nextBase)
      set({
        ...nextBase,
        visoesSalvas,
        watchlist,
        computed,
        loading: false,
        loadedForUserId: userId,
        error: null,
      })
    } catch (err) {
      set({
        loading: false,
        error: normalizeSupabaseError('portfolio.loadForUser', err).data,
      })
    }
  },

  setFilterScope: (patch, userId) => {
    const s = get()
    const nextFilters: FilterScope = { ...s.filters, ...patch }
    writeSavedFilters(nextFilters)
    const computed = recompute({ ...s, filters: nextFilters })
    set({ filters: nextFilters, computed })

    if (userId) {
      if (filterSyncTimer) window.clearTimeout(filterSyncTimer)
      filterSyncTimer = window.setTimeout(() => {
        const prefs = usePreferencesStore.getState()
        void upsertPreferencias({
          col_usuario_id: userId,
          col_tema: prefs.theme,
          col_idioma: prefs.language.toLowerCase().slice(0, 5),
          col_filtros: nextFilters as unknown as Json,
        }).catch(() => {})
      }, 500)
    }
  },

  resetFilters: (userId) => {
    get().setFilterScope(EMPTY_FILTER_SCOPE, userId)
  },

  updateAssumptions: async (patch, userId) => {
    const s = get()
    const next: PortfolioAssumptions = { ...s.assumptions, ...patch }
    const computed = recompute({ ...s, assumptions: next })
    set({ assumptions: next, computed })

    const prefs = usePreferencesStore.getState()
    await upsertPreferencias({
      col_usuario_id: userId,
      col_tema: prefs.theme,
      col_idioma: prefs.language.toLowerCase().slice(0, 5),
      col_premissa_di: next.diPct,
      col_premissa_selic: next.selicPct,
      col_despesas_mensais: next.despesasMensaisCents / 100,
      col_aporte_simulacao: next.aporteMensalCents / 100,
      col_horizonte_anos: next.horizonteAnos,
      col_tesouro_valor_liquido: next.useTesouroLiquido,
      col_look_through_fof: next.lookThroughFof,
      col_alvo_acoes: next.targetAcoesPct,
      col_alvo_fiis: next.targetFiisPct,
      col_alvo_renda_fixa: next.targetRfPct,
      col_alvo_tesouro: next.targetTesouroPct,
      col_banda_tolerancia: next.bandaToleranciaPct,
    })
  },

  updateAssetPref: async (userId, chaveAtivo, patch) => {
    const s = get()
    const existing = s.assetPrefs.find(
      (p) => p.chaveAtivo.toLowerCase() === chaveAtivo.toLowerCase(),
    )
    const nextRule: AssetPreferenceRule = {
      chaveAtivo,
      liquidezDiaria: patch.liquidezDiaria ?? existing?.liquidezDiaria ?? false,
      percentualDi:
        patch.percentualDi !== undefined ? patch.percentualDi : (existing?.percentualDi ?? 100),
    }
    const nextPrefs = [
      ...s.assetPrefs.filter((p) => p.chaveAtivo.toLowerCase() !== chaveAtivo.toLowerCase()),
      nextRule,
    ]
    const computed = recompute({ ...s, assetPrefs: nextPrefs })
    set({ assetPrefs: nextPrefs, computed })

    await upsertPreferenciaAtivo({
      col_usuario_id: userId,
      col_chave_ativo: chaveAtivo,
      col_liquidez_diaria: nextRule.liquidezDiaria,
      col_percentual_di: nextRule.percentualDi,
    })
  },

  toggleWatchlist: async (userId, ticker) => {
    const s = get()
    const exists = s.watchlist.includes(ticker)
    const next = exists ? s.watchlist.filter((t) => t !== ticker) : [...s.watchlist, ticker]
    set({ watchlist: next })
    await upsertPreferencias({
      col_usuario_id: userId,
      col_watchlist: next as unknown as Json,
    })
  },

  reorderWatchlist: async (userId, nextOrder) => {
    set({ watchlist: nextOrder })
    await upsertPreferencias({
      col_usuario_id: userId,
      col_watchlist: nextOrder as unknown as Json,
    })
  },

  saveCurrentView: async (userId, nome) => {
    const row = await createVisaoSalva({
      col_usuario_id: userId,
      col_nome: nome.trim(),
      col_estado: get().filters as unknown as Json,
    })
    set((s) => ({ visoesSalvas: [row, ...s.visoesSalvas] }))
  },

  applySavedView: (visao, userId) => {
    const state =
      visao.col_estado && typeof visao.col_estado === 'object' && !Array.isArray(visao.col_estado)
        ? (visao.col_estado as Partial<FilterScope>)
        : {}
    get().setFilterScope({ ...EMPTY_FILTER_SCOPE, ...state }, userId)
  },

  removeSavedView: async (id) => {
    await deleteVisaoSalva(id)
    set((s) => ({ visoesSalvas: s.visoesSalvas.filter((v) => v.col_id !== id) }))
  },

  openAssetDrawer: (assetKey) => set({ drawerAssetKey: assetKey }),
  closeAssetDrawer: () => set({ drawerAssetKey: null }),
  getDrawerAsset: () => {
    const s = get()
    if (!s.drawerAssetKey) return null
    return s.computed.assets.find((a) => a.key === s.drawerAssetKey) ?? null
  },
}))
