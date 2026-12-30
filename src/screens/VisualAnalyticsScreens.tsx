import { AlertTriangle, CheckCircle2, GripVertical, Upload } from 'lucide-react'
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
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useAuthStore } from '../data/authStore'
import { usePortfolioStore } from '../data/portfolioStore'
import { usePreferencesStore } from '../data/stores'
import type { AssetClassCanonical } from '../engine/portfolioEngine'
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

const CHART_COLORS = [
  'var(--c1)',
  'var(--c4)',
  'var(--c3)',
  'var(--c2)',
  'var(--c8)',
  'var(--c7)',
  'var(--c6)',
  'var(--c5)',
]

/* ---------- 1. Visão Geral (§2 Módulo 09) ---------- */

export function VisaoGeralScreen() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const language = usePreferencesStore((s) => s.language)

  const computed = usePortfolioStore((s) => s.computed)
  const watchlist = usePortfolioStore((s) => s.watchlist)
  const reorderWatchlist = usePortfolioStore((s) => s.reorderWatchlist)
  const openAssetDrawer = usePortfolioStore((s) => s.openAssetDrawer)
  const [draggedTicker, setDraggedTicker] = useState<string | null>(null)

  const m = computed.metrics

  const classDistribution = useMemo(() => {
    const map = new Map<AssetClassCanonical, number>()
    for (const a of computed.assets) {
      map.set(a.classe, (map.get(a.classe) ?? 0) + a.valorAtualCents)
    }
    return Array.from(map.entries()).map(([name, cents]) => ({
      name,
      value: Number((cents / 100).toFixed(2)),
    }))
  }, [computed.assets])

  const top6 = useMemo(
    () =>
      computed.assets.slice(0, 6).map((a) => ({
        name: a.ticker,
        value: Number((a.valorAtualCents / 100).toFixed(2)),
      })),
    [computed.assets],
  )

  const evolutionData = useMemo(
    () =>
      computed.evolution.map((e) => ({
        label: formatDateLocale(e.dateIso, language),
        Patrimonio: Number((e.patrimonioCents / 100).toFixed(2)),
        Custo: Number((e.custoAcumuladoCents / 100).toFixed(2)),
        Aporte: Number((e.aporteAcumuladoCents / 100).toFixed(2)),
      })),
    [computed.evolution, language],
  )

  const favoriteAssets = useMemo(() => {
    const byTicker = new Map(computed.assets.map((a) => [a.ticker, a]))
    const ordered = watchlist
      .map((tk) => byTicker.get(tk))
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
    return ordered.length > 0 ? ordered : computed.assets.slice(0, 4)
  }, [computed.assets, watchlist])

  if (!m.hasPositions && computed.transactions.length === 0) {
    return (
      <>
        <EmptyState
          title={t('cards.noDataTitle')}
          description={t('cards.noDataDescription')}
          action={
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigate('/configuracoes/dados/arquivos')}
            >
              <Upload size={15} aria-hidden="true" />
              {t('buttons.goToUpload')}
            </button>
          }
        />
        <MethodologyNote content={t('notes.visaoGeral')} />
      </>
    )
  }

  return (
    <>
      {/* 5 KPIs */}
      <section className="kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
        <article className="kpi-card">
          <div className="card-title-group">
            <h3 className="card-title" style={{ fontSize: 13 }}>{t('kpi.patrimonio.title')}</h3>
            <p className="card-subtitle">{t('kpi.patrimonio.explain')}</p>
          </div>
          <div className="kpi-value accent-c1">{formatCentsBRL(m.patrimonioCents, language)}</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className="badge badge-primary">RV {formatPercent(m.rvPct, 'chip', language)}</span>
            <span className="badge badge-info">RF {formatPercent(m.rfPct, 'chip', language)}</span>
          </div>
        </article>

        <KpiCard
          title={t('kpi.custoAquisicao.title')}
          explanation={t('kpi.custoAquisicao.explain')}
          value={formatCentsBRL(m.custoAquisicaoCents, language)}
        />
        <KpiCard
          title={t('kpi.aporteLiquido.title')}
          explanation={t('kpi.aporteLiquido.explain')}
          value={formatCentsBRL(m.aporteLiquidoCents, language)}
          accent="c3"
        />

        <article className="kpi-card">
          <div className="card-title-group">
            <h3 className="card-title" style={{ fontSize: 13 }}>{t('kpi.lucroComRendimentos.title')}</h3>
            <p className="card-subtitle">{t('kpi.lucroComRendimentos.explain')}</p>
          </div>
          <div className={`kpi-value ${m.lucroComRendimentosCents >= 0 ? 'accent-c1' : 'accent-c5'}`}>
            {formatCentsBRL(m.lucroComRendimentosCents, language)}
          </div>
          {m.lucroComRendimentosPct !== null ? (
            <span className="badge badge-neutral">
              {formatPercent(m.lucroComRendimentosPct, 'default', language)} s/ aporte
            </span>
          ) : null}
        </article>

        <KpiCard
          title="Renda 12m"
          explanation="Proventos recebidos nos últimos 12 meses."
          value={formatCentsBRL(m.renda12mCents, language)}
          accent="c1"
        />
      </section>

      {/* Evolução + Distribuição por classe */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
        <Card
          title="Evolução patrimonial"
          explanation="Patrimônio × Custo de Aquisição × Aporte Líquido ao longo dos snapshots."
          headerAction={
            m.dietzPct !== null ? (
              <span className="badge badge-primary">
                Dietz {formatPercent(m.dietzPct, 'default', language)}
              </span>
            ) : null
          }
        >
          {evolutionData.length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--text-2)' }}>Sem snapshots no período filtrado.</p>
          ) : (
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <LineChart data={evolutionData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--line-1)" />
                  <XAxis dataKey="label" stroke="var(--text-2)" fontSize={11} />
                  <YAxis stroke="var(--text-2)" fontSize={11} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="Patrimonio" name="Patrimônio" stroke="var(--c1)" strokeWidth={2} />
                  <Line type="monotone" dataKey="Custo" name="Custo" stroke="var(--c3)" strokeWidth={2} />
                  <Line type="monotone" dataKey="Aporte" name="Aporte Líquido" stroke="var(--c2)" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card
          title="Distribuição por classe"
          explanation="Participação de Ações, FIIs, Renda Fixa e Tesouro no patrimônio filtrado."
        >
          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={classDistribution} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85}>
                  {classDistribution.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Maiores posições + Favoritos (drag-reorder) + Alertas */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 16 }}>
        <Card
          title="Maiores posições (Top 6)"
          explanation="Ativos com maior valor atual na carteira filtrada."
        >
          <div style={{ width: '100%', height: 220 }}>
            <ResponsiveContainer>
              <BarChart data={top6} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line-1)" />
                <XAxis type="number" stroke="var(--text-2)" fontSize={11} />
                <YAxis type="category" dataKey="name" stroke="var(--text-2)" fontSize={11} width={80} />
                <Tooltip />
                <Bar dataKey="value" name="Valor (R$)" fill="var(--c1)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card
          title="Favoritos"
          explanation="Arraste para reordenar; clique em um ativo para abrir o drawer."
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {favoriteAssets.map((a) => (
              <div
                key={a.key}
                draggable
                onDragStart={() => setDraggedTicker(a.ticker)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (!draggedTicker || draggedTicker === a.ticker || !user?.id) return
                  const base = favoriteAssets.map((x) => x.ticker)
                  const fromIdx = base.indexOf(draggedTicker)
                  const toIdx = base.indexOf(a.ticker)
                  if (fromIdx === -1 || toIdx === -1) return
                  const next = [...base]
                  const [moved] = next.splice(fromIdx, 1)
                  next.splice(toIdx, 0, moved)
                  void reorderWatchlist(user.id, next)
                  setDraggedTicker(null)
                }}
                onClick={() => openAssetDrawer(a.key)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 10px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-1)',
                  border: '1px solid var(--line-1)',
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <GripVertical size={14} style={{ color: 'var(--text-3)' }} />
                  <strong className="mono">{a.ticker}</strong>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="mono" style={{ fontSize: 12 }}>
                    {formatCentsBRL(a.valorAtualCents, language)}
                  </span>
                  <span
                    className={`badge ${
                      (a.latentePct ?? 0) >= 0 ? 'badge-primary' : 'badge-danger'
                    }`}
                  >
                    {a.latentePct !== null ? formatPercent(a.latentePct, 'chip', language) : '—'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card
          title={`Alertas (${computed.alerts.length})`}
          explanation="Sinais filtrados com navegação direta para a tela correspondente."
        >
          {computed.alerts.length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--text-2)' }}>Nenhum alerta ativo no escopo atual.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {computed.alerts.map((al) => (
                <button
                  key={al.id}
                  type="button"
                  onClick={() => navigate(al.targetPath)}
                  style={{
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: `1px solid ${al.severity === 'warning' ? 'var(--c2)' : 'var(--line-2)'}`,
                    background: al.severity === 'warning' ? 'var(--c2-bg)' : 'var(--bg-1)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 13 }}>
                    <AlertTriangle size={14} style={{ color: al.severity === 'warning' ? 'var(--c2)' : 'var(--c3)' }} />
                    <span>{al.title}</span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 3 }}>{al.detail}</div>
                </button>
              ))}
            </div>
          )}
        </Card>
      </div>

      <MethodologyNote content={t('notes.visaoGeral')} />
    </>
  )
}

/* ---------- 2. Alocações (§3 Módulo 09) ---------- */

export function AlocacoesScreen() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const language = usePreferencesStore((s) => s.language)

  const computed = usePortfolioStore((s) => s.computed)
  const assumptions = usePortfolioStore((s) => s.assumptions)
  const updateAssumptions = usePortfolioStore((s) => s.updateAssumptions)

  const totalCents = computed.metrics.patrimonioCents

  const targetsTable = useMemo(() => {
    const classes: {
      classe: AssetClassCanonical
      targetKey: 'targetAcoesPct' | 'targetFiisPct' | 'targetRfPct' | 'targetTesouroPct'
      targetPct: number
    }[] = [
      { classe: 'Ações', targetKey: 'targetAcoesPct', targetPct: assumptions.targetAcoesPct },
      { classe: 'FIIs', targetKey: 'targetFiisPct', targetPct: assumptions.targetFiisPct },
      { classe: 'Renda Fixa', targetKey: 'targetRfPct', targetPct: assumptions.targetRfPct },
      { classe: 'Tesouro', targetKey: 'targetTesouroPct', targetPct: assumptions.targetTesouroPct },
    ]
    return classes.map((row) => {
      const valueCents = computed.assets
        .filter((a) => a.classe === row.classe)
        .reduce((acc, a) => acc + a.valorAtualCents, 0)
      const actualPct = totalCents > 0 ? (valueCents / totalCents) * 100 : 0
      const diffPp = actualPct - row.targetPct
      const targetCents = Math.round((totalCents * row.targetPct) / 100)
      const moveCents = targetCents - valueCents
      const status =
        Math.abs(diffPp) <= assumptions.bandaToleranciaPct
          ? 'OK'
          : diffPp > 0
            ? 'Acima'
            : 'Abaixo'
      return { ...row, valueCents, actualPct, diffPp, moveCents, status }
    })
  }, [computed.assets, assumptions, totalCents])

  const bySector = useMemo(() => {
    const map = new Map<string, number>()
    for (const a of computed.assets) {
      const k = a.setor || 'N/I'
      map.set(k, (map.get(k) ?? 0) + a.valorAtualCents)
    }
    return Array.from(map.entries())
      .map(([name, cents]) => ({ name, value: Number((cents / 100).toFixed(2)) }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8)
  }, [computed.assets])

  const byBroker = useMemo(() => {
    const map = new Map<string, number>()
    for (const a of computed.assets) {
      for (const c of a.custody) {
        map.set(c.corretora, (map.get(c.corretora) ?? 0) + c.valorCents)
      }
    }
    return Array.from(map.entries()).map(([name, cents]) => ({
      name,
      value: Number((cents / 100).toFixed(2)),
    }))
  }, [computed.assets])

  const byIndexer = useMemo(() => {
    const map = new Map<string, number>()
    for (const a of computed.assets) {
      const k = a.indexador ?? 'Renda Variável'
      map.set(k, (map.get(k) ?? 0) + a.valorAtualCents)
    }
    return Array.from(map.entries())
      .map(([name, cents]) => ({ name, value: Number((cents / 100).toFixed(2)) }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8)
  }, [computed.assets])

  return (
    <>
      <Card
        title="Alvos e desvio por classe"
        explanation="Defina a meta (%) por classe e a banda de tolerância (pp) para calcular o valor a movimentar."
        headerAction={
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
              <span>Banda (±pp):</span>
              <input
                type="number"
                className="input input-sm mono"
                style={{ width: 68 }}
                value={assumptions.bandaToleranciaPct}
                onChange={(e) => {
                  if (user?.id) void updateAssumptions({ bandaToleranciaPct: Number(e.target.value) || 0 }, user.id)
                }}
              />
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={assumptions.lookThroughFof}
                onChange={(e) => {
                  if (user?.id) void updateAssumptions({ lookThroughFof: e.target.checked }, user.id)
                }}
              />
              <span>Look-through de FoF</span>
              <span className="badge badge-warning">estimativa</span>
            </label>
          </div>
        }
      >
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Classe</th>
                <th>Valor atual</th>
                <th>% Atual</th>
                <th>% Alvo</th>
                <th>Desvio (pp)</th>
                <th>Status</th>
                <th>Valor a movimentar</th>
              </tr>
            </thead>
            <tbody>
              {targetsTable.map((row) => (
                <tr key={row.classe}>
                  <td><strong>{row.classe}</strong></td>
                  <td className="mono">{formatCentsBRL(row.valueCents, language)}</td>
                  <td className="mono">{formatPercent(row.actualPct, 'default', language)}</td>
                  <td>
                    <input
                      type="number"
                      className="input input-sm mono"
                      style={{ width: 76 }}
                      value={row.targetPct}
                      onChange={(e) => {
                        if (user?.id) {
                          void updateAssumptions(
                            { [row.targetKey]: Number(e.target.value) || 0 },
                            user.id,
                          )
                        }
                      }}
                    />
                  </td>
                  <td className="mono">{formatDecimalLocale(row.diffPp, 2, language)} pp</td>
                  <td>
                    <span
                      className={`badge ${
                        row.status === 'OK'
                          ? 'badge-primary'
                          : row.status === 'Acima'
                            ? 'badge-warning'
                            : 'badge-info'
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                  <td className="mono">{formatCentsBRL(row.moveCents, language)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
        <Card title="Alocação por Setor" explanation="Top setores na carteira filtrada segundo o DE PARA 01.">
          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer>
              <BarChart data={bySector} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line-1)" />
                <XAxis type="number" stroke="var(--text-2)" fontSize={11} />
                <YAxis type="category" dataKey="name" stroke="var(--text-2)" fontSize={11} width={110} />
                <Tooltip />
                <Bar dataKey="value" fill="var(--c4)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Alocação por Corretora" explanation="Distribuição de custódia segundo o DE PARA 02.">
          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer>
              <BarChart data={byBroker}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line-1)" />
                <XAxis dataKey="name" stroke="var(--text-2)" fontSize={11} />
                <YAxis stroke="var(--text-2)" fontSize={11} />
                <Tooltip />
                <Bar dataKey="value" fill="var(--c3)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Alocação por Indexador" explanation="Composição por indexador (CDI, SELIC, IPCA, Prefixado e RV).">
          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={byIndexer} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80}>
                  {byIndexer.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <MethodologyNote
        content={`${t('notes.alocacoes')} Fórmulas: Desvio (pp) = %Atual − %Alvo · Status OK quando |Desvio| ≤ Banda · Valor a movimentar = (Patrimônio × %Alvo) − Valor atual.`}
      />
    </>
  )
}

/* ---------- 3. Liquidez (§4 Módulo 09) ---------- */

export function LiquidezScreen() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const language = usePreferencesStore((s) => s.language)

  const computed = usePortfolioStore((s) => s.computed)
  const updateAssetPref = usePortfolioStore((s) => s.updateAssetPref)
  const m = computed.metrics

  const cdbAssets = computed.assets.filter((a) => a.classe === 'Renda Fixa')
  const bucketData = [
    { name: 'Imediata (D+2)', value: Number((m.valorImediatoCents / 100).toFixed(2)) },
    { name: 'Preso no vencimento', value: Number((m.presoVencimentoCents / 100).toFixed(2)) },
    { name: 'Bloqueado', value: Number((m.bloqueadoCents / 100).toFixed(2)) },
  ].filter((b) => b.value > 0)

  return (
    <>
      <section className="kpi-grid">
        <KpiCard
          title={t('kpi.liquidezImediata.title')}
          explanation={t('kpi.liquidezImediata.explain')}
          value={formatPercent(m.liquidezImediataPct, 'default', language)}
          accent="c3"
        />
        <KpiCard
          title={t('kpi.valorImediato.title')}
          explanation={t('kpi.valorImediato.explain')}
          value={formatCentsBRL(m.valorImediatoCents, language)}
          accent="c1"
        />
        <KpiCard
          title={t('kpi.presoVencimento.title')}
          explanation={t('kpi.presoVencimento.explain')}
          value={formatCentsBRL(m.presoVencimentoCents, language)}
          accent="c2"
        />
        <KpiCard
          title={t('kpi.bloqueado.title')}
          explanation={t('kpi.bloqueado.explain')}
          value={formatCentsBRL(m.bloqueadoCents, language)}
        />
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
        <Card title="Buckets de liquidez" explanation="Distribuição entre resgate imediato (D+2), vencimento e bloqueado.">
          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={bucketData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85}>
                  {bucketData.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card
          title="CDBs / Renda Fixa — Liquidez diária"
          explanation="Preferência salva em tb_preferencias_ativo (sobrevive a novas cargas de posição)."
        >
          {cdbAssets.length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--text-2)' }}>Nenhum título de Renda Fixa no filtro atual.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Título</th>
                    <th>Vencimento</th>
                    <th>Valor</th>
                    <th>Liquidez diária</th>
                  </tr>
                </thead>
                <tbody>
                  {cdbAssets.map((rf) => (
                    <tr key={rf.key}>
                      <td className="mono" style={{ fontWeight: 600 }}>{rf.ticker}</td>
                      <td className="mono">{rf.vencimento ? formatDateLocale(rf.vencimento, language) : '—'}</td>
                      <td className="mono">{formatCentsBRL(rf.valorAtualCents, language)}</td>
                      <td>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={rf.liquidezDiaria}
                            onChange={(e) => {
                              if (user?.id) {
                                void updateAssetPref(user.id, rf.ticker, {
                                  liquidezDiaria: e.target.checked,
                                })
                              }
                            }}
                          />
                          <span style={{ fontSize: 12 }}>
                            {rf.liquidezDiaria ? 'Diária (D+2)' : 'No vencimento'}
                          </span>
                        </label>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <MethodologyNote content={t('notes.liquidez')} />
    </>
  )
}

/* ---------- 4. Ativos Agregados (§5 Módulo 09) ---------- */

export function AtivosAgregadosScreen() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const language = usePreferencesStore((s) => s.language)

  const computed = usePortfolioStore((s) => s.computed)
  const visoesSalvas = usePortfolioStore((s) => s.visoesSalvas)
  const applySavedView = usePortfolioStore((s) => s.applySavedView)
  const openAssetDrawer = usePortfolioStore((s) => s.openAssetDrawer)

  const [sortBy, setSortBy] = useState<'valor' | 'peso' | 'ticker'>('valor')

  const sorted = useMemo(() => {
    const arr = [...computed.assets]
    if (sortBy === 'ticker') arr.sort((a, b) => a.ticker.localeCompare(b.ticker))
    else if (sortBy === 'peso') arr.sort((a, b) => b.pesoPct - a.pesoPct)
    else arr.sort((a, b) => b.valorAtualCents - a.valorAtualCents)
    return arr
  }, [computed.assets, sortBy])

  return (
    <>
      <Card
        title={`Ativos Agregados (${sorted.length})`}
        explanation="Mesmo ticker em várias corretoras consolidado em 1 linha. Clique em uma linha para abrir o drawer."
        headerAction={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            {visoesSalvas.map((v) => (
              <button
                key={v.col_id}
                type="button"
                className="chip"
                onClick={() => applySavedView(v, user?.id)}
              >
                {v.col_nome}
              </button>
            ))}
            <select
              className="select select-sm"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'valor' | 'peso' | 'ticker')}
            >
              <option value="valor">Ordenar: Valor</option>
              <option value="peso">Ordenar: Peso %</option>
              <option value="ticker">Ordenar: Ticker</option>
            </select>
          </div>
        }
      >
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Ticker / Nome</th>
                <th>Classe</th>
                <th>Setor</th>
                <th>Corretoras</th>
                <th>Qtd</th>
                <th>PM</th>
                <th>Preço</th>
                <th>Valor</th>
                <th>Δ% latente</th>
                <th>Peso %</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((a) => {
                const qtyKind =
                  a.classe === 'Tesouro' ? 'tesouro' : a.classe === 'Renda Fixa' ? 'cdb' : 'acao'
                return (
                  <tr
                    key={a.key}
                    style={{ cursor: 'pointer' }}
                    onClick={() => openAssetDrawer(a.key)}
                  >
                    <td>
                      <div className="mono" style={{ fontWeight: 600 }}>{a.ticker}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-2)' }}>{a.nome}</div>
                    </td>
                    <td>{a.classe}</td>
                    <td>
                      {a.isClassified ? (
                        a.setor
                      ) : (
                        <span className="badge badge-warning">Não classificado</span>
                      )}
                    </td>
                    <td>{a.brokers.join(', ')}</td>
                    <td className="mono">{formatQuantity(a.quantidade, qtyKind, language)}</td>
                    <td className="mono">{a.pm > 0 ? formatUnitPrice(a.pm, 'default', language) : '—'}</td>
                    <td className="mono">
                      {formatUnitPrice(a.precoAtual, a.classe === 'Renda Fixa' ? 'cdb' : 'default', language)}
                    </td>
                    <td className="mono" style={{ fontWeight: 600 }}>
                      {formatCentsBRL(a.valorAtualCents, language)}
                    </td>
                    <td className="mono">
                      {a.latentePct !== null ? formatPercent(a.latentePct, 'default', language) : '—'}
                    </td>
                    <td className="mono">{formatPercent(a.pesoPct, 'default', language)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div style={{ marginTop: 12, fontSize: 12, color: 'var(--text-2)' }}>
          Total filtrado:{' '}
          <strong className="mono">{formatCentsBRL(computed.metrics.patrimonioCents, language)}</strong>
        </div>
      </Card>

      <MethodologyNote content={t('notes.ativosAgregados')} />
    </>
  )
}

/* ---------- 5. Aportes & Lucro (§6 Módulo 09) ---------- */

export function AportesLucroScreen() {
  const { t } = useTranslation()
  const language = usePreferencesStore((s) => s.language)
  const computed = usePortfolioStore((s) => s.computed)
  const m = computed.metrics

  const monthlyChart = computed.monthlyFlows.map((f) => ({
    month: f.month,
    Compras: Number((f.comprasCents / 100).toFixed(2)),
    Rendimentos: Number((f.rendimentosCents / 100).toFixed(2)),
  }))

  return (
    <>
      <section className="kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
        <KpiCard
          title={t('kpi.custoAquisicao.title')}
          explanation={t('kpi.custoAquisicao.explain')}
          value={formatCentsBRL(m.custoAquisicaoCents, language)}
        />
        <KpiCard
          title="Rendimentos recebidos"
          explanation="Soma dos proventos derivados das transações filtradas."
          value={formatCentsBRL(m.rendimentosCents, language)}
          accent="c1"
        />
        <KpiCard
          title={t('kpi.aporteLiquido.title')}
          explanation={t('kpi.aporteLiquido.explain')}
          value={formatCentsBRL(m.aporteLiquidoCents, language)}
          accent="c3"
        />
        <KpiCard
          title={t('kpi.lucroSemRendimentos.title')}
          explanation={t('kpi.lucroSemRendimentos.explain')}
          value={formatCentsBRL(m.lucroSemRendimentosCents, language)}
        />
        <KpiCard
          title={t('kpi.lucroComRendimentos.title')}
          explanation={t('kpi.lucroComRendimentos.explain')}
          value={formatCentsBRL(m.lucroComRendimentosCents, language)}
          accent={m.lucroComRendimentosCents >= 0 ? 'c1' : 'c5'}
        />
      </section>

      {/* Card Identidade */}
      <div
        className="card"
        style={{
          padding: 14,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
          borderColor: m.identityOk ? 'var(--c1)' : 'var(--c2)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <CheckCircle2 size={18} style={{ color: m.identityOk ? 'var(--c1)' : 'var(--c2)' }} />
          <span>
            <strong>Identidade do Lucro:</strong>{' '}
            <span className="mono">
              Lucro com rendimentos = Patrimônio − Aporte Líquido
            </span>
          </span>
        </div>
        <span className={`badge ${m.identityOk ? 'badge-primary' : 'badge-warning'}`}>
          {m.identityOk ? '✓ Verificada' : '⚠ Divergência'}
        </span>
      </div>

      <Card
        title="Compras e Rendimentos mensais"
        explanation="Fluxo mensal de compras (excluindo transferências) e proventos recebidos."
      >
        <div style={{ width: '100%', height: 260 }}>
          <ResponsiveContainer>
            <BarChart data={monthlyChart}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--line-1)" />
              <XAxis dataKey="month" stroke="var(--text-2)" fontSize={11} />
              <YAxis stroke="var(--text-2)" fontSize={11} />
              <Tooltip />
              <Legend />
              <Bar dataKey="Compras" fill="var(--c3)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Rendimentos" fill="var(--c1)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <MethodologyNote content={t('notes.aportesLucro')} />
    </>
  )
}

/* ---------- 6. Outros KPIs — SOMENTE CARDS + Barra Premissas (§7 Módulo 09) ---------- */

export function OutrosKpisScreen() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const language = usePreferencesStore((s) => s.language)

  const computed = usePortfolioStore((s) => s.computed)
  const assumptions = usePortfolioStore((s) => s.assumptions)
  const updateAssumptions = usePortfolioStore((s) => s.updateAssumptions)
  const m = computed.metrics
  const hasData = m.hasPositions || computed.transactions.length > 0

  const money = (cents: number) => (hasData ? formatCentsBRL(cents, language) : '—')
  const pct = (v: number | null) =>
    hasData && v !== null ? formatPercent(v, 'default', language) : '—'
  const dec = (v: number | null) =>
    hasData && v !== null ? formatDecimalLocale(v, 2, language) : '—'

  return (
    <>
      {/* Barra Premissas (persistida, recálculo ao vivo) */}
      <Card
        title="Premissas de simulação"
        explanation="Alterações recalculam projeções ao vivo e são salvas automaticamente nas preferências."
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
          <label className="field">
            <span className="field-label">DI (% a.a.)</span>
            <input
              type="number"
              step="0.1"
              className="input input-sm mono"
              value={assumptions.diPct}
              onChange={(e) => {
                if (user?.id) void updateAssumptions({ diPct: Number(e.target.value) || 0 }, user.id)
              }}
            />
          </label>
          <label className="field">
            <span className="field-label">Selic (% a.a.)</span>
            <input
              type="number"
              step="0.1"
              className="input input-sm mono"
              value={assumptions.selicPct}
              onChange={(e) => {
                if (user?.id) void updateAssumptions({ selicPct: Number(e.target.value) || 0 }, user.id)
              }}
            />
          </label>
          <label className="field">
            <span className="field-label">Despesas mensais (R$)</span>
            <input
              type="number"
              step="100"
              className="input input-sm mono"
              value={Math.round(assumptions.despesasMensaisCents / 100)}
              onChange={(e) => {
                if (user?.id) {
                  void updateAssumptions(
                    { despesasMensaisCents: Math.round((Number(e.target.value) || 0) * 100) },
                    user.id,
                  )
                }
              }}
            />
          </label>
          <label className="field">
            <span className="field-label">Aporte mensal (R$)</span>
            <input
              type="number"
              step="100"
              className="input input-sm mono"
              value={Math.round(assumptions.aporteMensalCents / 100)}
              onChange={(e) => {
                if (user?.id) {
                  void updateAssumptions(
                    { aporteMensalCents: Math.round((Number(e.target.value) || 0) * 100) },
                    user.id,
                  )
                }
              }}
            />
          </label>
          <label className="field">
            <span className="field-label">Horizonte (anos)</span>
            <input
              type="number"
              min="1"
              max="50"
              className="input input-sm mono"
              value={assumptions.horizonteAnos}
              onChange={(e) => {
                if (user?.id) {
                  void updateAssumptions({ horizonteAnos: Math.max(1, Number(e.target.value) || 1) }, user.id)
                }
              }}
            />
          </label>
        </div>
      </Card>

      {/* A — Resultado */}
      <h2 style={{ fontSize: 15 }}>A — Resultado</h2>
      <section className="kpi-grid">
        <KpiCard title="Resultado Realizado" explanation="Soma de (preço de venda menos PM) vezes quantidade." value={money(m.realizadoCents)} />
        <KpiCard title="Resultado Não Realizado" explanation="Quantidade vezes (preço menos PM)." value={money(m.naoRealizadoCents)} />
        <KpiCard title="Rentabilidade latente %" explanation="Resultado não realizado sobre o custo das posições." value={pct(m.latentePct)} />
        <KpiCard title="Renda 12m" explanation="Proventos recebidos nos últimos 12 meses." value={money(m.renda12mCents)} accent="c1" />
        <KpiCard title="Retorno Total" explanation="Realizado mais não realizado mais proventos." value={money(m.retornoTotalCents)} accent="c1" />
      </section>

      {/* B — Renda */}
      <h2 style={{ fontSize: 15 }}>B — Renda</h2>
      <section className="kpi-grid">
        <KpiCard title={t('kpi.rendaMensalProjetada.title')} explanation={t('kpi.rendaMensalProjetada.explain')} value={money(m.rendaMensalProjetadaCents)} accent="c1" isEstimate />
        <KpiCard title="Renda anual projetada" explanation="Doze vezes a renda mensal projetada." value={money(m.rendaAnualProjetadaCents)} isEstimate />
        <KpiCard title={t('kpi.coberturaDespesas.title')} explanation={t('kpi.coberturaDespesas.explain')} value={pct(m.coberturaDespesasPct)} accent="c3" isEstimate />
        <KpiCard title="DY médio (12m)" explanation="Proventos de 12 meses sobre o valor de mercado da renda variável." value={pct(m.dyMedioPct)} />
        <KpiCard title="YoC médio (12m)" explanation="Proventos de 12 meses sobre o seu custo de aquisição." value={pct(m.yocMedioPct)} />
        <KpiCard title="Renda projetada no horizonte" explanation="Estimativa de renda mensal ao fim do horizonte, com reinvestimento." value={money(m.rendaHorizonteMensalCents)} accent="c1" isEstimate />
      </section>

      {/* C — Prazos */}
      <h2 style={{ fontSize: 15 }}>C — Prazos</h2>
      <section className="kpi-grid">
        <KpiCard title={t('kpi.duration.title')} explanation={t('kpi.duration.explain')} value={dec(m.durationAnos)} />
        <KpiCard title="Total da escada" explanation="Valor total com vencimento previsto." value={money(m.escadaTotalCents)} />
        <KpiCard title="Vencimentos em ≤12 meses" explanation="Valor que vence nos próximos 12 meses." value={money(m.vencimentos12mCents)} />
        <KpiCard title="Nº de gaps" explanation="Anos sem vencimento na escada." value={hasData ? String(m.gapsCount) : '—'} />
        <KpiCard title="Fluxo projetado no vencimento" explanation="Estimativa do total a receber nos vencimentos, com premissas de juros." value={money(m.fluxoProjetadoVencimentoCents)} isEstimate />
      </section>

      {/* D — Risco */}
      <h2 style={{ fontSize: 15 }}>D — Risco</h2>
      <section className="kpi-grid">
        <KpiCard title={t('kpi.hhi.title')} explanation={t('kpi.hhi.explain')} value={dec(hasData ? m.hhi : null)} accent="c2" />
        <KpiCard title="Emissores distintos" explanation="Empresas, fundos, bancos e Tesouro." value={hasData ? String(m.emissoresDistintos) : '—'} />
        <KpiCard title="Maior concentração %" explanation="Percentual do maior emissor sobre o total." value={pct(hasData ? m.maiorConcentracaoPct : null)} />
        <KpiCard title="Maior custodiante %" explanation="Percentual na corretora com maior custódia." value={pct(hasData ? m.maiorCustodiantePct : null)} />
        <KpiCard title={t('kpi.capitalComVoto.title')} explanation={t('kpi.capitalComVoto.explain')} value={pct(m.capitalComVotoPct)} />
        <KpiCard title={t('kpi.fgc.title')} explanation={t('kpi.fgc.explain')} value={money(m.fgcCobertoCents)} accent="c1" />
        <KpiCard title="Descoberto FGC" explanation="Exposição em CDBs acima do teto do FGC." value={money(m.fgcDescobertoCents)} accent={m.fgcDescobertoCents > 0 ? 'c5' : 'default'} />
      </section>

      {/* E — RF & Tesouro */}
      <h2 style={{ fontSize: 15 }}>E — RF & Tesouro</h2>
      <section className="kpi-grid">
        <KpiCard title="Valor aplicado" explanation="Total investido nos títulos do Tesouro." value={money(m.tesouroAplicadoCents)} />
        <KpiCard title="Valor bruto" explanation="Valor atual antes de IR e taxas." value={money(m.tesouroBrutoCents)} />
        <KpiCard title="Valor líquido" explanation="Valor estimado de resgate hoje, já com IR e taxas." value={money(m.tesouroLiquidoCents)} />
        <KpiCard title="Ganho bruto" explanation="Valor bruto menos o total aplicado." value={money(m.tesouroGanhoBrutoCents)} />
        <KpiCard title="Ganho líquido" explanation="Valor líquido menos o total aplicado." value={money(m.tesouroGanhoLiquidoCents)} accent="c1" />
        <KpiCard title="Alíquota implícita média" explanation="IR e taxas sobre o ganho bruto." value={pct(m.tesouroAliquotaImplicitaPct)} />
        <KpiCard title="CAGR médio" explanation="Taxa média anualizada desde a compra, ponderada pelo valor aplicado." value={pct(m.tesouroCagrMedioPct)} />
        <KpiCard title="Carry anual estimado" explanation="Estimativa de rendimento anual dos CDBs com as premissas atuais." value={money(m.carryAnualRfCents)} isEstimate />
      </section>

      <MethodologyNote content={t('notes.outrosKpis')} />
    </>
  )
}
