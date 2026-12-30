import { describe, expect, it } from 'vitest'
import {
  SEED_DEPARA_ATIVOS,
  SEED_DEPARA_INSTITUICOES,
  SEED_DEPARA_MOVIMENTACOES,
} from '../../data/seeds/deParaSeeds'
import { computePortfolio, type EngineInput } from '../portfolioEngine'
import { parseNumericToCents } from '../precision'
import { parseTransactionsFromMatrix } from '../xlsxParser'

function baseInput(overrides: Partial<EngineInput> = {}): EngineInput {
  return {
    acoes: [],
    fiis: [],
    rendaFixa: [],
    tesouro: [],
    transacoes: [],
    snapshots: [],
    deParaAtivos: SEED_DEPARA_ATIVOS,
    deParaInstituicoes: SEED_DEPARA_INSTITUICOES,
    deParaMovimentacoes: SEED_DEPARA_MOVIMENTACOES,
    assetPrefs: [],
    referenceDateIso: '2026-12-29',
    ...overrides,
  }
}

describe('Módulo 07 §6 — Motor de Cálculo Puro', () => {
  it('calcula PM após compras e mantém PM inalterado após venda (com realizado correto)', () => {
    const out = computePortfolio(
      baseInput({
        acoes: [
          {
            id: 'a1',
            produto: 'ITUB4 - ITAU UNIBANCO HOLDING S/A',
            instituicao: 'CLEAR CORRETORA - GRUPO XP',
            conta: '123',
            codigoNegociacao: 'ITUB4',
            tipo: 'PN',
            quantidade: 100,
            quantidadeDisponivel: 100,
            quantidadeIndisponivel: 0,
            precoFechamento: 36,
            valorAtualizadoCents: 360_000,
          },
        ],
        transacoes: [
          {
            id: 't1',
            entradaSaida: 'Credito',
            data: '2026-01-10',
            movimentacao: 'Compra',
            produto: 'ITUB4 - ITAU UNIBANCO HOLDING S/A',
            instituicao: 'CLEAR CORRETORA - GRUPO XP',
            codigoNegociacao: 'ITUB4',
            ticker: 'ITUB4',
            quantidade: 100,
            preco: 30,
            valorCents: 300_000,
            fator: null,
            fileOrder: 1,
          },
          {
            id: 't2',
            entradaSaida: 'Credito',
            data: '2026-02-10',
            movimentacao: 'Compra',
            produto: 'ITUB4 - ITAU UNIBANCO HOLDING S/A',
            instituicao: 'CLEAR CORRETORA - GRUPO XP',
            codigoNegociacao: 'ITUB4',
            ticker: 'ITUB4',
            quantidade: 100,
            preco: 34,
            valorCents: 340_000,
            fator: null,
            fileOrder: 2,
          },
          {
            id: 't3',
            entradaSaida: 'Debito',
            data: '2026-03-10',
            movimentacao: 'Venda',
            produto: 'ITUB4 - ITAU UNIBANCO HOLDING S/A',
            instituicao: 'CLEAR CORRETORA - GRUPO XP',
            codigoNegociacao: 'ITUB4',
            ticker: 'ITUB4',
            quantidade: 100,
            preco: 35,
            valorCents: 350_000,
            fator: null,
            fileOrder: 3,
          },
        ],
      }),
    )

    const itub = out.assets.find((a) => a.ticker === 'ITUB4')
    expect(itub).toBeDefined()
    // PM = (100*30 + 100*34)/200 = 32.00; venda de 100 a 35 não altera PM!
    expect(itub!.pm).toBeCloseTo(32, 6)
    // Realizado = (35 - 32) * 100 = R$ 300,00 (30000 centavos)
    expect(itub!.realizadoCents).toBe(30_000)
    expect(out.metrics.realizadoCents).toBe(30_000)
  })

  it('mantém identidade Lucro com rendimentos = Patrimônio - Aporte Líquido em qualquer escopo', () => {
    const out = computePortfolio(
      baseInput({
        acoes: [
          {
            id: 'a1',
            produto: 'PETR4 - PETROLEO BRASILEIRO S/A - PETROBRAS',
            instituicao: 'CLEAR CORRETORA - GRUPO XP',
            conta: null,
            codigoNegociacao: 'PETR4',
            tipo: 'PN',
            quantidade: 100,
            quantidadeDisponivel: 100,
            quantidadeIndisponivel: 0,
            precoFechamento: 40,
            valorAtualizadoCents: 400_000,
          },
        ],
        transacoes: [
          {
            id: 't1',
            entradaSaida: 'Credito',
            data: '2026-01-15',
            movimentacao: 'Compra',
            produto: 'PETR4 - PETROLEO BRASILEIRO S/A - PETROBRAS',
            instituicao: 'CLEAR CORRETORA - GRUPO XP',
            codigoNegociacao: 'PETR4',
            ticker: 'PETR4',
            quantidade: 100,
            preco: 35,
            valorCents: 350_000,
            fator: null,
            fileOrder: 1,
          },
          {
            id: 't2',
            entradaSaida: 'Credito',
            data: '2026-06-15',
            movimentacao: 'Dividendo',
            produto: 'PETR4 - PETROLEO BRASILEIRO S/A - PETROBRAS',
            instituicao: 'CLEAR CORRETORA - GRUPO XP',
            codigoNegociacao: 'PETR4',
            ticker: 'PETR4',
            quantidade: 100,
            preco: 2.5,
            valorCents: 25_000,
            fator: null,
            fileOrder: 2,
          },
        ],
      }),
    )

    expect(out.metrics.patrimonioCents).toBe(400_000)
    expect(out.metrics.custoAquisicaoCents).toBe(350_000)
    expect(out.metrics.rendimentosCents).toBe(25_000)
    expect(out.metrics.aporteLiquidoCents).toBe(325_000)
    expect(out.metrics.lucroComRendimentosCents).toBe(75_000)
    expect(out.metrics.lucroComRendimentosCents).toBe(
      out.metrics.patrimonioCents - out.metrics.aporteLiquidoCents,
    )
    expect(out.metrics.identityOk).toBe(true)
  })

  it('mantém transferências fora do aporte, taxas sem efeito em custo/PM e exclui eventos sem match', () => {
    const out = computePortfolio(
      baseInput({
        transacoes: [
          {
            id: 't1',
            entradaSaida: 'Credito',
            data: '2026-01-05',
            movimentacao: 'Transferência - Liquidação',
            produto: 'ITSA4 - ITAUSA S/A',
            instituicao: 'CLEAR CORRETORA - GRUPO XP',
            codigoNegociacao: 'ITSA4',
            ticker: 'ITSA4',
            quantidade: 100,
            preco: 10,
            valorCents: 100_000,
            fator: null,
            fileOrder: 1,
          },
          {
            id: 't2',
            entradaSaida: 'Debito',
            data: '2026-02-05',
            movimentacao: 'Cobrança de Taxa Semestral',
            produto: 'Tesouro Selic 2029',
            instituicao: 'CLEAR CORRETORA - GRUPO XP',
            codigoNegociacao: null,
            ticker: 'Tesouro Selic 2029',
            quantidade: 1,
            preco: 15,
            valorCents: 1_500,
            fator: null,
            fileOrder: 2,
          },
          {
            id: 't3',
            entradaSaida: 'Credito',
            data: '2026-03-05',
            movimentacao: 'Evento Desconhecido XYZ',
            produto: 'VALE3 - VALE S.A.',
            instituicao: 'CLEAR CORRETORA - GRUPO XP',
            codigoNegociacao: 'VALE3',
            ticker: 'VALE3',
            quantidade: 10,
            preco: 60,
            valorCents: 60_000,
            fator: null,
            fileOrder: 3,
          },
        ],
      }),
    )

    expect(out.metrics.custoAquisicaoCents).toBe(0)
    expect(out.metrics.aporteLiquidoCents).toBe(0)
    expect(out.metrics.taxasTotalCents).toBe(1_500)
    expect(out.allTransactionsEnriched.find((t) => t.id === 't3')?.isPending).toBe(true)
    expect(out.transactions.find((t) => t.id === 't3')).toBeUndefined()
  })

  it('bate os totais exatos do fixture de posição (PT = R$ 72.087,70)', () => {
    const out = computePortfolio(
      baseInput({
        acoes: [
          {
            id: 'ac1',
            produto: 'ITUB4 - ITAU UNIBANCO HOLDING S/A',
            instituicao: 'CLEAR CORRETORA - GRUPO XP',
            conta: null,
            codigoNegociacao: 'ITUB4',
            tipo: 'PN',
            quantidade: 1,
            quantidadeDisponivel: 1,
            quantidadeIndisponivel: 0,
            precoFechamento: 17791.78,
            valorAtualizadoCents: parseNumericToCents('17791.78'),
          },
        ],
        fiis: [
          {
            id: 'fi1',
            produto: 'VISC11 - VINCI SHOPPING CENTERS FI IMOBILIÁRIO - FII',
            instituicao: 'NU INVEST CORRETORA DE VALORES S.A.',
            conta: null,
            codigoNegociacao: 'VISC11',
            tipo: 'Cotas',
            quantidade: 1,
            quantidadeDisponivel: 1,
            quantidadeIndisponivel: 0,
            precoFechamento: 24838.32,
            valorAtualizadoCents: parseNumericToCents('24838.32'),
          },
        ],
        rendaFixa: [
          {
            id: 'rf1',
            produto: 'CDB - CDB126071CS - BANCO INTER S/A',
            instituicao: 'BANCO INTER S/A',
            emissor: 'BANCO INTER S/A',
            codigo: 'CDB126071CS',
            indexador: 'CDI',
            dataEmissao: '2025-01-01',
            vencimento: '2028-01-01',
            quantidade: 1,
            quantidadeDisponivel: 1,
            quantidadeIndisponivel: 0,
            precoMtm: null,
            valorMtmCents: null,
            precoCurva: null,
            valorCurvaCents: null,
            precoFechamento: 1861.23,
            valorFechamentoCents: parseNumericToCents('1861.23'),
            fonteValor: 'FECHAMENTO',
            valorUtilizadoCents: parseNumericToCents('1861.23'),
          },
        ],
        tesouro: [
          {
            id: 'td1',
            produto: 'Tesouro Selic 2028',
            instituicao: 'NU INVEST CORRETORA DE VALORES S.A.',
            codigoIsin: 'BRSTNCLF0001',
            indexador: 'SELIC',
            vencimento: '2028-03-01',
            quantidade: 2,
            quantidadeDisponivel: 2,
            quantidadeIndisponivel: 0,
            valorAplicadoCents: parseNumericToCents('24000.00'),
            valorBrutoCents: parseNumericToCents('27596.37'),
            valorLiquidoCents: parseNumericToCents('26800.00'),
            valorAtualizadoCents: parseNumericToCents('27596.37'),
          },
        ],
      }),
    )

    expect(out.metrics.patrimonioCents).toBe(7_208_770)
  })

  it('calcula Dietz corretamente com 2 snapshots', () => {
    const out = computePortfolio(
      baseInput({
        snapshots: [
          {
            id: 's1',
            nomeArquivo: 'snap1.xlsx',
            carregadoEm: '2026-01-01T12:00:00Z',
            origem: 'upload',
            qtdLinhas: 4,
            qtdLinhasIgnoradas: 0,
            totalAcoesCents: 1_000_000,
            totalFiisCents: 0,
            totalRendaFixaCents: 0,
            totalTesouroCents: 0,
            totalPatrimonioCents: 1_000_000, // R$ 10.000
          },
          {
            id: 's2',
            nomeArquivo: 'snap2.xlsx',
            carregadoEm: '2026-06-01T12:00:00Z',
            origem: 'upload',
            qtdLinhas: 4,
            qtdLinhasIgnoradas: 0,
            totalAcoesCents: 1_320_000,
            totalFiisCents: 0,
            totalRendaFixaCents: 0,
            totalTesouroCents: 0,
            totalPatrimonioCents: 1_320_000, // R$ 13.200
          },
        ],
        transacoes: [
          {
            id: 't1',
            entradaSaida: 'Credito',
            data: '2026-03-01',
            movimentacao: 'Compra',
            produto: 'ITUB4 - ITAU UNIBANCO HOLDING S/A',
            instituicao: 'CLEAR CORRETORA - GRUPO XP',
            codigoNegociacao: 'ITUB4',
            ticker: 'ITUB4',
            quantidade: 50,
            preco: 40,
            valorCents: 200_000, // F = R$ 2.000
            fator: null,
            fileOrder: 1,
          },
        ],
      }),
    )

    // Dietz = (13200 - 10000 - 2000) / (10000 + 2000/2) = 1200 / 11000 = 10.90909%
    expect(out.evolution).toHaveLength(2)
    expect(out.metrics.dietzPct).not.toBeNull()
    expect(out.metrics.dietzPct!).toBeCloseTo(10.909, 2)
  })

  it('parser de movimentações lê os 8 eventos do fixture B3Movimentacoes2020 corretamente', async () => {
    const matrix: unknown[][] = [
      ['Entrada/Saída', 'Data', 'Movimentação', 'Produto', 'Instituição', 'Quantidade', 'Preço unitário', 'Valor da Operação'],
      ['Credito', '22/12/2020', 'Transferência - Liquidação', 'AZUL4 - AZUL', 'CLEAR', 5, '38.38', '191.90'],
      ['Credito', '22/12/2020', 'Transferência - Liquidação', 'ITSA4 - ITAUSA S/A', 'CLEAR', 22, '11.60', '255.20'],
      ['Credito', '22/12/2020', 'Transferência - Liquidação', 'MCDC34 - MCDONALDS CORP.', 'CLEAR', 5, '54.43', '272.15'],
      ['Credito', '22/12/2020', 'Transferência - Liquidação', 'TAEE4 - TRANSMISSORA ALIANCA', 'CLEAR', 20, '11.21', '224.20'],
      ['Credito', '22/12/2020', 'Transferência - Liquidação', 'VISC11 - VINCI SHOPPING', 'NU INVEST CORRETORA', 3, '113.40', '340.20'],
      ['Credito', '21/12/2020', 'Compra', 'Tesouro Prefixado 2026', 'CLEAR', '0.07', '722.97', '50.61'],
      ['Credito', '21/12/2020', 'Compra', 'Tesouro Prefixado com Juros Semestrais 2031', 'NU INVEST CORRETORA', '0.04', '1,233.25', '49.33'],
      ['Credito', '21/12/2020', 'Compra', 'Tesouro Selic 2025', 'NU INVEST CORRETORA', '0.01', '10,678.13', '106.78'],
    ]

    const parsed = await parseTransactionsFromMatrix(matrix, 'B3Movimentacoes2020.xlsx')
    expect(parsed.rows).toHaveLength(8)
    expect(parsed.rows[6].preco).toBeCloseTo(1233.25, 2)
    expect(parsed.rows[7].preco).toBeCloseTo(10678.13, 2)
    expect(parsed.rows[5].quantidade).toBeCloseTo(0.07, 4)
    expect(parsed.rows[0].chaveHash).toHaveLength(64)
  })
})
