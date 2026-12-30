import { CheckCircle2, Download, Plus, RotateCcw, Trash2, Upload, X } from 'lucide-react'
import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../data/authStore'
import { normalizeSupabaseError, toTechnicalDiagnostic, type DataError } from '../data/errors'
import { usePortfolioStore } from '../data/portfolioStore'
import {
  deleteDeParaAtivos,
  deleteDeParaInstituicoes,
  deleteDeParaMovimentacoes,
  replaceAllDeParaAtivos,
  replaceAllDeParaInstituicoes,
  replaceAllDeParaMovimentacoes,
  upsertDeParaAtivos,
  upsertDeParaInstituicoes,
  upsertDeParaMovimentacoes,
} from '../data/repositories'
import {
  SEED_DEPARA_ATIVOS,
  SEED_DEPARA_INSTITUICOES,
  SEED_DEPARA_MOVIMENTACOES,
} from '../data/seeds/deParaSeeds'
import { usePreferencesStore, useUiStore } from '../data/stores'
import { normalizeKey } from '../engine/normalize'
import { formatCentsBRL } from '../engine/precision'
import { Card } from '../ui/Card'
import { EmptyState } from '../ui/EmptyState'
import { TechnicalDetails } from '../ui/TechnicalDetails'

function downloadJson(data: unknown, fileName: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  URL.revokeObjectURL(url)
}

/* ---------- 1. DE PARA 01 — Classificação dos Ativos ---------- */

export function DeParaAtivosScreen() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useUiStore((s) => s.pushToast)
  const rows = usePortfolioStore((s) => s.deParaAtivos)
  const loadForUser = usePortfolioStore((s) => s.loadForUser)

  const importRef = useRef<HTMLInputElement | null>(null)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [error, setError] = useState<DataError | null>(null)
  const [modalOpen, setModalOpen] = useState(false)

  const [produto, setProduto] = useState('')
  const [ticker, setTicker] = useState('')
  const [nomeProduto, setNomeProduto] = useState('')
  const [tipo, setTipo] = useState('Ação')
  const [setor, setSetor] = useState('')
  const [segmento, setSegmento] = useState('')
  const [empresa, setEmpresa] = useState('')

  const filtered = useMemo(() => {
    if (!search.trim()) return rows
    const q = normalizeKey(search)
    return rows.filter((r) =>
      normalizeKey(`${r.col_ticker} ${r.col_produto} ${r.col_setor ?? ''} ${r.col_empresa}`).includes(q),
    )
  }, [rows, search])

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!user?.id || !ticker.trim()) return
    setError(null)
    try {
      await upsertDeParaAtivos([
        {
          col_usuario_id: user.id,
          col_produto: produto.trim() || ticker.trim(),
          col_ticker: ticker.trim().toUpperCase(),
          col_nome_produto: nomeProduto.trim() || ticker.trim().toUpperCase(),
          col_tipo: tipo,
          col_setor: setor.trim() || null,
          col_segmento: segmento.trim() || null,
          col_empresa: empresa.trim(),
          col_origem: 'usuario',
        },
      ])
      setModalOpen(false)
      await loadForUser(user.id)
      pushToast({ message: 'Classificação salva (upsert por Ticker + Produto + Empresa).' })
    } catch (err) {
      setError(normalizeSupabaseError('tb_depara_ativos.upsert', err).data)
    }
  }

  const handleRestoreDefaults = async () => {
    if (!user?.id) return
    const previous = rows.map((r) => ({
      col_usuario_id: user.id,
      col_produto: r.col_produto,
      col_ticker: r.col_ticker,
      col_nome_produto: r.col_nome_produto,
      col_tipo: r.col_tipo,
      col_setor: r.col_setor,
      col_segmento: r.col_segmento,
      col_empresa: r.col_empresa,
      col_origem: r.col_origem,
    }))
    try {
      await replaceAllDeParaAtivos(
        user.id,
        SEED_DEPARA_ATIVOS.map((s) => ({
          col_usuario_id: user.id,
          col_produto: s.produto,
          col_ticker: s.ticker,
          col_nome_produto: s.nomeProduto,
          col_tipo: s.tipo,
          col_setor: s.setor,
          col_segmento: s.segmento,
          col_empresa: s.empresa,
          col_origem: 'seed',
        })),
      )
      await loadForUser(user.id)
      pushToast({
        message: 'Padrão de Classificação de Ativos restaurado.',
        undoLabel: 'Desfazer',
        onUndo: () => {
          void replaceAllDeParaAtivos(user.id, previous).then(() => loadForUser(user.id))
        },
      })
    } catch (err) {
      setError(normalizeSupabaseError('tb_depara_ativos.replace_all', err).data)
    }
  }

  const handleImportJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user?.id) return
    setError(null)
    try {
      const list = JSON.parse(await file.text()) as {
        produto?: string
        col_produto?: string
        ticker?: string
        col_ticker?: string
        nomeProduto?: string
        col_nome_produto?: string
        tipo?: string
        col_tipo?: string
        setor?: string
        col_setor?: string
        segmento?: string
        col_segmento?: string
        empresa?: string
        col_empresa?: string
      }[]
      const mapped = list
        .filter((x) => (x.ticker || x.col_ticker) && (x.produto || x.col_produto))
        .map((x) => ({
          col_usuario_id: user.id,
          col_produto: String(x.produto ?? x.col_produto),
          col_ticker: String(x.ticker ?? x.col_ticker),
          col_nome_produto: x.nomeProduto ?? x.col_nome_produto ?? null,
          col_tipo: x.tipo ?? x.col_tipo ?? null,
          col_setor: x.setor ?? x.col_setor ?? null,
          col_segmento: x.segmento ?? x.col_segmento ?? null,
          col_empresa: String(x.empresa ?? x.col_empresa ?? ''),
          col_origem: 'import',
        }))
      const count = await upsertDeParaAtivos(mapped)
      await loadForUser(user.id)
      pushToast({ message: `${count} ativo(s) processado(s) via upsert.` })
    } catch (err) {
      setError(normalizeSupabaseError('tb_depara_ativos.import', err).data)
    } finally {
      e.target.value = ''
    }
  }

  return (
    <>
      {error ? (
        <div className="error-card" role="alert">
          <TechnicalDetails diagnostic={toTechnicalDiagnostic(error)} defaultOpen />
        </div>
      ) : null}

      <Card
        title={`Classificação dos Ativos (${rows.length})`}
        explanation="Chave de upsert: Ticker + Produto + Empresa. Alterações recalculam toda a carteira imediatamente."
        headerAction={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <input ref={importRef} type="file" accept=".json" className="sr-only" onChange={(e) => void handleImportJson(e)} />
            <button type="button" className="btn btn-sm" onClick={() => importRef.current?.click()}>
              <Upload size={13} /> Importar JSON
            </button>
            <button type="button" className="btn btn-sm" onClick={() => downloadJson(rows, 'depara-ativos.json')}>
              <Download size={13} /> Exportar
            </button>
            <button type="button" className="btn btn-sm" onClick={() => void handleRestoreDefaults()}>
              <RotateCcw size={13} /> Restaurar padrão
            </button>
            {selected.length > 0 ? (
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={async () => {
                  if (!user?.id) return
                  await deleteDeParaAtivos(selected)
                  setSelected([])
                  await loadForUser(user.id)
                  pushToast({ message: `${selected.length} item(ns) excluído(s).` })
                }}
              >
                <Trash2 size={13} /> Excluir ({selected.length})
              </button>
            ) : null}
            <button type="button" className="btn btn-sm btn-primary" onClick={() => setModalOpen(true)}>
              <Plus size={14} /> Adicionar
            </button>
          </div>
        }
      >
        <input
          type="search"
          className="input input-sm"
          placeholder="Buscar por ticker, produto, setor ou empresa..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ marginBottom: 12, minWidth: 260 }}
        />

        <div className="table-wrap" style={{ maxHeight: 520, overflowY: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    checked={filtered.length > 0 && selected.length === filtered.length}
                    onChange={(e) =>
                      setSelected(e.target.checked ? filtered.map((r) => r.col_id) : [])
                    }
                  />
                </th>
                <th>Ticker</th>
                <th>Produto</th>
                <th>Tipo</th>
                <th>Setor</th>
                <th>Segmento</th>
                <th>Empresa</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.col_id}>
                  <td>
                    <input
                      type="checkbox"
                      checked={selected.includes(r.col_id)}
                      onChange={(e) =>
                        setSelected((prev) =>
                          e.target.checked ? [...prev, r.col_id] : prev.filter((i) => i !== r.col_id),
                        )
                      }
                    />
                  </td>
                  <td className="mono" style={{ fontWeight: 600 }}>{r.col_ticker}</td>
                  <td>{r.col_produto}</td>
                  <td><span className="badge badge-neutral">{r.col_tipo ?? '—'}</span></td>
                  <td>{r.col_setor ?? '—'}</td>
                  <td>{r.col_segmento ?? '—'}</td>
                  <td>{r.col_empresa || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {modalOpen ? (
        <div className="overlay-backdrop" role="dialog" aria-modal="true" onClick={() => setModalOpen(false)}>
          <div className="overlay-panel" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="overlay-header">
              <h2 style={{ fontSize: 16 }}>Classificar ativo (DE PARA 01)</h2>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={(e) => void handleSave(e)} className="overlay-body">
              <label className="field">
                <span className="field-label">Ticker *</span>
                <input className="input" value={ticker} onChange={(e) => setTicker(e.target.value)} required />
              </label>
              <label className="field">
                <span className="field-label">Produto (como vem da B3) *</span>
                <input className="input" value={produto} onChange={(e) => setProduto(e.target.value)} required />
              </label>
              <label className="field">
                <span className="field-label">Nome exibido</span>
                <input className="input" value={nomeProduto} onChange={(e) => setNomeProduto(e.target.value)} />
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label className="field">
                  <span className="field-label">Tipo</span>
                  <select className="select" value={tipo} onChange={(e) => setTipo(e.target.value)}>
                    <option value="Ação">Ação</option>
                    <option value="Ação (BDR)">Ação (BDR)</option>
                    <option value="FII">FII</option>
                    <option value="Renda Fixa">Renda Fixa</option>
                  </select>
                </label>
                <label className="field">
                  <span className="field-label">Empresa</span>
                  <input className="input" value={empresa} onChange={(e) => setEmpresa(e.target.value)} />
                </label>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label className="field">
                  <span className="field-label">Setor</span>
                  <input className="input" value={setor} onChange={(e) => setSetor(e.target.value)} />
                </label>
                <label className="field">
                  <span className="field-label">Segmento</span>
                  <input className="input" value={segmento} onChange={(e) => setSegmento(e.target.value)} />
                </label>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setModalOpen(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary">Salvar</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  )
}

/* ---------- 2. DE PARA 02 — Instituições & Corretoras ---------- */

export function DeParaInstituicoesScreen() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useUiStore((s) => s.pushToast)
  const rows = usePortfolioStore((s) => s.deParaInstituicoes)
  const loadForUser = usePortfolioStore((s) => s.loadForUser)

  const [instituicao, setInstituicao] = useState('')
  const [corretora, setCorretora] = useState('')
  const [error, setError] = useState<DataError | null>(null)

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault()
    if (!user?.id || !instituicao.trim() || !corretora.trim()) return
    setError(null)
    try {
      await upsertDeParaInstituicoes([
        {
          col_usuario_id: user.id,
          col_instituicao: instituicao.trim(),
          col_corretora: corretora.trim(),
          col_origem: 'usuario',
        },
      ])
      setInstituicao('')
      setCorretora('')
      await loadForUser(user.id)
      pushToast({ message: 'Instituição salva (upsert por Instituição).' })
    } catch (err) {
      setError(normalizeSupabaseError('tb_depara_instituicoes.upsert', err).data)
    }
  }

  return (
    <>
      {error ? (
        <div className="error-card" role="alert">
          <TechnicalDetails diagnostic={toTechnicalDiagnostic(error)} defaultOpen />
        </div>
      ) : null}

      <Card
        title={`Instituições & Corretoras (${rows.length})`}
        explanation="Mapeia o nome bruto da instituição na B3 para o apelido da corretora."
        headerAction={
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn btn-sm" onClick={() => downloadJson(rows, 'depara-instituicoes.json')}>
              <Download size={13} /> Exportar
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={async () => {
                if (!user?.id) return
                await replaceAllDeParaInstituicoes(
                  user.id,
                  SEED_DEPARA_INSTITUICOES.map((s) => ({
                    col_usuario_id: user.id,
                    col_instituicao: s.instituicao,
                    col_corretora: s.corretora,
                    col_origem: 'seed',
                  })),
                )
                await loadForUser(user.id)
                pushToast({ message: 'Padrão de Instituições restaurado.' })
              }}
            >
              <RotateCcw size={13} /> Restaurar padrão
            </button>
          </div>
        }
      >
        <form onSubmit={(e) => void handleAdd(e)} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
          <input className="input input-sm" style={{ flex: 2, minWidth: 220 }} placeholder="Instituição B3" value={instituicao} onChange={(e) => setInstituicao(e.target.value)} required />
          <input className="input input-sm" style={{ flex: 1, minWidth: 140 }} placeholder="Corretora" value={corretora} onChange={(e) => setCorretora(e.target.value)} required />
          <button type="submit" className="btn btn-sm btn-primary"><Plus size={14} /> Salvar</button>
        </form>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Instituição (B3)</th>
                <th>Corretora</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.col_id}>
                  <td>{r.col_instituicao}</td>
                  <td><strong>{r.col_corretora}</strong></td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-icon"
                      onClick={async () => {
                        if (!user?.id) return
                        await deleteDeParaInstituicoes([r.col_id])
                        await loadForUser(user.id)
                        pushToast({ message: 'Instituição removida.' })
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}

/* ---------- 3. DE PARA 03 — Tipos de Movimentação ---------- */

export function DeParaMovimentacoesScreen() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useUiStore((s) => s.pushToast)
  const rows = usePortfolioStore((s) => s.deParaMovimentacoes)
  const loadForUser = usePortfolioStore((s) => s.loadForUser)

  const [tipo, setTipo] = useState<'Credito' | 'Debito'>('Credito')
  const [movimentacao, setMovimentacao] = useState('')
  const [categoria, setCategoria] = useState('Compra')
  const [afetaCaixa, setAfetaCaixa] = useState('-1')
  const [afetaQtde, setAfetaQtde] = useState('1')
  const [afetaPm, setAfetaPm] = useState(true)
  const [afetaIr, setAfetaIr] = useState('N')
  const [error, setError] = useState<DataError | null>(null)

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault()
    if (!user?.id || !movimentacao.trim()) return
    setError(null)
    try {
      await upsertDeParaMovimentacoes([
        {
          col_usuario_id: user.id,
          col_tipo: tipo,
          col_movimentacao: movimentacao.trim(),
          col_categoria: categoria,
          col_afeta_caixa: afetaCaixa,
          col_afeta_qtde: Number(afetaQtde),
          col_afeta_pm: afetaPm,
          col_afeta_ir: afetaIr,
          col_origem: 'usuario',
        },
      ])
      setMovimentacao('')
      await loadForUser(user.id)
      pushToast({ message: 'Tipo de movimentação salvo (upsert por Tipo + Movimentação).' })
    } catch (err) {
      setError(normalizeSupabaseError('tb_depara_movimentacoes.upsert', err).data)
    }
  }

  return (
    <>
      {error ? (
        <div className="error-card" role="alert">
          <TechnicalDetails diagnostic={toTechnicalDiagnostic(error)} defaultOpen />
        </div>
      ) : null}

      <Card
        title={`Tipos de Movimentação (${rows.length})`}
        explanation="Regras que comandam o motor de cálculo: Caixa (1/-1/0/X), Qtde (1/-1/0), PM (S/N) e IR (S/N/D)."
        headerAction={
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn btn-sm" onClick={() => downloadJson(rows, 'depara-movimentacoes.json')}>
              <Download size={13} /> Exportar
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={async () => {
                if (!user?.id) return
                await replaceAllDeParaMovimentacoes(
                  user.id,
                  SEED_DEPARA_MOVIMENTACOES.map((s) => ({
                    col_usuario_id: user.id,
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
                )
                await loadForUser(user.id)
                pushToast({ message: 'Padrão de Movimentações restaurado.' })
              }}
            >
              <RotateCcw size={13} /> Restaurar padrão
            </button>
          </div>
        }
      >
        <form onSubmit={(e) => void handleAdd(e)} style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
          <select className="select select-sm" value={tipo} onChange={(e) => setTipo(e.target.value as 'Credito' | 'Debito')}>
            <option value="Credito">Credito</option>
            <option value="Debito">Debito</option>
          </select>
          <input className="input input-sm" style={{ flex: 2, minWidth: 180 }} placeholder="Movimentação B3" value={movimentacao} onChange={(e) => setMovimentacao(e.target.value)} required />
          <input className="input input-sm" style={{ width: 130 }} placeholder="Categoria" value={categoria} onChange={(e) => setCategoria(e.target.value)} required />
          <select className="select select-sm" value={afetaCaixa} onChange={(e) => setAfetaCaixa(e.target.value)}>
            <option value="1">Caixa: 1</option>
            <option value="-1">Caixa: -1</option>
            <option value="0">Caixa: 0</option>
            <option value="X">Caixa: X</option>
          </select>
          <select className="select select-sm" value={afetaQtde} onChange={(e) => setAfetaQtde(e.target.value)}>
            <option value="1">Qtde: +1</option>
            <option value="-1">Qtde: -1</option>
            <option value="0">Qtde: 0</option>
          </select>
          <select className="select select-sm" value={afetaPm ? 'S' : 'N'} onChange={(e) => setAfetaPm(e.target.value === 'S')}>
            <option value="S">PM: S</option>
            <option value="N">PM: N</option>
          </select>
          <select className="select select-sm" value={afetaIr} onChange={(e) => setAfetaIr(e.target.value)}>
            <option value="S">IR: S</option>
            <option value="N">IR: N</option>
            <option value="D">IR: D</option>
          </select>
          <button type="submit" className="btn btn-sm btn-primary"><Plus size={14} /> Salvar</button>
        </form>

        <div className="table-wrap" style={{ maxHeight: 520, overflowY: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Tipo</th>
                <th>Movimentação</th>
                <th>Categoria</th>
                <th>Caixa</th>
                <th>Qtde</th>
                <th>PM</th>
                <th>IR</th>
                <th>Observação</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.col_id}>
                  <td>{r.col_tipo}</td>
                  <td><strong>{r.col_movimentacao}</strong></td>
                  <td><span className="badge badge-neutral">{r.col_categoria ?? 'Sem categoria'}</span></td>
                  <td className="mono">{r.col_afeta_caixa ?? '—'}</td>
                  <td className="mono">{r.col_afeta_qtde ?? '—'}</td>
                  <td className="mono">{r.col_afeta_pm ? 'S' : 'N'}</td>
                  <td className="mono">{r.col_afeta_ir ?? '—'}</td>
                  <td style={{ fontSize: 12, color: 'var(--text-2)' }}>{r.col_observacao ?? '—'}</td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-icon"
                      onClick={async () => {
                        if (!user?.id) return
                        await deleteDeParaMovimentacoes([r.col_id])
                        await loadForUser(user.id)
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}

/* ---------- 4. Pendências DE PARA (§5 Módulo 06) ---------- */

export function PendenciasScreen() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const language = usePreferencesStore((s) => s.language)
  const pushToast = useUiStore((s) => s.pushToast)
  const computed = usePortfolioStore((s) => s.computed)
  const loadForUser = usePortfolioStore((s) => s.loadForUser)

  const unclassifiedAssets = computed.allAssetsUnfiltered.filter((a) => !a.isClassified)
  const pendingTxs = computed.allTransactionsEnriched.filter((t) => t.isPending)

  const handleApplyAllSuggestions = async () => {
    if (!user?.id || unclassifiedAssets.length === 0) return
    await upsertDeParaAtivos(
      unclassifiedAssets.map((a) => ({
        col_usuario_id: user.id,
        col_produto: a.produtoOriginal,
        col_ticker: a.ticker,
        col_nome_produto: a.nome,
        col_tipo: a.classe === 'FIIs' ? 'FII' : a.classe === 'Ações' ? 'Ação' : 'Renda Fixa',
        col_setor: a.classe,
        col_segmento: a.classe,
        col_empresa: a.empresa || a.ticker,
        col_origem: 'sugestao',
      })),
    )
    await loadForUser(user.id)
    pushToast({ message: `${unclassifiedAssets.length} ativo(s) classificado(s) automaticamente.` })
  }

  return (
    <Card
      title={`Pendências DE PARA (${unclassifiedAssets.length + pendingTxs.length})`}
      explanation="Itens da B3 ainda não mapeados nos 3 mapas DE PARA. Tipos sem match ficam fora dos cálculos."
      headerAction={
        unclassifiedAssets.length > 0 ? (
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => void handleApplyAllSuggestions()}
          >
            <CheckCircle2 size={14} aria-hidden="true" />
            Aplicar sugestões a todos ({unclassifiedAssets.length})
          </button>
        ) : null
      }
    >
      {unclassifiedAssets.length === 0 && pendingTxs.length === 0 ? (
        <EmptyState
          title="Tudo classificado"
          description="Não há ativos nem movimentações pendentes nos seus mapas DE PARA."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {unclassifiedAssets.length > 0 ? (
            <div>
              <h3 style={{ fontSize: 14, marginBottom: 8 }}>
                Ativos sem Classificação ({unclassifiedAssets.length})
              </h3>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Ticker</th>
                      <th>Produto</th>
                      <th>Valor exposto</th>
                      <th>Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {unclassifiedAssets.map((a) => (
                      <tr key={a.key}>
                        <td className="mono" style={{ fontWeight: 600 }}>{a.ticker}</td>
                        <td>{a.produtoOriginal}</td>
                        <td className="mono">{formatCentsBRL(a.valorAtualCents, language)}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => navigate('/configuracoes/de-para/ativos')}
                          >
                            Classificar agora
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {pendingTxs.length > 0 ? (
            <div>
              <h3 style={{ fontSize: 14, marginBottom: 8 }}>
                Movimentações pendentes ({pendingTxs.length})
              </h3>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Tipo</th>
                      <th>Movimentação</th>
                      <th>Motivo</th>
                      <th>Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingTxs.slice(0, 50).map((tx) => (
                      <tr key={tx.id}>
                        <td>{tx.entradaSaida}</td>
                        <td><strong>{tx.movimentacao}</strong></td>
                        <td><span className="badge badge-warning">{tx.pendingReason}</span></td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => navigate('/configuracoes/de-para/movimentacoes')}
                          >
                            Classificar agora
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </Card>
  )
}
