import {
  AlertTriangle,
  Database,
  Download,
  FileSpreadsheet,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { useAuthStore } from '../data/authStore'
import { normalizeSupabaseError, toTechnicalDiagnostic, type DataError } from '../data/errors'
import { usePortfolioStore } from '../data/portfolioStore'
import {
  clearUserData,
  deleteSnapshotById,
  findExistingTransactionHashes,
  getPositionStatus,
  replacePositionAtomic,
  upsertDeParaAtivos,
  upsertDeParaInstituicoes,
  upsertDeParaMovimentacoes,
  upsertTransacoes,
} from '../data/repositories'
import { usePreferencesStore, useUiStore } from '../data/stores'
import { normalizeKey } from '../engine/normalize'
import { formatCentsBRL, formatDateLocale } from '../engine/precision'
import {
  parseB3Workbook,
  type ParsedPositionFile,
  type ParsedTransactionsFile,
  type ParsedUploadResult,
} from '../engine/xlsxParser'
import { Card } from '../ui/Card'
import { TechnicalDetails } from '../ui/TechnicalDetails'

interface QueuedFileItem {
  readonly id: string
  readonly parsed: ParsedUploadResult
  readonly previewSummary: string
  readonly newCount?: number
  readonly updateCount?: number
  readonly unmatchedTypes?: readonly string[]
}

export function ArquivosSnapshotsScreen() {
  const user = useAuthStore((s) => s.user)
  const profile = useAuthStore((s) => s.profile)
  const isDemoUser = (user?.email ?? '').toLowerCase() === 'demo@b3.app'
  const language = usePreferencesStore((s) => s.language)
  const pushToast = useUiStore((s) => s.pushToast)

  const snapshots = usePortfolioStore((s) => s.snapshots)
  const acoes = usePortfolioStore((s) => s.acoes)
  const fiis = usePortfolioStore((s) => s.fiis)
  const rendaFixa = usePortfolioStore((s) => s.rendaFixa)
  const tesouro = usePortfolioStore((s) => s.tesouro)
  const transacoes = usePortfolioStore((s) => s.transacoes)
  const deParaAtivos = usePortfolioStore((s) => s.deParaAtivos)
  const deParaInstituicoes = usePortfolioStore((s) => s.deParaInstituicoes)
  const deParaMovimentacoes = usePortfolioStore((s) => s.deParaMovimentacoes)
  const loadForUser = usePortfolioStore((s) => s.loadForUser)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const backupInputRef = useRef<HTMLInputElement | null>(null)

  const [queue, setQueue] = useState<QueuedFileItem[]>([])
  const [parsing, setParsing] = useState(false)
  const [importing, setImporting] = useState(false)
  const [error, setError] = useState<DataError | null>(null)
  const [clearScopeModal, setClearScopeModal] = useState<'position' | 'transactions' | 'all' | null>(
    null,
  )

  const positionCountInQueue = queue.filter((q) => q.parsed.kind === 'position').length

  const processFiles = async (files: readonly File[]) => {
    if (files.length === 0) return
    setParsing(true)
    setError(null)
    try {
      const posStatus = await getPositionStatus()
      const movSet = new Set(
        deParaMovimentacoes.map(
          (m) => `${normalizeKey(m.col_tipo)}|${normalizeKey(m.col_movimentacao)}`,
        ),
      )

      const added: QueuedFileItem[] = []
      const queuedHashes = new Set<string>()
      for (const qItem of queue) {
        if (qItem.parsed.kind === 'transactions') {
          for (const r of qItem.parsed.rows) queuedHashes.add(r.chaveHash)
        }
      }

      for (const file of files) {
        const buffer = await file.arrayBuffer()
        const parsed = await parseB3Workbook(buffer, file.name)

        if (parsed.kind === 'position') {
          const totalRows =
            parsed.acoes.length +
            parsed.fiis.length +
            parsed.rendaFixa.length +
            parsed.tesouro.length
          const previewSummary =
            posStatus.total_posicao > 0
              ? `Substituir ${posStatus.total_posicao} linhas por ${totalRows} linhas`
              : `Inserir ${totalRows} linhas (posição vazia)`
          added.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            parsed,
            previewSummary,
          })
        } else {
          const hashes = parsed.rows.map((r) => r.chaveHash)
          const existingSet = await findExistingTransactionHashes(hashes)
          let newCount = 0
          let updateCount = 0
          const unmatched = new Set<string>()
          const seenInThisFile = new Set<string>()
          for (const row of parsed.rows) {
            if (
              existingSet.has(row.chaveHash) ||
              queuedHashes.has(row.chaveHash) ||
              seenInThisFile.has(row.chaveHash)
            ) {
              updateCount++
            } else {
              newCount++
            }
            seenInThisFile.add(row.chaveHash)
            queuedHashes.add(row.chaveHash)
            const mk = `${normalizeKey(row.entradaSaida)}|${normalizeKey(row.movimentacao)}`
            if (!movSet.has(mk)) unmatched.add(`${row.entradaSaida} · ${row.movimentacao}`)
          }
          added.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            parsed,
            previewSummary: `${newCount} novos · ${updateCount} a atualizar`,
            newCount,
            updateCount,
            unmatchedTypes: Array.from(unmatched),
          })
        }
      }

      setQueue((prev) => [...prev, ...added])
    } catch (err) {
      setError(normalizeSupabaseError('upload.parse_and_check', err).data)
    } finally {
      setParsing(false)
    }
  }

  const handleImportQueue = async () => {
    if (!user?.id || queue.length === 0) return
    setImporting(true)
    setError(null)
    try {
      const movMap = new Map(
        deParaMovimentacoes.map((m) => [
          `${normalizeKey(m.col_tipo)}|${normalizeKey(m.col_movimentacao)}`,
          m,
        ]),
      )

      // Se houver várias posições na fila, a última vence (§5)
      const positionItems = queue.filter(
        (q): q is QueuedFileItem & { parsed: ParsedPositionFile } => q.parsed.kind === 'position',
      )
      const txItems = queue.filter(
        (q): q is QueuedFileItem & { parsed: ParsedTransactionsFile } =>
          q.parsed.kind === 'transactions',
      )

      if (positionItems.length > 0) {
        const lastPos = positionItems[positionItems.length - 1].parsed
        const totalRows =
          lastPos.acoes.length +
          lastPos.fiis.length +
          lastPos.rendaFixa.length +
          lastPos.tesouro.length
        await replacePositionAtomic(
          {
            nome: lastPos.fileName,
            origem: 'upload',
            linhas: totalRows,
            ignoradas: lastPos.ignoredRows,
            total_acoes: lastPos.totalsCents.acoes / 100,
            total_fiis: lastPos.totalsCents.fiis / 100,
            total_rf: lastPos.totalsCents.rendaFixa / 100,
            total_td: lastPos.totalsCents.tesouro / 100,
            total_pt: lastPos.totalsCents.patrimonio / 100,
          },
          lastPos.acoes,
          lastPos.fiis,
          lastPos.rendaFixa,
          lastPos.tesouro,
        )
      }

      if (txItems.length > 0) {
        const allTxRows = txItems.flatMap((item) =>
          item.parsed.rows.map((r) => {
            const rule = movMap.get(
              `${normalizeKey(r.entradaSaida)}|${normalizeKey(r.movimentacao)}`,
            )
            return {
              col_usuario_id: user.id,
              col_entrada_saida: r.entradaSaida,
              col_data: r.data,
              col_movimentacao: r.movimentacao,
              col_produto: r.produto,
              col_instituicao: r.instituicao,
              col_codigo_negociacao: r.codigoNegociacao,
              col_quantidade: r.quantidade,
              col_preco: r.preco,
              col_valor: r.valor,
              col_chave_normalizada: r.chaveNormalizada,
              col_chave_hash: r.chaveHash,
              col_ticker: r.ticker,
              col_depara_movimentacao_id: rule?.col_id ?? null,
              col_categoria: rule?.col_categoria ?? null,
              col_afeta_caixa: rule?.col_afeta_caixa ?? null,
              col_afeta_qtde: rule?.col_afeta_qtde ?? null,
              col_afeta_pm: rule?.col_afeta_pm ?? null,
              col_afeta_ir: rule?.col_afeta_ir ?? null,
              col_pendente: !rule,
              col_arquivo_origem: r.arquivoOrigem,
            }
          }),
        )
        await upsertTransacoes(allTxRows)
      }

      setQueue([])
      await loadForUser(user.id)
      pushToast({ message: `Importação concluída (${queue.length} arquivo(s)).` })
    } catch (err) {
      setError(normalizeSupabaseError('upload.import_queue', err).data)
    } finally {
      setImporting(false)
    }
  }

  const handleDownloadBackup = () => {
    const today = new Date().toISOString().slice(0, 10)
    const payload = {
      app: 'InvestidorSolitario',
      exportedAt: new Date().toISOString(),
      deParaAtivos,
      deParaInstituicoes,
      deParaMovimentacoes,
      transacoes,
      snapshots,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `investidorsolitario-backup-${today}.json`
    a.click()
    URL.revokeObjectURL(url)
    pushToast({ message: `Backup investidorsolitario-backup-${today}.json gerado.` })
  }

  const handleImportBackup = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user?.id) return
    setError(null)
    try {
      const parsed = JSON.parse(await file.text()) as {
        deParaAtivos?: {
          col_produto: string
          col_ticker: string
          col_nome_produto?: string | null
          col_tipo?: string | null
          col_setor?: string | null
          col_segmento?: string | null
          col_empresa?: string
        }[]
        deParaInstituicoes?: { col_instituicao: string; col_corretora: string }[]
        deParaMovimentacoes?: {
          col_tipo: string
          col_movimentacao: string
          col_categoria?: string | null
          col_afeta_caixa?: string | null
          col_afeta_qtde?: number | null
          col_afeta_pm?: boolean | null
          col_afeta_ir?: string | null
        }[]
      }

      if (parsed.deParaAtivos?.length) {
        await upsertDeParaAtivos(
          parsed.deParaAtivos.map((r) => ({ ...r, col_usuario_id: user.id })),
        )
      }
      if (parsed.deParaInstituicoes?.length) {
        await upsertDeParaInstituicoes(
          parsed.deParaInstituicoes.map((r) => ({ ...r, col_usuario_id: user.id })),
        )
      }
      if (parsed.deParaMovimentacoes?.length) {
        await upsertDeParaMovimentacoes(
          parsed.deParaMovimentacoes.map((r) => ({ ...r, col_usuario_id: user.id })),
        )
      }
      await loadForUser(user.id)
      pushToast({ message: 'Backup importado com sucesso.' })
    } catch (err) {
      setError(normalizeSupabaseError('backup.import', err).data)
    } finally {
      e.target.value = ''
    }
  }

  const handleRestoreExample = async () => {
    if (!user?.id) return
    setError(null)
    try {
      await replacePositionAtomic(
        {
          nome: 'exemplo_investidorsolitario.xlsx',
          origem: 'exemplo',
          linhas: 4,
          ignoradas: 0,
          total_acoes: 12000,
          total_fiis: 10200,
          total_rf: 15450,
          total_td: 11050,
          total_pt: 48700,
        },
        [
          {
            col_produto: 'ITUB4 - ITAU UNIBANCO HOLDING S/A',
            col_instituicao: 'CLEAR CORRETORA - GRUPO XP',
            col_codigo_negociacao: 'ITUB4',
            col_tipo: 'PN',
            col_quantidade: 320,
            col_quantidade_disponivel: 320,
            col_quantidade_indisponivel: 0,
            col_preco_fechamento: 37.5,
            col_valor_atualizado: 12000,
          },
        ],
        [
          {
            col_produto: 'VISC11 - VINCI SHOPPING CENTERS FI IMOBILIÁRIO - FII',
            col_instituicao: 'NU INVEST CORRETORA DE VALORES S.A.',
            col_codigo_negociacao: 'VISC11',
            col_tipo: 'Cotas',
            col_quantidade: 90,
            col_quantidade_disponivel: 90,
            col_quantidade_indisponivel: 0,
            col_preco_fechamento: 113.33,
            col_valor_atualizado: 10200,
          },
        ],
        [
          {
            col_produto: 'CDB - CDB126071CS - BANCO INTER S/A',
            col_instituicao: 'BANCO INTER S/A',
            col_emissor: 'BANCO INTER S/A',
            col_codigo: 'CDB126071CS',
            col_indexador: 'CDI',
            col_vencimento: '2028-06-15',
            col_quantidade: 15,
            col_quantidade_disponivel: 15,
            col_quantidade_indisponivel: 0,
            col_preco_fechamento: 1030,
            col_valor_fechamento: 15450,
            col_fonte_valor: 'FECHAMENTO',
            col_valor_utilizado: 15450,
          },
        ],
        [
          {
            col_produto: 'Tesouro Selic 2028',
            col_instituicao: 'NU INVEST CORRETORA DE VALORES S.A.',
            col_indexador: 'SELIC',
            col_vencimento: '2028-03-01',
            col_quantidade: 0.75,
            col_quantidade_disponivel: 0.75,
            col_quantidade_indisponivel: 0,
            col_valor_aplicado: 10000,
            col_valor_bruto: 11250,
            col_valor_liquido: 11050,
            col_valor_atualizado: 11050,
          },
        ],
      )
      await loadForUser(user.id)
      pushToast({ message: 'Carteira de exemplo carregada.' })
    } catch (err) {
      setError(normalizeSupabaseError('rpc.fn_replace_position.example', err).data)
    }
  }

  const handleConfirmClear = async () => {
    if (!clearScopeModal || !user?.id) return
    const scope = clearScopeModal
    setClearScopeModal(null)
    setError(null)
    try {
      const res = await clearUserData(scope)
      await loadForUser(user.id)
      pushToast({
        message: `Limpeza concluída (${res.deleted_position_rows} posição, ${res.deleted_transaction_rows} transações). DE PARA e preferências preservados.`,
      })
    } catch (err) {
      setError(normalizeSupabaseError('rpc.fn_clear_data', err).data)
    }
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    const files = Array.from(e.dataTransfer.files ?? [])
    void processFiles(files)
  }

  const totalPositions = acoes.length + fiis.length + rendaFixa.length + tesouro.length

  return (
    <>
      {error ? (
        <div className="error-card" role="alert">
          <div style={{ fontSize: 14, fontWeight: 600 }}>Não foi possível carregar os dados.</div>
          <TechnicalDetails
            diagnostic={toTechnicalDiagnostic(error)}
            defaultOpen
            onRetry={() => (user?.id ? void loadForUser(user.id) : undefined)}
          />
        </div>
      ) : null}

      {/* Dropzone multi-arquivo */}
      <Card
        title="Importar arquivos da B3 (.xlsx)"
        explanation="Posição substitui as 4 tabelas via RPC atômica + snapshot; Movimentações fazem upsert pela chave de 5 campos."
        headerAction={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {!isDemoUser ? (
              <>
                <button type="button" className="btn btn-sm" onClick={handleDownloadBackup}>
                  <Download size={13} aria-hidden="true" />
                  Backup JSON
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => backupInputRef.current?.click()}
                >
                  <Upload size={13} aria-hidden="true" />
                  Importar backup
                </button>
              </>
            ) : null}
            <button type="button" className="btn btn-sm" onClick={() => void handleRestoreExample()}>
              <RotateCcw size={13} aria-hidden="true" />
              Restaurar exemplo
            </button>
          </div>
        }
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls"
          multiple
          className="sr-only"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? [])
            e.target.value = ''
            void processFiles(files)
          }}
        />
        <input
          ref={backupInputRef}
          type="file"
          accept=".json"
          className="sr-only"
          onChange={(e) => void handleImportBackup(e)}
        />

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click()
          }}
          style={{
            border: '2px dashed var(--line-2)',
            borderRadius: 'var(--radius-md)',
            padding: '28px 16px',
            textAlign: 'center',
            cursor: 'pointer',
            background: 'var(--bg-1)',
          }}
        >
          <FileSpreadsheet size={28} style={{ color: 'var(--c1)', marginBottom: 8 }} />
          <div style={{ fontWeight: 600, fontSize: 14 }}>
            {parsing ? 'Analisando planilhas...' : 'Selecionar arquivos ou arrastar .xlsx aqui'}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 4 }}>
            Suporta múltiplos arquivos de Movimentações e arquivo de Posição (4 abas).
          </div>
        </div>

        {/* Fila de importação */}
        {queue.length > 0 ? (
          <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {positionCountInQueue > 1 ? (
              <div className="badge badge-warning" style={{ alignSelf: 'flex-start', padding: '6px 10px', height: 'auto' }}>
                Há {positionCountInQueue} arquivos de Posição na fila: apenas o último será aplicado.
              </div>
            ) : null}

            {queue.map((item) => (
              <div
                key={item.id}
                className="card"
                style={{ padding: 12, background: 'var(--bg-1)', display: 'flex', flexDirection: 'column', gap: 6 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className="badge badge-primary">
                      {item.parsed.kind === 'position' ? 'Posição' : 'Movimentações'}
                    </span>
                    <strong>{item.parsed.fileName}</strong>
                    <span className="badge badge-warning">{item.previewSummary}</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm btn-icon"
                    onClick={() => setQueue((prev) => prev.filter((q) => q.id !== item.id))}
                    aria-label="Remover da fila"
                  >
                    <X size={14} />
                  </button>
                </div>

                {item.parsed.kind === 'position' ? (
                  <div style={{ fontSize: 12, color: 'var(--text-2)' }}>
                    Abas: {item.parsed.matchedTabs.join(', ')} · Ações {item.parsed.acoes.length} ·
                    FIIs {item.parsed.fiis.length} · RF {item.parsed.rendaFixa.length} · Tesouro{' '}
                    {item.parsed.tesouro.length} · Ignoradas: {item.parsed.ignoredRows} · PT:{' '}
                    <strong className="mono">
                      {formatCentsBRL(item.parsed.totalsCents.patrimonio, language)}
                    </strong>
                  </div>
                ) : (
                  <div style={{ fontSize: 12, color: 'var(--text-2)' }}>
                    Colunas: {item.parsed.recognizedColumns.join(', ')} · Período:{' '}
                    {item.parsed.minDate ? formatDateLocale(item.parsed.minDate, language) : '—'} →{' '}
                    {item.parsed.maxDate ? formatDateLocale(item.parsed.maxDate, language) : '—'} ·
                    Ignoradas: {item.parsed.ignoredRows}
                    {item.unmatchedTypes && item.unmatchedTypes.length > 0 ? (
                      <div style={{ color: 'var(--c2)', marginTop: 4 }}>
                        Tipos sem DE PARA ({item.unmatchedTypes.length}):{' '}
                        {item.unmatchedTypes.join(', ')}
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            ))}

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void handleImportQueue()}
                disabled={importing}
              >
                {importing ? 'Importando...' : `Importar ${queue.length}`}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setQueue([])}
                disabled={importing}
              >
                Cancelar
              </button>
            </div>
          </div>
        ) : null}
      </Card>

      {/* Card Banco */}
      <Card
        title="Banco de dados (Supabase)"
        explanation="Contagens atuais da conta autenticada com RLS ativa."
        headerAction={<Database size={18} style={{ color: 'var(--c1)' }} />}
      >
        <div className="kpi-grid">
          <div className="kpi-card">
            <span className="card-subtitle">Posição atual</span>
            <span className="kpi-value">{totalPositions}</span>
          </div>
          <div className="kpi-card">
            <span className="card-subtitle">Transações</span>
            <span className="kpi-value">{transacoes.length}</span>
          </div>
          <div className="kpi-card">
            <span className="card-subtitle">Snapshots</span>
            <span className="kpi-value">{snapshots.length}</span>
          </div>
          <div className="kpi-card">
            <span className="card-subtitle">Telefone cadastrado</span>
            <span className="kpi-value" style={{ fontSize: 16 }}>
              {profile?.col_telefone || '—'}
            </span>
          </div>
        </div>
      </Card>

      {/* Snapshots */}
      <Card
        title="Snapshots de posição"
        explanation="Histórico append-only criado a cada importação de posição (data = momento do upload)."
      >
        {snapshots.length === 0 ? (
          <p style={{ fontSize: 13, color: 'var(--text-2)' }}>Nenhum snapshot registrado ainda.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Arquivo</th>
                  <th>Data de carga</th>
                  <th>Origem</th>
                  <th>Linhas</th>
                  <th>Patrimônio</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {snapshots.map((s, idx) => (
                  <tr key={s.id}>
                    <td>{s.nomeArquivo}</td>
                    <td className="mono">{formatDateLocale(s.carregadoEm.slice(0, 10), language)}</td>
                    <td>
                      <span className={`badge ${idx === 0 ? 'badge-primary' : 'badge-neutral'}`}>
                        {idx === 0 ? 'ativo' : s.origem}
                      </span>
                    </td>
                    <td className="mono">{s.qtdLinhas}</td>
                    <td className="mono">{formatCentsBRL(s.totalPatrimonioCents, language)}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={async () => {
                          if (!user?.id) return
                          try {
                            await deleteSnapshotById(s.id)
                            await loadForUser(user.id)
                            pushToast({ message: 'Snapshot excluído.' })
                          } catch (err) {
                            setError(normalizeSupabaseError('tb_snapshots.delete', err).data)
                          }
                        }}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                        Excluir
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Zona de perigo */}
      <Card
        title="Zona de perigo — Limpeza de dados"
        explanation="Limpa posição e/ou transações via fn_clear_data. DE PARA e preferências são sempre mantidos."
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => setClearScopeModal('position')}
          >
            Limpar carteira
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => setClearScopeModal('transactions')}
          >
            Limpar transações
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => setClearScopeModal('all')}
          >
            Limpar tudo
          </button>
        </div>
      </Card>

      {clearScopeModal ? (
        <div
          className="overlay-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setClearScopeModal(null)}
        >
          <div className="overlay-panel" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="overlay-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertTriangle size={18} style={{ color: 'var(--c5)' }} />
                <h2 style={{ fontSize: 16 }}>Confirmar limpeza ({clearScopeModal})</h2>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setClearScopeModal(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="overlay-body">
              <p style={{ fontSize: 13, color: 'var(--text-2)' }}>
                Esta ação remove os registros do escopo selecionado ({clearScopeModal}). Seus mapas
                DE PARA e preferências serão preservados.
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setClearScopeModal(null)}>
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => void handleConfirmClear()}
                >
                  Confirmar limpeza
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
