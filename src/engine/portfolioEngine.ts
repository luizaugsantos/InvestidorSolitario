/**
 * Motor de Cálculo Puro do InvestidorSolitario (Módulo 07).
 * - ZERO dependência de Supabase (recebe arrays tipados, devolve métricas).
 * - Centavos inteiros para valores monetários; PM/PU 8 casas internas.
 * - Ordem de eventos: data ISO → ticker alfabético → ordem do arquivo.
 * - Sem custos; proventos derivados; sem reconciliação.
 */
import { normalizeKey } from './normalize'
import { isWithinTolerance, parseNumericToCents, sortEventsCanonical } from './precision'

/* ---------- Contratos de Entrada ---------- */

export type AssetClassCanonical = 'Ações' | 'FIIs' | 'Renda Fixa' | 'Tesouro'

export interface RawPositionAcao {
  readonly id: string
  readonly produto: string
  readonly instituicao: string
  readonly conta: string | null
  readonly codigoNegociacao: string
  readonly tipo: string | null
  readonly quantidade: number
  readonly quantidadeDisponivel: number
  readonly quantidadeIndisponivel: number
  readonly precoFechamento: number
  readonly valorAtualizadoCents: number
}

export interface RawPositionFii {
  readonly id: string
  readonly produto: string
  readonly instituicao: string
  readonly conta: string | null
  readonly codigoNegociacao: string
  readonly tipo: string
  readonly quantidade: number
  readonly quantidadeDisponivel: number
  readonly quantidadeIndisponivel: number
  readonly precoFechamento: number
  readonly valorAtualizadoCents: number
}

export interface RawPositionRendaFixa {
  readonly id: string
  readonly produto: string
  readonly instituicao: string
  readonly emissor: string | null
  readonly codigo: string | null
  readonly indexador: string | null
  readonly dataEmissao: string | null
  readonly vencimento: string | null
  readonly quantidade: number
  readonly quantidadeDisponivel: number
  readonly quantidadeIndisponivel: number
  readonly precoMtm: number | null
  readonly valorMtmCents: number | null
  readonly precoCurva: number | null
  readonly valorCurvaCents: number | null
  readonly precoFechamento: number | null
  readonly valorFechamentoCents: number | null
  readonly fonteValor: 'MTM' | 'CURVA' | 'FECHAMENTO'
  readonly valorUtilizadoCents: number
}

export interface RawPositionTesouro {
  readonly id: string
  readonly produto: string
  readonly instituicao: string
  readonly codigoIsin: string | null
  readonly indexador: string | null
  readonly vencimento: string | null
  readonly quantidade: number
  readonly quantidadeDisponivel: number
  readonly quantidadeIndisponivel: number
  readonly valorAplicadoCents: number
  readonly valorBrutoCents: number
  readonly valorLiquidoCents: number
  readonly valorAtualizadoCents: number
}

export interface RawTransaction {
  readonly id: string
  readonly entradaSaida: string
  readonly data: string
  readonly movimentacao: string
  readonly produto: string
  readonly instituicao: string
  readonly codigoNegociacao: string | null
  readonly ticker: string | null
  readonly quantidade: number
  readonly preco: number
  readonly valorCents: number
  readonly fator: number | null
  readonly fileOrder: number
}

export interface RawSnapshot {
  readonly id: string
  readonly nomeArquivo: string
  readonly carregadoEm: string
  readonly origem: string
  readonly qtdLinhas: number
  readonly qtdLinhasIgnoradas: number
  readonly totalAcoesCents: number
  readonly totalFiisCents: number
  readonly totalRendaFixaCents: number
  readonly totalTesouroCents: number
  readonly totalPatrimonioCents: number
}

export interface DeParaAtivoRule {
  readonly id?: string
  readonly produto: string
  readonly ticker: string
  readonly nomeProduto: string | null
  readonly tipo: string | null
  readonly setor: string | null
  readonly segmento: string | null
  readonly empresa: string
}

export interface DeParaInstituicaoRule {
  readonly id?: string
  readonly instituicao: string
  readonly corretora: string
}

export interface DeParaMovimentacaoRule {
  readonly id?: string
  readonly tipo: string
  readonly movimentacao: string
  readonly categoria: string | null
  readonly afetaCaixa: string | null
  readonly afetaQtde: number | null
  readonly afetaPm: boolean | null
  readonly afetaIr: string | null
}

export interface AssetPreferenceRule {
  readonly chaveAtivo: string
  readonly liquidezDiaria: boolean
  readonly percentualDi: number | null
}

export interface PortfolioAssumptions {
  readonly diPct: number // ex.: 10.5 (% a.a.)
  readonly selicPct: number // ex.: 10.75 (% a.a.)
  readonly despesasMensaisCents: number
  readonly aporteMensalCents: number
  readonly horizonteAnos: number
  readonly useTesouroLiquido: boolean
  readonly lookThroughFof: boolean
  readonly targetAcoesPct: number
  readonly targetFiisPct: number
  readonly targetRfPct: number
  readonly targetTesouroPct: number
  readonly bandaToleranciaPct: number
}

export const DEFAULT_ASSUMPTIONS: PortfolioAssumptions = {
  diPct: 10.5,
  selicPct: 10.75,
  despesasMensaisCents: 500_000, // R$ 5.000,00
  aporteMensalCents: 200_000, // R$ 2.000,00
  horizonteAnos: 10,
  useTesouroLiquido: false,
  lookThroughFof: false,
  targetAcoesPct: 35,
  targetFiisPct: 25,
  targetRfPct: 20,
  targetTesouroPct: 20,
  bandaToleranciaPct: 5,
}

export interface FilterScope {
  readonly years: readonly string[]
  readonly months: readonly string[]
  readonly dateFrom: string
  readonly dateTo: string
  readonly brokers: readonly string[]
  readonly accounts: readonly string[]
  readonly tickers: readonly string[]
  readonly classes: readonly AssetClassCanonical[]
  readonly sectors: readonly string[]
  readonly segments: readonly string[]
  readonly companies: readonly string[]
  readonly assetTypes: readonly string[]
  readonly issuers: readonly string[]
  readonly indexers: readonly string[]
  readonly maturityBuckets: readonly ('<=12m' | '1-3a' | '>3a')[]
  readonly categories: readonly string[]
  readonly search: string
}

export const EMPTY_FILTER_SCOPE: FilterScope = {
  years: [],
  months: [],
  dateFrom: '',
  dateTo: '',
  brokers: [],
  accounts: [],
  tickers: [],
  classes: [],
  sectors: [],
  segments: [],
  companies: [],
  assetTypes: [],
  issuers: [],
  indexers: [],
  maturityBuckets: [],
  categories: [],
  search: '',
}

export interface EngineInput {
  readonly acoes: readonly RawPositionAcao[]
  readonly fiis: readonly RawPositionFii[]
  readonly rendaFixa: readonly RawPositionRendaFixa[]
  readonly tesouro: readonly RawPositionTesouro[]
  readonly transacoes: readonly RawTransaction[]
  readonly snapshots: readonly RawSnapshot[]
  readonly deParaAtivos: readonly DeParaAtivoRule[]
  readonly deParaInstituicoes: readonly DeParaInstituicaoRule[]
  readonly deParaMovimentacoes: readonly DeParaMovimentacaoRule[]
  readonly assetPrefs: readonly AssetPreferenceRule[]
  readonly assumptions?: Partial<PortfolioAssumptions>
  readonly filters?: Partial<FilterScope>
  readonly referenceDateIso?: string
}

/* ---------- Contratos de Saída ---------- */

export interface CustodySlice {
  readonly instituicao: string
  readonly corretora: string
  readonly conta: string | null
  readonly quantidade: number
  readonly valorCents: number
}

export interface ConsolidatedAsset {
  readonly key: string
  readonly ticker: string
  readonly nome: string
  readonly produtoOriginal: string
  readonly classe: AssetClassCanonical
  readonly tipo: string
  readonly setor: string
  readonly segmento: string
  readonly empresa: string
  readonly emissor: string
  readonly indexador: string | null
  readonly vencimento: string | null
  readonly diasAteVencimento: number | null
  readonly isClassified: boolean
  readonly quantidade: number
  readonly quantidadeDisponivel: number
  readonly quantidadeIndisponivel: number
  readonly precoAtual: number
  readonly valorAtualCents: number
  readonly pesoPct: number
  readonly pm: number
  readonly custoPosicaoCents: number
  readonly naoRealizadoCents: number
  readonly latentePct: number | null
  readonly realizadoCents: number
  readonly proventos12mCents: number
  readonly proventosTotalCents: number
  readonly ultimoProventoPorUnidade: number
  readonly fonteValorRf: 'MTM' | 'CURVA' | 'FECHAMENTO' | null
  readonly liquidezDiaria: boolean
  readonly percentualDi: number
  readonly valorAplicadoTesouroCents: number
  readonly valorBrutoTesouroCents: number
  readonly valorLiquidoTesouroCents: number
  readonly dataEmissao: string | null
  readonly tipoAcaoOriginal: string | null
  readonly custody: readonly CustodySlice[]
  readonly brokers: readonly string[]
}

export interface EnrichedTransaction extends RawTransaction {
  readonly corretora: string
  readonly resolvedTicker: string
  readonly categoria: string | null
  readonly afetaCaixa: string | null
  readonly afetaQtde: number
  readonly afetaPm: boolean
  readonly afetaIr: string | null
  readonly isPending: boolean
  readonly pendingReason: string | null
}

export interface ValidationRow {
  readonly id: string
  readonly origem: AssetClassCanonical
  readonly ticker: string
  readonly quantidade: number
  readonly preco: number
  readonly esperadoCents: number
  readonly informadoCents: number
  readonly deltaCents: number
  readonly ok: boolean
}

export interface CrossValidationRow {
  readonly id: string
  readonly ticker: string
  readonly classe: AssetClassCanonical
  readonly qtdPosicao: number
  readonly qtdMovimentacoes: number
  readonly deltaQtd: number
  readonly valorPosicaoCents: number
  readonly ok: boolean
}

export interface MonthlyFlowPoint {
  readonly month: string // YYYY-MM
  readonly comprasCents: number
  readonly rendimentosCents: number
}

export interface EvolutionPoint {
  readonly snapshotId: string
  readonly dateIso: string
  readonly label: string
  readonly patrimonioCents: number
  readonly custoAcumuladoCents: number
  readonly aporteAcumuladoCents: number
}

export interface PortfolioAlert {
  readonly id: string
  readonly severity: 'warning' | 'info'
  readonly title: string
  readonly detail: string
  readonly targetPath: string
}

export interface PortfolioMetrics {
  readonly hasPositions: boolean
  readonly patrimonioCents: number
  readonly rvPct: number
  readonly rfPct: number
  readonly custoAquisicaoCents: number
  readonly rendimentosCents: number
  readonly aporteLiquidoCents: number
  readonly lucroSemRendimentosCents: number
  readonly lucroSemRendimentosPct: number | null
  readonly lucroComRendimentosCents: number
  readonly lucroComRendimentosPct: number | null
  readonly identityOk: boolean
  readonly naoRealizadoCents: number
  readonly latentePct: number | null
  readonly realizadoCents: number
  readonly renda12mCents: number
  readonly retornoTotalCents: number
  readonly dyMedioPct: number | null
  readonly yocMedioPct: number | null
  readonly rendaMensalProjetadaCents: number
  readonly rendaAnualProjetadaCents: number
  readonly rendaHorizonteMensalCents: number
  readonly coberturaDespesasPct: number | null
  readonly liquidezImediataPct: number
  readonly valorImediatoCents: number
  readonly presoVencimentoCents: number
  readonly bloqueadoCents: number
  readonly durationAnos: number | null
  readonly escadaTotalCents: number
  readonly vencimentos12mCents: number
  readonly gapsCount: number
  readonly fluxoProjetadoVencimentoCents: number
  readonly carryAnualRfCents: number
  readonly hhi: number
  readonly emissoresDistintos: number
  readonly maiorConcentracaoPct: number
  readonly maiorCustodiantePct: number
  readonly fgcCobertoCents: number
  readonly fgcDescobertoCents: number
  readonly capitalComVotoPct: number | null
  readonly tesouroAplicadoCents: number
  readonly tesouroBrutoCents: number
  readonly tesouroLiquidoCents: number
  readonly tesouroGanhoBrutoCents: number
  readonly tesouroGanhoLiquidoCents: number
  readonly tesouroAliquotaImplicitaPct: number | null
  readonly tesouroCagrMedioPct: number | null
  readonly dietzPct: number | null
  readonly taxasTotalCents: number
}

export interface EngineOutput {
  readonly assets: readonly ConsolidatedAsset[]
  readonly allAssetsUnfiltered: readonly ConsolidatedAsset[]
  readonly transactions: readonly EnrichedTransaction[]
  readonly allTransactionsEnriched: readonly EnrichedTransaction[]
  readonly metrics: PortfolioMetrics
  readonly monthlyFlows: readonly MonthlyFlowPoint[]
  readonly evolution: readonly EvolutionPoint[]
  readonly validationRows: readonly ValidationRow[]
  readonly crossValidationRows: readonly CrossValidationRow[]
  readonly alerts: readonly PortfolioAlert[]
  readonly pendingCount: number
  readonly rawPositionRowCount: number
  readonly multiBrokerAssets: readonly ConsolidatedAsset[]
}

/* ---------- Helpers internos ---------- */

function daysBetween(fromIso: string, toIso: string): number {
  const a = Date.parse(`${fromIso.slice(0, 10)}T00:00:00Z`)
  const b = Date.parse(`${toIso.slice(0, 10)}T00:00:00Z`)
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0
  return Math.round((b - a) / (1000 * 60 * 60 * 24))
}

function getMaturityBucket(days: number | null): '<=12m' | '1-3a' | '>3a' | null {
  if (days === null) return null
  if (days <= 365) return '<=12m'
  if (days <= 1095) return '1-3a'
  return '>3a'
}

function extractTickerFallback(produto: string, codigo: string | null): string {
  if (codigo && codigo.trim()) return codigo.trim()
  if (normalizeKey(produto).startsWith('tesouro')) return produto.trim()
  if (produto.includes(' - ')) return produto.split(' - ')[0].trim()
  return produto.trim()
}

function resolveBroker(
  instituicao: string,
  instMap: Map<string, string>,
): { corretora: string; matched: boolean } {
  const norm = normalizeKey(instituicao)
  const hit = instMap.get(norm)
  if (hit) return { corretora: hit, matched: true }
  return { corretora: instituicao || 'N/I', matched: false }
}

function resolveAssetRule(
  produto: string,
  ticker: string,
  rules: readonly DeParaAtivoRule[],
  companyHint?: string | null,
): DeParaAtivoRule | null {
  const prodNorm = normalizeKey(produto)
  const tickNorm = normalizeKey(ticker)
  const compNorm = companyHint ? normalizeKey(companyHint) : ''

  const byProd = rules.filter((r) => normalizeKey(r.produto) === prodNorm)
  if (byProd.length === 1) return byProd[0]
  if (byProd.length > 1) {
    if (compNorm) {
      const compHit = byProd.find((r) => normalizeKey(r.empresa) === compNorm)
      if (compHit) return compHit
    }
    return byProd[byProd.length - 1]
  }

  const byTicker = rules.filter((r) => normalizeKey(r.ticker) === tickNorm)
  if (byTicker.length > 0) return byTicker[byTicker.length - 1]

  return null
}

function matchesCadastralFilters(
  asset: {
    ticker: string
    nome: string
    classe: AssetClassCanonical
    setor: string
    segmento: string
    empresa: string
    tipo: string
    emissor: string
    indexador: string | null
    diasAteVencimento: number | null
    brokers: readonly string[]
    accounts: readonly string[]
  },
  f: FilterScope,
): boolean {
  if (f.classes.length > 0 && !f.classes.includes(asset.classe)) return false
  if (f.tickers.length > 0 && !f.tickers.includes(asset.ticker)) return false
  if (f.brokers.length > 0 && !asset.brokers.some((b) => f.brokers.includes(b))) return false
  if (f.accounts.length > 0 && !asset.accounts.some((a) => f.accounts.includes(a))) return false
  if (f.sectors.length > 0 && !f.sectors.includes(asset.setor)) return false
  if (f.segments.length > 0 && !f.segments.includes(asset.segmento)) return false
  if (f.companies.length > 0 && !f.companies.includes(asset.empresa)) return false
  if (f.assetTypes.length > 0 && !f.assetTypes.includes(asset.tipo)) return false
  if (f.issuers.length > 0 && !f.issuers.includes(asset.emissor)) return false
  if (f.indexers.length > 0 && (!asset.indexador || !f.indexers.includes(asset.indexador))) {
    return false
  }
  if (f.maturityBuckets.length > 0) {
    const bucket = getMaturityBucket(asset.diasAteVencimento)
    if (!bucket || !f.maturityBuckets.includes(bucket)) return false
  }
  if (f.search.trim()) {
    const q = normalizeKey(f.search)
    const hay = normalizeKey(
      `${asset.ticker} ${asset.nome} ${asset.empresa} ${asset.setor} ${asset.brokers.join(' ')}`,
    )
    if (!hay.includes(q)) return false
  }
  return true
}

function matchesTemporalFilters(dateIso: string, f: FilterScope): boolean {
  const year = dateIso.slice(0, 4)
  const month = dateIso.slice(5, 7)
  if (f.years.length > 0 && !f.years.includes(year)) return false
  if (f.months.length > 0 && !f.months.includes(month)) return false
  if (f.dateFrom && dateIso < f.dateFrom) return false
  if (f.dateTo && dateIso > f.dateTo) return false
  return true
}

/* ---------- Função Principal do Motor ---------- */

export function computePortfolio(input: EngineInput): EngineOutput {
  const assumptions: PortfolioAssumptions = {
    ...DEFAULT_ASSUMPTIONS,
    ...(input.assumptions ?? {}),
  }
  const filters: FilterScope = {
    ...EMPTY_FILTER_SCOPE,
    ...(input.filters ?? {}),
  }
  const refDateIso = input.referenceDateIso ?? new Date().toISOString().slice(0, 10)
  const twelveMonthsAgoIso = (() => {
    const d = new Date(`${refDateIso}T00:00:00Z`)
    d.setUTCFullYear(d.getUTCFullYear() - 1)
    return d.toISOString().slice(0, 10)
  })()

  // Mapas DE PARA
  const instMap = new Map<string, string>()
  for (const r of input.deParaInstituicoes) {
    instMap.set(normalizeKey(r.instituicao), r.corretora)
  }

  const movMap = new Map<string, DeParaMovimentacaoRule>()
  for (const r of input.deParaMovimentacoes) {
    movMap.set(`${normalizeKey(r.tipo)}|${normalizeKey(r.movimentacao)}`, r)
  }

  const assetPrefMap = new Map<string, AssetPreferenceRule>()
  for (const p of input.assetPrefs) {
    assetPrefMap.set(normalizeKey(p.chaveAtivo), p)
  }

  // 1. Enriquecer transações com DE PARA 02 e 03
  const sortedRawTxs = sortEventsCanonical(
    input.transacoes.map((tx) => ({
      ...tx,
      dateIso: tx.data,
      ticker: extractTickerFallback(tx.produto, tx.ticker ?? tx.codigoNegociacao),
    })),
  )

  const allTransactionsEnriched: EnrichedTransaction[] = sortedRawTxs.map((tx) => {
    const broker = resolveBroker(tx.instituicao, instMap)
    const movKey = `${normalizeKey(tx.entradaSaida)}|${normalizeKey(tx.movimentacao)}`
    const movRule = movMap.get(movKey) ?? null
    const isDesdobroSemFator =
      movRule &&
      normalizeKey(movRule.categoria ?? '') === 'desdobro' &&
      (!tx.fator || tx.fator <= 0)

    const isPending = !movRule || !movRule.categoria || Boolean(isDesdobroSemFator)
    const pendingReason = !movRule
      ? 'Tipo de movimentação sem DE PARA'
      : isDesdobroSemFator
        ? 'Desdobro sem Fator informado'
        : null

    return {
      ...tx,
      corretora: broker.corretora,
      resolvedTicker: tx.ticker,
      categoria: movRule?.categoria ?? null,
      afetaCaixa: movRule?.afetaCaixa ?? null,
      afetaQtde: movRule?.afetaQtde ?? 0,
      afetaPm: Boolean(movRule?.afetaPm),
      afetaIr: movRule?.afetaIr ?? null,
      isPending,
      pendingReason,
    }
  })

  // 2. Consolidação de posições (Ações, FIIs, RF, Tesouro) + validação por linha
  const validationRows: ValidationRow[] = []

  interface MutablePosition {
    key: string
    ticker: string
    produtoOriginal: string
    classe: AssetClassCanonical
    indexador: string | null
    vencimento: string | null
    emissorHint: string | null
    dataEmissao: string | null
    tipoAcaoOriginal: string | null
    fonteValorRf: 'MTM' | 'CURVA' | 'FECHAMENTO' | null
    quantidade: number
    quantidadeDisponivel: number
    quantidadeIndisponivel: number
    valorAtualCents: number
    precoAtual: number
    valorAplicadoTesouroCents: number
    valorBrutoTesouroCents: number
    valorLiquidoTesouroCents: number
    custody: CustodySlice[]
  }

  const posMap = new Map<string, MutablePosition>()

  const upsertPositionSlice = (params: {
    key: string
    ticker: string
    produtoOriginal: string
    classe: AssetClassCanonical
    instituicao: string
    conta: string | null
    quantidade: number
    quantidadeDisponivel: number
    quantidadeIndisponivel: number
    precoAtual: number
    valorCents: number
    indexador?: string | null
    vencimento?: string | null
    emissorHint?: string | null
    dataEmissao?: string | null
    tipoAcaoOriginal?: string | null
    fonteValorRf?: 'MTM' | 'CURVA' | 'FECHAMENTO' | null
    valorAplicadoTesouroCents?: number
    valorBrutoTesouroCents?: number
    valorLiquidoTesouroCents?: number
  }) => {
    const broker = resolveBroker(params.instituicao, instMap)
    const slice: CustodySlice = {
      instituicao: params.instituicao,
      corretora: broker.corretora,
      conta: params.conta,
      quantidade: params.quantidade,
      valorCents: params.valorCents,
    }
    const existing = posMap.get(params.key)
    if (!existing) {
      posMap.set(params.key, {
        key: params.key,
        ticker: params.ticker,
        produtoOriginal: params.produtoOriginal,
        classe: params.classe,
        indexador: params.indexador ?? null,
        vencimento: params.vencimento ?? null,
        emissorHint: params.emissorHint ?? null,
        dataEmissao: params.dataEmissao ?? null,
        tipoAcaoOriginal: params.tipoAcaoOriginal ?? null,
        fonteValorRf: params.fonteValorRf ?? null,
        quantidade: params.quantidade,
        quantidadeDisponivel: params.quantidadeDisponivel,
        quantidadeIndisponivel: params.quantidadeIndisponivel,
        valorAtualCents: params.valorCents,
        precoAtual: params.precoAtual,
        valorAplicadoTesouroCents: params.valorAplicadoTesouroCents ?? 0,
        valorBrutoTesouroCents: params.valorBrutoTesouroCents ?? 0,
        valorLiquidoTesouroCents: params.valorLiquidoTesouroCents ?? 0,
        custody: [slice],
      })
    } else {
      existing.quantidade += params.quantidade
      existing.quantidadeDisponivel += params.quantidadeDisponivel
      existing.quantidadeIndisponivel += params.quantidadeIndisponivel
      existing.valorAtualCents += params.valorCents
      existing.valorAplicadoTesouroCents += params.valorAplicadoTesouroCents ?? 0
      existing.valorBrutoTesouroCents += params.valorBrutoTesouroCents ?? 0
      existing.valorLiquidoTesouroCents += params.valorLiquidoTesouroCents ?? 0
      if (params.precoAtual > 0) existing.precoAtual = params.precoAtual
      existing.custody.push(slice)
    }
  }

  for (const a of input.acoes) {
    const ticker = a.codigoNegociacao.trim()
    const esperado = parseNumericToCents(a.quantidade * a.precoFechamento)
    validationRows.push({
      id: a.id,
      origem: 'Ações',
      ticker,
      quantidade: a.quantidade,
      preco: a.precoFechamento,
      esperadoCents: esperado,
      informadoCents: a.valorAtualizadoCents,
      deltaCents: a.valorAtualizadoCents - esperado,
      ok: isWithinTolerance(a.valorAtualizadoCents, esperado),
    })
    upsertPositionSlice({
      key: `ACAO:${normalizeKey(ticker)}`,
      ticker,
      produtoOriginal: a.produto,
      classe: 'Ações',
      instituicao: a.instituicao,
      conta: a.conta,
      quantidade: a.quantidade,
      quantidadeDisponivel: a.quantidadeDisponivel,
      quantidadeIndisponivel: a.quantidadeIndisponivel,
      precoAtual: a.precoFechamento,
      valorCents: a.valorAtualizadoCents,
      tipoAcaoOriginal: a.tipo,
    })
  }

  for (const f of input.fiis) {
    const ticker = f.codigoNegociacao.trim()
    const esperado = parseNumericToCents(f.quantidade * f.precoFechamento)
    validationRows.push({
      id: f.id,
      origem: 'FIIs',
      ticker,
      quantidade: f.quantidade,
      preco: f.precoFechamento,
      esperadoCents: esperado,
      informadoCents: f.valorAtualizadoCents,
      deltaCents: f.valorAtualizadoCents - esperado,
      ok: isWithinTolerance(f.valorAtualizadoCents, esperado),
    })
    upsertPositionSlice({
      key: `FII:${normalizeKey(ticker)}`,
      ticker,
      produtoOriginal: f.produto,
      classe: 'FIIs',
      instituicao: f.instituicao,
      conta: f.conta,
      quantidade: f.quantidade,
      quantidadeDisponivel: f.quantidadeDisponivel,
      quantidadeIndisponivel: f.quantidadeIndisponivel,
      precoAtual: f.precoFechamento,
      valorCents: f.valorAtualizadoCents,
    })
  }

  for (const r of input.rendaFixa) {
    const code = (r.codigo || r.produto).trim()
    const precoRef = r.precoMtm ?? r.precoCurva ?? r.precoFechamento ?? 0
    const esperado = precoRef > 0 ? parseNumericToCents(r.quantidade * precoRef) : r.valorUtilizadoCents
    validationRows.push({
      id: r.id,
      origem: 'Renda Fixa',
      ticker: code,
      quantidade: r.quantidade,
      preco: precoRef,
      esperadoCents: esperado,
      informadoCents: r.valorUtilizadoCents,
      deltaCents: r.valorUtilizadoCents - esperado,
      ok: isWithinTolerance(r.valorUtilizadoCents, esperado),
    })
    upsertPositionSlice({
      key: `RF:${normalizeKey(code)}`,
      ticker: code,
      produtoOriginal: r.produto,
      classe: 'Renda Fixa',
      instituicao: r.instituicao,
      conta: null,
      quantidade: r.quantidade,
      quantidadeDisponivel: r.quantidadeDisponivel,
      quantidadeIndisponivel: r.quantidadeIndisponivel,
      precoAtual: precoRef,
      valorCents: r.valorUtilizadoCents,
      indexador: r.indexador,
      vencimento: r.vencimento,
      emissorHint: r.emissor,
      dataEmissao: r.dataEmissao,
      fonteValorRf: r.fonteValor,
    })
  }

  for (const td of input.tesouro) {
    const keyToken = (td.codigoIsin || td.produto).trim()
    const valorUsado = assumptions.useTesouroLiquido ? td.valorLiquidoCents : td.valorAtualizadoCents
    const pu = td.quantidade > 0 ? td.valorBrutoCents / 100 / td.quantidade : 0
    const esperado = td.quantidade > 0 ? parseNumericToCents(td.quantidade * pu) : td.valorBrutoCents
    validationRows.push({
      id: td.id,
      origem: 'Tesouro',
      ticker: td.produto.trim(),
      quantidade: td.quantidade,
      preco: pu,
      esperadoCents: esperado,
      informadoCents: td.valorBrutoCents,
      deltaCents: td.valorBrutoCents - esperado,
      ok: isWithinTolerance(td.valorBrutoCents, esperado),
    })
    upsertPositionSlice({
      key: `TD:${normalizeKey(keyToken)}`,
      ticker: td.produto.trim(),
      produtoOriginal: td.produto,
      classe: 'Tesouro',
      instituicao: td.instituicao,
      conta: null,
      quantidade: td.quantidade,
      quantidadeDisponivel: td.quantidadeDisponivel,
      quantidadeIndisponivel: td.quantidadeIndisponivel,
      precoAtual: pu,
      valorCents: valorUsado,
      indexador: td.indexador,
      vencimento: td.vencimento,
      emissorHint: 'Tesouro Nacional',
      valorAplicadoTesouroCents: td.valorAplicadoCents,
      valorBrutoTesouroCents: td.valorBrutoCents,
      valorLiquidoTesouroCents: td.valorLiquidoCents,
    })
  }

  // 3. Ledger por ativo (PM e quantidade usam histórico completo + filtros cadastrais — §1 e Módulo 08 §3)
  interface LedgerState {
    qtd: number
    custoReais: number
    pm: number
    realizadoReais: number
    proventosTotalCents: number
    proventos12mCents: number
    ultimoProventoPorUnidade: number
  }

  const ledgerByTicker = new Map<string, LedgerState>()

  // Filtra transações cadastrais (para PM/qtd) e temporais+categoria (para fluxos)
  const filteredTransactions: EnrichedTransaction[] = []
  let comprasFlowCents = 0
  let rendimentosFlowCents = 0
  let taxasFlowCents = 0
  let renda12mFlowCents = 0
  let realizadoFlowCents = 0
  const monthlyMap = new Map<string, { comprasCents: number; rendimentosCents: number }>()

  for (const tx of allTransactionsEnriched) {
    // Regra de Ouro / §3: evento sem match DE PARA fica fora dos cálculos
    if (tx.isPending) continue

    const rule = resolveAssetRule(tx.produto, tx.resolvedTicker, input.deParaAtivos)
    const txClass: AssetClassCanonical =
      rule?.tipo === 'FII'
        ? 'FIIs'
        : rule?.tipo === 'Renda Fixa'
          ? normalizeKey(tx.produto).startsWith('tesouro')
            ? 'Tesouro'
            : 'Renda Fixa'
          : normalizeKey(tx.produto).startsWith('tesouro')
            ? 'Tesouro'
            : 'Ações'

    const passesCadastral = matchesCadastralFilters(
      {
        ticker: tx.resolvedTicker,
        nome: rule?.nomeProduto || tx.produto,
        classe: txClass,
        setor: rule?.setor || 'Não classificado',
        segmento: rule?.segmento || 'Não classificado',
        empresa: rule?.empresa || tx.resolvedTicker,
        tipo: rule?.tipo || 'Não classificado',
        emissor: rule?.empresa || tx.resolvedTicker,
        indexador: null,
        diasAteVencimento: null,
        brokers: [tx.corretora],
        accounts: [],
      },
      filters,
    )

    if (!passesCadastral) continue

    // Atualiza ledger completo para PM/quantidade
    const tKey = normalizeKey(tx.resolvedTicker)
    const state: LedgerState = ledgerByTicker.get(tKey) ?? {
      qtd: 0,
      custoReais: 0,
      pm: 0,
      realizadoReais: 0,
      proventosTotalCents: 0,
      proventos12mCents: 0,
      ultimoProventoPorUnidade: 0,
    }

    const catNorm = normalizeKey(tx.categoria ?? '')
    const isTransfer = tx.afetaCaixa === 'X' || catNorm === 'transferencia'
    const isTax = catNorm === 'taxa'
    const isCompra = catNorm === 'compra' || catNorm === 'aplicacao'
    const isVendaOuResgate = catNorm === 'venda' || catNorm === 'resgate'
    const isProvento = catNorm === 'provento'

    let txRealizedReais = 0

    if (isCompra) {
      const opCost = tx.quantidade > 0 && tx.preco > 0 ? tx.quantidade * tx.preco : tx.valorCents / 100
      state.custoReais += opCost
      state.qtd += tx.quantidade
      state.pm = state.qtd > 0 ? state.custoReais / state.qtd : 0
    } else if (isVendaOuResgate) {
      const sellPrice = tx.preco > 0 ? tx.preco : tx.quantidade > 0 ? tx.valorCents / 100 / tx.quantidade : 0
      txRealizedReais = (sellPrice - state.pm) * tx.quantidade
      state.realizadoReais += txRealizedReais
      state.qtd = Math.max(0, state.qtd - tx.quantidade)
      state.custoReais = state.pm * state.qtd
      // PM inalterado na venda (§3)
    } else if (isProvento) {
      state.proventosTotalCents += tx.valorCents
      if (tx.data >= twelveMonthsAgoIso && tx.data <= refDateIso) {
        state.proventos12mCents += tx.valorCents
      }
      if (tx.preco > 0) {
        state.ultimoProventoPorUnidade = tx.preco
      } else if (tx.quantidade > 0) {
        state.ultimoProventoPorUnidade = tx.valorCents / 100 / tx.quantidade
      }
    } else if (!isTax && tx.afetaQtde !== 0) {
      const fator = tx.fator && tx.fator > 0 ? tx.fator : 1
      state.qtd = Math.max(0, state.qtd + tx.afetaQtde * tx.quantidade * fator)
      if (tx.afetaPm && state.qtd > 0) {
        state.pm = state.custoReais / state.qtd
      }
    }

    ledgerByTicker.set(tKey, state)

    // Fluxos respeitam filtros temporais + categoria
    const passesTemporal = matchesTemporalFilters(tx.data, filters)
    const passesCategory =
      filters.categories.length === 0 ||
      (tx.categoria !== null && filters.categories.includes(tx.categoria))

    if (passesTemporal && passesCategory) {
      filteredTransactions.push(tx)
      const ym = tx.data.slice(0, 7)
      const mBucket = monthlyMap.get(ym) ?? { comprasCents: 0, rendimentosCents: 0 }

      if (isCompra && !isTransfer) {
        const buyCents =
          tx.quantidade > 0 && tx.preco > 0
            ? parseNumericToCents(tx.quantidade * tx.preco)
            : tx.valorCents
        comprasFlowCents += buyCents
        mBucket.comprasCents += buyCents
      } else if (isProvento) {
        rendimentosFlowCents += tx.valorCents
        mBucket.rendimentosCents += tx.valorCents
        if (tx.data >= twelveMonthsAgoIso && tx.data <= refDateIso) {
          renda12mFlowCents += tx.valorCents
        }
      } else if (isTax) {
        taxasFlowCents += tx.valorCents
      } else if (isVendaOuResgate) {
        realizadoFlowCents += parseNumericToCents(txRealizedReais)
      }

      monthlyMap.set(ym, mBucket)
    }
  }

  // 4. Monta ativos consolidados (sem filtro e filtrados)
  const buildAssetList = (applyFilter: boolean): ConsolidatedAsset[] => {
    const rawList: ConsolidatedAsset[] = []

    for (const pos of posMap.values()) {
      const rule = resolveAssetRule(
        pos.produtoOriginal,
        pos.ticker,
        input.deParaAtivos,
        pos.emissorHint,
      )
      const pref = assetPrefMap.get(normalizeKey(pos.ticker))
      const ledger = ledgerByTicker.get(normalizeKey(pos.ticker))

      const brokers = Array.from(new Set(pos.custody.map((c) => c.corretora)))
      const accounts = Array.from(
        new Set(pos.custody.map((c) => c.conta).filter((c): c is string => Boolean(c))),
      )

      const diasAteVencimento = pos.vencimento ? daysBetween(refDateIso, pos.vencimento) : null
      const setor = rule?.setor || 'Não classificado'
      const segmento = rule?.segmento || 'Não classificado'
      const empresa = rule?.empresa || pos.emissorHint || pos.ticker
      const tipo = rule?.tipo || (pos.classe === 'FIIs' ? 'FII' : pos.classe === 'Ações' ? 'Ação' : 'Renda Fixa')
      const emissor = pos.emissorHint || empresa

      if (
        applyFilter &&
        !matchesCadastralFilters(
          {
            ticker: pos.ticker,
            nome: rule?.nomeProduto || pos.produtoOriginal,
            classe: pos.classe,
            setor,
            segmento,
            empresa,
            tipo,
            emissor,
            indexador: pos.indexador,
            diasAteVencimento,
            brokers,
            accounts,
          },
          filters,
        )
      ) {
        continue
      }

      const pm = ledger?.pm ?? 0
      const custoPosicaoCents =
        pm > 0
          ? parseNumericToCents(pos.quantidade * pm)
          : pos.classe === 'Tesouro'
            ? pos.valorAplicadoTesouroCents
            : 0
      const naoRealizadoCents =
        custoPosicaoCents > 0 ? pos.valorAtualCents - custoPosicaoCents : 0
      const latentePct =
        custoPosicaoCents > 0 ? (naoRealizadoCents / custoPosicaoCents) * 100 : null

      rawList.push({
        key: pos.key,
        ticker: pos.ticker,
        nome: rule?.nomeProduto || pos.produtoOriginal,
        produtoOriginal: pos.produtoOriginal,
        classe: pos.classe,
        tipo,
        setor,
        segmento,
        empresa,
        emissor,
        indexador: pos.indexador,
        vencimento: pos.vencimento,
        diasAteVencimento,
        isClassified: Boolean(rule),
        quantidade: pos.quantidade,
        quantidadeDisponivel: pos.quantidadeDisponivel,
        quantidadeIndisponivel: pos.quantidadeIndisponivel,
        precoAtual: pos.precoAtual,
        valorAtualCents: pos.valorAtualCents,
        pesoPct: 0,
        pm,
        custoPosicaoCents,
        naoRealizadoCents,
        latentePct,
        realizadoCents: parseNumericToCents(ledger?.realizadoReais ?? 0),
        proventos12mCents: ledger?.proventos12mCents ?? 0,
        proventosTotalCents: ledger?.proventosTotalCents ?? 0,
        ultimoProventoPorUnidade: ledger?.ultimoProventoPorUnidade ?? 0,
        fonteValorRf: pos.fonteValorRf,
        liquidezDiaria: Boolean(pref?.liquidezDiaria),
        percentualDi: pref?.percentualDi ?? 100,
        valorAplicadoTesouroCents: pos.valorAplicadoTesouroCents,
        valorBrutoTesouroCents: pos.valorBrutoTesouroCents,
        valorLiquidoTesouroCents: pos.valorLiquidoTesouroCents,
        dataEmissao: pos.dataEmissao,
        tipoAcaoOriginal: pos.tipoAcaoOriginal,
        custody: pos.custody,
        brokers,
      })
    }

    const totalCents = rawList.reduce((acc, a) => acc + a.valorAtualCents, 0)
    return rawList
      .map((a) => ({
        ...a,
        pesoPct: totalCents > 0 ? (a.valorAtualCents / totalCents) * 100 : 0,
      }))
      .sort((a, b) => b.valorAtualCents - a.valorAtualCents)
  }

  const allAssetsUnfiltered = buildAssetList(false)
  const assets = buildAssetList(true)

  // Validação cruzada movimentação × posição (ativa na aba Validação)
  const crossValidationRows: CrossValidationRow[] = allAssetsUnfiltered.map((a) => {
    const ledger = ledgerByTicker.get(normalizeKey(a.ticker))
    const qtdMov = ledger?.qtd ?? 0
    const deltaQtd = Number((a.quantidade - qtdMov).toFixed(8))
    return {
      id: `cross:${a.key}`,
      ticker: a.ticker,
      classe: a.classe,
      qtdPosicao: a.quantidade,
      qtdMovimentacoes: qtdMov,
      deltaQtd,
      valorPosicaoCents: a.valorAtualCents,
      ok: Math.abs(deltaQtd) <= 0.0001,
    }
  })

  // 5. Métricas agregadas (§4)
  const patrimonioCents = assets.reduce((acc, a) => acc + a.valorAtualCents, 0)
  const rvCents = assets
    .filter((a) => a.classe === 'Ações' || a.classe === 'FIIs')
    .reduce((acc, a) => acc + a.valorAtualCents, 0)
  const rfTotalCents = patrimonioCents - rvCents

  const aporteLiquidoCents = comprasFlowCents - rendimentosFlowCents
  const lucroSemRendimentosCents = patrimonioCents - comprasFlowCents
  const lucroComRendimentosCents = patrimonioCents + rendimentosFlowCents - comprasFlowCents
  const identityOk = isWithinTolerance(
    lucroComRendimentosCents,
    patrimonioCents - aporteLiquidoCents,
  )

  const naoRealizadoCents = assets.reduce((acc, a) => acc + a.naoRealizadoCents, 0)
  const custoPosicoesCents = assets.reduce((acc, a) => acc + a.custoPosicaoCents, 0)
  const latentePct =
    custoPosicoesCents > 0 ? (naoRealizadoCents / custoPosicoesCents) * 100 : null

  const retornoTotalCents = realizadoFlowCents + naoRealizadoCents + renda12mFlowCents

  // DY / YoC médios (12m) sobre RV
  const rvProventos12mCents = assets
    .filter((a) => a.classe === 'Ações' || a.classe === 'FIIs')
    .reduce((acc, a) => acc + a.proventos12mCents, 0)
  const rvCustoCents = assets
    .filter((a) => a.classe === 'Ações' || a.classe === 'FIIs')
    .reduce((acc, a) => acc + a.custoPosicaoCents, 0)
  const dyMedioPct = rvCents > 0 ? (rvProventos12mCents / rvCents) * 100 : null
  const yocMedioPct = rvCustoCents > 0 ? (rvProventos12mCents / rvCustoCents) * 100 : null

  // Renda mensal projetada: FII = Qtd * último rendimento; Ações = recebido12m / 12
  const rendaMensalProjetadaCents = assets.reduce((acc, a) => {
    if (a.classe === 'FIIs') {
      return acc + parseNumericToCents(a.quantidade * a.ultimoProventoPorUnidade)
    }
    if (a.classe === 'Ações') {
      return acc + Math.round(a.proventos12mCents / 12)
    }
    return acc
  }, 0)
  const rendaAnualProjetadaCents = rendaMensalProjetadaCents * 12

  // Renda projetada no horizonte (composição pelo yield mensal + aporte mensal)
  const monthlyYield =
    patrimonioCents > 0 && rendaMensalProjetadaCents > 0
      ? rendaMensalProjetadaCents / patrimonioCents
      : (assumptions.diPct / 100) / 12
  const monthsHorizon = Math.max(1, assumptions.horizonteAnos) * 12
  let projCapitalCents = patrimonioCents
  for (let m = 0; m < monthsHorizon; m++) {
    projCapitalCents = Math.round(
      projCapitalCents * (1 + monthlyYield) + assumptions.aporteMensalCents,
    )
  }
  const rendaHorizonteMensalCents = Math.round(projCapitalCents * monthlyYield)

  const coberturaDespesasPct =
    assumptions.despesasMensaisCents > 0
      ? (rendaMensalProjetadaCents / assumptions.despesasMensaisCents) * 100
      : null

  // Liquidez
  let valorImediatoCents = 0
  let presoVencimentoCents = 0
  let bloqueadoCents = 0
  for (const a of assets) {
    const blocked = parseNumericToCents(a.quantidadeIndisponivel * a.precoAtual)
    bloqueadoCents += blocked
    const availableCents = Math.max(0, a.valorAtualCents - blocked)

    if (a.classe === 'Ações' || a.classe === 'FIIs' || a.classe === 'Tesouro') {
      valorImediatoCents += availableCents
    } else if (a.classe === 'Renda Fixa') {
      if (a.liquidezDiaria) {
        valorImediatoCents += availableCents
      } else {
        presoVencimentoCents += availableCents
      }
    }
  }
  const liquidezImediataPct =
    patrimonioCents > 0 ? (valorImediatoCents / patrimonioCents) * 100 : 0

  // Prazos, Duration, Escada, Fluxo no vencimento e Carry anual RF
  let durationNum = 0
  let durationDen = 0
  let escadaTotalCents = 0
  let vencimentos12mCents = 0
  let fluxoProjetadoVencimentoCents = 0
  let carryAnualRfCents = 0
  const maturityYears = new Set<number>()

  for (const a of assets) {
    if (a.classe !== 'Renda Fixa' && a.classe !== 'Tesouro') continue
    const idxNorm = normalizeKey(a.indexador ?? '')
    const isPos = idxNorm.includes('cdi') || idxNorm.includes('selic') || idxNorm.includes('di')
    const days = a.diasAteVencimento !== null ? Math.max(1, a.diasAteVencimento) : 365
    const years = days / 365

    const repricingYears = isPos ? 1 / 365 : years
    durationNum += a.valorAtualCents * repricingYears
    durationDen += a.valorAtualCents

    if (a.vencimento) {
      escadaTotalCents += a.valorAtualCents
      if (days <= 365) vencimentos12mCents += a.valorAtualCents
      maturityYears.add(Number(a.vencimento.slice(0, 4)))

      if (a.classe === 'Tesouro') {
        if (idxNorm.includes('pre')) {
          fluxoProjetadoVencimentoCents += parseNumericToCents(a.quantidade * 1000)
        } else {
          const base = a.valorBrutoTesouroCents || a.valorAtualCents
          fluxoProjetadoVencimentoCents += Math.round(
            base * Math.pow(1 + assumptions.selicPct / 100, years),
          )
        }
      } else {
        const rate = (assumptions.diPct / 100) * (a.percentualDi / 100)
        fluxoProjetadoVencimentoCents += Math.round(a.valorAtualCents * Math.pow(1 + rate, years))
      }
    }

    if (a.classe === 'Renda Fixa') {
      const rate = (assumptions.diPct / 100) * (a.percentualDi / 100)
      carryAnualRfCents += Math.round(a.valorAtualCents * rate)
    }
  }

  const durationAnos = durationDen > 0 ? durationNum / durationDen : null
  let gapsCount = 0
  if (maturityYears.size >= 2) {
    const yrs = Array.from(maturityYears).sort((a, b) => a - b)
    for (let y = yrs[0]; y <= yrs[yrs.length - 1]; y++) {
      if (!maturityYears.has(y)) gapsCount++
    }
  }

  // Risco: HHI, emissores, custodiante, FGC, capital com voto
  const issuerTotals = new Map<string, number>()
  const brokerTotals = new Map<string, number>()
  const cdbByIssuer = new Map<string, number>()

  for (const a of assets) {
    issuerTotals.set(a.emissor, (issuerTotals.get(a.emissor) ?? 0) + a.valorAtualCents)
    if (a.classe === 'Renda Fixa') {
      cdbByIssuer.set(a.emissor, (cdbByIssuer.get(a.emissor) ?? 0) + a.valorAtualCents)
    }
    for (const c of a.custody) {
      brokerTotals.set(c.corretora, (brokerTotals.get(c.corretora) ?? 0) + c.valorCents)
    }
  }

  let hhi = 0
  let maxIssuerCents = 0
  for (const val of issuerTotals.values()) {
    if (val > maxIssuerCents) maxIssuerCents = val
    if (patrimonioCents > 0) {
      const share = (val / patrimonioCents) * 100
      hhi += share * share
    }
  }
  const maiorConcentracaoPct = patrimonioCents > 0 ? (maxIssuerCents / patrimonioCents) * 100 : 0

  let maxBrokerCents = 0
  for (const val of brokerTotals.values()) {
    if (val > maxBrokerCents) maxBrokerCents = val
  }
  const maiorCustodiantePct = patrimonioCents > 0 ? (maxBrokerCents / patrimonioCents) * 100 : 0

  const FGC_CAP_CENTS = 25_000_000 // R$ 250.000,00
  let fgcCobertoCents = 0
  let fgcDescobertoCents = 0
  for (const val of cdbByIssuer.values()) {
    fgcCobertoCents += Math.min(val, FGC_CAP_CENTS)
    fgcDescobertoCents += Math.max(0, val - FGC_CAP_CENTS)
  }

  // Capital com voto: (ON + UNIT * 1/3) / total Ações
  let totalAcoesCents = 0
  let votoCents = 0
  for (const a of assets) {
    if (a.classe !== 'Ações') continue
    totalAcoesCents += a.valorAtualCents
    const tUpper = a.ticker.toUpperCase()
    const origUpper = (a.tipoAcaoOriginal ?? '').toUpperCase()
    if (tUpper.endsWith('3') || origUpper.includes('ON')) {
      votoCents += a.valorAtualCents
    } else if (tUpper.endsWith('11') || origUpper.includes('UNT') || origUpper.includes('UNIT')) {
      votoCents += Math.round(a.valorAtualCents / 3)
    }
  }
  const capitalComVotoPct = totalAcoesCents > 0 ? (votoCents / totalAcoesCents) * 100 : null

  // Tesouro agregados
  const tesouroAssets = assets.filter((a) => a.classe === 'Tesouro')
  const tesouroAplicadoCents = tesouroAssets.reduce((s, a) => s + a.valorAplicadoTesouroCents, 0)
  const tesouroBrutoCents = tesouroAssets.reduce((s, a) => s + a.valorBrutoTesouroCents, 0)
  const tesouroLiquidoCents = tesouroAssets.reduce((s, a) => s + a.valorLiquidoTesouroCents, 0)
  const tesouroGanhoBrutoCents = tesouroBrutoCents - tesouroAplicadoCents
  const tesouroGanhoLiquidoCents = tesouroLiquidoCents - tesouroAplicadoCents
  const tesouroAliquotaImplicitaPct =
    tesouroGanhoBrutoCents > 0
      ? ((tesouroBrutoCents - tesouroLiquidoCents) / tesouroGanhoBrutoCents) * 100
      : null

  let cagrWeightedNum = 0
  let cagrWeightedDen = 0
  for (const td of tesouroAssets) {
    if (td.valorAplicadoTesouroCents > 0 && td.valorBrutoTesouroCents > 0) {
      const days = td.dataEmissao ? Math.max(30, daysBetween(td.dataEmissao, refDateIso)) : 365
      const cagr = (Math.pow(td.valorBrutoTesouroCents / td.valorAplicadoTesouroCents, 365 / days) - 1) * 100
      cagrWeightedNum += cagr * td.valorAplicadoTesouroCents
      cagrWeightedDen += td.valorAplicadoTesouroCents
    }
  }
  const tesouroCagrMedioPct = cagrWeightedDen > 0 ? cagrWeightedNum / cagrWeightedDen : null

  // 6. Evolução por snapshot + Dietz
  const sortedSnapshots = [...input.snapshots].sort((a, b) =>
    a.carregadoEm.localeCompare(b.carregadoEm),
  )

  const evolution: EvolutionPoint[] = sortedSnapshots
    .filter((snap) => matchesTemporalFilters(snap.carregadoEm.slice(0, 10), filters))
    .map((snap) => {
      const snapDate = snap.carregadoEm.slice(0, 10)
      let cumCompras = 0
      let cumProventos = 0
      for (const tx of filteredTransactions) {
        if (tx.data <= snapDate) {
          const catNorm = normalizeKey(tx.categoria ?? '')
          if ((catNorm === 'compra' || catNorm === 'aplicacao') && tx.afetaCaixa !== 'X') {
            cumCompras += tx.valorCents
          } else if (catNorm === 'provento') {
            cumProventos += tx.valorCents
          }
        }
      }
      return {
        snapshotId: snap.id,
        dateIso: snapDate,
        label: snapDate,
        patrimonioCents: snap.totalPatrimonioCents,
        custoAcumuladoCents: cumCompras,
        aporteAcumuladoCents: cumCompras - cumProventos,
      }
    })

  let dietzPct: number | null = null
  if (evolution.length >= 2) {
    const first = evolution[0]
    const last = evolution[evolution.length - 1]
    let netFlowCents = 0
    for (const tx of filteredTransactions) {
      if (tx.data > first.dateIso && tx.data <= last.dateIso) {
        const catNorm = normalizeKey(tx.categoria ?? '')
        if ((catNorm === 'compra' || catNorm === 'aplicacao') && tx.afetaCaixa !== 'X') {
          netFlowCents += tx.valorCents
        } else if (catNorm === 'venda' || catNorm === 'resgate') {
          netFlowCents -= tx.valorCents
        }
      }
    }
    const denom = first.patrimonioCents + netFlowCents / 2
    if (denom > 0) {
      dietzPct = ((last.patrimonioCents - first.patrimonioCents - netFlowCents) / denom) * 100
    }
  }

  // 7. Fluxos mensais ordenados
  const monthlyFlows: MonthlyFlowPoint[] = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, v]) => ({
      month,
      comprasCents: v.comprasCents,
      rendimentosCents: v.rendimentosCents,
    }))

  // 8. Alertas clicáveis — contagem apenas de pendências distintas nos 3 mapas DE PARA
  const distinctPendingMovKeys = new Set<string>()
  for (const tx of allTransactionsEnriched) {
    if (!tx.isPending) continue
    const tNorm = normalizeKey(tx.entradaSaida).includes('deb') ? 'Debito' : 'Credito'
    distinctPendingMovKeys.add(`${tNorm}|${normalizeKey(tx.movimentacao)}`)
  }
  const distinctUnclassifiedAssetKeys = new Set<string>()
  for (const a of allAssetsUnfiltered) {
    if (!a.isClassified) {
      distinctUnclassifiedAssetKeys.add(`${normalizeKey(a.ticker)}|${normalizeKey(a.produtoOriginal)}`)
    }
  }
  const mappedInstKeys = new Set(input.deParaInstituicoes.map((r) => normalizeKey(r.instituicao)))
  const distinctPendingInstKeys = new Set<string>()
  for (const a of allAssetsUnfiltered) {
    for (const c of a.custody) {
      const k = normalizeKey(c.instituicao)
      if (k && !mappedInstKeys.has(k)) distinctPendingInstKeys.add(k)
    }
  }
  for (const tx of allTransactionsEnriched) {
    const k = normalizeKey(tx.instituicao)
    if (k && !mappedInstKeys.has(k)) distinctPendingInstKeys.add(k)
  }
  const pendingCount =
    distinctPendingMovKeys.size + distinctUnclassifiedAssetKeys.size + distinctPendingInstKeys.size

  const alerts: PortfolioAlert[] = []
  if (pendingCount > 0) {
    alerts.push({
      id: 'pendencias-depara',
      severity: 'warning',
      title: `${pendingCount} pendência(s) de DE PARA`,
      detail: 'Itens aguardando classificação para entrar nos cálculos e filtros.',
      targetPath: '/configuracoes/dados/pendencias',
    })
  }
  if (maiorConcentracaoPct > 25) {
    alerts.push({
      id: 'concentracao-emissor',
      severity: 'warning',
      title: `Concentração por emissor (${maiorConcentracaoPct.toFixed(1)}%)`,
      detail: 'Um único emissor representa mais de 25% da carteira filtrada.',
      targetPath: '/analise-avancada/risco-concentracao',
    })
  }
  if (fgcDescobertoCents > 0) {
    alerts.push({
      id: 'fgc-descoberto',
      severity: 'warning',
      title: 'Exposição acima do limite FGC',
      detail: 'Há valores de Renda Fixa acima de R$ 250 mil por emissor.',
      targetPath: '/analise-avancada/risco-concentracao',
    })
  }
  if (maiorCustodiantePct > 70 && brokerTotals.size > 1) {
    alerts.push({
      id: 'custodia-concentrada',
      severity: 'info',
      title: `Custódia concentrada (${maiorCustodiantePct.toFixed(1)}%)`,
      detail: 'Grande parte do patrimônio está concentrada em uma única corretora.',
      targetPath: '/analise-avancada/risco-concentracao',
    })
  }
  const belowPmCount = assets.filter((a) => a.latentePct !== null && a.latentePct < 0).length
  if (belowPmCount > 0) {
    alerts.push({
      id: 'ativos-abaixo-pm',
      severity: 'info',
      title: `${belowPmCount} ativo(s) abaixo do preço médio`,
      detail: 'Clique para revisar posições e PM em Preço Médio.',
      targetPath: '/analise-avancada/preco-medio',
    })
  }
  if (gapsCount > 0) {
    alerts.push({
      id: 'gaps-vencimento',
      severity: 'info',
      title: `${gapsCount} ano(s) sem vencimento na escada`,
      detail: 'Clique para consultar a escada de vencimentos em Prazos.',
      targetPath: '/analise-avancada/prazos',
    })
  }

  return {
    assets,
    allAssetsUnfiltered,
    transactions: filteredTransactions,
    allTransactionsEnriched,
    metrics: {
      hasPositions: assets.length > 0,
      patrimonioCents,
      rvPct: patrimonioCents > 0 ? (rvCents / patrimonioCents) * 100 : 0,
      rfPct: patrimonioCents > 0 ? (rfTotalCents / patrimonioCents) * 100 : 0,
      custoAquisicaoCents: comprasFlowCents,
      rendimentosCents: rendimentosFlowCents,
      aporteLiquidoCents,
      lucroSemRendimentosCents,
      lucroSemRendimentosPct:
        comprasFlowCents > 0 ? (lucroSemRendimentosCents / comprasFlowCents) * 100 : null,
      lucroComRendimentosCents,
      lucroComRendimentosPct:
        aporteLiquidoCents > 0 ? (lucroComRendimentosCents / aporteLiquidoCents) * 100 : null,
      identityOk,
      naoRealizadoCents,
      latentePct,
      realizadoCents: realizadoFlowCents,
      renda12mCents: renda12mFlowCents,
      retornoTotalCents,
      dyMedioPct,
      yocMedioPct,
      rendaMensalProjetadaCents,
      rendaAnualProjetadaCents,
      rendaHorizonteMensalCents,
      coberturaDespesasPct,
      liquidezImediataPct,
      valorImediatoCents,
      presoVencimentoCents,
      bloqueadoCents,
      durationAnos,
      escadaTotalCents,
      vencimentos12mCents,
      gapsCount,
      fluxoProjetadoVencimentoCents,
      carryAnualRfCents,
      hhi,
      emissoresDistintos: issuerTotals.size,
      maiorConcentracaoPct,
      maiorCustodiantePct,
      fgcCobertoCents,
      fgcDescobertoCents,
      capitalComVotoPct,
      tesouroAplicadoCents,
      tesouroBrutoCents,
      tesouroLiquidoCents,
      tesouroGanhoBrutoCents,
      tesouroGanhoLiquidoCents,
      tesouroAliquotaImplicitaPct,
      tesouroCagrMedioPct,
      dietzPct,
      taxasTotalCents: taxasFlowCents,
    },
    monthlyFlows,
    evolution,
    validationRows,
    crossValidationRows,
    alerts,
    pendingCount,
    rawPositionRowCount:
      input.acoes.length + input.fiis.length + input.rendaFixa.length + input.tesouro.length,
    multiBrokerAssets: assets.filter((a) => a.custody.length > 1),
  }
}
