import { Pencil, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useAuthStore } from '../data/authStore'
import { normalizeSupabaseError, toTechnicalDiagnostic, type DataError } from '../data/errors'
import { usePortfolioStore } from '../data/portfolioStore'
import {
  updatePosicaoAcaoById,
  updatePosicaoFiiById,
  updatePosicaoRendaFixaById,
  updatePosicaoTesouroById,
} from '../data/repositories'
import { usePreferencesStore, useUiStore } from '../data/stores'
import type { AssetClassCanonical } from '../engine/portfolioEngine'
import { formatCentsBRL, formatDateLocale, formatPercent } from '../engine/precision'
import { Card } from '../ui/Card'
import { KpiCard } from '../ui/KpiCard'
import { MethodologyNote } from '../ui/MethodologyNote'
import { TechnicalDetails } from '../ui/TechnicalDetails'

/* ---------- 1. Regras & Limpeza (§5 Módulo 07) ---------- */

export function RegrasLimpezaScreen() {
  const user = useAuthStore((s) => s.user)
  const language = usePreferencesStore((s) => s.language)
  const computed = usePortfolioStore((s) => s.computed)
  const snapshots = usePortfolioStore((s) => s.snapshots)
  const assumptions = usePortfolioStore((s) => s.assumptions)
  const updateAssumptions = usePortfolioStore((s) => s.updateAssumptions)
  const updateAssetPref = usePortfolioStore((s) => s.updateAssetPref)

  const rfAssets = computed.allAssetsUnfiltered.filter((a) => a.classe === 'Renda Fixa')
  const classifiedPct =
    computed.allAssetsUnfiltered.length > 0
      ? (computed.allAssetsUnfiltered.filter((a) => a.isClassified).length /
          computed.allAssetsUnfiltered.length) *
        100
      : 100
  const lastSnap = snapshots[0]

  return (
    <>
      <section className="kpi-grid">
        <KpiCard
          title="Linhas ignoradas (últ. carga)"
          explanation="Linhas vazias e de Total removidas automaticamente."
          value={String(lastSnap?.qtdLinhasIgnoradas ?? 0)}
        />
        <KpiCard
          title="% Classificado"
          explanation="Ativos com correspondência no DE PARA 01."
          value={formatPercent(classifiedPct, 'default', language)}
          accent="c1"
        />
        <KpiCard
          title="Data do snapshot"
          explanation="Definida automaticamente como o momento do upload."
          value={lastSnap ? formatDateLocale(lastSnap.carregadoEm.slice(0, 10), language) : '—'}
        />
        <KpiCard
          title="Fallback RF (FECHAMENTO)"
          explanation="Títulos sem MTM/CURVA usando valor de fechamento."
          value={String(rfAssets.filter((r) => r.fonteValorRf === 'FECHAMENTO').length)}
          accent="c3"
        />
      </section>

      <Card
        title="Preferência global — Tesouro Direto"
        explanation="Alterna o patrimônio global entre Valor Atualizado (bruto) e Valor Líquido no Tesouro."
      >
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={assumptions.useTesouroLiquido}
            onChange={(e) => {
              if (user?.id) void updateAssumptions({ useTesouroLiquido: e.target.checked }, user.id)
            }}
          />
          <strong>Usar valor líquido do Tesouro</strong>
        </label>
      </Card>

      <Card
        title="Fallback de Renda Fixa & %DI contratado"
        explanation="Fonte de valor (MTM → CURVA → FECHAMENTO) e %DI editável persistido em tb_preferencias_ativo."
      >
        {rfAssets.length === 0 ? (
          <p style={{ fontSize: 13, color: 'var(--text-2)' }}>Nenhum título de Renda Fixa carregado.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Título / Código</th>
                  <th>Emissor</th>
                  <th>Indexador</th>
                  <th>Fonte valor</th>
                  <th>Valor utilizado</th>
                  <th>%DI contratado</th>
                </tr>
              </thead>
              <tbody>
                {rfAssets.map((rf) => (
                  <tr key={rf.key}>
                    <td className="mono" style={{ fontWeight: 600 }}>{rf.ticker}</td>
                    <td>{rf.emissor}</td>
                    <td>{rf.indexador ?? '—'}</td>
                    <td><span className="badge badge-info">{rf.fonteValorRf ?? 'FECHAMENTO'}</span></td>
                    <td className="mono">{formatCentsBRL(rf.valorAtualCents, language)}</td>
                    <td>
                      <input
                        type="number"
                        className="input input-sm mono"
                        style={{ width: 92 }}
                        step="0.5"
                        defaultValue={rf.percentualDi}
                        onBlur={(e) => {
                          if (!user?.id) return
                          const num = Number(e.target.value)
                          if (Number.isFinite(num) && num > 0) {
                            void updateAssetPref(user.id, rf.ticker, { percentualDi: num })
                          }
                        }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <MethodologyNote content="Ordenação canônica: data ISO → ticker alfabético → ordem do arquivo. Validação cruzada movimentação × posição ativa na aba Validação." />
    </>
  )
}

/* ---------- 2. Consolidação (§5 Módulo 07) ---------- */

export function ConsolidacaoScreen() {
  const language = usePreferencesStore((s) => s.language)
  const computed = usePortfolioStore((s) => s.computed)
  const openAssetDrawer = usePortfolioStore((s) => s.openAssetDrawer)

  return (
    <>
      <section className="kpi-grid">
        <KpiCard
          title="Linhas brutas"
          explanation="Total de linhas carregadas nas 4 tabelas de posição."
          value={String(computed.rawPositionRowCount)}
        />
        <KpiCard
          title="Ativos consolidados"
          explanation="Posições únicas após agrupar múltiplas corretoras."
          value={String(computed.allAssetsUnfiltered.length)}
          accent="c1"
        />
        <KpiCard
          title="Em múltiplas corretoras"
          explanation="Ativos com custódia dividida em 2+ corretoras."
          value={String(computed.multiBrokerAssets.length)}
          accent="c3"
        />
        <KpiCard
          title="Pendências DE PARA"
          explanation="Itens aguardando classificação."
          value={String(computed.pendingCount)}
          accent="c2"
        />
      </section>

      <Card
        title="Ativos em múltiplas corretoras (N → 1)"
        explanation="Clique em uma linha para abrir o Drawer com o detalhamento completo por custódia."
      >
        {computed.multiBrokerAssets.length === 0 ? (
          <p style={{ fontSize: 13, color: 'var(--text-2)' }}>
            Nenhum ativo duplicado em múltiplas corretoras na posição atual.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ticker</th>
                  <th>Classe</th>
                  <th>Corretoras</th>
                  <th>Quantidade total</th>
                  <th>Valor consolidado</th>
                </tr>
              </thead>
              <tbody>
                {computed.multiBrokerAssets.map((a) => (
                  <tr
                    key={a.key}
                    style={{ cursor: 'pointer' }}
                    onClick={() => openAssetDrawer(a.key)}
                  >
                    <td className="mono" style={{ fontWeight: 600 }}>{a.ticker}</td>
                    <td>{a.classe}</td>
                    <td>{a.brokers.join(', ')}</td>
                    <td className="mono">{a.quantidade}</td>
                    <td className="mono">{formatCentsBRL(a.valorAtualCents, language)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  )
}

/* ---------- 3. Validação (Validação cruzada ativa + edição manual de NOK; sem quadro de resiliência) ---------- */

interface EditablePositionDraft {
  readonly id: string
  readonly classe: AssetClassCanonical
  readonly sourceTable: 'cross' | 'line'
  readonly inconsistencyShort: string
  readonly inconsistencyDetail: string
  readonly qtdMovimentacoes?: number
  readonly produto: string
  readonly instituicao: string
  readonly codigo: string
  readonly quantidade: string
  readonly quantidadeDisponivel: string
  readonly quantidadeIndisponivel: string
  readonly preco: string
  readonly valorPrincipal: string
  readonly valorAplicado?: string
  readonly valorBruto?: string
  readonly valorLiquido?: string
}

function getCrossNokTooltip(qtdPosicao: number, qtdMovimentacoes: number, deltaQtd: number): string {
  if (qtdMovimentacoes === 0 && qtdPosicao > 0) {
    return 'Sem histórico de movimentações para esta posição em carteira.'
  }
  if (deltaQtd > 0) {
    return 'Posição maior que o saldo calculado nas movimentações.'
  }
  return 'Posição menor que o saldo calculado nas movimentações.'
}

function getLineNokTooltip(): string {
  return 'Divergência entre Qtd × Preço e valor informado.'
}

export function ValidacaoScreen() {
  const user = useAuthStore((s) => s.user)
  const language = usePreferencesStore((s) => s.language)
  const pushToast = useUiStore((s) => s.pushToast)

  const computed = usePortfolioStore((s) => s.computed)
  const acoes = usePortfolioStore((s) => s.acoes)
  const fiis = usePortfolioStore((s) => s.fiis)
  const rendaFixa = usePortfolioStore((s) => s.rendaFixa)
  const tesouro = usePortfolioStore((s) => s.tesouro)
  const loadForUser = usePortfolioStore((s) => s.loadForUser)

  const [draft, setDraft] = useState<EditablePositionDraft | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<DataError | null>(null)

  const okCount = computed.validationRows.filter((r) => r.ok).length
  const reviewCount = computed.validationRows.length - okCount
  const crossOkCount = computed.crossValidationRows.filter((r) => r.ok).length
  const crossNokCount = computed.crossValidationRows.length - crossOkCount

  const openEditorByRowId = (
    classe: AssetClassCanonical,
    sourceTable: 'cross' | 'line',
    inconsistencyShort: string,
    inconsistencyDetail: string,
    rowId?: string,
    tickerFallback?: string,
    qtdMovimentacoes?: number,
  ) => {
    setError(null)
    if (classe === 'Ações') {
      const found =
        (rowId ? acoes.find((a) => a.id === rowId) : undefined) ??
        acoes.find((a) => a.codigoNegociacao === tickerFallback)
      if (!found) return
      setDraft({
        id: found.id,
        classe: 'Ações',
        sourceTable,
        inconsistencyShort,
        inconsistencyDetail,
        qtdMovimentacoes,
        produto: found.produto,
        instituicao: found.instituicao,
        codigo: found.codigoNegociacao,
        quantidade: String(found.quantidade),
        quantidadeDisponivel: String(found.quantidadeDisponivel),
        quantidadeIndisponivel: String(found.quantidadeIndisponivel),
        preco: String(found.precoFechamento),
        valorPrincipal: (found.valorAtualizadoCents / 100).toFixed(2),
      })
    } else if (classe === 'FIIs') {
      const found =
        (rowId ? fiis.find((f) => f.id === rowId) : undefined) ??
        fiis.find((f) => f.codigoNegociacao === tickerFallback)
      if (!found) return
      setDraft({
        id: found.id,
        classe: 'FIIs',
        sourceTable,
        inconsistencyShort,
        inconsistencyDetail,
        qtdMovimentacoes,
        produto: found.produto,
        instituicao: found.instituicao,
        codigo: found.codigoNegociacao,
        quantidade: String(found.quantidade),
        quantidadeDisponivel: String(found.quantidadeDisponivel),
        quantidadeIndisponivel: String(found.quantidadeIndisponivel),
        preco: String(found.precoFechamento),
        valorPrincipal: (found.valorAtualizadoCents / 100).toFixed(2),
      })
    } else if (classe === 'Renda Fixa') {
      const found =
        (rowId ? rendaFixa.find((r) => r.id === rowId) : undefined) ??
        rendaFixa.find((r) => (r.codigo || r.produto) === tickerFallback)
      if (!found) return
      const precoRef = found.precoMtm ?? found.precoCurva ?? found.precoFechamento ?? 0
      setDraft({
        id: found.id,
        classe: 'Renda Fixa',
        sourceTable,
        inconsistencyShort,
        inconsistencyDetail,
        qtdMovimentacoes,
        produto: found.produto,
        instituicao: found.instituicao,
        codigo: found.codigo ?? '',
        quantidade: String(found.quantidade),
        quantidadeDisponivel: String(found.quantidadeDisponivel),
        quantidadeIndisponivel: String(found.quantidadeIndisponivel),
        preco: String(precoRef),
        valorPrincipal: (found.valorUtilizadoCents / 100).toFixed(2),
      })
    } else {
      const found =
        (rowId ? tesouro.find((t) => t.id === rowId) : undefined) ??
        tesouro.find((t) => t.produto === tickerFallback)
      if (!found) return
      const pu = found.quantidade > 0 ? found.valorBrutoCents / 100 / found.quantidade : 0
      setDraft({
        id: found.id,
        classe: 'Tesouro',
        sourceTable,
        inconsistencyShort,
        inconsistencyDetail,
        qtdMovimentacoes,
        produto: found.produto,
        instituicao: found.instituicao,
        codigo: found.codigoIsin ?? '',
        quantidade: String(found.quantidade),
        quantidadeDisponivel: String(found.quantidadeDisponivel),
        quantidadeIndisponivel: String(found.quantidadeIndisponivel),
        preco: pu.toFixed(6),
        valorPrincipal: (found.valorAtualizadoCents / 100).toFixed(2),
        valorAplicado: (found.valorAplicadoCents / 100).toFixed(2),
        valorBruto: (found.valorBrutoCents / 100).toFixed(2),
        valorLiquido: (found.valorLiquidoCents / 100).toFixed(2),
      })
    }
  }

  const parseNum = (v: string) => {
    const n = Number(v.replace(',', '.'))
    return Number.isFinite(n) ? n : 0
  }

  const handleSaveDraft = async (e: FormEvent) => {
    e.preventDefault()
    if (!draft || !user?.id) return
    setSaving(true)
    setError(null)
    try {
      const qtd = parseNum(draft.quantidade)
      const qtdDisp = parseNum(draft.quantidadeDisponivel)
      const qtdIndisp = parseNum(draft.quantidadeIndisponivel)
      const preco = parseNum(draft.preco)
      const valor = parseNum(draft.valorPrincipal)

      if (draft.classe === 'Ações') {
        await updatePosicaoAcaoById(draft.id, {
          col_produto: draft.produto.trim(),
          col_instituicao: draft.instituicao.trim(),
          col_codigo_negociacao: draft.codigo.trim().toUpperCase(),
          col_quantidade: qtd,
          col_quantidade_disponivel: qtdDisp,
          col_quantidade_indisponivel: qtdIndisp,
          col_preco_fechamento: preco,
          col_valor_atualizado: valor,
        })
      } else if (draft.classe === 'FIIs') {
        await updatePosicaoFiiById(draft.id, {
          col_produto: draft.produto.trim(),
          col_instituicao: draft.instituicao.trim(),
          col_codigo_negociacao: draft.codigo.trim().toUpperCase(),
          col_quantidade: qtd,
          col_quantidade_disponivel: qtdDisp,
          col_quantidade_indisponivel: qtdIndisp,
          col_preco_fechamento: preco,
          col_valor_atualizado: valor,
        })
      } else if (draft.classe === 'Renda Fixa') {
        await updatePosicaoRendaFixaById(draft.id, {
          col_produto: draft.produto.trim(),
          col_instituicao: draft.instituicao.trim(),
          col_codigo: draft.codigo.trim() || null,
          col_quantidade: qtd,
          col_quantidade_disponivel: qtdDisp,
          col_quantidade_indisponivel: qtdIndisp,
          col_preco_fechamento: preco,
          col_valor_fechamento: valor,
          col_valor_utilizado: valor,
        })
      } else {
        await updatePosicaoTesouroById(draft.id, {
          col_produto: draft.produto.trim(),
          col_instituicao: draft.instituicao.trim(),
          col_codigo_isin: draft.codigo.trim() || null,
          col_quantidade: qtd,
          col_quantidade_disponivel: qtdDisp,
          col_quantidade_indisponivel: qtdIndisp,
          col_valor_aplicado: parseNum(draft.valorAplicado ?? '0'),
          col_valor_bruto: parseNum(draft.valorBruto ?? draft.valorPrincipal),
          col_valor_liquido: parseNum(draft.valorLiquido ?? draft.valorPrincipal),
          col_valor_atualizado: valor,
        })
      }

      const savedId = draft.id
      const savedCode = draft.codigo.trim().toUpperCase() || draft.produto.trim()
      const savedSource = draft.sourceTable

      setDraft(null)
      await loadForUser(user.id)

      // Revalidação imediata pós-edição para feedback e atualização da tela
      const refreshed = usePortfolioStore.getState().computed
      const stillNok =
        savedSource === 'line'
          ? refreshed.validationRows.some((row) => row.id === savedId && !row.ok)
          : refreshed.crossValidationRows.some(
              (row) => row.ticker.toUpperCase() === savedCode && !row.ok,
            )

      pushToast({
        message: stillNok
          ? 'Registro salvo e revalidado: a inconsistência ainda persiste (NOK).'
          : 'Registro salvo e revalidado: inconsistência corrigida (OK).',
      })
    } catch (err) {
      setError(normalizeSupabaseError('validacao.manual_edit', err).data)
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      {error ? (
        <div className="error-card" role="alert">
          <TechnicalDetails diagnostic={toTechnicalDiagnostic(error)} defaultOpen />
        </div>
      ) : null}

      <div
        className="card"
        style={{ padding: 12, borderColor: 'var(--c1)', background: 'var(--c1-bg)', fontSize: 13 }}
      >
        <strong>Validação cruzada movimentação × posição ativa:</strong> compara a quantidade
        consolidada na posição atual com o saldo calculado pelo histórico de movimentações, além da
        conferência aritmética linha a linha (tolerância de R$ 0,02). Registros{' '}
        <strong>NOK</strong> podem ser editados manualmente clicando no ícone de lápis.
      </div>

      <section className="kpi-grid">
        <KpiCard title="Cruzamento OK" explanation="Posição = saldo de movimentações." value={String(crossOkCount)} accent="c1" />
        <KpiCard title="Cruzamento NOK" explanation="Divergência entre movimentação e posição." value={String(crossNokCount)} accent={crossNokCount > 0 ? 'c5' : 'default'} />
        <KpiCard title="Linhas OK (Qtd×Preço)" explanation="Diferença ≤ R$ 0,02." value={String(okCount)} accent="c1" />
        <KpiCard title="Linhas NOK (Qtd×Preço)" explanation="Diferença acima de R$ 0,02." value={String(reviewCount)} accent={reviewCount > 0 ? 'c2' : 'default'} />
      </section>

      <Card
        title="Validação cruzada — Movimentação × Posição"
        explanation="Compara a quantidade em carteira com a quantidade acumulada no ledger de transações. Itens NOK permitem ajuste manual."
      >
        <div className="table-wrap" style={{ maxHeight: 380, overflowY: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Classe</th>
                <th>Ticker</th>
                <th>Qtd Posição</th>
                <th>Qtd Movimentações</th>
                <th>Δ Qtd</th>
                <th>Valor Posição</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {computed.crossValidationRows.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-3)' }}>
                    Nenhuma posição carregada para validação cruzada.
                  </td>
                </tr>
              ) : (
                computed.crossValidationRows.map((r) => {
                  const nokTip = !r.ok
                    ? getCrossNokTooltip(r.qtdPosicao, r.qtdMovimentacoes, r.deltaQtd)
                    : undefined
                  const nokDetail = `Divergência entre Posição (${r.qtdPosicao}) e Movimentações (${r.qtdMovimentacoes}): Δ ${r.deltaQtd}.`
                  return (
                    <tr key={r.id}>
                      <td>{r.classe}</td>
                      <td className="mono" style={{ fontWeight: 600 }}>{r.ticker}</td>
                      <td className="mono">{r.qtdPosicao}</td>
                      <td className="mono">{r.qtdMovimentacoes}</td>
                      <td className="mono">{r.deltaQtd}</td>
                      <td className="mono">{formatCentsBRL(r.valorPosicaoCents, language)}</td>
                      <td>
                        <span
                          className={`badge ${r.ok ? 'badge-primary' : 'badge-danger'}`}
                          title={nokTip}
                          style={!r.ok ? { cursor: 'help' } : undefined}
                        >
                          {r.ok ? 'OK' : 'NOK'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {!r.ok ? (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm btn-icon"
                            title="Corrigir manualmente"
                            aria-label={`Editar ${r.ticker}`}
                            onClick={() =>
                              openEditorByRowId(
                                r.classe,
                                'cross',
                                nokTip ?? '',
                                nokDetail,
                                undefined,
                                r.ticker,
                                r.qtdMovimentacoes,
                              )
                            }
                          >
                            <Pencil size={14} />
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card
        title="Conferência linha a linha (Qtd × Preço)"
        explanation="Compara o valor esperado (Qtd × Preço; Tesouro PU = bruto ÷ qtd) com o valor informado no arquivo. Itens NOK permitem ajuste manual."
      >
        <div className="table-wrap" style={{ maxHeight: 380, overflowY: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Classe</th>
                <th>Ticker</th>
                <th>Qtd</th>
                <th>Esperado</th>
                <th>Informado</th>
                <th>Δ</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {computed.validationRows.map((r) => {
                const nokTip = !r.ok ? getLineNokTooltip() : undefined
                const nokDetail = `Esperado (Qtd × Preço): ${formatCentsBRL(r.esperadoCents, language)} · Informado: ${formatCentsBRL(r.informadoCents, language)} · Δ ${formatCentsBRL(r.deltaCents, language)} (tolerância R$ 0,02).`
                return (
                  <tr key={r.id}>
                    <td>{r.origem}</td>
                    <td className="mono" style={{ fontWeight: 600 }}>{r.ticker}</td>
                    <td className="mono">{r.quantidade}</td>
                    <td className="mono">{formatCentsBRL(r.esperadoCents, language)}</td>
                    <td className="mono">{formatCentsBRL(r.informadoCents, language)}</td>
                    <td className="mono">{formatCentsBRL(r.deltaCents, language)}</td>
                    <td>
                      <span
                        className={`badge ${r.ok ? 'badge-primary' : 'badge-danger'}`}
                        title={nokTip}
                        style={!r.ok ? { cursor: 'help' } : undefined}
                      >
                        {r.ok ? 'OK' : 'NOK'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {!r.ok ? (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm btn-icon"
                          title="Corrigir manualmente"
                          aria-label={`Editar ${r.ticker}`}
                          onClick={() =>
                            openEditorByRowId(
                              r.origem,
                              'line',
                              nokTip ?? '',
                              nokDetail,
                              r.id,
                              r.ticker,
                            )
                          }
                        >
                          <Pencil size={14} />
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Modal de correção manual de inconsistência NOK */}
      {draft ? (
        <div
          className="overlay-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => (!saving ? setDraft(null) : undefined)}
        >
          <div className="overlay-panel" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <div className="overlay-header">
              <h2 style={{ fontSize: 16 }}>
                {draft.sourceTable === 'cross'
                  ? `Editar — Validação cruzada (${draft.codigo || draft.produto})`
                  : `Editar — Conferência linha a linha (${draft.codigo || draft.produto})`}
              </h2>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setDraft(null)}
                disabled={saving}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveDraft(e)} className="overlay-body">
              <div
                role="note"
                aria-label="Inconsistência apontada"
                style={{
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--c5)',
                  background: 'var(--c5-bg)',
                  fontSize: 12.5,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 3,
                }}
              >
                <strong style={{ color: 'var(--c5)' }}>
                  Inconsistência apontada: {draft.inconsistencyShort}
                </strong>
                <span style={{ color: 'var(--text-1)' }}>{draft.inconsistencyDetail}</span>
              </div>

              {draft.sourceTable === 'cross' ? (
                <>
                  {/* Campos com os mesmos nomes das colunas de "Validação cruzada — Movimentação × Posição" */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <label className="field">
                      <span className="field-label">Classe</span>
                      <input className="input" value={draft.classe} readOnly disabled />
                    </label>
                    <label className="field">
                      <span className="field-label">Ticker</span>
                      <input
                        className="input mono"
                        value={draft.codigo}
                        onChange={(e) => setDraft({ ...draft, codigo: e.target.value })}
                      />
                    </label>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                    <label className="field">
                      <span className="field-label">Qtd Posição</span>
                      <input
                        className="input mono"
                        value={draft.quantidade}
                        onChange={(e) => setDraft({ ...draft, quantidade: e.target.value })}
                        required
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">Qtd Movimentações</span>
                      <input
                        className="input mono"
                        value={String(draft.qtdMovimentacoes ?? 0)}
                        readOnly
                        disabled
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">Δ Qtd</span>
                      <input
                        className="input mono"
                        value={String(
                          Number((parseNum(draft.quantidade) - (draft.qtdMovimentacoes ?? 0)).toFixed(6)),
                        )}
                        readOnly
                        disabled
                      />
                    </label>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <label className="field">
                      <span className="field-label">Valor Posição</span>
                      <input
                        className="input mono"
                        value={draft.valorPrincipal}
                        onChange={(e) => setDraft({ ...draft, valorPrincipal: e.target.value })}
                        required
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">Preço / PU</span>
                      <input
                        className="input mono"
                        value={draft.preco}
                        onChange={(e) => setDraft({ ...draft, preco: e.target.value })}
                      />
                    </label>
                  </div>
                </>
              ) : (
                <>
                  {/* Campos com os mesmos nomes das colunas de "Conferência linha a linha (Qtd × Preço)" */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <label className="field">
                      <span className="field-label">Classe</span>
                      <input className="input" value={draft.classe} readOnly disabled />
                    </label>
                    <label className="field">
                      <span className="field-label">Ticker</span>
                      <input
                        className="input mono"
                        value={draft.codigo}
                        onChange={(e) => setDraft({ ...draft, codigo: e.target.value })}
                      />
                    </label>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <label className="field">
                      <span className="field-label">Qtd</span>
                      <input
                        className="input mono"
                        value={draft.quantidade}
                        onChange={(e) => setDraft({ ...draft, quantidade: e.target.value })}
                        required
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">Preço</span>
                      <input
                        className="input mono"
                        value={draft.preco}
                        onChange={(e) => setDraft({ ...draft, preco: e.target.value })}
                      />
                    </label>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                    <label className="field">
                      <span className="field-label">Esperado</span>
                      <input
                        className="input mono"
                        value={formatCentsBRL(
                          Math.round(parseNum(draft.quantidade) * parseNum(draft.preco) * 100),
                          language,
                        )}
                        readOnly
                        disabled
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">Informado</span>
                      <input
                        className="input mono"
                        value={draft.valorPrincipal}
                        onChange={(e) => setDraft({ ...draft, valorPrincipal: e.target.value })}
                        required
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">Δ</span>
                      <input
                        className="input mono"
                        value={formatCentsBRL(
                          Math.round(
                            (parseNum(draft.valorPrincipal) -
                              parseNum(draft.quantidade) * parseNum(draft.preco)) *
                              100,
                          ),
                          language,
                        )}
                        readOnly
                        disabled
                      />
                    </label>
                  </div>
                </>
              )}

              <details style={{ fontSize: 12, color: 'var(--text-2)' }}>
                <summary style={{ cursor: 'pointer', fontWeight: 600, marginBottom: 8 }}>
                  Campos complementares (Produto, Instituição, Disponível/Indisponível)
                </summary>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <label className="field">
                      <span className="field-label">Produto</span>
                      <input
                        className="input"
                        value={draft.produto}
                        onChange={(e) => setDraft({ ...draft, produto: e.target.value })}
                        required
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">Instituição</span>
                      <input
                        className="input"
                        value={draft.instituicao}
                        onChange={(e) => setDraft({ ...draft, instituicao: e.target.value })}
                        required
                      />
                    </label>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <label className="field">
                      <span className="field-label">Qtd Disponível</span>
                      <input
                        className="input mono"
                        value={draft.quantidadeDisponivel}
                        onChange={(e) => setDraft({ ...draft, quantidadeDisponivel: e.target.value })}
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">Qtd Indisponível</span>
                      <input
                        className="input mono"
                        value={draft.quantidadeIndisponivel}
                        onChange={(e) =>
                          setDraft({ ...draft, quantidadeIndisponivel: e.target.value })
                        }
                      />
                    </label>
                  </div>
                </div>
              </details>

              {draft.classe === 'Tesouro' ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                  <label className="field">
                    <span className="field-label">Valor Aplicado</span>
                    <input
                      className="input mono"
                      value={draft.valorAplicado ?? '0'}
                      onChange={(e) => setDraft({ ...draft, valorAplicado: e.target.value })}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Valor Bruto</span>
                    <input
                      className="input mono"
                      value={draft.valorBruto ?? '0'}
                      onChange={(e) => setDraft({ ...draft, valorBruto: e.target.value })}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Valor Líquido</span>
                    <input
                      className="input mono"
                      value={draft.valorLiquido ?? '0'}
                      onChange={(e) => setDraft({ ...draft, valorLiquido: e.target.value })}
                    />
                  </label>
                </div>
              ) : null}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setDraft(null)}
                  disabled={saving}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Salvando...' : 'Salvar ajuste'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  )
}
