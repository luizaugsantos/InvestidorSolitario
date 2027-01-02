import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useAuthStore } from '../data/authStore'
import { usePortfolioStore } from '../data/portfolioStore'
import { usePreferencesStore, useUiStore } from '../data/stores'
import { normalizeKey } from '../engine/normalize'
import type { ConsolidatedAsset } from '../engine/portfolioEngine'
import {
  formatCentsBRL,
  formatDateLocale,
  formatDecimalLocale,
  formatPercent,
  formatQuantity,
  formatUnitPrice,
} from '../engine/precision'
import { Card } from '../ui/Card'
import { EmptyState } from '../ui/EmptyState'
import { KpiCard } from '../ui/KpiCard'
import { MethodologyNote } from '../ui/MethodologyNote'

const FGC_CAP_CENTS = 25_000_000 // R$ 250.000,00
const TODAY_ISO = new Date().toISOString().slice(0, 10)

function toQtyKind(classe: ConsolidatedAsset['classe']): 'acao' | 'fii' | 'tesouro' | 'cdb' {
  if (classe === 'Ações') return 'acao'
  if (classe === 'FIIs') return 'fii'
  if (classe === 'Tesouro') return 'tesouro'
  return 'cdb'
}

function toUnitPriceKind(classe: ConsolidatedAsset['classe']): 'default' | 'cdb' {
  return classe === 'Renda Fixa' ? 'cdb' : 'default'
}

const CHART_COLORS = [
  'var(--c1)',
  'var(--c3)',
  'var(--c4)',
  'var(--c2)',
  'var(--c8)',
  'var(--c7)',
  'var(--c6)',
  'var(--c5)',
]

function regressiveIrRatePct(days: number): number {
  if (days <= 180) return 22.5
  if (days <= 360) return 20.0
  if (days <= 720) return 17.5
  return 15.0
}

function daysBetweenIso(fromIso: string, toIso: string): number {
  const a = Date.parse(`${fromIso.slice(0, 10)}T00:00:00Z`)
  const b = Date.parse(`${toIso.slice(0, 10)}T00:00:00Z`)
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0
  return Math.max(0, Math.round((b - a) / (1000 * 60 * 60 * 24)))
}

function detectShareVoteType(a: ConsolidatedAsset): 'ON' | 'PN' | 'UNIT' | 'Outros' {
  const raw = (a.tipoAcaoOriginal ?? '').toUpperCase()
  const tk = a.ticker.toUpperCase()
  if (raw.includes('UNIT') || tk.endsWith('11')) return 'UNIT'
  if (raw.includes('ON') || tk.endsWith('3')) return 'ON'
  if (raw.includes('PN') || tk.endsWith('4') || tk.endsWith('5') || tk.endsWith('6')) return 'PN'
  return 'Outros'
}

/* ==========================================================================
   1. Sub-aba 1 — Preço Médio (§2 Módulo 11)
   ========================================================================== */

type PmSortCol = 'ticker' | 'valor' | 'latentePct' | 'latenteCents' | 'realizado' | 'proventos'

export function PrecoMedioScreen() {
  const navigate = useNavigate()
  const language = usePreferencesStore((s) => s.language)
  const computed = usePortfolioStore((s) => s.computed)
  const openAssetDrawer = usePortfolioStore((s) => s.openAssetDrawer)

  const [search, setSearch] = useState('')
  const [sortCol, setSortCol] = useState<PmSortCol>('valor')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')

  const { assets, metrics } = computed

  const divergentData = useMemo(
    () =>
      assets
        .filter((a) => (a.classe === 'Ações' || a.classe === 'FIIs') && a.latentePct !== null)
        .map((a) => ({
          key: a.key,
          ticker: a.ticker,
          latentePct: Number((a.latentePct ?? 0).toFixed(2)),
        }))
        .sort((a, b) => b.latentePct - a.latentePct),
    [assets],
  )

  const filteredRows = useMemo(() => {
    const q = normalizeKey(search)
    const list = q
      ? assets.filter((a) => normalizeKey(`${a.ticker} ${a.nome} ${a.classe}`).includes(q))
      : [...assets]

    list.sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1
      switch (sortCol) {
        case 'ticker':
          return mul * a.ticker.localeCompare(b.ticker)
        case 'latentePct':
          return mul * ((a.latentePct ?? -9999) - (b.latentePct ?? -9999))
        case 'latenteCents':
          return mul * (a.naoRealizadoCents - b.naoRealizadoCents)
        case 'realizado':
          return mul * (a.realizadoCents - b.realizadoCents)
        case 'proventos':
          return mul * (a.proventosTotalCents - b.proventosTotalCents)
        case 'valor':
        default:
          return mul * (a.valorAtualCents - b.valorAtualCents)
      }
    })
    return list
  }, [assets, search, sortCol, sortDir])

  const totals = useMemo(() => {
    let custo = 0
    let mercado = 0
    let latente = 0
    let realizado = 0
    let proventos = 0
    for (const a of filteredRows) {
      custo += a.custoPosicaoCents
      mercado += a.valorAtualCents
      latente += a.naoRealizadoCents
      realizado += a.realizadoCents
      proventos += a.proventosTotalCents
    }
    const latentePct = custo > 0 ? (latente / custo) * 100 : null
    return { custo, mercado, latente, latentePct, realizado, proventos }
  }, [filteredRows])

  const toggleSort = (col: PmSortCol) => {
    if (sortCol === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortCol(col)
      setSortDir('desc')
    }
  }

  if (assets.length === 0) {
    return (
      <EmptyState
        title="Sem posições no escopo filtrado"
        description="Importe uma planilha de posição e movimentações ou ajuste os filtros globais para analisar Preço Médio e performance."
      />
    )
  }

  return (
    <>
      <section className="kpi-grid">
        <KpiCard
          title="Resultado realizado"
          explanation="Lucro ou prejuízo apurado em vendas/resgates no escopo."
          value={formatCentsBRL(metrics.realizadoCents, language)}
          accent={metrics.realizadoCents >= 0 ? 'c1' : 'c5'}
        />
        <KpiCard
          title="Resultado não realizado"
          explanation="Ganho ou perda latente entre valor de mercado e custo pelo PM."
          value={formatCentsBRL(metrics.naoRealizadoCents, language)}
          accent={metrics.naoRealizadoCents >= 0 ? 'c1' : 'c5'}
        />
        <KpiCard
          title="Proventos 12m"
          explanation="Dividendos, JCP e rendimentos recebidos nos últimos 12 meses."
          value={formatCentsBRL(metrics.renda12mCents, language)}
          accent="c3"
        />
        <KpiCard
          title="Retorno total"
          explanation="Soma de realizado + não realizado + proventos 12m."
          value={formatCentsBRL(metrics.retornoTotalCents, language)}
          accent={metrics.retornoTotalCents >= 0 ? 'c1' : 'c5'}
        />
      </section>

      <Card
        title="Rentabilidade latente por ativo (Renda Variável)"
        explanation="Diferença percentual entre o preço atual e o Preço Médio ponderado. Esmeralda à direita = ganho; coral à esquerda = perda."
        headerAction={
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => navigate('/configuracoes/dados/transacoes')}
          >
            Ver Transações <ArrowRight size={13} aria-hidden="true" />
          </button>
        }
      >
        {divergentData.length === 0 ? (
          <p style={{ fontSize: 13, color: 'var(--text-2)' }}>
            Sem ativos de Renda Variável com custo de aquisição calculado no escopo atual.
          </p>
        ) : (
          <div style={{ width: '100%', height: Math.max(220, divergentData.length * 32) }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={divergentData}
                layout="vertical"
                margin={{ top: 8, right: 24, left: 12, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line-1)" />
                <XAxis
                  type="number"
                  tickFormatter={(v: number) => `${v}%`}
                  stroke="var(--text-3)"
                  fontSize={12}
                />
                <YAxis
                  type="category"
                  dataKey="ticker"
                  width={76}
                  stroke="var(--text-2)"
                  fontSize={12}
                />
                <ReferenceLine x={0} stroke="var(--text-2)" strokeWidth={1.5} />
                <Tooltip
                  formatter={(v) => [formatPercent(Number(v), 'default', language), 'Latente %']}
                  contentStyle={{
                    background: 'var(--surface-1)',
                    border: '1px solid var(--line-2)',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="latentePct" radius={[4, 4, 4, 4]}>
                  {divergentData.map((entry) => (
                    <Cell
                      key={entry.key}
                      fill={entry.latentePct >= 0 ? 'var(--c1)' : 'var(--c5)'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      <Card
        title={`Performance por ativo (${filteredRows.length})`}
        explanation="Clique em qualquer linha para abrir o Drawer de detalhes, histórico de transações e custódia do ativo."
        headerAction={
          <input
            type="search"
            className="input input-sm"
            placeholder="Buscar ticker, nome ou classe..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 220 }}
          />
        }
      >
        <div className="table-wrap" style={{ maxHeight: 520, overflowY: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ cursor: 'pointer' }} onClick={() => toggleSort('ticker')}>
                  Ticker / Nome {sortCol === 'ticker' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                </th>
                <th>Qtd</th>
                <th>PM</th>
                <th>Preço</th>
                <th>Custo</th>
                <th style={{ cursor: 'pointer' }} onClick={() => toggleSort('valor')}>
                  Mercado {sortCol === 'valor' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                </th>
                <th style={{ cursor: 'pointer' }} onClick={() => toggleSort('latenteCents')}>
                  Latente (R$) {sortCol === 'latenteCents' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                </th>
                <th style={{ cursor: 'pointer' }} onClick={() => toggleSort('latentePct')}>
                  Latente (%) {sortCol === 'latentePct' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                </th>
                <th style={{ cursor: 'pointer' }} onClick={() => toggleSort('realizado')}>
                  Realizado {sortCol === 'realizado' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                </th>
                <th style={{ cursor: 'pointer' }} onClick={() => toggleSort('proventos')}>
                  Proventos {sortCol === 'proventos' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((a) => (
                <tr
                  key={a.key}
                  style={{ cursor: 'pointer' }}
                  onClick={() => openAssetDrawer(a.key)}
                >
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <strong className="mono">{a.ticker}</strong>
                      <span style={{ fontSize: 11.5, color: 'var(--text-2)' }}>{a.nome}</span>
                    </div>
                  </td>
                  <td className="mono">{formatQuantity(a.quantidade, toQtyKind(a.classe), language)}</td>
                  <td className="mono">{formatUnitPrice(a.pm, toUnitPriceKind(a.classe), language)}</td>
                  <td className="mono">{formatUnitPrice(a.precoAtual, toUnitPriceKind(a.classe), language)}</td>
                  <td className="mono">{formatCentsBRL(a.custoPosicaoCents, language)}</td>
                  <td className="mono" style={{ fontWeight: 600 }}>
                    {formatCentsBRL(a.valorAtualCents, language)}
                  </td>
                  <td
                    className="mono"
                    style={{ color: a.naoRealizadoCents >= 0 ? 'var(--c1)' : 'var(--c5)' }}
                  >
                    {formatCentsBRL(a.naoRealizadoCents, language)}
                  </td>
                  <td
                    className="mono"
                    style={{
                      color:
                        a.latentePct === null
                          ? 'var(--text-3)'
                          : a.latentePct >= 0
                            ? 'var(--c1)'
                            : 'var(--c5)',
                    }}
                  >
                    {a.latentePct !== null ? formatPercent(a.latentePct, 'default', language) : '—'}
                  </td>
                  <td
                    className="mono"
                    style={{ color: a.realizadoCents >= 0 ? 'var(--c1)' : 'var(--c5)' }}
                  >
                    {formatCentsBRL(a.realizadoCents, language)}
                  </td>
                  <td className="mono">{formatCentsBRL(a.proventosTotalCents, language)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ fontWeight: 700, background: 'var(--surface-2)' }}>
                <td colSpan={4}>Total filtrado ({filteredRows.length} ativos)</td>
                <td className="mono">{formatCentsBRL(totals.custo, language)}</td>
                <td className="mono">{formatCentsBRL(totals.mercado, language)}</td>
                <td
                  className="mono"
                  style={{ color: totals.latente >= 0 ? 'var(--c1)' : 'var(--c5)' }}
                >
                  {formatCentsBRL(totals.latente, language)}
                </td>
                <td
                  className="mono"
                  style={{
                    color:
                      totals.latentePct === null
                        ? 'var(--text-3)'
                        : totals.latentePct >= 0
                          ? 'var(--c1)'
                          : 'var(--c5)',
                  }}
                >
                  {totals.latentePct !== null ? formatPercent(totals.latentePct, 'default', language) : '—'}
                </td>
                <td className="mono">{formatCentsBRL(totals.realizado, language)}</td>
                <td className="mono">{formatCentsBRL(totals.proventos, language)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>

      <MethodologyNote content="Preço Médio ponderado: em compras, PM = Σ(Qtd × Preço) / ΣQtd. Em vendas e resgates, o PM permanece inalterado e o resultado realizado é apurado por (Preço_venda − PM) × Qtd_vendida. Eventos societários (bonificação/desdobro) ajustam quantidade e PM preservando o custo total. Sem custos ou emolumentos." />
    </>
  )
}

/* ==========================================================================
   2. Sub-aba 2 — Renda Fixa & Tesouro (§3 Módulo 11)
   ========================================================================== */

export function RendaFixaTesouroScreen() {
  const user = useAuthStore((s) => s.user)
  const language = usePreferencesStore((s) => s.language)
  const pushToast = useUiStore((s) => s.pushToast)

  const computed = usePortfolioStore((s) => s.computed)
  const rawRf = usePortfolioStore((s) => s.rendaFixa)
  const assumptions = usePortfolioStore((s) => s.assumptions)
  const updateAssumptions = usePortfolioStore((s) => s.updateAssumptions)
  const updateAssetPref = usePortfolioStore((s) => s.updateAssetPref)
  const openAssetDrawer = usePortfolioStore((s) => s.openAssetDrawer)

  const [diDraft, setDiDraft] = useState(String(assumptions.diPct))
  const [pctDiDrafts, setPctDiDrafts] = useState<Record<string, string>>({})

  const rfAssets = useMemo(
    () => computed.assets.filter((a) => a.classe === 'Renda Fixa'),
    [computed.assets],
  )
  const tesouroAssets = useMemo(
    () => computed.assets.filter((a) => a.classe === 'Tesouro'),
    [computed.assets],
  )

  const fallbackCount = rfAssets.filter((a) => a.fonteValorRf === 'FECHAMENTO').length

  const rawRfByKey = useMemo(() => {
    const map = new Map<string, { mtm: number | null; curva: number | null }>()
    for (const r of rawRf) {
      const k = normalizeKey(r.codigo || r.produto)
      const prev = map.get(k)
      const mtm = r.valorMtmCents !== null ? (prev?.mtm ?? 0) + r.valorMtmCents : (prev?.mtm ?? null)
      const curva =
        r.valorCurvaCents !== null ? (prev?.curva ?? 0) + r.valorCurvaCents : (prev?.curva ?? null)
      map.set(k, { mtm, curva })
    }
    return map
  }, [rawRf])

  const firstBuyByKey = useMemo(() => {
    const map = new Map<string, string>()
    for (const tx of computed.allTransactionsEnriched) {
      const cat = normalizeKey(tx.categoria ?? '')
      if (cat !== 'compra' && cat !== 'aplicacao') continue
      const k = normalizeKey(tx.resolvedTicker || tx.produto)
      const prev = map.get(k)
      if (!prev || tx.data < prev) {
        map.set(k, tx.data)
      }
    }
    return map
  }, [computed.allTransactionsEnriched])

  const saveDi = async () => {
    if (!user?.id) return
    const parsed = Number(diDraft.replace(',', '.'))
    if (!Number.isFinite(parsed) || parsed < 0) return
    await updateAssumptions({ diPct: parsed }, user.id)
    pushToast({ message: `Premissa DI atualizada para ${parsed.toFixed(2)}% a.a.` })
  }

  return (
    <>
      <Card
        title="Premissas de Renda Fixa & Tesouro"
        explanation="Controles persistidos na sua conta. Alterar o DI recalcula o carry estimado; alternar valor líquido do Tesouro atualiza o Patrimônio global."
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <label className="field-label" htmlFor="di-input">
              DI (% a.a.):
            </label>
            <input
              id="di-input"
              className="input input-sm mono"
              style={{ width: 92 }}
              value={diDraft}
              onChange={(e) => setDiDraft(e.target.value)}
              onBlur={() => void saveDi()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void saveDi()
              }}
            />
          </div>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
            <input
              type="checkbox"
              checked={assumptions.useTesouroLiquido}
              onChange={(e) => {
                if (!user?.id) return
                void updateAssumptions({ useTesouroLiquido: e.target.checked }, user.id)
              }}
            />
            <span>Usar valor líquido do Tesouro no Patrimônio global</span>
          </label>
        </div>
      </Card>

      {fallbackCount > 0 ? (
        <div
          className="card"
          style={{
            padding: 12,
            borderColor: 'var(--c2)',
            background: 'var(--c2-bg)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 13,
          }}
        >
          <AlertTriangle size={16} style={{ color: 'var(--c2)', flexShrink: 0 }} aria-hidden="true" />
          <span>
            <strong>Fallback ativo:</strong> {fallbackCount} título(s) de Renda Fixa sem valor MTM ou
            CURVA no arquivo da B3 estão utilizando <strong>FECHAMENTO</strong> como valor de referência.
          </span>
        </div>
      ) : null}

      <Card
        title={`Renda Fixa Privada (${rfAssets.length})`}
        explanation="PU exibido com 8 casas decimais, fonte de valor usada, %DI contratado editável (persistido) e carry anual estimado."
      >
        {rfAssets.length === 0 ? (
          <p style={{ fontSize: 13, color: 'var(--text-2)' }}>
            Nenhum título de Renda Fixa privada no escopo filtrado.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Emissor</th>
                  <th>Qtd</th>
                  <th>PU (8 casas)</th>
                  <th>Valor MTM</th>
                  <th>Valor CURVA</th>
                  <th>Valor usado / Fonte</th>
                  <th>%DI contratado</th>
                  <th>Carry anual</th>
                </tr>
              </thead>
              <tbody>
                {rfAssets.map((a) => {
                  const rawInfo = rawRfByKey.get(normalizeKey(a.ticker))
                  const carryCents = Math.round(
                    a.valorAtualCents * (assumptions.diPct / 100) * (a.percentualDi / 100),
                  )
                  const draftVal = pctDiDrafts[a.key] ?? String(a.percentualDi)
                  const badgeClass =
                    a.fonteValorRf === 'MTM'
                      ? 'badge-primary'
                      : a.fonteValorRf === 'CURVA'
                        ? 'badge-info'
                        : 'badge-warning'

                  return (
                    <tr
                      key={a.key}
                      style={{ cursor: 'pointer' }}
                      onClick={() => openAssetDrawer(a.key)}
                    >
                      <td className="mono" style={{ fontWeight: 600 }}>
                        {a.ticker}
                      </td>
                      <td>{a.emissor}</td>
                      <td className="mono">{formatQuantity(a.quantidade, toQtyKind(a.classe), language)}</td>
                      <td className="mono">{formatDecimalLocale(a.precoAtual, 8, language)}</td>
                      <td className="mono">
                        {rawInfo?.mtm !== null && rawInfo?.mtm !== undefined
                          ? formatCentsBRL(rawInfo.mtm, language)
                          : '—'}
                      </td>
                      <td className="mono">
                        {rawInfo?.curva !== null && rawInfo?.curva !== undefined
                          ? formatCentsBRL(rawInfo.curva, language)
                          : '—'}
                      </td>
                      <td className="mono">
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <strong>{formatCentsBRL(a.valorAtualCents, language)}</strong>
                          <span className={`badge ${badgeClass}`}>{a.fonteValorRf ?? '—'}</span>
                        </div>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <input
                            className="input input-sm mono"
                            style={{ width: 72 }}
                            value={draftVal}
                            aria-label={`%DI contratado para ${a.ticker}`}
                            onChange={(e) =>
                              setPctDiDrafts((prev) => ({ ...prev, [a.key]: e.target.value }))
                            }
                            onBlur={() => {
                              if (!user?.id) return
                              const parsed = Number(draftVal.replace(',', '.'))
                              if (Number.isFinite(parsed) && parsed > 0) {
                                void updateAssetPref(user.id, a.key, { percentualDi: parsed })
                                pushToast({ message: `%DI de ${a.ticker} salvo (${parsed}%).` })
                              }
                            }}
                          />
                          <span style={{ fontSize: 12, color: 'var(--text-2)' }}>%</span>
                        </div>
                      </td>
                      <td className="mono" style={{ color: 'var(--c1)', fontWeight: 600 }}>
                        {formatCentsBRL(carryCents, language)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card
        title={`Tesouro Direto por título (${tesouroAssets.length})`}
        explanation="Detalhamento por título com valor aplicado, bruto, líquido, ganho, alíquota implícita, IR regressivo teórico e CAGR."
      >
        {tesouroAssets.length === 0 ? (
          <p style={{ fontSize: 13, color: 'var(--text-2)' }}>
            Nenhum título do Tesouro Direto no escopo filtrado.
          </p>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
              gap: 14,
            }}
          >
            {tesouroAssets.map((a) => {
              const aplicado = a.valorAplicadoTesouroCents
              const bruto = a.valorBrutoTesouroCents
              const liquido = a.valorLiquidoTesouroCents
              const ganhoBruto = bruto - aplicado
              const ganhoPct = aplicado > 0 ? (ganhoBruto / aplicado) * 100 : null
              const aliquotaImplicita =
                ganhoBruto > 0 ? ((bruto - liquido) / ganhoBruto) * 100 : null
              const firstBuyIso =
                firstBuyByKey.get(normalizeKey(a.ticker)) ??
                firstBuyByKey.get(normalizeKey(a.produtoOriginal)) ??
                a.dataEmissao
              const diasCorridos = firstBuyIso ? Math.max(1, daysBetweenIso(firstBuyIso, TODAY_ISO)) : 365
              const irTeorico = regressiveIrRatePct(diasCorridos)
              const cagrPct =
                aplicado > 0 && bruto > 0 && diasCorridos > 0
                  ? (Math.pow(bruto / aplicado, 365 / diasCorridos) - 1) * 100
                  : null

              return (
                <article
                  key={a.key}
                  className="kpi-card"
                  style={{ cursor: 'pointer', gap: 10 }}
                  onClick={() => openAssetDrawer(a.key)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <div>
                      <h3 style={{ fontSize: 14 }}>{a.nome}</h3>
                      <span style={{ fontSize: 11.5, color: 'var(--text-2)' }}>
                        {a.indexador ?? 'Tesouro'} · Venc.:{' '}
                        {a.vencimento ? formatDateLocale(a.vencimento, language) : '—'}
                      </span>
                    </div>
                    <span className="badge badge-info">
                      IR teórico {formatPercent(irTeorico, 'default', language)}
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12.5 }}>
                    <div>
                      <span style={{ color: 'var(--text-3)', display: 'block', fontSize: 11 }}>Aplicado</span>
                      <strong className="mono">{formatCentsBRL(aplicado, language)}</strong>
                    </div>
                    <div>
                      <span style={{ color: 'var(--text-3)', display: 'block', fontSize: 11 }}>Valor Bruto</span>
                      <strong className="mono">{formatCentsBRL(bruto, language)}</strong>
                    </div>
                    <div>
                      <span style={{ color: 'var(--text-3)', display: 'block', fontSize: 11 }}>Valor Líquido</span>
                      <strong className="mono">{formatCentsBRL(liquido, language)}</strong>
                    </div>
                    <div>
                      <span style={{ color: 'var(--text-3)', display: 'block', fontSize: 11 }}>Ganho Bruto</span>
                      <strong className="mono" style={{ color: ganhoBruto >= 0 ? 'var(--c1)' : 'var(--c5)' }}>
                        {formatCentsBRL(ganhoBruto, language)}{' '}
                        {ganhoPct !== null ? `(${formatPercent(ganhoPct, 'default', language)})` : ''}
                      </strong>
                    </div>
                    <div>
                      <span style={{ color: 'var(--text-3)', display: 'block', fontSize: 11 }}>Alíquota implícita</span>
                      <strong className="mono">
                        {aliquotaImplicita !== null
                          ? formatPercent(aliquotaImplicita, 'default', language)
                          : '—'}
                      </strong>
                    </div>
                    <div>
                      <span style={{ color: 'var(--text-3)', display: 'block', fontSize: 11 }}>CAGR estimado</span>
                      <strong className="mono" style={{ color: 'var(--c3)' }}>
                        {cagrPct !== null ? formatPercent(cagrPct, 'default', language) : '—'}
                      </strong>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </Card>

      <MethodologyNote content="Fallback RF: usa MTM → CURVA → FECHAMENTO. O campo %DI é persistido em tb_preferencias_ativo e sobrevive a novas cargas de posição. No Tesouro, o IR teórico segue a tabela regressiva (22,5% ≤180d · 20% 181–360d · 17,5% 361–720d · 15% >720d) a partir da 1ª compra." />
    </>
  )
}

/* ==========================================================================
   3. Sub-aba 3 — Prazos (§4 Módulo 11)
   ========================================================================== */

export function PrazosScreen() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const language = usePreferencesStore((s) => s.language)
  const pushToast = useUiStore((s) => s.pushToast)

  const computed = usePortfolioStore((s) => s.computed)
  const assumptions = usePortfolioStore((s) => s.assumptions)
  const updateAssumptions = usePortfolioStore((s) => s.updateAssumptions)
  const openAssetDrawer = usePortfolioStore((s) => s.openAssetDrawer)

  const [selicDraft, setSelicDraft] = useState(String(assumptions.selicPct))
  const [diDraft, setDiDraft] = useState(String(assumptions.diPct))

  const { assets, metrics } = computed

  const maturityItems = useMemo(() => {
    const selic = assumptions.selicPct / 100
    const di = assumptions.diPct / 100
    return assets
      .filter((a) => (a.classe === 'Renda Fixa' || a.classe === 'Tesouro') && a.vencimento)
      .map((a) => {
        const dias = Math.max(0, a.diasAteVencimento ?? 0)
        const anos = dias / 365
        const idxNorm = normalizeKey(`${a.indexador ?? ''} ${a.nome}`)
        const isPre = idxNorm.includes('prefixado') || idxNorm.includes('pre')
        const isSelic = idxNorm.includes('selic')
        const duration = isPre ? anos : 1 / 365

        let fluxoProjetadoCents = a.valorAtualCents
        if (a.classe === 'Tesouro' && isPre) {
          fluxoProjetadoCents = Math.round(a.quantidade * 1000 * 100)
        } else if (a.classe === 'Tesouro' && isSelic) {
          const base = a.valorBrutoTesouroCents || a.valorAtualCents
          fluxoProjetadoCents = Math.round(base * Math.pow(1 + selic, anos))
        } else {
          fluxoProjetadoCents = Math.round(
            a.valorAtualCents * Math.pow(1 + di * (a.percentualDi / 100), anos),
          )
        }

        const year = Number(a.vencimento!.slice(0, 4))
        const bucket: '≤12m' | '1–3a' | '>3a' =
          dias <= 365 ? '≤12m' : dias <= 1095 ? '1–3a' : '>3a'

        return {
          asset: a,
          dias,
          anos,
          year,
          bucket,
          duration,
          fluxoProjetadoCents,
        }
      })
      .sort((a, b) => a.dias - b.dias)
  }, [assets, assumptions.selicPct, assumptions.diPct])

  const yearCards = useMemo(() => {
    if (maturityItems.length === 0) return []
    const byYear = new Map<number, { totalCents: number; count: number }>()
    let minY = Infinity
    let maxY = -Infinity
    for (const item of maturityItems) {
      if (!Number.isFinite(item.year)) continue
      minY = Math.min(minY, item.year)
      maxY = Math.max(maxY, item.year)
      const prev = byYear.get(item.year) ?? { totalCents: 0, count: 0 }
      byYear.set(item.year, {
        totalCents: prev.totalCents + item.asset.valorAtualCents,
        count: prev.count + 1,
      })
    }
    const list: { year: number; totalCents: number; valorReais: number; count: number; isGap: boolean }[] =
      []
    for (let y = minY; y <= maxY; y++) {
      const entry = byYear.get(y)
      list.push({
        year: y,
        totalCents: entry?.totalCents ?? 0,
        valorReais: (entry?.totalCents ?? 0) / 100,
        count: entry?.count ?? 0,
        isGap: !entry,
      })
    }
    return list
  }, [maturityItems])

  const bucketData = useMemo(() => {
    const totals: Record<'≤12m' | '1–3a' | '>3a', number> = { '≤12m': 0, '1–3a': 0, '>3a': 0 }
    for (const item of maturityItems) {
      totals[item.bucket] += item.asset.valorAtualCents
    }
    return (['≤12m', '1–3a', '>3a'] as const)
      .map((name) => ({ name, value: totals[name] / 100, cents: totals[name] }))
      .filter((x) => x.cents > 0)
  }, [maturityItems])

  const savePremises = async () => {
    if (!user?.id) return
    const selic = Number(selicDraft.replace(',', '.'))
    const di = Number(diDraft.replace(',', '.'))
    if (!Number.isFinite(selic) || !Number.isFinite(di)) return
    await updateAssumptions({ selicPct: selic, diPct: di }, user.id)
    pushToast({ message: 'Premissas Selic e DI atualizadas.' })
  }

  return (
    <>
      <Card
        title="Premissas de projeção de vencimentos"
        explanation="Selic e DI usados para projetar o fluxo de resgate no vencimento (persistidos em tb_preferencias)."
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <label className="field-label" htmlFor="prazos-selic">
              Selic (% a.a.):
            </label>
            <input
              id="prazos-selic"
              className="input input-sm mono"
              style={{ width: 88 }}
              value={selicDraft}
              onChange={(e) => setSelicDraft(e.target.value)}
              onBlur={() => void savePremises()}
            />
          </div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <label className="field-label" htmlFor="prazos-di">
              DI (% a.a.):
            </label>
            <input
              id="prazos-di"
              className="input input-sm mono"
              style={{ width: 88 }}
              value={diDraft}
              onChange={(e) => setDiDraft(e.target.value)}
              onBlur={() => void savePremises()}
            />
          </div>
          <span className="badge badge-warning">{t('cards.estimate')}</span>
        </div>
      </Card>

      <section className="kpi-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <KpiCard
          title="Duration (RF + Tesouro)"
          explanation="Prazo médio ponderado de repricing (pós ≈ 1/365 ano; pré ≈ dias/365)."
          value={
            metrics.durationAnos !== null
              ? `${formatDecimalLocale(metrics.durationAnos, 2, language)} anos`
              : '—'
          }
          accent="c3"
        />
        <KpiCard
          title="Total da escada"
          explanation="Soma do valor atual dos títulos com data de vencimento."
          value={formatCentsBRL(metrics.escadaTotalCents, language)}
          accent="c1"
        />
        <KpiCard
          title="Gaps na escada"
          explanation="Anos intermediários sem nenhum vencimento (risco de reinvestimento)."
          value={String(metrics.gapsCount)}
          accent={metrics.gapsCount > 0 ? 'c2' : 'c1'}
        />
      </section>

      {maturityItems.length === 0 ? (
        <EmptyState
          title="Sem títulos com vencimento no escopo"
          description="Importe posições de Renda Fixa ou Tesouro Direto ou ajuste os filtros globais."
        />
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
            <Card
              title="Vencimentos por ano"
              explanation="Distribuição do valor atual dos títulos por ano de vencimento."
            >
              <div style={{ width: '100%', height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={yearCards}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--line-1)" />
                    <XAxis dataKey="year" stroke="var(--text-3)" fontSize={12} />
                    <YAxis
                      stroke="var(--text-3)"
                      fontSize={12}
                      tickFormatter={(v: number) => `R$ ${(v / 1000).toFixed(0)}k`}
                    />
                    <Tooltip
                      formatter={(v) => [
                        formatCentsBRL(Math.round(Number(v) * 100), language),
                        'Valor hoje',
                      ]}
                      contentStyle={{
                        background: 'var(--surface-1)',
                        border: '1px solid var(--line-2)',
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="valorReais" fill="var(--c3)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card
              title="Faixas de vencimento"
              explanation="Proporção da carteira de RF + Tesouro nas janelas ≤12m, 1–3a e >3a."
            >
              <div style={{ width: '100%', height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={bucketData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={62}
                      outerRadius={95}
                      paddingAngle={3}
                    >
                      {bucketData.map((entry, idx) => (
                        <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v) => formatCentsBRL(Math.round(Number(v) * 100), language)}
                      contentStyle={{
                        background: 'var(--surface-1)',
                        border: '1px solid var(--line-2)',
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <Card
            title="Mapa anual da escada e gaps"
            explanation="Anos sem vencimento ficam destacados em alerta para sinalizar risco de reinvestimento."
          >
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
              {yearCards.map((y) => (
                <div
                  key={y.year}
                  className="kpi-card"
                  style={{
                    padding: 12,
                    borderColor: y.isGap ? 'var(--c2)' : 'var(--line-1)',
                    background: y.isGap ? 'var(--c2-bg)' : 'var(--surface-1)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong className="mono" style={{ fontSize: 15 }}>
                      {y.year}
                    </strong>
                    {y.isGap ? (
                      <span className="badge badge-warning">GAP</span>
                    ) : (
                      <span className="badge badge-primary">{y.count} tít.</span>
                    )}
                  </div>
                  <div className="mono" style={{ fontSize: 14, fontWeight: 600 }}>
                    {y.isGap ? 'Sem vencimento' : formatCentsBRL(y.totalCents, language)}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card
            title={`Títulos por prazo (${maturityItems.length})`}
            explanation="Clique em um título para abrir o Drawer. Fluxo projetado utiliza as premissas editáveis acima."
          >
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Título</th>
                    <th>Classe</th>
                    <th>Indexador</th>
                    <th>Vencimento</th>
                    <th>Dias</th>
                    <th>Anos</th>
                    <th>Valor hoje</th>
                    <th>
                      Fluxo projetado <span className="badge badge-warning">{t('cards.estimate')}</span>
                    </th>
                    <th>Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {maturityItems.map((item) => (
                    <tr
                      key={item.asset.key}
                      style={{ cursor: 'pointer' }}
                      onClick={() => openAssetDrawer(item.asset.key)}
                    >
                      <td>
                        <strong>{item.asset.nome}</strong>
                      </td>
                      <td>{item.asset.classe}</td>
                      <td>{item.asset.indexador ?? '—'}</td>
                      <td className="mono">
                        {item.asset.vencimento
                          ? formatDateLocale(item.asset.vencimento, language)
                          : '—'}
                      </td>
                      <td className="mono">{item.dias}</td>
                      <td className="mono">{formatDecimalLocale(item.anos, 2, language)}</td>
                      <td className="mono">{formatCentsBRL(item.asset.valorAtualCents, language)}</td>
                      <td className="mono" style={{ color: 'var(--c1)', fontWeight: 600 }}>
                        {formatCentsBRL(item.fluxoProjetadoCents, language)}
                      </td>
                      <td className="mono">{formatDecimalLocale(item.duration, 2, language)} a</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      <MethodologyNote content="Projeções (estimativa): Tesouro Prefixado usa valor de face Qtd × R$ 1.000; Tesouro Selic projeta bruto × (1 + Selic)^anos; CDBs/RF projetam valor × (1 + DI × %DI)^anos." />
    </>
  )
}

/* ==========================================================================
   4. Sub-aba 4 — Renda & Proventos (§5 Módulo 11)
   ========================================================================== */

export function RendaProventosScreen() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const language = usePreferencesStore((s) => s.language)

  const computed = usePortfolioStore((s) => s.computed)
  const assumptions = usePortfolioStore((s) => s.assumptions)
  const updateAssumptions = usePortfolioStore((s) => s.updateAssumptions)
  const openAssetDrawer = usePortfolioStore((s) => s.openAssetDrawer)

  const [aporteReais, setAporteReais] = useState(Math.round(assumptions.aporteMensalCents / 100))
  const [horizonte, setHorizonte] = useState(assumptions.horizonteAnos)
  const [despesasReais, setDespesasReais] = useState(
    String(Math.round(assumptions.despesasMensaisCents / 100)),
  )

  const { assets, metrics, transactions } = computed

  // Última data de provento por ticker
  const lastProventoDateByTicker = useMemo(() => {
    const map = new Map<string, string>()
    for (const tx of transactions) {
      if (normalizeKey(tx.categoria ?? '') !== 'provento') continue
      const k = normalizeKey(tx.resolvedTicker || tx.produto)
      const prev = map.get(k)
      if (!prev || tx.data > prev) map.set(k, tx.data)
    }
    return map
  }, [transactions])

  const incomeRows = useMemo(() => {
    return assets
      .filter((a) => a.classe === 'Ações' || a.classe === 'FIIs' || a.proventos12mCents > 0)
      .map((a) => {
        const monthlyProjectedCents =
          a.classe === 'FIIs'
            ? Math.round(a.quantidade * a.ultimoProventoPorUnidade * 100)
            : Math.round(a.proventos12mCents / 12)
        const prov12mPerUnit = a.quantidade > 0 ? a.proventos12mCents / 100 / a.quantidade : 0
        const dyPct = a.precoAtual > 0 ? (prov12mPerUnit / a.precoAtual) * 100 : null
        const yocPct = a.pm > 0 ? (prov12mPerUnit / a.pm) * 100 : null
        const lastDate = lastProventoDateByTicker.get(normalizeKey(a.ticker)) ?? null
        return {
          asset: a,
          monthlyProjectedCents,
          dyPct,
          yocPct,
          lastDate,
        }
      })
      .sort((a, b) => b.monthlyProjectedCents - a.monthlyProjectedCents)
  }, [assets, lastProventoDateByTicker])

  // Heatmap calendário 12 meses (Mês × Ativo)
  const heatmap = useMemo(() => {
    const monthsSet = new Set<string>()
    const tickerMap = new Map<string, Map<string, number>>()
    let maxCents = 0

    for (const tx of transactions) {
      if (normalizeKey(tx.categoria ?? '') !== 'provento') continue
      const ym = tx.data.slice(0, 7)
      if (!ym) continue
      monthsSet.add(ym)
      const tk = (tx.resolvedTicker || tx.produto).toUpperCase()
      const row = tickerMap.get(tk) ?? new Map<string, number>()
      const next = (row.get(ym) ?? 0) + tx.valorCents
      row.set(ym, next)
      tickerMap.set(tk, row)
      if (next > maxCents) maxCents = next
    }

    const months = Array.from(monthsSet).sort().slice(-12)
    const rows = Array.from(tickerMap.entries())
      .map(([ticker, cellMap]) => {
        let total = 0
        for (const m of months) total += cellMap.get(m) ?? 0
        return { ticker, cellMap, total }
      })
      .filter((r) => r.total > 0)
      .sort((a, b) => b.total - a.total)
      .slice(0, 20)

    return { months, rows, maxCents }
  }, [transactions])

  // Simulação de reinvestimento (estimativa simplificada)
  const simulationSeries = useMemo(() => {
    const yieldAnual =
      metrics.patrimonioCents > 0
        ? (metrics.rendaMensalProjetadaCents * 12) / metrics.patrimonioCents
        : 0.08
    const yieldMensal = Math.max(0.001, yieldAnual / 12)
    let patrimonio = metrics.patrimonioCents / 100
    const points: { ano: string; rendaMensal: number }[] = [
      { ano: 'Hoje', rendaMensal: Number((metrics.rendaMensalProjetadaCents / 100).toFixed(2)) },
    ]
    for (let y = 1; y <= horizonte; y++) {
      for (let m = 0; m < 12; m++) {
        const rendaMes = patrimonio * yieldMensal
        patrimonio += rendaMes + aporteReais
      }
      points.push({
        ano: `Ano ${y}`,
        rendaMensal: Number((patrimonio * yieldMensal).toFixed(2)),
      })
    }
    return points
  }, [metrics.patrimonioCents, metrics.rendaMensalProjetadaCents, aporteReais, horizonte])

  const despesasNum = Math.max(0, Number(despesasReais.replace(',', '.')) || 0)
  const currentMonthlyReais = metrics.rendaMensalProjetadaCents / 100
  const horizonMonthlyReais =
    simulationSeries[simulationSeries.length - 1]?.rendaMensal ?? currentMonthlyReais
  const currentCoveragePct = despesasNum > 0 ? (currentMonthlyReais / despesasNum) * 100 : 0
  const horizonCoveragePct = despesasNum > 0 ? (horizonMonthlyReais / despesasNum) * 100 : 0

  const persistSimulation = (patch: {
    aporteMensalCents?: number
    horizonteAnos?: number
    despesasMensaisCents?: number
  }) => {
    if (!user?.id) return
    void updateAssumptions(patch, user.id)
  }

  return (
    <>
      <section className="kpi-grid">
        <KpiCard
          title="Renda mensal projetada"
          explanation="FIIs: último rendimento vezes quantidade; ações: média 12m."
          value={formatCentsBRL(metrics.rendaMensalProjetadaCents, language)}
          accent="c1"
          isEstimate
        />
        <KpiCard
          title="Projeção 12m"
          explanation="12 vezes a renda mensal projetada atual."
          value={formatCentsBRL(metrics.rendaAnualProjetadaCents, language)}
          accent="c3"
          isEstimate
        />
        <KpiCard
          title="Recebido 12m"
          explanation="Proventos efetivamente recebidos nos últimos 12 meses (mesmo total da Visão Geral)."
          value={formatCentsBRL(metrics.renda12mCents, language)}
          accent="c1"
        />
        <KpiCard
          title="Cobertura de despesas"
          explanation="Percentual das despesas mensais coberto pela renda projetada."
          value={
            metrics.coberturaDespesasPct !== null
              ? formatPercent(metrics.coberturaDespesasPct, 'default', language)
              : '—'
          }
          accent={currentCoveragePct >= 100 ? 'c1' : 'c2'}
        />
      </section>

      <Card
        title={`Projeção e Yield por ativo (${incomeRows.length})`}
        explanation="DY = proventos 12m ÷ preço atual · YoC = proventos 12m ÷ PM. Clique em uma linha para abrir o Drawer."
      >
        {incomeRows.length === 0 ? (
          <p style={{ fontSize: 13, color: 'var(--text-2)' }}>
            Sem ativos geradores de proventos no escopo filtrado.
          </p>
        ) : (
          <div className="table-wrap" style={{ maxHeight: 420, overflowY: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ticker</th>
                  <th>Classe</th>
                  <th>Último prov./un</th>
                  <th>Última data</th>
                  <th>
                    Renda mensal <span className="badge badge-warning">{t('cards.estimate')}</span>
                  </th>
                  <th>Recebido 12m</th>
                  <th>DY</th>
                  <th>YoC</th>
                </tr>
              </thead>
              <tbody>
                {incomeRows.map((row) => (
                  <tr
                    key={row.asset.key}
                    style={{ cursor: 'pointer' }}
                    onClick={() => openAssetDrawer(row.asset.key)}
                  >
                    <td className="mono" style={{ fontWeight: 600 }}>
                      {row.asset.ticker}
                    </td>
                    <td>{row.asset.classe}</td>
                    <td className="mono">
                      {row.asset.ultimoProventoPorUnidade > 0
                        ? formatUnitPrice(
                            row.asset.ultimoProventoPorUnidade,
                            toUnitPriceKind(row.asset.classe),
                            language,
                          )
                        : '—'}
                    </td>
                    <td className="mono">
                      {row.lastDate ? formatDateLocale(row.lastDate, language) : '—'}
                    </td>
                    <td className="mono" style={{ color: 'var(--c1)', fontWeight: 600 }}>
                      {formatCentsBRL(row.monthlyProjectedCents, language)}
                    </td>
                    <td className="mono">{formatCentsBRL(row.asset.proventos12mCents, language)}</td>
                    <td className="mono">
                      {row.dyPct !== null ? formatPercent(row.dyPct, 'default', language) : '—'}
                    </td>
                    <td className="mono">
                      {row.yocPct !== null ? formatPercent(row.yocPct, 'default', language) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card
        title="Heatmap calendário de proventos (12 meses)"
        explanation="Matriz Mês × Ativo com intensidade de cor proporcional ao valor recebido."
      >
        {heatmap.months.length === 0 ? (
          <p style={{ fontSize: 13, color: 'var(--text-2)' }}>
            Nenhum provento registrado nas transações filtradas para montar o calendário.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ativo</th>
                  {heatmap.months.map((m) => (
                    <th key={m} className="mono" style={{ textAlign: 'right' }}>
                      {m}
                    </th>
                  ))}
                  <th style={{ textAlign: 'right' }}>Total</th>
                </tr>
              </thead>
              <tbody>
                {heatmap.rows.map((r) => (
                  <tr key={r.ticker}>
                    <td className="mono" style={{ fontWeight: 600 }}>
                      {r.ticker}
                    </td>
                    {heatmap.months.map((m) => {
                      const val = r.cellMap.get(m) ?? 0
                      const intensity = heatmap.maxCents > 0 ? val / heatmap.maxCents : 0
                      const bg =
                        val > 0
                          ? `rgba(16, 185, 129, ${(0.12 + intensity * 0.55).toFixed(2)})`
                          : 'transparent'
                      return (
                        <td
                          key={m}
                          className="mono"
                          style={{
                            textAlign: 'right',
                            background: bg,
                            fontSize: 11.5,
                          }}
                          title={val > 0 ? `${r.ticker} (${m}): ${formatCentsBRL(val, language)}` : undefined}
                        >
                          {val > 0 ? formatDecimalLocale(val / 100, 0, language) : '·'}
                        </td>
                      )
                    })}
                    <td className="mono" style={{ textAlign: 'right', fontWeight: 600 }}>
                      {formatCentsBRL(r.total, language)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
        <Card
          title="Simulação de reinvestimento"
          explanation="Projeção simplificada da renda mensal reinvestindo proventos e aportes mensais."
          headerAction={<span className="badge badge-warning">{t('cards.estimate')}</span>}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, marginBottom: 14 }}>
            <label className="field">
              <span className="field-label">
                Aporte mensal: <strong className="mono">R$ {aporteReais}</strong>
              </span>
              <input
                type="range"
                min={0}
                max={20000}
                step={250}
                value={aporteReais}
                onChange={(e) => setAporteReais(Number(e.target.value))}
                onMouseUp={() => persistSimulation({ aporteMensalCents: aporteReais * 100 })}
                onTouchEnd={() => persistSimulation({ aporteMensalCents: aporteReais * 100 })}
              />
            </label>
            <label className="field">
              <span className="field-label">
                Horizonte: <strong className="mono">{horizonte} anos</strong>
              </span>
              <input
                type="range"
                min={1}
                max={30}
                step={1}
                value={horizonte}
                onChange={(e) => setHorizonte(Number(e.target.value))}
                onMouseUp={() => persistSimulation({ horizonteAnos: horizonte })}
                onTouchEnd={() => persistSimulation({ horizonteAnos: horizonte })}
              />
            </label>
            <label className="field">
              <span className="field-label">Despesas mensais (R$)</span>
              <input
                className="input input-sm mono"
                value={despesasReais}
                onChange={(e) => setDespesasReais(e.target.value)}
                onBlur={() =>
                  persistSimulation({ despesasMensaisCents: Math.round(despesasNum * 100) })
                }
              />
            </label>
          </div>

          <div style={{ width: '100%', height: 230 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={simulationSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line-1)" />
                <XAxis dataKey="ano" stroke="var(--text-3)" fontSize={12} />
                <YAxis
                  stroke="var(--text-3)"
                  fontSize={12}
                  tickFormatter={(v: number) => `R$ ${v}`}
                />
                <Tooltip
                  formatter={(v) => [
                    formatCentsBRL(Math.round(Number(v) * 100), language),
                    'Renda mensal projetada',
                  ]}
                  contentStyle={{
                    background: 'var(--surface-1)',
                    border: '1px solid var(--line-2)',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="rendaMensal"
                  stroke="var(--c1)"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card
          title="Gauge de cobertura de despesas"
          explanation="Compara sua renda mensal projetada hoje e no horizonte com as despesas mensais informadas."
          headerAction={<span className="badge badge-warning">{t('cards.estimate')}</span>}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18, paddingTop: 8 }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                <span>Cobertura atual</span>
                <strong className="mono" style={{ color: currentCoveragePct >= 100 ? 'var(--c1)' : 'var(--c2)' }}>
                  {formatPercent(currentCoveragePct, 'default', language)}
                </strong>
              </div>
              <div style={{ height: 14, borderRadius: 999, background: 'var(--surface-3)', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${Math.min(100, currentCoveragePct)}%`,
                    height: '100%',
                    background: currentCoveragePct >= 100 ? 'var(--c1)' : 'var(--c3)',
                    transition: 'width 200ms ease',
                  }}
                />
              </div>
              <span style={{ fontSize: 12, color: 'var(--text-2)' }}>
                {formatCentsBRL(metrics.rendaMensalProjetadaCents, language)} /{' '}
                {formatCentsBRL(Math.round(despesasNum * 100), language)}
              </span>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                <span>Cobertura projetada (Ano {horizonte})</span>
                <strong className="mono" style={{ color: horizonCoveragePct >= 100 ? 'var(--c1)' : 'var(--c3)' }}>
                  {formatPercent(horizonCoveragePct, 'default', language)}
                </strong>
              </div>
              <div style={{ height: 14, borderRadius: 999, background: 'var(--surface-3)', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${Math.min(100, horizonCoveragePct)}%`,
                    height: '100%',
                    background: 'var(--c1)',
                    transition: 'width 200ms ease',
                  }}
                />
              </div>
              <span style={{ fontSize: 12, color: 'var(--text-2)' }}>
                {formatCentsBRL(Math.round(horizonMonthlyReais * 100), language)} /{' '}
                {formatCentsBRL(Math.round(despesasNum * 100), language)}
              </span>
            </div>
          </div>
        </Card>
      </div>

      <MethodologyNote content="Proventos derivados das transações: apenas movimentações mapeadas com Categoria = Provento compõem o histórico e as projeções. As projeções são estimativas simplificadas baseadas no yield atual da carteira filtrada." />
    </>
  )
}

/* ==========================================================================
   5. Sub-aba 5 — Risco & Concentração (§6 Módulo 11)
   ========================================================================== */

export function RiscoConcentracaoScreen() {
  const language = usePreferencesStore((s) => s.language)
  const computed = usePortfolioStore((s) => s.computed)

  const { assets, metrics } = computed

  const effectiveN = metrics.hhi > 0 ? 1 / metrics.hhi : 0

  // Barras por emissor/empresa (Tesouro = Risco Soberano)
  const issuerBars = useMemo(() => {
    const map = new Map<string, number>()
    for (const a of assets) {
      const label =
        a.classe === 'Tesouro'
          ? 'Tesouro Nacional (Soberano)'
          : a.empresa || a.emissor || a.ticker
      map.set(label, (map.get(label) ?? 0) + a.valorAtualCents)
    }
    return Array.from(map.entries())
      .map(([name, cents]) => ({
        name,
        cents,
        pct: metrics.patrimonioCents > 0 ? Number(((cents / metrics.patrimonioCents) * 100).toFixed(2)) : 0,
      }))
      .sort((a, b) => b.cents - a.cents)
      .slice(0, 15)
  }, [assets, metrics.patrimonioCents])

  // Gauges FGC por emissor (CDBs / Renda Fixa)
  const fgcIssuers = useMemo(() => {
    const map = new Map<string, number>()
    for (const a of assets) {
      if (a.classe !== 'Renda Fixa') continue
      const issuer = a.emissor || a.empresa || a.ticker
      map.set(issuer, (map.get(issuer) ?? 0) + a.valorAtualCents)
    }
    return Array.from(map.entries())
      .map(([issuer, totalCents]) => {
        const coveredCents = Math.min(totalCents, FGC_CAP_CENTS)
        const uncoveredCents = Math.max(totalCents - FGC_CAP_CENTS, 0)
        const capUsagePct = (totalCents / FGC_CAP_CENTS) * 100
        return { issuer, totalCents, coveredCents, uncoveredCents, capUsagePct }
      })
      .sort((a, b) => b.totalCents - a.totalCents)
  }, [assets])

  // Matriz Custódia × Classe + flag emissor = custodiante
  const custodyMatrix = useMemo(() => {
    const brokerMap = new Map<
      string,
      {
        corretora: string
        Ações: number
        FIIs: number
        'Renda Fixa': number
        Tesouro: number
        accounts: Set<string>
        selfIssuerAlert: boolean
      }
    >()

    for (const a of assets) {
      const emissorNorm = normalizeKey(a.emissor)
      for (const c of a.custody) {
        const entry = brokerMap.get(c.corretora) ?? {
          corretora: c.corretora,
          Ações: 0,
          FIIs: 0,
          'Renda Fixa': 0,
          Tesouro: 0,
          accounts: new Set<string>(),
          selfIssuerAlert: false,
        }
        entry[a.classe] += c.valorCents / 100
        if (c.conta) entry.accounts.add(c.conta)
        if (
          a.classe === 'Renda Fixa' &&
          emissorNorm &&
          (emissorNorm.includes(normalizeKey(c.corretora)) ||
            normalizeKey(c.instituicao).includes(emissorNorm))
        ) {
          entry.selfIssuerAlert = true
        }
        brokerMap.set(c.corretora, entry)
      }
    }

    return Array.from(brokerMap.values()).map((x) => ({
      ...x,
      accountCount: Math.max(1, x.accounts.size),
    }))
  }, [assets])

  // Donut Governança por tipo (ON / PN / UNIT)
  const voteData = useMemo(() => {
    const map = new Map<string, number>()
    for (const a of assets) {
      if (a.classe !== 'Ações') continue
      const kind = detectShareVoteType(a)
      map.set(kind, (map.get(kind) ?? 0) + a.valorAtualCents)
    }
    return Array.from(map.entries())
      .map(([name, cents]) => ({ name, value: cents / 100, cents }))
      .sort((a, b) => b.cents - a.cents)
  }, [assets])

  if (assets.length === 0) {
    return (
      <EmptyState
        title="Sem posições no escopo filtrado"
        description="Importe uma planilha de posição ou limpe os filtros globais para analisar Risco & Concentração."
      />
    )
  }

  return (
    <>
      <section className="kpi-grid">
        <KpiCard
          title="HHI (Concentração)"
          explanation={`Soma dos quadrados das participações; menor é melhor. Nº efetivo: ${formatDecimalLocale(effectiveN, 1, language)}.`}
          value={formatDecimalLocale(metrics.hhi, 4, language)}
          accent={metrics.hhi > 0.25 ? 'c5' : metrics.hhi > 0.15 ? 'c2' : 'c1'}
        />
        <KpiCard
          title="Emissores distintos"
          explanation="Quantidade de empresas/emissores únicos na carteira filtrada."
          value={String(metrics.emissoresDistintos)}
          accent="c3"
        />
        <KpiCard
          title="Capital com voto"
          explanation="(ON + UNIT × 1/3) ÷ total de Ações."
          value={
            metrics.capitalComVotoPct !== null
              ? formatPercent(metrics.capitalComVotoPct, 'default', language)
              : '—'
          }
          accent="c1"
        />
        <KpiCard
          title="Cobertura FGC"
          explanation="Soma de min(exposição por emissor RF, R$ 250.000)."
          value={formatCentsBRL(metrics.fgcCobertoCents, language)}
          accent={metrics.fgcDescobertoCents > 0 ? 'c5' : 'c1'}
        />
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 16 }}>
        <Card
          title="Concentração por emissor / empresa"
          explanation="Agrupado pelo campo Empresa do DE PARA 01 (Tesouro classificado como risco soberano)."
        >
          <div style={{ width: '100%', height: Math.max(260, issuerBars.length * 28) }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={issuerBars} layout="vertical" margin={{ left: 10, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line-1)" />
                <XAxis
                  type="number"
                  tickFormatter={(v: number) => `${v}%`}
                  stroke="var(--text-3)"
                  fontSize={12}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={130}
                  stroke="var(--text-2)"
                  fontSize={11.5}
                />
                <Tooltip
                  formatter={(v) => [formatPercent(Number(v), 'default', language), 'Participação']}
                  contentStyle={{
                    background: 'var(--surface-1)',
                    border: '1px solid var(--line-2)',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="pct" radius={[0, 4, 4, 0]}>
                  {issuerBars.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={entry.pct > 25 ? 'var(--c5)' : 'var(--c1)'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card
          title="Governança por tipo (ON / PN / UNIT)"
          explanation="Distribuição do patrimônio em Ações entre ordinárias, preferenciais e units (sem segmentos oficiais da B3)."
        >
          {voteData.length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--text-2)' }}>
              Nenhuma ação no escopo filtrado.
            </p>
          ) : (
            <div style={{ width: '100%', height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={voteData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={64}
                    outerRadius={98}
                    paddingAngle={3}
                  >
                    {voteData.map((entry, idx) => (
                      <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v) => formatCentsBRL(Math.round(Number(v) * 100), language)}
                    contentStyle={{
                      background: 'var(--surface-1)',
                      border: '1px solid var(--line-2)',
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      <Card
        title="Gauges FGC por emissor (Renda Fixa)"
        explanation="Limite de garantia de R$ 250.000 por emissor/CPF. Eventual parcela descoberta é destacada em coral."
      >
        {fgcIssuers.length === 0 ? (
          <p style={{ fontSize: 13, color: 'var(--text-2)' }}>
            Nenhum título de Renda Fixa elegível ao FGC no escopo filtrado.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {fgcIssuers.map((item) => {
              const hasUncovered = item.uncoveredCents > 0
              return (
                <div key={item.issuer} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                    <span style={{ fontWeight: 600 }}>{item.issuer}</span>
                    <span className="mono">
                      {formatCentsBRL(item.totalCents, language)} / R$ 250.000,00 (
                      {formatPercent(item.capUsagePct, 'default', language)})
                    </span>
                  </div>
                  <div
                    style={{
                      height: 12,
                      borderRadius: 999,
                      background: 'var(--surface-3)',
                      overflow: 'hidden',
                      display: 'flex',
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.min(100, item.capUsagePct)}%`,
                        background: hasUncovered ? 'var(--c5)' : 'var(--c1)',
                      }}
                    />
                  </div>
                  {hasUncovered ? (
                    <span style={{ fontSize: 12, color: 'var(--c5)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <ShieldAlert size={13} aria-hidden="true" />
                      Parcela descoberta pelo FGC: {formatCentsBRL(item.uncoveredCents, language)}
                    </span>
                  ) : (
                    <span style={{ fontSize: 12, color: 'var(--c1)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <CheckCircle2 size={13} aria-hidden="true" />
                      100% coberto dentro do teto de R$ 250 mil
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </Card>

      <Card
        title="Matriz Custódia × Classe"
        explanation="Distribuição empilhada por corretora consolidada (DE PARA 02), número de contas e alerta quando emissor = custodiante."
      >
        <div style={{ width: '100%', height: 270, marginBottom: 12 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={custodyMatrix}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--line-1)" />
              <XAxis dataKey="corretora" stroke="var(--text-3)" fontSize={12} />
              <YAxis
                stroke="var(--text-3)"
                fontSize={12}
                tickFormatter={(v: number) => `R$ ${(v / 1000).toFixed(0)}k`}
              />
              <Tooltip
                formatter={(v) => formatCentsBRL(Math.round(Number(v) * 100), language)}
                contentStyle={{
                  background: 'var(--surface-1)',
                  border: '1px solid var(--line-2)',
                  borderRadius: 8,
                  fontSize: 12,
                }}
              />
              <Legend />
              <Bar dataKey="Ações" stackId="a" fill="var(--c1)" />
              <Bar dataKey="FIIs" stackId="a" fill="var(--c4)" />
              <Bar dataKey="Renda Fixa" stackId="a" fill="var(--c3)" />
              <Bar dataKey="Tesouro" stackId="a" fill="var(--c2)" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {custodyMatrix.map((b) => (
            <div
              key={b.corretora}
              className="badge badge-neutral"
              style={{ height: 'auto', padding: '5px 10px', gap: 6 }}
            >
              <TrendingUp size={12} aria-hidden="true" />
              <strong>{b.corretora}</strong>
              <span>({b.accountCount} conta{b.accountCount > 1 ? 's' : ''})</span>
              {b.selfIssuerAlert ? (
                <span className="badge badge-warning">Emissor = Custodiante</span>
              ) : null}
            </div>
          ))}
        </div>
      </Card>

      <MethodologyNote content="HHI e FGC: o índice HHI varia de 0 a 1 (quanto menor, mais diversificada a carteira). O FGC considera o limite de R$ 250.000 por instituição emissora (sem rating de crédito externo)." />
    </>
  )
}
