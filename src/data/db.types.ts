/**
 * Tipos do schema Postgres do InvestidorSolitario (Módulo 02).
 * Colunas `numeric` do Postgres são recebidas como `string` (convertidas para
 * centavos inteiros na borda dos repositórios — §6 e §10).
 *
 * Pode ser regenerado via CLI:
 * `npx supabase gen types typescript --project-id <id> > src/data/db.types.ts`
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

type NumericIn = string | number

export interface Database {
  public: {
    Tables: {
      tb_usuarios: {
        Row: {
          col_id: string
          col_nome: string
          col_email: string
          col_telefone: string
          col_pergunta: string
          col_resposta_hash: string
          col_verificado_em: string | null
          col_tentativas_falhas: number
          col_bloqueado_ate: string | null
          col_criado_em: string
          col_atualizado_em: string
        }
        Insert: {
          col_id: string
          col_nome: string
          col_email: string
          col_telefone?: string
          col_pergunta?: string
          col_resposta_hash?: string
          col_verificado_em?: string | null
          col_tentativas_falhas?: number
          col_bloqueado_ate?: string | null
          col_criado_em?: string
          col_atualizado_em?: string
        }
        Update: {
          col_nome?: string
          col_email?: string
          col_telefone?: string
          col_pergunta?: string
          col_resposta_hash?: string
          col_verificado_em?: string | null
          col_tentativas_falhas?: number
          col_bloqueado_ate?: string | null
          col_atualizado_em?: string
        }
        Relationships: []
      }
      tb_senhas_historico: {
        Row: {
          col_id: string
          col_usuario_id: string
          col_senha_hash: string
          col_criado_em: string
        }
        Insert: {
          col_id?: string
          col_usuario_id: string
          col_senha_hash: string
          col_criado_em?: string
        }
        Update: {
          col_senha_hash?: string
        }
        Relationships: []
      }
      tb_sessoes: {
        Row: {
          col_id: string
          col_usuario_id: string
          col_token_hash: string
          col_versao: string
          col_manter_conectado: boolean
          col_ultimo_acesso_em: string
          col_expira_inatividade_em: string
          col_expira_absoluta_em: string
          col_revogada_em: string | null
          col_criado_em: string
        }
        Insert: {
          col_id?: string
          col_usuario_id: string
          col_token_hash: string
          col_versao: string
          col_manter_conectado?: boolean
          col_ultimo_acesso_em?: string
          col_expira_inatividade_em: string
          col_expira_absoluta_em: string
          col_revogada_em?: string | null
          col_criado_em?: string
        }
        Update: {
          col_ultimo_acesso_em?: string
          col_expira_inatividade_em?: string
          col_revogada_em?: string | null
        }
        Relationships: []
      }
      tb_snapshots: {
        Row: {
          col_id: string
          col_usuario_id: string
          col_nome_arquivo: string
          col_carregado_em: string
          col_origem: string
          col_qtd_linhas: number
          col_qtd_linhas_ignoradas: number
          col_total_acoes: string
          col_total_fiis: string
          col_total_renda_fixa: string
          col_total_tesouro: string
          col_total_patrimonio: string
        }
        Insert: {
          col_id?: string
          col_usuario_id: string
          col_nome_arquivo: string
          col_carregado_em?: string
          col_origem?: string
          col_qtd_linhas?: number
          col_qtd_linhas_ignoradas?: number
          col_total_acoes?: NumericIn
          col_total_fiis?: NumericIn
          col_total_renda_fixa?: NumericIn
          col_total_tesouro?: NumericIn
          col_total_patrimonio?: NumericIn
        }
        Update: never
        Relationships: []
      }
      tb_posicao_acoes: {
        Row: {
          col_id: string
          col_usuario_id: string
          col_produto: string
          col_instituicao: string
          col_conta: string | null
          col_codigo_negociacao: string
          col_cnpj_empresa: string | null
          col_codigo_isin: string | null
          col_tipo: string | null
          col_escriturador: string | null
          col_quantidade: string
          col_quantidade_disponivel: string
          col_quantidade_indisponivel: string
          col_motivo: string | null
          col_preco_fechamento: string
          col_valor_atualizado: string
          col_snapshot_id: string | null
        }
        Insert: {
          col_id?: string
          col_usuario_id: string
          col_produto: string
          col_instituicao: string
          col_conta?: string | null
          col_codigo_negociacao: string
          col_cnpj_empresa?: string | null
          col_codigo_isin?: string | null
          col_tipo?: string | null
          col_escriturador?: string | null
          col_quantidade?: NumericIn
          col_quantidade_disponivel?: NumericIn
          col_quantidade_indisponivel?: NumericIn
          col_motivo?: string | null
          col_preco_fechamento?: NumericIn
          col_valor_atualizado?: NumericIn
          col_snapshot_id?: string | null
        }
        Update: Partial<Database['public']['Tables']['tb_posicao_acoes']['Insert']>
        Relationships: []
      }
      tb_posicao_fiis: {
        Row: {
          col_id: string
          col_usuario_id: string
          col_produto: string
          col_instituicao: string
          col_conta: string | null
          col_codigo_negociacao: string
          col_cnpj_empresa: string | null
          col_cnpj_fundo: string | null
          col_administrador: string | null
          col_codigo_isin: string | null
          col_tipo: string
          col_escriturador: string | null
          col_quantidade: string
          col_quantidade_disponivel: string
          col_quantidade_indisponivel: string
          col_motivo: string | null
          col_preco_fechamento: string
          col_valor_atualizado: string
          col_snapshot_id: string | null
        }
        Insert: {
          col_id?: string
          col_usuario_id: string
          col_produto: string
          col_instituicao: string
          col_conta?: string | null
          col_codigo_negociacao: string
          col_cnpj_empresa?: string | null
          col_cnpj_fundo?: string | null
          col_administrador?: string | null
          col_codigo_isin?: string | null
          col_tipo?: string
          col_escriturador?: string | null
          col_quantidade?: NumericIn
          col_quantidade_disponivel?: NumericIn
          col_quantidade_indisponivel?: NumericIn
          col_motivo?: string | null
          col_preco_fechamento?: NumericIn
          col_valor_atualizado?: NumericIn
          col_snapshot_id?: string | null
        }
        Update: Partial<Database['public']['Tables']['tb_posicao_fiis']['Insert']>
        Relationships: []
      }
      tb_posicao_renda_fixa: {
        Row: {
          col_id: string
          col_usuario_id: string
          col_produto: string
          col_instituicao: string
          col_emissor: string | null
          col_codigo: string | null
          col_indexador: string | null
          col_tipo_regime: string | null
          col_data_emissao: string | null
          col_vencimento: string | null
          col_quantidade: string
          col_quantidade_disponivel: string
          col_quantidade_indisponivel: string
          col_motivo: string | null
          col_contraparte: string | null
          col_preco_mtm: string | null
          col_valor_mtm: string | null
          col_preco_curva: string | null
          col_valor_curva: string | null
          col_preco_fechamento: string | null
          col_valor_fechamento: string | null
          col_fonte_valor: string
          col_valor_utilizado: string
          col_snapshot_id: string | null
        }
        Insert: {
          col_id?: string
          col_usuario_id: string
          col_produto: string
          col_instituicao: string
          col_emissor?: string | null
          col_codigo?: string | null
          col_indexador?: string | null
          col_tipo_regime?: string | null
          col_data_emissao?: string | null
          col_vencimento?: string | null
          col_quantidade?: NumericIn
          col_quantidade_disponivel?: NumericIn
          col_quantidade_indisponivel?: NumericIn
          col_motivo?: string | null
          col_contraparte?: string | null
          col_preco_mtm?: NumericIn | null
          col_valor_mtm?: NumericIn | null
          col_preco_curva?: NumericIn | null
          col_valor_curva?: NumericIn | null
          col_preco_fechamento?: NumericIn | null
          col_valor_fechamento?: NumericIn | null
          col_fonte_valor?: string
          col_valor_utilizado?: NumericIn
          col_snapshot_id?: string | null
        }
        Update: Partial<Database['public']['Tables']['tb_posicao_renda_fixa']['Insert']>
        Relationships: []
      }
      tb_posicao_tesouro: {
        Row: {
          col_id: string
          col_usuario_id: string
          col_produto: string
          col_instituicao: string
          col_codigo_isin: string | null
          col_indexador: string | null
          col_vencimento: string | null
          col_quantidade: string
          col_quantidade_disponivel: string
          col_quantidade_indisponivel: string
          col_motivo: string | null
          col_valor_aplicado: string
          col_valor_bruto: string
          col_valor_liquido: string
          col_valor_atualizado: string
          col_snapshot_id: string | null
        }
        Insert: {
          col_id?: string
          col_usuario_id: string
          col_produto: string
          col_instituicao: string
          col_codigo_isin?: string | null
          col_indexador?: string | null
          col_vencimento?: string | null
          col_quantidade?: NumericIn
          col_quantidade_disponivel?: NumericIn
          col_quantidade_indisponivel?: NumericIn
          col_motivo?: string | null
          col_valor_aplicado?: NumericIn
          col_valor_bruto?: NumericIn
          col_valor_liquido?: NumericIn
          col_valor_atualizado?: NumericIn
          col_snapshot_id?: string | null
        }
        Update: Partial<Database['public']['Tables']['tb_posicao_tesouro']['Insert']>
        Relationships: []
      }
      tb_snapshot_acoes: {
        Row: Database['public']['Tables']['tb_posicao_acoes']['Row'] & { col_snapshot_id: string }
        Insert: Database['public']['Tables']['tb_posicao_acoes']['Insert'] & {
          col_snapshot_id: string
        }
        Update: never
        Relationships: []
      }
      tb_snapshot_fiis: {
        Row: Database['public']['Tables']['tb_posicao_fiis']['Row'] & { col_snapshot_id: string }
        Insert: Database['public']['Tables']['tb_posicao_fiis']['Insert'] & {
          col_snapshot_id: string
        }
        Update: never
        Relationships: []
      }
      tb_snapshot_renda_fixa: {
        Row: Database['public']['Tables']['tb_posicao_renda_fixa']['Row'] & {
          col_snapshot_id: string
        }
        Insert: Database['public']['Tables']['tb_posicao_renda_fixa']['Insert'] & {
          col_snapshot_id: string
        }
        Update: never
        Relationships: []
      }
      tb_snapshot_tesouro: {
        Row: Database['public']['Tables']['tb_posicao_tesouro']['Row'] & {
          col_snapshot_id: string
        }
        Insert: Database['public']['Tables']['tb_posicao_tesouro']['Insert'] & {
          col_snapshot_id: string
        }
        Update: never
        Relationships: []
      }
      tb_transacoes: {
        Row: {
          col_id: string
          col_usuario_id: string
          col_entrada_saida: string
          col_data: string
          col_movimentacao: string
          col_produto: string
          col_instituicao: string
          col_codigo_negociacao: string | null
          col_quantidade: string
          col_preco: string
          col_valor: string
          col_chave_normalizada: string
          col_chave_hash: string
          col_ticker: string | null
          col_depara_movimentacao_id: string | null
          col_categoria: string | null
          col_afeta_caixa: string | null
          col_afeta_qtde: number | null
          col_afeta_pm: boolean | null
          col_afeta_ir: string | null
          col_fator: string | null
          col_pendente: boolean
          col_arquivo_origem: string | null
          col_criado_em: string
          col_atualizado_em: string
        }
        Insert: {
          col_id?: string
          col_usuario_id: string
          col_entrada_saida: string
          col_data: string
          col_movimentacao: string
          col_produto: string
          col_instituicao: string
          col_codigo_negociacao?: string | null
          col_quantidade?: NumericIn
          col_preco?: NumericIn
          col_valor?: NumericIn
          col_chave_normalizada: string
          col_chave_hash: string
          col_ticker?: string | null
          col_depara_movimentacao_id?: string | null
          col_categoria?: string | null
          col_afeta_caixa?: string | null
          col_afeta_qtde?: number | null
          col_afeta_pm?: boolean | null
          col_afeta_ir?: string | null
          col_fator?: NumericIn | null
          col_pendente?: boolean
          col_arquivo_origem?: string | null
          col_criado_em?: string
          col_atualizado_em?: string
        }
        Update: Partial<Database['public']['Tables']['tb_transacoes']['Insert']>
        Relationships: []
      }
      tb_preferencias: {
        Row: {
          col_id: string
          col_usuario_id: string
          col_tema: string
          col_idioma: string
          col_alvo_acoes: string | null
          col_alvo_fiis: string | null
          col_alvo_renda_fixa: string | null
          col_alvo_tesouro: string | null
          col_banda_tolerancia: string | null
          col_premissa_di: string | null
          col_premissa_selic: string | null
          col_despesas_mensais: string | null
          col_aporte_simulacao: string | null
          col_horizonte_anos: number | null
          col_look_through_fof: boolean
          col_tesouro_valor_liquido: boolean
          col_filtros: Json
          col_watchlist: Json
          col_atualizado_em: string
        }
        Insert: {
          col_id?: string
          col_usuario_id: string
          col_tema?: string
          col_idioma?: string
          col_alvo_acoes?: NumericIn | null
          col_alvo_fiis?: NumericIn | null
          col_alvo_renda_fixa?: NumericIn | null
          col_alvo_tesouro?: NumericIn | null
          col_banda_tolerancia?: NumericIn | null
          col_premissa_di?: NumericIn | null
          col_premissa_selic?: NumericIn | null
          col_despesas_mensais?: NumericIn | null
          col_aporte_simulacao?: NumericIn | null
          col_horizonte_anos?: number | null
          col_look_through_fof?: boolean
          col_tesouro_valor_liquido?: boolean
          col_filtros?: Json
          col_watchlist?: Json
          col_atualizado_em?: string
        }
        Update: Partial<Database['public']['Tables']['tb_preferencias']['Insert']>
        Relationships: []
      }
      tb_preferencias_ativo: {
        Row: {
          col_id: string
          col_usuario_id: string
          col_chave_ativo: string
          col_liquidez_diaria: boolean
          col_percentual_di: string | null
          col_atualizado_em: string
        }
        Insert: {
          col_id?: string
          col_usuario_id: string
          col_chave_ativo: string
          col_liquidez_diaria?: boolean
          col_percentual_di?: NumericIn | null
          col_atualizado_em?: string
        }
        Update: Partial<Database['public']['Tables']['tb_preferencias_ativo']['Insert']>
        Relationships: []
      }
      tb_depara_ativos: {
        Row: {
          col_id: string
          col_usuario_id: string
          col_produto: string
          col_produto_norm: string
          col_ticker: string
          col_ticker_norm: string
          col_nome_produto: string | null
          col_tipo: string | null
          col_setor: string | null
          col_segmento: string | null
          col_empresa: string
          col_empresa_norm: string
          col_origem: string
          col_criado_em: string
          col_atualizado_em: string
        }
        Insert: {
          col_id?: string
          col_usuario_id: string
          col_produto: string
          col_produto_norm: string
          col_ticker: string
          col_ticker_norm: string
          col_nome_produto?: string | null
          col_tipo?: string | null
          col_setor?: string | null
          col_segmento?: string | null
          col_empresa?: string
          col_empresa_norm?: string
          col_origem?: string
          col_criado_em?: string
          col_atualizado_em?: string
        }
        Update: Partial<Database['public']['Tables']['tb_depara_ativos']['Insert']>
        Relationships: []
      }
      tb_depara_instituicoes: {
        Row: {
          col_id: string
          col_usuario_id: string
          col_instituicao: string
          col_instituicao_norm: string
          col_corretora: string
          col_origem: string
          col_criado_em: string
          col_atualizado_em: string
        }
        Insert: {
          col_id?: string
          col_usuario_id: string
          col_instituicao: string
          col_instituicao_norm: string
          col_corretora: string
          col_origem?: string
          col_criado_em?: string
          col_atualizado_em?: string
        }
        Update: Partial<Database['public']['Tables']['tb_depara_instituicoes']['Insert']>
        Relationships: []
      }
      tb_depara_movimentacoes: {
        Row: {
          col_id: string
          col_usuario_id: string
          col_ref: number | null
          col_tipo: string
          col_tipo_norm: string
          col_movimentacao: string
          col_movimentacao_norm: string
          col_categoria: string | null
          col_afeta_caixa: string | null
          col_afeta_qtde: number | null
          col_afeta_pm: boolean | null
          col_afeta_ir: string | null
          col_observacao: string | null
          col_origem: string
          col_criado_em: string
          col_atualizado_em: string
        }
        Insert: {
          col_id?: string
          col_usuario_id: string
          col_ref?: number | null
          col_tipo: string
          col_tipo_norm: string
          col_movimentacao: string
          col_movimentacao_norm: string
          col_categoria?: string | null
          col_afeta_caixa?: string | null
          col_afeta_qtde?: number | null
          col_afeta_pm?: boolean | null
          col_afeta_ir?: string | null
          col_observacao?: string | null
          col_origem?: string
          col_criado_em?: string
          col_atualizado_em?: string
        }
        Update: Partial<Database['public']['Tables']['tb_depara_movimentacoes']['Insert']>
        Relationships: []
      }
      tb_visoes_salvas: {
        Row: {
          col_id: string
          col_usuario_id: string
          col_nome: string
          col_estado: Json
          col_criado_em: string
        }
        Insert: {
          col_id?: string
          col_usuario_id: string
          col_nome: string
          col_estado?: Json
          col_criado_em?: string
        }
        Update: {
          col_nome?: string
          col_estado?: Json
        }
        Relationships: []
      }
    }
    Views: {
      vw_proventos: {
        Row: {
          col_id: string
          col_usuario_id: string
          col_data: string
          col_movimentacao: string
          col_produto: string
          col_instituicao: string
          col_codigo_negociacao: string | null
          col_ticker: string | null
          col_quantidade: string
          col_preco: string
          col_valor: string
          col_categoria: string | null
          col_arquivo_origem: string | null
        }
        Relationships: []
      }
      vw_posicao_consolidada: {
        Row: {
          col_id: string
          col_usuario_id: string
          col_classe_origem: 'ACAO' | 'FII' | 'RENDA_FIXA' | 'TESOURO'
          col_codigo: string
          col_produto: string
          col_instituicao: string
          col_quantidade: string
          col_preco_referencia: string
          col_valor_atual: string
          col_vencimento: string | null
          col_indexador: string | null
          col_snapshot_id: string | null
        }
        Relationships: []
      }
      vw_pendencias: {
        Row: {
          col_id: string
          col_usuario_id: string
          col_data: string
          col_entrada_saida: string
          col_movimentacao: string
          col_produto: string
          col_instituicao: string
          col_codigo_negociacao: string | null
          col_ticker: string | null
          col_valor: string
          col_categoria: string | null
          col_depara_movimentacao_id: string | null
          col_arquivo_origem: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      fn_replace_position: {
        Args: {
          p_snap: Json
          p_acoes: Json
          p_fiis: Json
          p_rf: Json
          p_td: Json
        }
        Returns: string
      }
      fn_clear_data: {
        Args: {
          p_scope: 'position' | 'transactions' | 'all'
        }
        Returns: Json
      }
      fn_position_status: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
