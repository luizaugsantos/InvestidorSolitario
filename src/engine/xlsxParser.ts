/**
 * Parser client-side de planilhas B3 (.xlsx) usando SheetJS (§3 e §4 Módulo 05).
 * Suporta:
 * - Posição (4 abas: Ações, Fundo de Investimento, Renda Fixa, Tesouro Direto)
 * - Movimentações (Layout Novo e Layout Antigo com detecção inteligente de cabeçalho)
 */
import * as XLSX from 'xlsx'
import { buildNormalizedTransactionKey, normalizeKey, sha256Hex } from './normalize'
import { parseNumericToCents } from './precision'

export function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export function cleanText(value: unknown): string {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Parsing flexível de dinheiro/número (§4):
 * Remove R$/espaços, aceita `1,233.25` e `1.233,25` pelo último separador,
 * `0.07` fracionário, e `-` → null.
 */
export function parseFlexibleNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null
  }
  const raw = String(value)
    .replace(/R\$/gi, '')
    .replace(/\s+/g, '')
    .trim()

  if (!raw || raw === '-' || raw === '—' || raw === 'N/A') return null

  const lastComma = raw.lastIndexOf(',')
  const lastDot = raw.lastIndexOf('.')

  let normalized = raw
  if (lastComma > -1 && lastDot > -1) {
    if (lastComma > lastDot) {
      // Formato BR: 1.233,25
      normalized = raw.replace(/\./g, '').replace(',', '.')
    } else {
      // Formato US: 1,233.25
      normalized = raw.replace(/,/g, '')
    }
  } else if (lastComma > -1) {
    // Só vírgula: se tem 3 dígitos exatos após vírgula e >1 vírgula, é milhar; senão decimal
    const parts = raw.split(',')
    if (parts.length === 2 && parts[1].length <= 8) {
      normalized = raw.replace(',', '.')
    } else {
      normalized = raw.replace(/,/g, '')
    }
  }

  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : null
}

/**
 * Converte data Excel serial, DD/MM/AAAA ou ISO (YYYY-MM-DD) para ISO YYYY-MM-DD.
 */
export function parseFlexibleDateIso(value: unknown): string | null {
  if (value === null || value === undefined) return null
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10)
  }
  if (typeof value === 'number' && value > 20000 && value < 80000) {
    const parsed = XLSX.SSF.parse_date_code(value)
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${String(parsed.y).padStart(4, '0')}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`
    }
  }
  const str = String(value).trim()
  if (!str || str === '-') return null

  const br = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(str)
  if (br) {
    return `${br[3]}-${br[2].padStart(2, '0')}-${br[1].padStart(2, '0')}`
  }
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(str)
  if (iso) {
    return `${iso[1]}-${iso[2]}-${iso[3]}`
  }
  return null
}

/* ---------- Tipos de saída do parser ---------- */

export interface ParsedPosicaoAcao {
  readonly col_produto: string
  readonly col_instituicao: string
  readonly col_conta: string | null
  readonly col_codigo_negociacao: string
  readonly col_cnpj_empresa: string | null
  readonly col_codigo_isin: string | null
  readonly col_tipo: string | null
  readonly col_escriturador: string | null
  readonly col_quantidade: number
  readonly col_quantidade_disponivel: number
  readonly col_quantidade_indisponivel: number
  readonly col_motivo: string | null
  readonly col_preco_fechamento: number
  readonly col_valor_atualizado: number
}

export interface ParsedPosicaoFii extends ParsedPosicaoAcao {
  readonly col_cnpj_fundo: string | null
  readonly col_administrador: string | null
  readonly col_tipo: string
}

export interface ParsedPosicaoRendaFixa {
  readonly col_produto: string
  readonly col_instituicao: string
  readonly col_emissor: string | null
  readonly col_codigo: string | null
  readonly col_indexador: string | null
  readonly col_tipo_regime: string | null
  readonly col_data_emissao: string | null
  readonly col_vencimento: string | null
  readonly col_quantidade: number
  readonly col_quantidade_disponivel: number
  readonly col_quantidade_indisponivel: number
  readonly col_motivo: string | null
  readonly col_contraparte: string | null
  readonly col_preco_mtm: number | null
  readonly col_valor_mtm: number | null
  readonly col_preco_curva: number | null
  readonly col_valor_curva: number | null
  readonly col_preco_fechamento: number | null
  readonly col_valor_fechamento: number | null
  readonly col_fonte_valor: 'MTM' | 'CURVA' | 'FECHAMENTO'
  readonly col_valor_utilizado: number
}

export interface ParsedPosicaoTesouro {
  readonly col_produto: string
  readonly col_instituicao: string
  readonly col_codigo_isin: string | null
  readonly col_indexador: string | null
  readonly col_vencimento: string | null
  readonly col_quantidade: number
  readonly col_quantidade_disponivel: number
  readonly col_quantidade_indisponivel: number
  readonly col_motivo: string | null
  readonly col_valor_aplicado: number
  readonly col_valor_bruto: number
  readonly col_valor_liquido: number
  readonly col_valor_atualizado: number
}

export interface ParsedPositionFile {
  readonly kind: 'position'
  readonly fileName: string
  readonly acoes: readonly ParsedPosicaoAcao[]
  readonly fiis: readonly ParsedPosicaoFii[]
  readonly rendaFixa: readonly ParsedPosicaoRendaFixa[]
  readonly tesouro: readonly ParsedPosicaoTesouro[]
  readonly ignoredRows: number
  readonly totalsCents: {
    readonly acoes: number
    readonly fiis: number
    readonly rendaFixa: number
    readonly tesouro: number
    readonly patrimonio: number
  }
  readonly matchedTabs: readonly string[]
}

export interface ParsedTransactionRow {
  readonly entradaSaida: 'Credito' | 'Debito'
  readonly data: string
  readonly movimentacao: string
  readonly produto: string
  readonly instituicao: string
  readonly codigoNegociacao: string | null
  readonly ticker: string
  readonly quantidade: number
  readonly preco: number
  readonly valor: number
  readonly chaveNormalizada: string
  readonly chaveHash: string
  readonly arquivoOrigem: string
}

export interface ParsedTransactionsFile {
  readonly kind: 'transactions'
  readonly fileName: string
  readonly rows: readonly ParsedTransactionRow[]
  readonly ignoredRows: number
  readonly recognizedColumns: readonly string[]
  readonly minDate: string | null
  readonly maxDate: string | null
}

export type ParsedUploadResult = ParsedPositionFile | ParsedTransactionsFile

function isTotalOrEmptyRow(cells: unknown[]): boolean {
  const nonEmpty = cells.map((c) => cleanText(c)).filter(Boolean)
  if (nonEmpty.length === 0) return true
  const first = normalizeHeader(nonEmpty[0])
  return first === 'total' || first.startsWith('total ') || first === 'subtotal'
}

function getSheetRows(wb: XLSX.WorkBook, sheetName: string): unknown[][] {
  const sheet = wb.Sheets[sheetName]
  if (!sheet) return []
  return XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: true,
    defval: null,
  })
}

function findColumnIndex(headers: string[], aliases: readonly string[], used: Set<number>): number {
  // 1. Match exato
  for (const alias of aliases) {
    const idx = headers.findIndex((h, i) => !used.has(i) && h === alias)
    if (idx !== -1) {
      used.add(idx)
      return idx
    }
  }
  // 2. Match substring
  for (const alias of aliases) {
    const idx = headers.findIndex((h, i) => !used.has(i) && h.includes(alias))
    if (idx !== -1) {
      used.add(idx)
      return idx
    }
  }
  return -1
}

function mapPositionSheet(rows: unknown[][]): {
  headers: string[]
  dataRows: unknown[][]
  ignored: number
} {
  let headerRowIdx = -1
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const cells = (rows[i] ?? []).map(normalizeHeader)
    if (cells.some((c) => c.includes('produto')) && cells.filter(Boolean).length >= 3) {
      headerRowIdx = i
      break
    }
  }
  if (headerRowIdx === -1) return { headers: [], dataRows: [], ignored: 0 }

  const headers = (rows[headerRowIdx] ?? []).map(normalizeHeader)
  const dataRows: unknown[][] = []
  let ignored = 0

  for (let i = headerRowIdx + 1; i < rows.length; i++) {
    const row = rows[i] ?? []
    if (isTotalOrEmptyRow(row)) {
      if (row.some((c) => cleanText(c) !== '')) ignored++
      continue
    }
    dataRows.push(row)
  }

  return { headers, dataRows, ignored }
}

function colByName(headers: string[], row: unknown[], ...candidates: string[]): unknown {
  for (const c of candidates) {
    const exact = headers.indexOf(c)
    if (exact !== -1) return row[exact]
  }
  for (const c of candidates) {
    const partial = headers.findIndex((h) => h.includes(c))
    if (partial !== -1) return row[partial]
  }
  return null
}

function parsePositionWorkbook(wb: XLSX.WorkBook, fileName: string): ParsedPositionFile {
  const sheetNames = wb.SheetNames
  const findTab = (token: string) =>
    sheetNames.find((name) => normalizeHeader(name).includes(token))

  const acoesTab = findTab('acoe')
  const fiisTab = findTab('fundo')
  const rfTab = findTab('renda')
  const tdTab = findTab('tesouro')

  const matchedTabs = [acoesTab, fiisTab, rfTab, tdTab].filter((x): x is string => Boolean(x))
  let ignoredRows = 0

  const acoes: ParsedPosicaoAcao[] = []
  if (acoesTab) {
    const { headers, dataRows, ignored } = mapPositionSheet(getSheetRows(wb, acoesTab))
    ignoredRows += ignored
    for (const row of dataRows) {
      const produto = cleanText(colByName(headers, row, 'produto'))
      const codigo = cleanText(colByName(headers, row, 'codigo de negociacao', 'codigo'))
      if (!produto && !codigo) {
        ignoredRows++
        continue
      }
      const qtd = parseFlexibleNumber(colByName(headers, row, 'quantidade')) ?? 0
      const disp = parseFlexibleNumber(colByName(headers, row, 'quantidade disponivel', 'qtd disponivel')) ?? qtd
      const indisp = parseFlexibleNumber(colByName(headers, row, 'quantidade indisponivel', 'qtd indisponivel')) ?? 0
      const preco = parseFlexibleNumber(colByName(headers, row, 'preco de fechamento', 'preco')) ?? 0
      const valor = parseFlexibleNumber(colByName(headers, row, 'valor atualizado', 'valor')) ?? Number((qtd * preco).toFixed(2))

      acoes.push({
        col_produto: produto || codigo,
        col_instituicao: cleanText(colByName(headers, row, 'instituicao')) || 'N/I',
        col_conta: cleanText(colByName(headers, row, 'conta')) || null,
        col_codigo_negociacao: codigo || produto.split(' - ')[0].trim(),
        col_cnpj_empresa: cleanText(colByName(headers, row, 'cnpj da empresa', 'cnpj')) || null,
        col_codigo_isin: cleanText(colByName(headers, row, 'codigo isin', 'isin')) || null,
        col_tipo: cleanText(colByName(headers, row, 'tipo')) || null,
        col_escriturador: cleanText(colByName(headers, row, 'escriturador')) || null,
        col_quantidade: qtd,
        col_quantidade_disponivel: disp,
        col_quantidade_indisponivel: indisp,
        col_motivo: cleanText(colByName(headers, row, 'motivo')) || null,
        col_preco_fechamento: preco,
        col_valor_atualizado: valor,
      })
    }
  }

  const fiis: ParsedPosicaoFii[] = []
  if (fiisTab) {
    const { headers, dataRows, ignored } = mapPositionSheet(getSheetRows(wb, fiisTab))
    ignoredRows += ignored
    for (const row of dataRows) {
      const produto = cleanText(colByName(headers, row, 'produto'))
      const codigo = cleanText(colByName(headers, row, 'codigo de negociacao', 'codigo'))
      if (!produto && !codigo) {
        ignoredRows++
        continue
      }
      const qtd = parseFlexibleNumber(colByName(headers, row, 'quantidade')) ?? 0
      const disp = parseFlexibleNumber(colByName(headers, row, 'quantidade disponivel', 'qtd disponivel')) ?? qtd
      const indisp = parseFlexibleNumber(colByName(headers, row, 'quantidade indisponivel', 'qtd indisponivel')) ?? 0
      const preco = parseFlexibleNumber(colByName(headers, row, 'preco de fechamento', 'preco')) ?? 0
      const valor = parseFlexibleNumber(colByName(headers, row, 'valor atualizado', 'valor')) ?? Number((qtd * preco).toFixed(2))

      fiis.push({
        col_produto: produto || codigo,
        col_instituicao: cleanText(colByName(headers, row, 'instituicao')) || 'N/I',
        col_conta: cleanText(colByName(headers, row, 'conta')) || null,
        col_codigo_negociacao: codigo || produto.split(' - ')[0].trim(),
        col_cnpj_empresa: cleanText(colByName(headers, row, 'cnpj da empresa')) || null,
        col_cnpj_fundo: cleanText(colByName(headers, row, 'cnpj do fundo', 'cnpj')) || null,
        col_administrador: cleanText(colByName(headers, row, 'administrador')) || null,
        col_codigo_isin: cleanText(colByName(headers, row, 'codigo isin', 'isin')) || null,
        col_tipo: cleanText(colByName(headers, row, 'tipo')) || 'Cotas',
        col_escriturador: cleanText(colByName(headers, row, 'escriturador')) || null,
        col_quantidade: qtd,
        col_quantidade_disponivel: disp,
        col_quantidade_indisponivel: indisp,
        col_motivo: cleanText(colByName(headers, row, 'motivo')) || null,
        col_preco_fechamento: preco,
        col_valor_atualizado: valor,
      })
    }
  }

  const rendaFixa: ParsedPosicaoRendaFixa[] = []
  if (rfTab) {
    const { headers, dataRows, ignored } = mapPositionSheet(getSheetRows(wb, rfTab))
    ignoredRows += ignored
    for (const row of dataRows) {
      const produto = cleanText(colByName(headers, row, 'produto'))
      const codigo = cleanText(colByName(headers, row, 'codigo'))
      if (!produto && !codigo) {
        ignoredRows++
        continue
      }
      const qtd = parseFlexibleNumber(colByName(headers, row, 'quantidade')) ?? 0
      const disp = parseFlexibleNumber(colByName(headers, row, 'quantidade disponivel', 'qtd disponivel')) ?? qtd
      const indisp = parseFlexibleNumber(colByName(headers, row, 'quantidade indisponivel', 'qtd indisponivel')) ?? 0

      const precoMtm = parseFlexibleNumber(colByName(headers, row, 'preco atualizado mtm', 'preco mtm'))
      const valorMtm = parseFlexibleNumber(colByName(headers, row, 'valor atualizado mtm', 'valor mtm'))
      const precoCurva = parseFlexibleNumber(colByName(headers, row, 'preco atualizado curva', 'preco curva'))
      const valorCurva = parseFlexibleNumber(colByName(headers, row, 'valor atualizado curva', 'valor curva'))
      const precoFech = parseFlexibleNumber(colByName(headers, row, 'preco atualizado fechamento', 'preco de fechamento', 'preco fechamento'))
      const valorFech = parseFlexibleNumber(colByName(headers, row, 'valor atualizado fechamento', 'valor de fechamento', 'valor fechamento', 'valor atualizado'))

      let fonte: 'MTM' | 'CURVA' | 'FECHAMENTO' = 'FECHAMENTO'
      let valorUtilizado = valorFech ?? 0
      if (valorMtm !== null && valorMtm > 0) {
        fonte = 'MTM'
        valorUtilizado = valorMtm
      } else if (valorCurva !== null && valorCurva > 0) {
        fonte = 'CURVA'
        valorUtilizado = valorCurva
      }

      rendaFixa.push({
        col_produto: produto || codigo,
        col_instituicao: cleanText(colByName(headers, row, 'instituicao')) || 'N/I',
        col_emissor: cleanText(colByName(headers, row, 'emissor')) || null,
        col_codigo: codigo || null,
        col_indexador: cleanText(colByName(headers, row, 'indexador')) || null,
        col_tipo_regime: cleanText(colByName(headers, row, 'tipo de regime', 'regime')) || null,
        col_data_emissao: parseFlexibleDateIso(colByName(headers, row, 'data de emissao', 'emissao')),
        col_vencimento: parseFlexibleDateIso(colByName(headers, row, 'vencimento')),
        col_quantidade: qtd,
        col_quantidade_disponivel: disp,
        col_quantidade_indisponivel: indisp,
        col_motivo: cleanText(colByName(headers, row, 'motivo')) || null,
        col_contraparte: cleanText(colByName(headers, row, 'contraparte')) || null,
        col_preco_mtm: precoMtm,
        col_valor_mtm: valorMtm,
        col_preco_curva: precoCurva,
        col_valor_curva: valorCurva,
        col_preco_fechamento: precoFech,
        col_valor_fechamento: valorFech,
        col_fonte_valor: fonte,
        col_valor_utilizado: valorUtilizado,
      })
    }
  }

  const tesouro: ParsedPosicaoTesouro[] = []
  if (tdTab) {
    const { headers, dataRows, ignored } = mapPositionSheet(getSheetRows(wb, tdTab))
    ignoredRows += ignored
    for (const row of dataRows) {
      const produto = cleanText(colByName(headers, row, 'produto'))
      if (!produto) {
        ignoredRows++
        continue
      }
      const qtd = parseFlexibleNumber(colByName(headers, row, 'quantidade')) ?? 0
      const disp = parseFlexibleNumber(colByName(headers, row, 'quantidade disponivel', 'qtd disponivel')) ?? qtd
      const indisp = parseFlexibleNumber(colByName(headers, row, 'quantidade indisponivel', 'qtd indisponivel')) ?? 0
      const aplicado = parseFlexibleNumber(colByName(headers, row, 'valor aplicado')) ?? 0
      const bruto = parseFlexibleNumber(colByName(headers, row, 'valor bruto')) ?? 0
      const liquido = parseFlexibleNumber(colByName(headers, row, 'valor liquido')) ?? 0
      const atualizado = parseFlexibleNumber(colByName(headers, row, 'valor atualizado')) ?? bruto

      tesouro.push({
        col_produto: produto,
        col_instituicao: cleanText(colByName(headers, row, 'instituicao')) || 'N/I',
        col_codigo_isin: cleanText(colByName(headers, row, 'codigo isin', 'isin')) || null,
        col_indexador: cleanText(colByName(headers, row, 'indexador')) || null,
        col_vencimento: parseFlexibleDateIso(colByName(headers, row, 'vencimento')),
        col_quantidade: qtd,
        col_quantidade_disponivel: disp,
        col_quantidade_indisponivel: indisp,
        col_motivo: cleanText(colByName(headers, row, 'motivo')) || null,
        col_valor_aplicado: aplicado,
        col_valor_bruto: bruto,
        col_valor_liquido: liquido,
        col_valor_atualizado: atualizado,
      })
    }
  }

  const acoesCents = acoes.reduce((acc, r) => acc + parseNumericToCents(r.col_valor_atualizado), 0)
  const fiisCents = fiis.reduce((acc, r) => acc + parseNumericToCents(r.col_valor_atualizado), 0)
  const rfCents = rendaFixa.reduce((acc, r) => acc + parseNumericToCents(r.col_valor_utilizado), 0)
  const tdCents = tesouro.reduce((acc, r) => acc + parseNumericToCents(r.col_valor_atualizado), 0)

  return {
    kind: 'position',
    fileName,
    acoes,
    fiis,
    rendaFixa,
    tesouro,
    ignoredRows,
    totalsCents: {
      acoes: acoesCents,
      fiis: fiisCents,
      rendaFixa: rfCents,
      tesouro: tdCents,
      patrimonio: acoesCents + fiisCents + rfCents + tdCents,
    },
    matchedTabs,
  }
}

/* ---------- Parser de Movimentações (§4) ---------- */

const HEADER_TOKENS = [
  'data',
  'moviment',
  'negocio',
  'produto',
  'institu',
  'quantidade',
  'preco',
  'valor',
  'entrada',
  'saida',
  'codigo',
  'tipo',
  'credito',
  'debito',
]

const TX_ALIASES = {
  data: ['data do negocio', 'data negocio', 'data'],
  movimentacao: ['tipo de movimentacao', 'tipo movimentacao', 'movimentacao', 'movimento', 'tipo'],
  entradaSaida: ['entrada/saida', 'entrada saida', 'entrada', 'credito/debito', 'natureza'],
  preco: ['preco unitario', 'preco unit', 'preco', 'valor unitario', 'pu'],
  valor: ['valor da operacao', 'valor operacao', 'valor total', 'valor', 'total'],
  quantidade: ['quantidade', 'qtde', 'qtd'],
  produto: ['produto', 'titulo', 'ativo'],
  codigo: ['codigo de negociacao', 'codigo', 'ticker', 'simbolo'],
  instituicao: ['instituicao', 'corretora', 'banco'],
} as const

function detectHeaderRow(rows: unknown[][]): { index: number; score: number } {
  let bestIdx = -1
  let bestScore = 0

  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    const cells = (rows[i] ?? []).map(normalizeHeader)
    const nonEmpty = cells.filter(Boolean)
    if (nonEmpty.length < 3) continue

    let score = 0
    let dateCellIdx = -1
    let movCellIdx = -1

    cells.forEach((cell, idx) => {
      if (!cell) return
      if (HEADER_TOKENS.some((tok) => cell.includes(tok))) {
        score += 1
      }
      if (dateCellIdx === -1 && cell.includes('data')) {
        dateCellIdx = idx
      }
      if (
        movCellIdx === -1 &&
        idx !== dateCellIdx &&
        (cell.includes('moviment') || cell.includes('movimento'))
      ) {
        movCellIdx = idx
      }
    })

    // +6 se houver célula de data E outra de movimentação separadas (§4)
    if (dateCellIdx !== -1 && movCellIdx !== -1 && dateCellIdx !== movCellIdx) {
      score += 6
    }

    if (score > bestScore) {
      bestScore = score
      bestIdx = i
    }
  }

  return { index: bestIdx, score: bestScore }
}

function inferEntradaSaida(rawValue: unknown, movimentacao: string): 'Credito' | 'Debito' {
  const norm = normalizeHeader(rawValue)
  if (norm) {
    if (norm.includes('saida') || norm.includes('debito') || norm === 'd' || norm === 's') {
      return 'Debito'
    }
    return 'Credito'
  }
  const movNorm = normalizeHeader(movimentacao)
  if (
    movNorm.includes('venda') ||
    movNorm.includes('resgate') ||
    movNorm.includes('taxa') ||
    movNorm.includes('debito')
  ) {
    return 'Debito'
  }
  return 'Credito'
}

export async function parseTransactionsFromMatrix(
  rows: unknown[][],
  fileName: string,
): Promise<ParsedTransactionsFile> {
  const detected = detectHeaderRow(rows)
  if (detected.index === -1 || detected.score < 8) {
    const sampleHeaders = (rows[0] ?? []).map(cleanText).filter(Boolean).join(', ')
    throw new Error(
      `Layout de movimentações não reconhecido em "${fileName}". Cabeçalhos encontrados: [${sampleHeaders || 'nenhum'}]`,
    )
  }

  const rawHeaders = (rows[detected.index] ?? []).map(cleanText)
  const headers = rawHeaders.map(normalizeHeader)
  const used = new Set<number>()

  const idxData = findColumnIndex(headers, TX_ALIASES.data, used)
  const idxMov = findColumnIndex(headers, TX_ALIASES.movimentacao, used)
  const idxES = findColumnIndex(headers, TX_ALIASES.entradaSaida, used)
  const idxPreco = findColumnIndex(headers, TX_ALIASES.preco, used)
  const idxValor = findColumnIndex(headers, TX_ALIASES.valor, used)
  const idxQtd = findColumnIndex(headers, TX_ALIASES.quantidade, used)
  const idxProd = findColumnIndex(headers, TX_ALIASES.produto, used)
  const idxCod = findColumnIndex(headers, TX_ALIASES.codigo, used)
  const idxInst = findColumnIndex(headers, TX_ALIASES.instituicao, used)

  if (idxData === -1 || idxMov === -1) {
    throw new Error(
      `Colunas essenciais (Data/Movimentação) ausentes em "${fileName}". Cabeçalhos encontrados: [${rawHeaders.filter(Boolean).join(', ')}]`,
    )
  }

  const recognizedColumns = [
    idxData !== -1 ? `Data (${rawHeaders[idxData]})` : null,
    idxMov !== -1 ? `Movimentação (${rawHeaders[idxMov]})` : null,
    idxES !== -1 ? `Entrada/Saída (${rawHeaders[idxES]})` : null,
    idxProd !== -1 ? `Produto (${rawHeaders[idxProd]})` : null,
    idxCod !== -1 ? `Código (${rawHeaders[idxCod]})` : null,
    idxInst !== -1 ? `Instituição (${rawHeaders[idxInst]})` : null,
    idxQtd !== -1 ? `Quantidade (${rawHeaders[idxQtd]})` : null,
    idxPreco !== -1 ? `Preço (${rawHeaders[idxPreco]})` : null,
    idxValor !== -1 ? `Valor (${rawHeaders[idxValor]})` : null,
  ].filter((x): x is string => Boolean(x))

  const parsedRows: ParsedTransactionRow[] = []
  let ignoredRows = 0
  let minDate: string | null = null
  let maxDate: string | null = null

  for (let i = detected.index + 1; i < rows.length; i++) {
    const row = rows[i] ?? []
    if (isTotalOrEmptyRow(row)) {
      if (row.some((c) => cleanText(c) !== '')) ignoredRows++
      continue
    }

    const dataIso = parseFlexibleDateIso(row[idxData])
    const movimentacao = cleanText(row[idxMov])
    if (!dataIso || !movimentacao) {
      ignoredRows++
      continue
    }

    const codigoRaw = idxCod !== -1 ? cleanText(row[idxCod]) : ''
    const produtoRaw = idxProd !== -1 ? cleanText(row[idxProd]) : ''
    const produto = produtoRaw || codigoRaw || 'N/I'
    const instituicao = idxInst !== -1 ? cleanText(row[idxInst]) || 'N/I' : 'N/I'
    const entradaSaida = inferEntradaSaida(idxES !== -1 ? row[idxES] : null, movimentacao)

    const qtd = (idxQtd !== -1 ? parseFlexibleNumber(row[idxQtd]) : null) ?? 0
    const preco = (idxPreco !== -1 ? parseFlexibleNumber(row[idxPreco]) : null) ?? 0
    const valorRaw = idxValor !== -1 ? parseFlexibleNumber(row[idxValor]) : null
    const valor = valorRaw !== null ? valorRaw : Number((qtd * preco).toFixed(2))

    // Ticker = Código, senão prefixo antes de " - "; Tesouro sem código usa nome do produto
    let ticker = codigoRaw
    if (!ticker) {
      if (normalizeKey(produto).startsWith('tesouro')) {
        ticker = produto
      } else if (produto.includes(' - ')) {
        ticker = produto.split(' - ')[0].trim()
      } else {
        ticker = produto
      }
    }

    const chaveNormalizada = buildNormalizedTransactionKey({
      entradaSaida,
      data: dataIso,
      movimentacao,
      produto,
      instituicao,
    })
    const chaveHash = await sha256Hex(chaveNormalizada)

    if (!minDate || dataIso < minDate) minDate = dataIso
    if (!maxDate || dataIso > maxDate) maxDate = dataIso

    parsedRows.push({
      entradaSaida,
      data: dataIso,
      movimentacao,
      produto,
      instituicao,
      codigoNegociacao: codigoRaw || null,
      ticker,
      quantidade: qtd,
      preco,
      valor,
      chaveNormalizada,
      chaveHash,
      arquivoOrigem: fileName,
    })
  }

  return {
    kind: 'transactions',
    fileName,
    rows: parsedRows,
    ignoredRows,
    recognizedColumns,
    minDate,
    maxDate,
  }
}

export async function parseB3Workbook(
  buffer: ArrayBuffer,
  fileName: string,
): Promise<ParsedUploadResult> {
  const wb = XLSX.read(buffer, { type: 'array', cellDates: false })
  const normalizedNames = wb.SheetNames.map(normalizeHeader)
  const positionHits = ['acoe', 'fundo', 'renda', 'tesouro'].filter((tok) =>
    normalizedNames.some((n) => n.includes(tok)),
  )

  if (positionHits.length >= 2 || (positionHits.length === 1 && wb.SheetNames.length > 1)) {
    return parsePositionWorkbook(wb, fileName)
  }

  // Caso contrário, tenta Movimentações na primeira aba
  const firstSheet = wb.SheetNames[0]
  if (!firstSheet) {
    throw new Error(`Planilha "${fileName}" não possui abas.`)
  }
  const matrix = getSheetRows(wb, firstSheet)
  return parseTransactionsFromMatrix(matrix, fileName)
}
