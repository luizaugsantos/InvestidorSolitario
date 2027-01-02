import { CheckCircle2, Download, Info, Pencil, Plus, RotateCcw, Trash2, Upload, X } from 'lucide-react'
import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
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
  updateDeParaAtivoById,
  updateDeParaInstituicaoById,
  updateDeParaMovimentacaoById,
  upsertDeParaAtivos,
  upsertDeParaInstituicoes,
  upsertDeParaMovimentacoes,
  type DeParaAtivoRow,
  type DeParaInstituicaoRow,
  type DeParaMovimentacaoRow,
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

function ClassificarTag() {
  return (
    <span
      className="badge badge-warning"
      style={{ fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' }}
    >
      CLASSIFICAR
    </span>
  )
}

const MOV_FLAG_TOOLTIPS = {
  caixaHeader:
    'Afeta Caixa — impacto no caixa/aporte: 1 = entrada, -1 = saída, 0 = neutro, X = não aplicável (transferência).',
  qtdeHeader:
    'Afeta Qtde — impacto na quantidade do ativo: 1 = soma, -1 = subtrai, 0 = neutro.',
  pmHeader:
    'Afeta PM — indica se recalcula o Preço Médio do ativo: S = sim (recalcula), N = não (mantém inalterado).',
  irHeader:
    'Afeta IR — incidência de Imposto de Renda: S = tributável, N = isento/não incide, D = depende da regra do ativo.',
} as const

function describeCaixaValue(val: string | null | undefined): string {
  switch (val) {
    case '1':
      return '1 — Entrada de caixa (ex.: venda, resgate ou provento recebido).'
    case '-1':
      return '-1 — Saída de caixa / aporte (ex.: compra ou taxa).'
    case '0':
      return '0 — Neutro (não movimenta caixa nem aporte).'
    case 'X':
      return 'X — Não aplicável (transferência: não é aporte nem rendimento).'
    default:
      return MOV_FLAG_TOOLTIPS.caixaHeader
  }
}

function describeQtdeValue(val: number | string | null | undefined): string {
  const s = String(val ?? '')
  switch (s) {
    case '1':
      return '1 — Soma quantidade na posição do ativo.'
    case '-1':
      return '-1 — Subtrai quantidade da posição do ativo.'
    case '0':
      return '0 — Neutro (não altera a quantidade em carteira).'
    default:
      return MOV_FLAG_TOOLTIPS.qtdeHeader
  }
}

function describePmValue(val: boolean | null | undefined): string {
  return val
    ? 'S — Recalcula o Preço Médio ponderado do ativo.'
    : 'N — Mantém o Preço Médio do ativo inalterado.'
}

function describeIrValue(val: string | null | undefined): string {
  switch (val) {
    case 'S':
      return 'S — Sim, incide Imposto de Renda conforme regras da operação.'
    case 'N':
      return 'N — Não, operação isenta ou sem incidência de IR.'
    case 'D':
      return 'D — Depende do ativo (RF regressiva 22,5%–15%, JCP 15%, Dividendo/FII isentos).'
    default:
      return MOV_FLAG_TOOLTIPS.irHeader
  }
}

/* ---------- 1. DE PARA 01 — Classificação dos Ativos ---------- */

export function DeParaAtivosScreen() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useUiStore((s) => s.pushToast)
  const rows = usePortfolioStore((s) => s.deParaAtivos)
  const computed = usePortfolioStore((s) => s.computed)
  const loadForUser = usePortfolioStore((s) => s.loadForUser)

  const importRef = useRef<HTMLInputElement | null>(null)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [error, setError] = useState<DataError | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  const [produto, setProduto] = useState('')
  const [ticker, setTicker] = useState('')
  const [nomeProduto, setNomeProduto] = useState('')
  const [tipo, setTipo] = useState('Ação')
  const [setor, setSetor] = useState('')
  const [segmento, setSegmento] = useState('')
  const [empresa, setEmpresa] = useState('')

  // Pendentes do DE PARA 01 também aparecem aqui com tag CLASSIFICAR
  const pendingAssets = useMemo(
    () => computed.allAssetsUnfiltered.filter((a) => !a.isClassified),
    [computed.allAssetsUnfiltered],
  )

  const filteredPending = useMemo(() => {
    if (!search.trim()) return pendingAssets
    const q = normalizeKey(search)
    return pendingAssets.filter((a) =>
      normalizeKey(`${a.ticker} ${a.produtoOriginal} ${a.empresa}`).includes(q),
    )
  }, [pendingAssets, search])

  const filtered = useMemo(() => {
    if (!search.trim()) return rows
    const q = normalizeKey(search)
    return rows.filter((r) =>
      normalizeKey(`${r.col_ticker} ${r.col_produto} ${r.col_setor ?? ''} ${r.col_empresa}`).includes(q),
    )
  }, [rows, search])

  const openNewModal = (prefill?: {
    produto?: string
    ticker?: string
    nomeProduto?: string
    tipo?: string
    empresa?: string
  }) => {
    setEditingId(null)
    setProduto(prefill?.produto ?? '')
    setTicker(prefill?.ticker ?? '')
    setNomeProduto(prefill?.nomeProduto ?? '')
    setTipo(prefill?.tipo ?? 'Ação')
    setSetor('')
    setSegmento('')
    setEmpresa(prefill?.empresa ?? '')
    setModalOpen(true)
  }

  const openEditModal = (row: DeParaAtivoRow) => {
    setEditingId(row.col_id)
    setProduto(row.col_produto)
    setTicker(row.col_ticker)
    setNomeProduto(row.col_nome_produto ?? '')
    setTipo(row.col_tipo ?? 'Ação')
    setSetor(row.col_setor ?? '')
    setSegmento(row.col_segmento ?? '')
    setEmpresa(row.col_empresa)
    setModalOpen(true)
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!user?.id || !ticker.trim()) return
    setError(null)
    try {
      const payload = {
        col_produto: produto.trim() || ticker.trim(),
        col_ticker: ticker.trim().toUpperCase(),
        col_nome_produto: nomeProduto.trim() || ticker.trim().toUpperCase(),
        col_tipo: tipo,
        col_setor: setor.trim() || null,
        col_segmento: segmento.trim() || null,
        col_empresa: empresa.trim(),
        col_origem: 'usuario',
      }
      if (editingId) {
        await updateDeParaAtivoById(editingId, payload)
      } else {
        await upsertDeParaAtivos([{ col_usuario_id: user.id, ...payload }])
      }
      setModalOpen(false)
      setEditingId(null)
      await loadForUser(user.id)
      pushToast({ message: editingId ? 'Classificação atualizada.' : 'Classificação salva.' })
    } catch (err) {
      setError(normalizeSupabaseError('tb_depara_ativos.save', err).data)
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
      const list = JSON.parse(await file.text()) as Record<string, string | null | undefined>[]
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
        explanation="Chave de upsert: Ticker + Produto + Empresa. Pendentes aparecem no topo com a tag CLASSIFICAR."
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
            <button type="button" className="btn btn-sm btn-primary" onClick={() => openNewModal()}>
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

        <div className="table-wrap" style={{ maxHeight: 540, overflowY: 'auto' }}>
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
                <th style={{ textAlign: 'right' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {/* Pendentes destacados no topo com tag CLASSIFICAR */}
              {filteredPending.map((a) => (
                <tr key={`pending-${a.key}`} style={{ background: 'var(--c2-bg)' }}>
                  <td />
                  <td className="mono" style={{ fontWeight: 600 }}>{a.ticker}</td>
                  <td>{a.produtoOriginal}</td>
                  <td><ClassificarTag /></td>
                  <td>—</td>
                  <td>—</td>
                  <td>{a.empresa || '—'}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-icon"
                      title="Classificar / Editar"
                      aria-label={`Classificar ${a.ticker}`}
                      onClick={() =>
                        openNewModal({
                          produto: a.produtoOriginal,
                          ticker: a.ticker,
                          nomeProduto: a.nome,
                          tipo: a.classe === 'FIIs' ? 'FII' : a.classe === 'Ações' ? 'Ação' : 'Renda Fixa',
                          empresa: a.empresa,
                        })
                      }
                    >
                      <Pencil size={14} />
                    </button>
                  </td>
                </tr>
              ))}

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
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-icon"
                      title="Editar"
                      aria-label={`Editar ${r.col_ticker}`}
                      onClick={() => openEditModal(r)}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-icon"
                      title="Remover"
                      aria-label={`Remover ${r.col_ticker}`}
                      onClick={async () => {
                        if (!user?.id) return
                        await deleteDeParaAtivos([r.col_id])
                        await loadForUser(user.id)
                        pushToast({ message: 'Classificação removida.' })
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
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
              <h2 style={{ fontSize: 16 }}>
                {editingId ? 'Editar ativo (DE PARA 01)' : 'Classificar ativo (DE PARA 01)'}
              </h2>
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
  const computed = usePortfolioStore((s) => s.computed)
  const loadForUser = usePortfolioStore((s) => s.loadForUser)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [instituicao, setInstituicao] = useState('')
  const [corretora, setCorretora] = useState('')
  const [error, setError] = useState<DataError | null>(null)

  const pendingInstitutions = useMemo(() => {
    const mapped = new Set(rows.map((r) => normalizeKey(r.col_instituicao)))
    const rawSet = new Set<string>()
    for (const a of computed.allAssetsUnfiltered) {
      for (const c of a.custody) {
        if (c.instituicao && !mapped.has(normalizeKey(c.instituicao))) {
          rawSet.add(c.instituicao)
        }
      }
    }
    for (const tx of computed.allTransactionsEnriched) {
      if (tx.instituicao && !mapped.has(normalizeKey(tx.instituicao))) {
        rawSet.add(tx.instituicao)
      }
    }
    return Array.from(rawSet).sort()
  }, [rows, computed.allAssetsUnfiltered, computed.allTransactionsEnriched])

  const openModal = (row?: DeParaInstituicaoRow, prefillInst?: string) => {
    setEditingId(row?.col_id ?? null)
    setInstituicao(row?.col_instituicao ?? prefillInst ?? '')
    setCorretora(row?.col_corretora ?? '')
    setModalOpen(true)
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!user?.id || !instituicao.trim() || !corretora.trim()) return
    setError(null)
    try {
      if (editingId) {
        await updateDeParaInstituicaoById(editingId, {
          col_instituicao: instituicao.trim(),
          col_corretora: corretora.trim(),
          col_origem: 'usuario',
        })
      } else {
        await upsertDeParaInstituicoes([
          {
            col_usuario_id: user.id,
            col_instituicao: instituicao.trim(),
            col_corretora: corretora.trim(),
            col_origem: 'usuario',
          },
        ])
      }
      setModalOpen(false)
      setEditingId(null)
      await loadForUser(user.id)
      pushToast({ message: editingId ? 'Instituição atualizada.' : 'Instituição salva.' })
    } catch (err) {
      setError(normalizeSupabaseError('tb_depara_instituicoes.save', err).data)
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
        explanation="Mapeia o nome bruto da instituição na B3 para a corretora. Pendentes aparecem no topo com a tag CLASSIFICAR."
        headerAction={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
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
            <button type="button" className="btn btn-sm btn-primary" onClick={() => openModal()}>
              <Plus size={14} /> Adicionar
            </button>
          </div>
        }
      >
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Instituição (B3)</th>
                <th>Corretora</th>
                <th style={{ textAlign: 'right' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {pendingInstitutions.map((inst) => (
                <tr key={`pending-inst-${inst}`} style={{ background: 'var(--c2-bg)' }}>
                  <td>{inst}</td>
                  <td><ClassificarTag /></td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-icon"
                      title="Classificar / Editar"
                      aria-label={`Classificar ${inst}`}
                      onClick={() => openModal(undefined, inst)}
                    >
                      <Pencil size={14} />
                    </button>
                  </td>
                </tr>
              ))}

              {rows.map((r) => (
                <tr key={r.col_id}>
                  <td>{r.col_instituicao}</td>
                  <td><strong>{r.col_corretora}</strong></td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-icon"
                      title="Editar"
                      aria-label={`Editar ${r.col_instituicao}`}
                      onClick={() => openModal(r)}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-icon"
                      title="Remover"
                      aria-label={`Remover ${r.col_instituicao}`}
                      onClick={async () => {
                        if (!user?.id) return
                        await deleteDeParaInstituicoes([r.col_id])
                        await loadForUser(user.id)
                        pushToast({ message: 'Instituição removida.' })
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {modalOpen ? (
        <div className="overlay-backdrop" role="dialog" aria-modal="true" onClick={() => setModalOpen(false)}>
          <div className="overlay-panel" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <div className="overlay-header">
              <h2 style={{ fontSize: 16 }}>
                {editingId ? 'Editar instituição (DE PARA 02)' : 'Classificar instituição (DE PARA 02)'}
              </h2>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={(e) => void handleSave(e)} className="overlay-body">
              <label className="field">
                <span className="field-label">Instituição (B3) *</span>
                <input className="input" value={instituicao} onChange={(e) => setInstituicao(e.target.value)} required />
              </label>
              <label className="field">
                <span className="field-label">Corretora *</span>
                <input className="input" value={corretora} onChange={(e) => setCorretora(e.target.value)} required />
              </label>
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

/* ---------- 3. DE PARA 03 — Tipos de Movimentação ---------- */

export function DeParaMovimentacoesScreen() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useUiStore((s) => s.pushToast)
  const rows = usePortfolioStore((s) => s.deParaMovimentacoes)
  const computed = usePortfolioStore((s) => s.computed)
  const loadForUser = usePortfolioStore((s) => s.loadForUser)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [tipo, setTipo] = useState<'Credito' | 'Debito'>('Credito')
  const [movimentacao, setMovimentacao] = useState('')
  const [categoria, setCategoria] = useState('Compra')
  const [afetaCaixa, setAfetaCaixa] = useState('-1')
  const [afetaQtde, setAfetaQtde] = useState('1')
  const [afetaPm, setAfetaPm] = useState(true)
  const [afetaIr, setAfetaIr] = useState('N')
  const [observacao, setObservacao] = useState('')
  const [error, setError] = useState<DataError | null>(null)

  const pendingMovs = useMemo(() => {
    const seen = new Set<string>()
    const list: { tipo: 'Credito' | 'Debito'; movimentacao: string }[] = []
    for (const tx of computed.allTransactionsEnriched) {
      if (!tx.isPending) continue
      const tNorm: 'Credito' | 'Debito' =
        normalizeKey(tx.entradaSaida).includes('deb') ? 'Debito' : 'Credito'
      const k = `${tNorm}|${normalizeKey(tx.movimentacao)}`
      if (!seen.has(k)) {
        seen.add(k)
        list.push({ tipo: tNorm, movimentacao: tx.movimentacao })
      }
    }
    return list
  }, [computed.allTransactionsEnriched])

  const openModal = (
    row?: DeParaMovimentacaoRow,
    prefill?: { tipo: 'Credito' | 'Debito'; movimentacao: string },
  ) => {
    setEditingId(row?.col_id ?? null)
    setTipo(
      (row?.col_tipo === 'Debito' ? 'Debito' : row?.col_tipo === 'Credito' ? 'Credito' : prefill?.tipo) ??
        'Credito',
    )
    setMovimentacao(row?.col_movimentacao ?? prefill?.movimentacao ?? '')
    setCategoria(row?.col_categoria ?? 'Compra')
    setAfetaCaixa(row?.col_afeta_caixa ?? '-1')
    setAfetaQtde(String(row?.col_afeta_qtde ?? 1))
    setAfetaPm(Boolean(row?.col_afeta_pm ?? true))
    setAfetaIr(row?.col_afeta_ir ?? 'N')
    setObservacao(row?.col_observacao ?? '')
    setModalOpen(true)
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!user?.id || !movimentacao.trim()) return
    setError(null)
    try {
      const payload = {
        col_tipo: tipo,
        col_movimentacao: movimentacao.trim(),
        col_categoria: categoria.trim(),
        col_afeta_caixa: afetaCaixa,
        col_afeta_qtde: Number(afetaQtde),
        col_afeta_pm: afetaPm,
        col_afeta_ir: afetaIr,
        col_observacao: observacao.trim() || null,
        col_origem: 'usuario',
      }
      if (editingId) {
        await updateDeParaMovimentacaoById(editingId, payload)
      } else {
        await upsertDeParaMovimentacoes([{ col_usuario_id: user.id, ...payload }])
      }
      setModalOpen(false)
      setEditingId(null)
      await loadForUser(user.id)
      pushToast({ message: editingId ? 'Movimentação atualizada.' : 'Tipo de movimentação salvo.' })
    } catch (err) {
      setError(normalizeSupabaseError('tb_depara_movimentacoes.save', err).data)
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
        explanation="Regras do motor: Caixa (1/-1/0/X), Qtde (1/-1/0), PM (S/N) e IR (S/N/D). Pendentes aparecem no topo com CLASSIFICAR."
        headerAction={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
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
            <button type="button" className="btn btn-sm btn-primary" onClick={() => openModal()}>
              <Plus size={14} /> Adicionar
            </button>
          </div>
        }
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '6px 16px',
            padding: '8px 12px',
            marginBottom: 12,
            borderRadius: 'var(--radius-sm)',
            background: 'var(--surface-2)',
            border: '1px solid var(--line-1)',
            fontSize: 12,
            color: 'var(--text-2)',
          }}
        >
          <span title={MOV_FLAG_TOOLTIPS.caixaHeader} style={{ cursor: 'help' }}>
            <strong style={{ color: 'var(--text-1)' }}>Caixa:</strong> 1 entrada · -1 saída · 0 neutro · X transferência (N/A)
          </span>
          <span title={MOV_FLAG_TOOLTIPS.qtdeHeader} style={{ cursor: 'help' }}>
            <strong style={{ color: 'var(--text-1)' }}>Qtde:</strong> 1 soma · -1 subtrai · 0 neutro
          </span>
          <span title={MOV_FLAG_TOOLTIPS.pmHeader} style={{ cursor: 'help' }}>
            <strong style={{ color: 'var(--text-1)' }}>PM:</strong> S recalcula Preço Médio · N mantém
          </span>
          <span title={MOV_FLAG_TOOLTIPS.irHeader} style={{ cursor: 'help' }}>
            <strong style={{ color: 'var(--text-1)' }}>IR:</strong> S incide · N isento · D depende do ativo
          </span>
        </div>

        <div className="table-wrap" style={{ maxHeight: 540, overflowY: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Tipo</th>
                <th>Movimentação</th>
                <th>Categoria</th>
                <th title={MOV_FLAG_TOOLTIPS.caixaHeader} style={{ cursor: 'help' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    Caixa <Info size={12} style={{ color: 'var(--text-3)' }} aria-hidden="true" />
                  </span>
                </th>
                <th title={MOV_FLAG_TOOLTIPS.qtdeHeader} style={{ cursor: 'help' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    Qtde <Info size={12} style={{ color: 'var(--text-3)' }} aria-hidden="true" />
                  </span>
                </th>
                <th title={MOV_FLAG_TOOLTIPS.pmHeader} style={{ cursor: 'help' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    PM <Info size={12} style={{ color: 'var(--text-3)' }} aria-hidden="true" />
                  </span>
                </th>
                <th title={MOV_FLAG_TOOLTIPS.irHeader} style={{ cursor: 'help' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    IR <Info size={12} style={{ color: 'var(--text-3)' }} aria-hidden="true" />
                  </span>
                </th>
                <th>Observação</th>
                <th style={{ textAlign: 'right' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {pendingMovs.map((pm) => (
                <tr key={`pending-mov-${pm.tipo}-${pm.movimentacao}`} style={{ background: 'var(--c2-bg)' }}>
                  <td>{pm.tipo}</td>
                  <td><strong>{pm.movimentacao}</strong></td>
                  <td><ClassificarTag /></td>
                  <td className="mono">—</td>
                  <td className="mono">—</td>
                  <td className="mono">—</td>
                  <td className="mono">—</td>
                  <td style={{ fontSize: 12, color: 'var(--text-2)' }}>Aguardando mapeamento</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-icon"
                      title="Classificar / Editar"
                      aria-label={`Classificar ${pm.movimentacao}`}
                      onClick={() => openModal(undefined, pm)}
                    >
                      <Pencil size={14} />
                    </button>
                  </td>
                </tr>
              ))}

              {rows.map((r) => (
                <tr key={r.col_id}>
                  <td>{r.col_tipo}</td>
                  <td><strong>{r.col_movimentacao}</strong></td>
                  <td><span className="badge badge-neutral">{r.col_categoria ?? 'Sem categoria'}</span></td>
                  <td
                    className="mono"
                    title={describeCaixaValue(r.col_afeta_caixa)}
                    style={{ cursor: 'help' }}
                  >
                    {r.col_afeta_caixa ?? '—'}
                  </td>
                  <td
                    className="mono"
                    title={describeQtdeValue(r.col_afeta_qtde)}
                    style={{ cursor: 'help' }}
                  >
                    {r.col_afeta_qtde ?? '—'}
                  </td>
                  <td
                    className="mono"
                    title={describePmValue(r.col_afeta_pm)}
                    style={{ cursor: 'help' }}
                  >
                    {r.col_afeta_pm ? 'S' : 'N'}
                  </td>
                  <td
                    className="mono"
                    title={describeIrValue(r.col_afeta_ir)}
                    style={{ cursor: 'help' }}
                  >
                    {r.col_afeta_ir ?? '—'}
                  </td>
                  <td style={{ fontSize: 12, color: 'var(--text-2)' }}>{r.col_observacao ?? '—'}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-icon"
                      title="Editar"
                      aria-label={`Editar ${r.col_movimentacao}`}
                      onClick={() => openModal(r)}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-icon"
                      title="Remover"
                      aria-label={`Remover ${r.col_movimentacao}`}
                      onClick={async () => {
                        if (!user?.id) return
                        await deleteDeParaMovimentacoes([r.col_id])
                        await loadForUser(user.id)
                        pushToast({ message: 'Tipo de movimentação removido.' })
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {modalOpen ? (
        <div className="overlay-backdrop" role="dialog" aria-modal="true" onClick={() => setModalOpen(false)}>
          <div className="overlay-panel" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
            <div className="overlay-header">
              <h2 style={{ fontSize: 16 }}>
                {editingId ? 'Editar tipo de movimentação (DE PARA 03)' : 'Classificar movimentação (DE PARA 03)'}
              </h2>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={(e) => void handleSave(e)} className="overlay-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 10 }}>
                <label className="field">
                  <span className="field-label">Tipo *</span>
                  <select className="select" value={tipo} onChange={(e) => setTipo(e.target.value as 'Credito' | 'Debito')}>
                    <option value="Credito">Credito</option>
                    <option value="Debito">Debito</option>
                  </select>
                </label>
                <label className="field">
                  <span className="field-label">Movimentação (B3) *</span>
                  <input className="input" value={movimentacao} onChange={(e) => setMovimentacao(e.target.value)} required />
                </label>
              </div>
              <label className="field">
                <span className="field-label">Categoria *</span>
                <input className="input" value={categoria} onChange={(e) => setCategoria(e.target.value)} required />
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                <label className="field" title={MOV_FLAG_TOOLTIPS.caixaHeader}>
                  <span className="field-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'help' }}>
                    Caixa <Info size={12} style={{ color: 'var(--text-3)' }} aria-hidden="true" />
                  </span>
                  <select className="select" value={afetaCaixa} onChange={(e) => setAfetaCaixa(e.target.value)}>
                    <option value="1">1 (Entrada)</option>
                    <option value="-1">-1 (Saída / Aporte)</option>
                    <option value="0">0 (Neutro)</option>
                    <option value="X">X (Transferência / N/A)</option>
                  </select>
                </label>
                <label className="field" title={MOV_FLAG_TOOLTIPS.qtdeHeader}>
                  <span className="field-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'help' }}>
                    Qtde <Info size={12} style={{ color: 'var(--text-3)' }} aria-hidden="true" />
                  </span>
                  <select className="select" value={afetaQtde} onChange={(e) => setAfetaQtde(e.target.value)}>
                    <option value="1">+1 (Soma)</option>
                    <option value="-1">-1 (Subtrai)</option>
                    <option value="0">0 (Neutro)</option>
                  </select>
                </label>
                <label className="field" title={MOV_FLAG_TOOLTIPS.pmHeader}>
                  <span className="field-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'help' }}>
                    PM <Info size={12} style={{ color: 'var(--text-3)' }} aria-hidden="true" />
                  </span>
                  <select className="select" value={afetaPm ? 'S' : 'N'} onChange={(e) => setAfetaPm(e.target.value === 'S')}>
                    <option value="S">S (Recalcula PM)</option>
                    <option value="N">N (Mantém PM)</option>
                  </select>
                </label>
                <label className="field" title={MOV_FLAG_TOOLTIPS.irHeader}>
                  <span className="field-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'help' }}>
                    IR <Info size={12} style={{ color: 'var(--text-3)' }} aria-hidden="true" />
                  </span>
                  <select className="select" value={afetaIr} onChange={(e) => setAfetaIr(e.target.value)}>
                    <option value="S">S (Incide IR)</option>
                    <option value="N">N (Isento)</option>
                    <option value="D">D (Depende do ativo)</option>
                  </select>
                </label>
              </div>
              <label className="field">
                <span className="field-label">Observação</span>
                <input className="input" value={observacao} onChange={(e) => setObservacao(e.target.value)} />
              </label>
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

/* ---------- 4. Pendências DE PARA (§5 Módulo 06 — Pop-up sem sair da tela) ---------- */

type PendingModalTarget =
  | {
      kind: 'asset'
      produto: string
      ticker: string
      nomeProduto: string
      tipo: string
      setor: string
      segmento: string
      empresa: string
    }
  | {
      kind: 'institution'
      instituicao: string
      corretora: string
    }
  | {
      kind: 'movement'
      tipo: 'Credito' | 'Debito'
      movimentacao: string
      categoria: string
      afetaCaixa: string
      afetaQtde: string
      afetaPm: boolean
      afetaIr: string
      observacao: string
    }

export function PendenciasScreen() {
  const user = useAuthStore((s) => s.user)
  const language = usePreferencesStore((s) => s.language)
  const pushToast = useUiStore((s) => s.pushToast)
  const computed = usePortfolioStore((s) => s.computed)
  const deParaInstituicoes = usePortfolioStore((s) => s.deParaInstituicoes)
  const loadForUser = usePortfolioStore((s) => s.loadForUser)

  const [modal, setModal] = useState<PendingModalTarget | null>(null)
  const [error, setError] = useState<DataError | null>(null)

  // Apenas valores distintos em cada um dos 3 mapas DE PARA
  const unclassifiedAssets = useMemo(() => {
    const byKey = new Map<string, (typeof computed.allAssetsUnfiltered)[number]>()
    for (const a of computed.allAssetsUnfiltered) {
      if (a.isClassified) continue
      const k = `${normalizeKey(a.ticker)}|${normalizeKey(a.produtoOriginal)}`
      if (!byKey.has(k)) {
        byKey.set(k, a)
      }
    }
    return Array.from(byKey.values())
  }, [computed.allAssetsUnfiltered])

  const pendingInstitutions = useMemo(() => {
    const mapped = new Set(deParaInstituicoes.map((r) => normalizeKey(r.col_instituicao)))
    const byNorm = new Map<string, string>()
    for (const a of computed.allAssetsUnfiltered) {
      for (const c of a.custody) {
        const k = normalizeKey(c.instituicao)
        if (k && !mapped.has(k) && !byNorm.has(k)) byNorm.set(k, c.instituicao)
      }
    }
    for (const tx of computed.allTransactionsEnriched) {
      const k = normalizeKey(tx.instituicao)
      if (k && !mapped.has(k) && !byNorm.has(k)) byNorm.set(k, tx.instituicao)
    }
    return Array.from(byNorm.values()).sort()
  }, [deParaInstituicoes, computed.allAssetsUnfiltered, computed.allTransactionsEnriched])

  const pendingDistinctMovs = useMemo(() => {
    const byKey = new Map<
      string,
      {
        key: string
        tipo: 'Credito' | 'Debito'
        entradaSaida: string
        movimentacao: string
        pendingReason: string
        occurrences: number
      }
    >()
    for (const tx of computed.allTransactionsEnriched) {
      if (!tx.isPending) continue
      const tipo: 'Credito' | 'Debito' = normalizeKey(tx.entradaSaida).includes('deb')
        ? 'Debito'
        : 'Credito'
      const k = `${tipo}|${normalizeKey(tx.movimentacao)}`
      const existing = byKey.get(k)
      if (existing) {
        existing.occurrences += 1
      } else {
        byKey.set(k, {
          key: k,
          tipo,
          entradaSaida: tx.entradaSaida,
          movimentacao: tx.movimentacao,
          pendingReason: tx.pendingReason ?? 'Sem mapeamento no DE PARA',
          occurrences: 1,
        })
      }
    }
    return Array.from(byKey.values())
  }, [computed.allTransactionsEnriched])

  const totalPending =
    unclassifiedAssets.length + pendingInstitutions.length + pendingDistinctMovs.length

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

  const handleSaveModal = async (e: FormEvent) => {
    e.preventDefault()
    if (!user?.id || !modal) return
    setError(null)
    try {
      if (modal.kind === 'asset') {
        await upsertDeParaAtivos([
          {
            col_usuario_id: user.id,
            col_produto: modal.produto.trim(),
            col_ticker: modal.ticker.trim().toUpperCase(),
            col_nome_produto: modal.nomeProduto.trim() || modal.ticker.trim().toUpperCase(),
            col_tipo: modal.tipo,
            col_setor: modal.setor.trim() || null,
            col_segmento: modal.segmento.trim() || null,
            col_empresa: modal.empresa.trim(),
            col_origem: 'usuario',
          },
        ])
      } else if (modal.kind === 'institution') {
        await upsertDeParaInstituicoes([
          {
            col_usuario_id: user.id,
            col_instituicao: modal.instituicao.trim(),
            col_corretora: modal.corretora.trim(),
            col_origem: 'usuario',
          },
        ])
      } else {
        await upsertDeParaMovimentacoes([
          {
            col_usuario_id: user.id,
            col_tipo: modal.tipo,
            col_movimentacao: modal.movimentacao.trim(),
            col_categoria: modal.categoria.trim(),
            col_afeta_caixa: modal.afetaCaixa,
            col_afeta_qtde: Number(modal.afetaQtde),
            col_afeta_pm: modal.afetaPm,
            col_afeta_ir: modal.afetaIr,
            col_observacao: modal.observacao.trim() || null,
            col_origem: 'usuario',
          },
        ])
      }
      setModal(null)
      await loadForUser(user.id)
      pushToast({ message: 'Pendência classificada com sucesso.' })
    } catch (err) {
      setError(normalizeSupabaseError('pendencias.classify', err).data)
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
        title={`Pendências DE PARA (${totalPending})`}
        explanation="Clique em Classificar agora para abrir o pop-up sem sair desta tela. Os mesmos itens aparecem no respectivo DE PARA com a tag CLASSIFICAR."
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
        {totalPending === 0 ? (
          <EmptyState
            title="Tudo classificado"
            description="Não há ativos, instituições nem movimentações pendentes nos seus mapas DE PARA."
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
                        <th>Status</th>
                        <th>Valor exposto</th>
                        <th style={{ textAlign: 'right' }}>Ação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {unclassifiedAssets.map((a) => (
                        <tr key={a.key}>
                          <td className="mono" style={{ fontWeight: 600 }}>{a.ticker}</td>
                          <td>{a.produtoOriginal}</td>
                          <td><ClassificarTag /></td>
                          <td className="mono">{formatCentsBRL(a.valorAtualCents, language)}</td>
                          <td style={{ textAlign: 'right' }}>
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              onClick={() =>
                                setModal({
                                  kind: 'asset',
                                  produto: a.produtoOriginal,
                                  ticker: a.ticker,
                                  nomeProduto: a.nome,
                                  tipo:
                                    a.classe === 'FIIs'
                                      ? 'FII'
                                      : a.classe === 'Ações'
                                        ? 'Ação'
                                        : 'Renda Fixa',
                                  setor: '',
                                  segmento: '',
                                  empresa: a.empresa || '',
                                })
                              }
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

            {pendingInstitutions.length > 0 ? (
              <div>
                <h3 style={{ fontSize: 14, marginBottom: 8 }}>
                  Instituições sem Corretora ({pendingInstitutions.length})
                </h3>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Instituição (B3)</th>
                        <th>Status</th>
                        <th style={{ textAlign: 'right' }}>Ação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pendingInstitutions.map((inst) => (
                        <tr key={inst}>
                          <td>{inst}</td>
                          <td><ClassificarTag /></td>
                          <td style={{ textAlign: 'right' }}>
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              onClick={() =>
                                setModal({
                                  kind: 'institution',
                                  instituicao: inst,
                                  corretora: '',
                                })
                              }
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

            {pendingDistinctMovs.length > 0 ? (
              <div>
                <h3 style={{ fontSize: 14, marginBottom: 8 }}>
                  Movimentações pendentes ({pendingDistinctMovs.length})
                </h3>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Tipo</th>
                        <th>Movimentação</th>
                        <th>Status</th>
                        <th>Motivo</th>
                        <th style={{ textAlign: 'right' }}>Ação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pendingDistinctMovs.map((pm) => (
                        <tr key={pm.key}>
                          <td>{pm.entradaSaida}</td>
                          <td>
                            <strong>{pm.movimentacao}</strong>
                            {pm.occurrences > 1 ? (
                              <span
                                className="badge badge-neutral"
                                style={{ marginLeft: 8 }}
                                title={`${pm.occurrences} ocorrências distintas agrupadas em 1 item`}
                              >
                                ×{pm.occurrences}
                              </span>
                            ) : null}
                          </td>
                          <td><ClassificarTag /></td>
                          <td style={{ fontSize: 12, color: 'var(--text-2)' }}>{pm.pendingReason}</td>
                          <td style={{ textAlign: 'right' }}>
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              onClick={() =>
                                setModal({
                                  kind: 'movement',
                                  tipo: pm.tipo,
                                  movimentacao: pm.movimentacao,
                                  categoria: 'Compra',
                                  afetaCaixa: '-1',
                                  afetaQtde: '1',
                                  afetaPm: true,
                                  afetaIr: 'N',
                                  observacao: '',
                                })
                              }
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

      {/* Pop-up modal sobre a tela de Pendências (sem sair do sub-menu) */}
      {modal ? (
        <div className="overlay-backdrop" role="dialog" aria-modal="true" onClick={() => setModal(null)}>
          <div className="overlay-panel" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="overlay-header">
              <h2 style={{ fontSize: 16 }}>
                {modal.kind === 'asset'
                  ? 'Classificar Ativo'
                  : modal.kind === 'institution'
                    ? 'Classificar Instituição'
                    : 'Classificar Tipo de Movimentação'}
              </h2>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setModal(null)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveModal(e)} className="overlay-body">
              {modal.kind === 'asset' ? (
                <>
                  <label className="field">
                    <span className="field-label">Ticker *</span>
                    <input
                      className="input"
                      value={modal.ticker}
                      onChange={(e) => setModal({ ...modal, ticker: e.target.value })}
                      required
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Produto (B3) *</span>
                    <input
                      className="input"
                      value={modal.produto}
                      onChange={(e) => setModal({ ...modal, produto: e.target.value })}
                      required
                    />
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <label className="field">
                      <span className="field-label">Tipo</span>
                      <select
                        className="select"
                        value={modal.tipo}
                        onChange={(e) => setModal({ ...modal, tipo: e.target.value })}
                      >
                        <option value="Ação">Ação</option>
                        <option value="Ação (BDR)">Ação (BDR)</option>
                        <option value="FII">FII</option>
                        <option value="Renda Fixa">Renda Fixa</option>
                      </select>
                    </label>
                    <label className="field">
                      <span className="field-label">Empresa</span>
                      <input
                        className="input"
                        value={modal.empresa}
                        onChange={(e) => setModal({ ...modal, empresa: e.target.value })}
                      />
                    </label>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <label className="field">
                      <span className="field-label">Setor</span>
                      <input
                        className="input"
                        value={modal.setor}
                        onChange={(e) => setModal({ ...modal, setor: e.target.value })}
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">Segmento</span>
                      <input
                        className="input"
                        value={modal.segmento}
                        onChange={(e) => setModal({ ...modal, segmento: e.target.value })}
                      />
                    </label>
                  </div>
                </>
              ) : null}

              {modal.kind === 'institution' ? (
                <>
                  <label className="field">
                    <span className="field-label">Instituição (B3) *</span>
                    <input
                      className="input"
                      value={modal.instituicao}
                      onChange={(e) => setModal({ ...modal, instituicao: e.target.value })}
                      required
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Corretora *</span>
                    <input
                      className="input"
                      value={modal.corretora}
                      onChange={(e) => setModal({ ...modal, corretora: e.target.value })}
                      required
                    />
                  </label>
                </>
              ) : null}

              {modal.kind === 'movement' ? (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 10 }}>
                    <label className="field">
                      <span className="field-label">Tipo *</span>
                      <select
                        className="select"
                        value={modal.tipo}
                        onChange={(e) =>
                          setModal({ ...modal, tipo: e.target.value as 'Credito' | 'Debito' })
                        }
                      >
                        <option value="Credito">Credito</option>
                        <option value="Debito">Debito</option>
                      </select>
                    </label>
                    <label className="field">
                      <span className="field-label">Movimentação (B3) *</span>
                      <input
                        className="input"
                        value={modal.movimentacao}
                        onChange={(e) => setModal({ ...modal, movimentacao: e.target.value })}
                        required
                      />
                    </label>
                  </div>
                  <label className="field">
                    <span className="field-label">Categoria *</span>
                    <input
                      className="input"
                      value={modal.categoria}
                      onChange={(e) => setModal({ ...modal, categoria: e.target.value })}
                      required
                    />
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                    <label className="field" title={MOV_FLAG_TOOLTIPS.caixaHeader}>
                      <span className="field-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'help' }}>
                        Caixa <Info size={12} style={{ color: 'var(--text-3)' }} aria-hidden="true" />
                      </span>
                      <select
                        className="select"
                        value={modal.afetaCaixa}
                        onChange={(e) => setModal({ ...modal, afetaCaixa: e.target.value })}
                      >
                        <option value="1">1 (Entrada)</option>
                        <option value="-1">-1 (Saída / Aporte)</option>
                        <option value="0">0 (Neutro)</option>
                        <option value="X">X (Transferência / N/A)</option>
                      </select>
                    </label>
                    <label className="field" title={MOV_FLAG_TOOLTIPS.qtdeHeader}>
                      <span className="field-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'help' }}>
                        Qtde <Info size={12} style={{ color: 'var(--text-3)' }} aria-hidden="true" />
                      </span>
                      <select
                        className="select"
                        value={modal.afetaQtde}
                        onChange={(e) => setModal({ ...modal, afetaQtde: e.target.value })}
                      >
                        <option value="1">+1 (Soma)</option>
                        <option value="-1">-1 (Subtrai)</option>
                        <option value="0">0 (Neutro)</option>
                      </select>
                    </label>
                    <label className="field" title={MOV_FLAG_TOOLTIPS.pmHeader}>
                      <span className="field-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'help' }}>
                        PM <Info size={12} style={{ color: 'var(--text-3)' }} aria-hidden="true" />
                      </span>
                      <select
                        className="select"
                        value={modal.afetaPm ? 'S' : 'N'}
                        onChange={(e) => setModal({ ...modal, afetaPm: e.target.value === 'S' })}
                      >
                        <option value="S">S (Recalcula PM)</option>
                        <option value="N">N (Mantém PM)</option>
                      </select>
                    </label>
                    <label className="field" title={MOV_FLAG_TOOLTIPS.irHeader}>
                      <span className="field-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'help' }}>
                        IR <Info size={12} style={{ color: 'var(--text-3)' }} aria-hidden="true" />
                      </span>
                      <select
                        className="select"
                        value={modal.afetaIr}
                        onChange={(e) => setModal({ ...modal, afetaIr: e.target.value })}
                      >
                        <option value="S">S (Incide IR)</option>
                        <option value="N">N (Isento)</option>
                        <option value="D">D (Depende do ativo)</option>
                      </select>
                    </label>
                  </div>
                </>
              ) : null}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setModal(null)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  Salvar classificação
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  )
}
