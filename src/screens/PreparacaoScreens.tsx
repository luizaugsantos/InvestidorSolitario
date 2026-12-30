import { AlertTriangle, Bug } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useAuthStore } from '../data/authStore'
import { usePortfolioStore } from '../data/portfolioStore'
import { usePreferencesStore } from '../data/stores'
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

      <MethodologyNote content="Ordenação canônica: data ISO → ticker alfabético → ordem do arquivo. Sem validação cruzada entre movimentação e posição (Regra de Ouro nº 5)." />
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

/* ---------- 3. Validação (§5 Módulo 07 + Resiliência) ---------- */

function CrashTrigger(): never {
  throw new Error('Intentional ErrorBoundary validation error.')
}

export function ValidacaoScreen() {
  const { t } = useTranslation()
  const language = usePreferencesStore((s) => s.language)
  const computed = usePortfolioStore((s) => s.computed)
  const [shouldCrash, setShouldCrash] = useState(false)
  const [showQueryFailure, setShowQueryFailure] = useState(false)

  if (shouldCrash) return <CrashTrigger />

  const okCount = computed.validationRows.filter((r) => r.ok).length
  const reviewCount = computed.validationRows.length - okCount

  return (
    <>
      <div className="card" style={{ padding: 12, borderColor: 'var(--c3)', background: 'var(--c3-bg)', fontSize: 13 }}>
        Validação cruzada entre movimentação e posição está desativada por regra de negócio (Regra de Ouro nº 5). Esta tela verifica apenas coerência aritmética linha a linha (tolerância de R$ 0,02).
      </div>

      <section className="kpi-grid">
        <KpiCard title="Linhas OK" explanation="Diferença ≤ R$ 0,02." value={String(okCount)} accent="c1" />
        <KpiCard title="Revisar" explanation="Diferença acima de R$ 0,02." value={String(reviewCount)} accent="c2" />
        <KpiCard title="Total verificado" explanation="Todas as linhas das 4 tabelas de posição." value={String(computed.validationRows.length)} />
      </section>

      <Card
        title="Conferência linha a linha (Qtd × Preço)"
        explanation="Compara o valor esperado (Qtd × Preço; Tesouro PU = bruto ÷ qtd) com o valor informado no arquivo."
      >
        <div className="table-wrap" style={{ maxHeight: 420, overflowY: 'auto' }}>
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
              </tr>
            </thead>
            <tbody>
              {computed.validationRows.map((r) => (
                <tr key={r.id}>
                  <td>{r.origem}</td>
                  <td className="mono" style={{ fontWeight: 600 }}>{r.ticker}</td>
                  <td className="mono">{r.quantidade}</td>
                  <td className="mono">{formatCentsBRL(r.esperadoCents, language)}</td>
                  <td className="mono">{formatCentsBRL(r.informadoCents, language)}</td>
                  <td className="mono">{formatCentsBRL(r.deltaCents, language)}</td>
                  <td>
                    <span className={`badge ${r.ok ? 'badge-primary' : 'badge-warning'}`}>
                      {r.ok ? 'OK' : 'Revisar'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title={t('cards.resilienceTitle')} explanation={t('cards.resilienceSubtitle')}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button type="button" className="btn btn-danger" onClick={() => setShouldCrash(true)}>
            <Bug size={15} aria-hidden="true" />
            {t('buttons.triggerRenderError')}
          </button>
          <button type="button" className="btn" onClick={() => setShowQueryFailure((v) => !v)}>
            <AlertTriangle size={15} aria-hidden="true" />
            {showQueryFailure ? t('buttons.clearQueryError') : t('buttons.triggerQueryError')}
          </button>
        </div>

        {showQueryFailure ? (
          <div className="error-card" style={{ marginTop: 14 }} role="alert">
            <div style={{ fontWeight: 600 }}>{t('errors.loadFail')}</div>
            <TechnicalDetails
              defaultOpen
              diagnostic={{
                queryOrContext: 'rpc:tb_posicoes_select',
                code: 'PGRST_SIMULATED_503',
                message: 'upstream request timeout on tb_posicoes',
              }}
              onRetry={() => setShowQueryFailure(false)}
            />
          </div>
        ) : null}
      </Card>
    </>
  )
}

/* ---------- 4. Série Histórica (§5 Módulo 07) ---------- */

export function SerieHistoricaScreen() {
  const language = usePreferencesStore((s) => s.language)
  const computed = usePortfolioStore((s) => s.computed)

  const chartData = computed.evolution.map((p) => ({
    label: formatDateLocale(p.dateIso, language),
    Patrimonio: Number((p.patrimonioCents / 100).toFixed(2)),
    Custo: Number((p.custoAcumuladoCents / 100).toFixed(2)),
    Aporte: Number((p.aporteAcumuladoCents / 100).toFixed(2)),
  }))

  return (
    <>
      <section className="kpi-grid">
        <KpiCard
          title="Snapshots na série"
          explanation="Total de fotos históricas registradas."
          value={String(computed.evolution.length)}
        />
        <KpiCard
          title="Retorno do período (Dietz)"
          explanation="(PT_fim − PT_ini − F) ÷ (PT_ini + F/2); requer ≥ 2 snapshots."
          value={
            computed.metrics.dietzPct !== null
              ? formatPercent(computed.metrics.dietzPct, 'default', language)
              : '—'
          }
          accent="c1"
        />
      </section>

      <Card
        title="Evolução patrimonial (3 séries)"
        explanation="Patrimônio, Custo acumulado e Aporte líquido acumulado por snapshot."
      >
        {chartData.length <= 1 ? (
          <p style={{ fontSize: 13, color: 'var(--text-2)', marginBottom: 12 }}>
            {chartData.length === 0
              ? 'Nenhum snapshot carregado ainda.'
              : 'Apenas 1 snapshot disponível. Importe novas posições ao longo do tempo para acompanhar a curva e o retorno Dietz.'}
          </p>
        ) : null}

        {chartData.length > 0 ? (
          <div style={{ width: '100%', height: 300 }}>
            <ResponsiveContainer>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line-1)" />
                <XAxis dataKey="label" stroke="var(--text-2)" fontSize={12} />
                <YAxis stroke="var(--text-2)" fontSize={12} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="Patrimonio" name="Patrimônio" stroke="var(--c1)" strokeWidth={2} />
                <Line type="monotone" dataKey="Custo" name="Custo acumulado" stroke="var(--c3)" strokeWidth={2} />
                <Line type="monotone" dataKey="Aporte" name="Aporte líquido" stroke="var(--c2)" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : null}
      </Card>
    </>
  )
}
