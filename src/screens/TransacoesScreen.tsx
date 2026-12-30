import { Plus, Trash2, X } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { useAuthStore } from '../data/authStore'
import { normalizeSupabaseError, toTechnicalDiagnostic, type DataError } from '../data/errors'
import { usePortfolioStore } from '../data/portfolioStore'
import { deleteTransacoes, upsertTransacoes } from '../data/repositories'
import { usePreferencesStore, useUiStore } from '../data/stores'
import { buildNormalizedTransactionKey, normalizeKey, sha256Hex } from '../engine/normalize'
import { formatCentsBRL, formatDateLocale, formatUnitPrice } from '../engine/precision'
import { Card } from '../ui/Card'
import { TechnicalDetails } from '../ui/TechnicalDetails'

export function TransacoesScreen() {
  const user = useAuthStore((s) => s.user)
  const language = usePreferencesStore((s) => s.language)
  const pushToast = useUiStore((s) => s.pushToast)

  const computed = usePortfolioStore((s) => s.computed)
  const deParaMovimentacoes = usePortfolioStore((s) => s.deParaMovimentacoes)
  const loadForUser = usePortfolioStore((s) => s.loadForUser)

  const [search, setSearch] = useState('')
  const [catFilter, setCatFilter] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [modalOpen, setModalOpen] = useState(false)
  const [error, setError] = useState<DataError | null>(null)

  // Form nova transação
  const [dataIso, setDataIso] = useState(() => new Date().toISOString().slice(0, 10))
  const [ticker, setTicker] = useState('')
  const [movId, setMovId] = useState('')
  const [instituicao, setInstituicao] = useState('')
  const [quantidade, setQuantidade] = useState('1')
  const [preco, setPreco] = useState('0')

  const filtered = useMemo(() => {
    return computed.allTransactionsEnriched
      .filter((tx) => {
        if (catFilter === '__pending__') return tx.isPending
        if (catFilter && tx.categoria !== catFilter) return false
        if (search.trim()) {
          const q = normalizeKey(search)
          const hay = normalizeKey(
            `${tx.resolvedTicker} ${tx.produto} ${tx.movimentacao} ${tx.corretora}`,
          )
          if (!hay.includes(q)) return false
        }
        return true
      })
      .sort((a, b) => b.data.localeCompare(a.data))
  }, [computed.allTransactionsEnriched, catFilter, search])

  const categories = useMemo(
    () =>
      Array.from(
        new Set(
          computed.allTransactionsEnriched
            .map((t) => t.categoria)
            .filter((c): c is string => Boolean(c)),
        ),
      ).sort(),
    [computed.allTransactionsEnriched],
  )

  const footerComprasCents = filtered
    .filter((t) => normalizeKey(t.categoria ?? '') === 'compra')
    .reduce((acc, t) => acc + t.valorCents, 0)
  const footerProventosCents = filtered
    .filter((t) => normalizeKey(t.categoria ?? '') === 'provento')
    .reduce((acc, t) => acc + t.valorCents, 0)

  const handleSaveNew = async (e: FormEvent) => {
    e.preventDefault()
    if (!user?.id) return
    setError(null)
    try {
      const rule = deParaMovimentacoes.find((m) => m.col_id === movId) ?? deParaMovimentacoes[0]
      const entradaSaida = rule?.col_tipo || 'Credito'
      const movName = rule?.col_movimentacao || 'Compra'
      const qtdNum = Number(quantidade.replace(',', '.')) || 0
      const precoNum = Number(preco.replace(',', '.')) || 0
      const valor = Number((qtdNum * precoNum).toFixed(2))
      const prod = ticker.trim().toUpperCase()
      const inst = instituicao.trim() || 'MANUAL'

      const chaveNorm = buildNormalizedTransactionKey({
        entradaSaida,
        data: dataIso,
        movimentacao: movName,
        produto: prod,
        instituicao: inst,
      })
      const chaveHash = await sha256Hex(chaveNorm)

      await upsertTransacoes([
        {
          col_usuario_id: user.id,
          col_entrada_saida: entradaSaida,
          col_data: dataIso,
          col_movimentacao: movName,
          col_produto: prod,
          col_instituicao: inst,
          col_codigo_negociacao: prod,
          col_ticker: prod,
          col_quantidade: qtdNum,
          col_preco: precoNum,
          col_valor: valor,
          col_chave_normalizada: chaveNorm,
          col_chave_hash: chaveHash,
          col_depara_movimentacao_id: rule?.col_id ?? null,
          col_categoria: rule?.col_categoria ?? null,
          col_afeta_caixa: rule?.col_afeta_caixa ?? null,
          col_afeta_qtde: rule?.col_afeta_qtde ?? null,
          col_afeta_pm: rule?.col_afeta_pm ?? null,
          col_afeta_ir: rule?.col_afeta_ir ?? null,
          col_pendente: !rule,
          col_arquivo_origem: 'manual',
        },
      ])

      setModalOpen(false)
      setTicker('')
      await loadForUser(user.id)
      pushToast({ message: 'Transação salva com sucesso.' })
    } catch (err) {
      setError(normalizeSupabaseError('tb_transacoes.upsert', err).data)
    }
  }

  const handleDelete = async (ids: readonly string[]) => {
    if (!user?.id || ids.length === 0) return
    setError(null)
    try {
      await deleteTransacoes(ids)
      setSelectedIds([])
      await loadForUser(user.id)
      pushToast({ message: `${ids.length} transação(ões) excluída(s).` })
    } catch (err) {
      setError(normalizeSupabaseError('tb_transacoes.delete', err).data)
    }
  }

  const allSelected = filtered.length > 0 && selectedIds.length === filtered.length

  return (
    <>
      {error ? (
        <div className="error-card" role="alert">
          <TechnicalDetails diagnostic={toTechnicalDiagnostic(error)} defaultOpen />
        </div>
      ) : null}

      <Card
        title="Transações"
        explanation="Movimentações consolidadas via upsert. Pendentes de DE PARA ficam destacadas e fora dos cálculos até mapear."
        headerAction={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {selectedIds.length > 0 ? (
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={() => void handleDelete(selectedIds)}
              >
                <Trash2 size={13} aria-hidden="true" />
                Excluir ({selectedIds.length})
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                setMovId(deParaMovimentacoes[0]?.col_id ?? '')
                setModalOpen(true)
              }}
            >
              <Plus size={14} aria-hidden="true" />
              Nova transação
            </button>
          </div>
        }
      >
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
          <input
            type="search"
            className="input input-sm"
            placeholder="Buscar ticker, produto ou corretora..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 240 }}
          />
          <select
            className="select select-sm"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
          >
            <option value="">Todas as categorias</option>
            <option value="__pending__">Somente pendentes</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={(e) =>
                      setSelectedIds(e.target.checked ? filtered.map((t) => t.id) : [])
                    }
                    aria-label="Selecionar todas"
                  />
                </th>
                <th>Data</th>
                <th>Ticker</th>
                <th>Movimentação</th>
                <th>Categoria</th>
                <th>Qtd</th>
                <th>Preço</th>
                <th>Valor</th>
                <th>Corretora</th>
                <th>Flags (C/Q/PM/IR)</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={11} style={{ textAlign: 'center', color: 'var(--text-3)' }}>
                    Nenhuma transação encontrada.
                  </td>
                </tr>
              ) : (
                filtered.slice(0, 200).map((tx) => (
                  <tr key={tx.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(tx.id)}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked ? [...prev, tx.id] : prev.filter((id) => id !== tx.id),
                          )
                        }
                      />
                    </td>
                    <td className="mono">{formatDateLocale(tx.data, language)}</td>
                    <td className="mono" style={{ fontWeight: 600 }}>
                      {tx.resolvedTicker}
                    </td>
                    <td>{tx.movimentacao}</td>
                    <td>
                      <span className={`badge ${tx.isPending ? 'badge-warning' : 'badge-neutral'}`}>
                        {tx.isPending ? 'Pendente' : tx.categoria}
                      </span>
                    </td>
                    <td className="mono">{tx.quantidade}</td>
                    <td className="mono">{formatUnitPrice(tx.preco, 'default', language)}</td>
                    <td className="mono">{formatCentsBRL(tx.valorCents, language)}</td>
                    <td>{tx.corretora}</td>
                    <td className="mono" style={{ fontSize: 11 }}>
                      {tx.afetaCaixa ?? '-'}/{tx.afetaQtde}/{tx.afetaPm ? 'S' : 'N'}/{tx.afetaIr ?? '-'}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm btn-icon"
                        onClick={() => void handleDelete([tx.id])}
                        aria-label="Excluir"
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div
          style={{
            marginTop: 12,
            display: 'flex',
            flexWrap: 'wrap',
            gap: 16,
            fontSize: 12,
            color: 'var(--text-2)',
          }}
        >
          <span>
            Registros: <strong className="mono">{filtered.length}</strong>
          </span>
          <span>
            Σ Compras: <strong className="mono">{formatCentsBRL(footerComprasCents, language)}</strong>
          </span>
          <span>
            Σ Proventos:{' '}
            <strong className="mono">{formatCentsBRL(footerProventosCents, language)}</strong>
          </span>
        </div>
      </Card>

      {modalOpen ? (
        <div className="overlay-backdrop" role="dialog" aria-modal="true" onClick={() => setModalOpen(false)}>
          <div className="overlay-panel" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="overlay-header">
              <h2 style={{ fontSize: 16 }}>Nova transação</h2>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveNew(e)} className="overlay-body">
              <label className="field">
                <span className="field-label">Data</span>
                <input type="date" className="input" value={dataIso} onChange={(e) => setDataIso(e.target.value)} required />
              </label>
              <label className="field">
                <span className="field-label">Ticker / Produto</span>
                <input type="text" className="input" value={ticker} onChange={(e) => setTicker(e.target.value)} placeholder="Ex.: ITUB4" required />
              </label>
              <label className="field">
                <span className="field-label">Tipo de movimentação (DE PARA 03)</span>
                <select className="select" value={movId} onChange={(e) => setMovId(e.target.value)}>
                  {deParaMovimentacoes.map((m) => (
                    <option key={m.col_id} value={m.col_id}>
                      {m.col_tipo} · {m.col_movimentacao} ({m.col_categoria})
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="field-label">Instituição</span>
                <input type="text" className="input" value={instituicao} onChange={(e) => setInstituicao(e.target.value)} placeholder="CLEAR CORRETORA - GRUPO XP" required />
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label className="field">
                  <span className="field-label">Quantidade</span>
                  <input type="text" className="input" value={quantidade} onChange={(e) => setQuantidade(e.target.value)} required />
                </label>
                <label className="field">
                  <span className="field-label">Preço unitário</span>
                  <input type="text" className="input" value={preco} onChange={(e) => setPreco(e.target.value)} required />
                </label>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setModalOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  )
}
