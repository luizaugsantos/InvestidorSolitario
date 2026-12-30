import { ArrowRight, Star, Tag, X } from 'lucide-react'
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../data/authStore'
import { usePortfolioStore } from '../data/portfolioStore'
import { usePreferencesStore, useUiStore } from '../data/stores'
import {
  formatCentsBRL,
  formatDateLocale,
  formatPercent,
  formatQuantity,
  formatUnitPrice,
} from '../engine/precision'

/**
 * Drawer do ativo (Módulo 08 §5):
 * Exibe dados filtrados, custódia por corretora, Classificar agora, Favoritar e Ver transações.
 * Fecha por X, scrim ou Esc (respeitando prioridade da pilha).
 */
export function AssetDrawer() {
  const navigate = useNavigate()
  const language = usePreferencesStore((s) => s.language)
  const helpOpen = useUiStore((s) => s.helpOpen)
  const user = useAuthStore((s) => s.user)

  const drawerAssetKey = usePortfolioStore((s) => s.drawerAssetKey)
  const closeAssetDrawer = usePortfolioStore((s) => s.closeAssetDrawer)
  const getDrawerAsset = usePortfolioStore((s) => s.getDrawerAsset)
  const watchlist = usePortfolioStore((s) => s.watchlist)
  const toggleWatchlist = usePortfolioStore((s) => s.toggleWatchlist)

  const asset = getDrawerAsset()

  useEffect(() => {
    if (!drawerAssetKey) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !helpOpen) {
        closeAssetDrawer()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [drawerAssetKey, helpOpen, closeAssetDrawer])

  if (!drawerAssetKey || !asset) return null

  const isStarred = watchlist.includes(asset.ticker)
  const qtyKind =
    asset.classe === 'Tesouro' ? 'tesouro' : asset.classe === 'Renda Fixa' ? 'cdb' : 'acao'

  return (
    <div
      className="overlay-backdrop"
      style={{ justifyContent: 'flex-end', padding: 0, zIndex: 'var(--z-drawer)' }}
      role="dialog"
      aria-modal="true"
      aria-label={asset.ticker}
      onClick={closeAssetDrawer}
    >
      <aside
        style={{
          width: '100%',
          maxWidth: 460,
          height: '100vh',
          background: 'var(--surface-1)',
          borderLeft: '1px solid var(--line-2)',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: 'var(--shadow-lg)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="overlay-header">
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h2 className="mono" style={{ fontSize: 18 }}>
                {asset.ticker}
              </h2>
              <span className="badge badge-primary">{asset.classe}</span>
              {!asset.isClassified ? (
                <span className="badge badge-warning">Não classificado</span>
              ) : null}
            </div>
            <p
              style={{
                fontSize: 12,
                color: 'var(--text-2)',
                marginTop: 4,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {asset.nome}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={closeAssetDrawer}
            aria-label="Fechar"
          >
            <X size={18} />
          </button>
        </div>

        <div className="overlay-body" style={{ flex: 1 }}>
          {/* KPIs Valor & Latente */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="card" style={{ padding: 12 }}>
              <div style={{ fontSize: 11, color: 'var(--text-2)' }}>Valor atual</div>
              <div className="mono" style={{ fontSize: 18, fontWeight: 600, marginTop: 4 }}>
                {formatCentsBRL(asset.valorAtualCents, language)}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-3)' }}>
                Peso {formatPercent(asset.pesoPct, 'default', language)}
              </div>
            </div>
            <div className="card" style={{ padding: 12 }}>
              <div style={{ fontSize: 11, color: 'var(--text-2)' }}>Latente</div>
              <div
                className="mono"
                style={{
                  fontSize: 18,
                  fontWeight: 600,
                  marginTop: 4,
                  color:
                    asset.naoRealizadoCents > 0
                      ? 'var(--c1)'
                      : asset.naoRealizadoCents < 0
                        ? 'var(--c5)'
                        : 'var(--text-1)',
                }}
              >
                {asset.latentePct !== null
                  ? formatPercent(asset.latentePct, 'default', language)
                  : '—'}
              </div>
              <div className="mono" style={{ fontSize: 11, color: 'var(--text-3)' }}>
                {formatCentsBRL(asset.naoRealizadoCents, language)}
              </div>
            </div>
          </div>

          {/* Detalhes */}
          <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {[
              ['Classificação', `${asset.tipo} · ${asset.setor} · ${asset.segmento}`],
              ['Empresa / Emissor', `${asset.empresa}`],
              ['Quantidade', formatQuantity(asset.quantidade, qtyKind, language)],
              ['Preço Médio (PM)', asset.pm > 0 ? formatUnitPrice(asset.pm, 'default', language) : '—'],
              [
                'Preço atual',
                formatUnitPrice(
                  asset.precoAtual,
                  asset.classe === 'Renda Fixa' ? 'cdb' : 'default',
                  language,
                ),
              ],
              ['Custo da posição', formatCentsBRL(asset.custoPosicaoCents, language)],
              ['Realizado', formatCentsBRL(asset.realizadoCents, language)],
              ['Proventos 12m', formatCentsBRL(asset.proventos12mCents, language)],
              [
                'Vencimento',
                asset.vencimento
                  ? `${formatDateLocale(asset.vencimento, language)} (${asset.diasAteVencimento ?? 0}d)`
                  : '—',
              ],
            ].map(([label, val]) => (
              <div
                key={label}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 12,
                  fontSize: 13,
                  borderBottom: '1px solid var(--line-1)',
                  paddingBottom: 6,
                }}
              >
                <span style={{ color: 'var(--text-2)' }}>{label}</span>
                <span className="mono" style={{ textAlign: 'right', fontWeight: 500 }}>
                  {val}
                </span>
              </div>
            ))}
          </div>

          {/* Custódia por corretora */}
          <div className="card" style={{ padding: 14 }}>
            <h3 style={{ fontSize: 13, marginBottom: 8 }}>Custódia ({asset.custody.length})</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {asset.custody.map((c, idx) => (
                <div
                  key={`${c.instituicao}-${idx}`}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 12,
                    padding: '6px 8px',
                    borderRadius: 'var(--radius-xs)',
                    background: 'var(--bg-1)',
                  }}
                >
                  <span>
                    <strong>{c.corretora}</strong>
                    {c.conta ? ` · Conta ${c.conta}` : ''}
                  </span>
                  <span className="mono">{formatCentsBRL(c.valorCents, language)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Ações */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              className={`btn btn-sm${isStarred ? ' btn-primary' : ''}`}
              onClick={() => {
                if (user?.id) void toggleWatchlist(user.id, asset.ticker)
              }}
            >
              <Star size={14} aria-hidden="true" />
              {isStarred ? 'Favoritado' : 'Favoritar'}
            </button>

            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                closeAssetDrawer()
                navigate('/configuracoes/de-para/ativos')
              }}
            >
              <Tag size={14} aria-hidden="true" />
              Classificar agora
            </button>

            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                closeAssetDrawer()
                navigate('/configuracoes/dados/transacoes')
              }}
            >
              <ArrowRight size={14} aria-hidden="true" />
              Ver transações
            </button>
          </div>
        </div>
      </aside>
    </div>
  )
}
