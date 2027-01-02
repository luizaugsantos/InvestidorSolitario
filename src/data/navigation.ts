/**
 * Árvore exata de navegação (§4.1 — 20 telas-folha).
 * Proibido criar tela Série Histórica ou telas fora desta árvore (§4.3).
 */

export type NavSectionKind = 'visual' | 'advanced' | 'config'

export interface NavLeafItem {
  readonly id: string
  readonly path: string
  readonly labelKey: string
  readonly descriptionKey: string
  readonly section: NavSectionKind
  readonly groupLabelKey: string
  readonly subgroupLabelKey?: string
  readonly showPendingBadge?: boolean
}

export interface NavSubgroup {
  readonly id: string
  readonly labelKey: string
  readonly items: readonly NavLeafItem[]
}

export const VISUAL_ANALYSIS_ITEMS: readonly NavLeafItem[] = [
  {
    id: 'visao-geral',
    path: '/analises/visao-geral',
    labelKey: 'nav.leaves.visaoGeral',
    descriptionKey: 'screens.visaoGeral.summary',
    section: 'visual',
    groupLabelKey: 'nav.groups.analisesVisuais',
  },
  {
    id: 'alocacoes',
    path: '/analises/alocacoes',
    labelKey: 'nav.leaves.alocacoes',
    descriptionKey: 'screens.alocacoes.summary',
    section: 'visual',
    groupLabelKey: 'nav.groups.analisesVisuais',
  },
  {
    id: 'liquidez',
    path: '/analises/liquidez',
    labelKey: 'nav.leaves.liquidez',
    descriptionKey: 'screens.liquidez.summary',
    section: 'visual',
    groupLabelKey: 'nav.groups.analisesVisuais',
  },
  {
    id: 'ativos-agregados',
    path: '/analises/ativos-agregados',
    labelKey: 'nav.leaves.ativosAgregados',
    descriptionKey: 'screens.ativosAgregados.summary',
    section: 'visual',
    groupLabelKey: 'nav.groups.analisesVisuais',
  },
  {
    id: 'aportes-lucro',
    path: '/analises/aportes-lucro',
    labelKey: 'nav.leaves.aportesLucro',
    descriptionKey: 'screens.aportesLucro.summary',
    section: 'visual',
    groupLabelKey: 'nav.groups.analisesVisuais',
  },
  {
    id: 'outros-kpis',
    path: '/analises/outros-kpis',
    labelKey: 'nav.leaves.outrosKpis',
    descriptionKey: 'screens.outrosKpis.summary',
    section: 'visual',
    groupLabelKey: 'nav.groups.analisesVisuais',
  },
] as const

export const ADVANCED_ANALYSIS_ITEMS: readonly NavLeafItem[] = [
  {
    id: 'preco-medio',
    path: '/analise-avancada/preco-medio',
    labelKey: 'nav.leaves.precoMedio',
    descriptionKey: 'screens.precoMedio.summary',
    section: 'advanced',
    groupLabelKey: 'nav.groups.analiseAvancada',
  },
  {
    id: 'renda-fixa-tesouro',
    path: '/analise-avancada/renda-fixa-tesouro',
    labelKey: 'nav.leaves.rendaFixaTesouro',
    descriptionKey: 'screens.rendaFixaTesouro.summary',
    section: 'advanced',
    groupLabelKey: 'nav.groups.analiseAvancada',
  },
  {
    id: 'prazos',
    path: '/analise-avancada/prazos',
    labelKey: 'nav.leaves.prazos',
    descriptionKey: 'screens.prazos.summary',
    section: 'advanced',
    groupLabelKey: 'nav.groups.analiseAvancada',
  },
  {
    id: 'renda-proventos',
    path: '/analise-avancada/renda-proventos',
    labelKey: 'nav.leaves.rendaProventos',
    descriptionKey: 'screens.rendaProventos.summary',
    section: 'advanced',
    groupLabelKey: 'nav.groups.analiseAvancada',
  },
  {
    id: 'risco-concentracao',
    path: '/analise-avancada/risco-concentracao',
    labelKey: 'nav.leaves.riscoConcentracao',
    descriptionKey: 'screens.riscoConcentracao.summary',
    section: 'advanced',
    groupLabelKey: 'nav.groups.analiseAvancada',
  },
] as const

export const CONFIG_SUBGROUPS: readonly NavSubgroup[] = [
  {
    id: 'dados-upload',
    labelKey: 'nav.subgroups.dadosUpload',
    items: [
      {
        id: 'arquivos-snapshots',
        path: '/configuracoes/dados/arquivos',
        labelKey: 'nav.leaves.arquivosSnapshots',
        descriptionKey: 'screens.arquivosSnapshots.summary',
        section: 'config',
        groupLabelKey: 'nav.groups.configuracoes',
        subgroupLabelKey: 'nav.subgroups.dadosUpload',
      },
      {
        id: 'transacoes',
        path: '/configuracoes/dados/transacoes',
        labelKey: 'nav.leaves.transacoes',
        descriptionKey: 'screens.transacoes.summary',
        section: 'config',
        groupLabelKey: 'nav.groups.configuracoes',
        subgroupLabelKey: 'nav.subgroups.dadosUpload',
      },
      {
        id: 'pendencias-de-para',
        path: '/configuracoes/dados/pendencias',
        labelKey: 'nav.leaves.pendenciasDePara',
        descriptionKey: 'screens.pendenciasDePara.summary',
        section: 'config',
        groupLabelKey: 'nav.groups.configuracoes',
        subgroupLabelKey: 'nav.subgroups.dadosUpload',
        showPendingBadge: true,
      },
    ],
  },
  {
    id: 'de-para',
    labelKey: 'nav.subgroups.dePara',
    items: [
      {
        id: 'classificacao-ativos',
        path: '/configuracoes/de-para/ativos',
        labelKey: 'nav.leaves.classificacaoAtivos',
        descriptionKey: 'screens.classificacaoAtivos.summary',
        section: 'config',
        groupLabelKey: 'nav.groups.configuracoes',
        subgroupLabelKey: 'nav.subgroups.dePara',
      },
      {
        id: 'instituicoes-corretoras',
        path: '/configuracoes/de-para/instituicoes',
        labelKey: 'nav.leaves.instituicoesCorretoras',
        descriptionKey: 'screens.instituicoesCorretoras.summary',
        section: 'config',
        groupLabelKey: 'nav.groups.configuracoes',
        subgroupLabelKey: 'nav.subgroups.dePara',
      },
      {
        id: 'tipos-movimentacao',
        path: '/configuracoes/de-para/movimentacoes',
        labelKey: 'nav.leaves.tiposMovimentacao',
        descriptionKey: 'screens.tiposMovimentacao.summary',
        section: 'config',
        groupLabelKey: 'nav.groups.configuracoes',
        subgroupLabelKey: 'nav.subgroups.dePara',
      },
    ],
  },
  {
    id: 'preparacao-dados',
    labelKey: 'nav.subgroups.preparacaoDados',
    items: [
      {
        id: 'regras-limpeza',
        path: '/configuracoes/preparacao/regras',
        labelKey: 'nav.leaves.regrasLimpeza',
        descriptionKey: 'screens.regrasLimpeza.summary',
        section: 'config',
        groupLabelKey: 'nav.groups.configuracoes',
        subgroupLabelKey: 'nav.subgroups.preparacaoDados',
      },
      {
        id: 'consolidacao',
        path: '/configuracoes/preparacao/consolidacao',
        labelKey: 'nav.leaves.consolidacao',
        descriptionKey: 'screens.consolidacao.summary',
        section: 'config',
        groupLabelKey: 'nav.groups.configuracoes',
        subgroupLabelKey: 'nav.subgroups.preparacaoDados',
      },
      {
        id: 'validacao',
        path: '/configuracoes/preparacao/validacao',
        labelKey: 'nav.leaves.validacao',
        descriptionKey: 'screens.validacao.summary',
        section: 'config',
        groupLabelKey: 'nav.groups.configuracoes',
        subgroupLabelKey: 'nav.subgroups.preparacaoDados',
      },
    ],
  },
] as const

export const ALL_NAV_LEAVES: readonly NavLeafItem[] = [
  ...VISUAL_ANALYSIS_ITEMS,
  ...ADVANCED_ANALYSIS_ITEMS,
  ...CONFIG_SUBGROUPS.flatMap((subgroup) => subgroup.items),
]

export const AUTH_ROUTES = {
  login: '/auth/entrar',
  register: '/auth/criar-conta',
  awaitingConfirmation: '/auth/aguardando-confirmacao',
  emailConfirmation: '/auth/confirmacao',
  recoverPassword: '/auth/recuperar-senha',
} as const

export function findNavLeafByPath(pathname: string): NavLeafItem | undefined {
  return ALL_NAV_LEAVES.find((item) => item.path === pathname)
}
