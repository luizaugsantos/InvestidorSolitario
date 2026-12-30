-- ============================================================================
-- InvestidorSolitario — Migração 001: Tabelas (§3 e §4)
-- Convenções: tb_* / col_*, uuid PK, timestamptz UTC, numeric(18,2) dinheiro,
-- numeric(18,8) preço/PU/qtd, numeric(9,4) taxas. Sem custos e sem tabela de proventos.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Perfil do usuário (criado via trigger em auth.users)
create table if not exists public.tb_usuarios (
  col_id uuid primary key references auth.users(id) on delete cascade,
  col_nome text not null,
  col_email text not null,
  col_telefone varchar(11) not null default '',
  col_pergunta text not null default '',
  col_resposta_hash text not null default '',
  col_verificado_em timestamptz,
  col_tentativas_falhas smallint not null default 0,
  col_bloqueado_ate timestamptz,
  col_criado_em timestamptz not null default now(),
  col_atualizado_em timestamptz not null default now()
);

-- 2. Histórico de senhas (>= 3 últimas)
create table if not exists public.tb_senhas_historico (
  col_id uuid primary key default gen_random_uuid(),
  col_usuario_id uuid not null references auth.users(id) on delete cascade,
  col_senha_hash text not null,
  col_criado_em timestamptz not null default now()
);

-- 3. Sessões controladas
create table if not exists public.tb_sessoes (
  col_id uuid primary key default gen_random_uuid(),
  col_usuario_id uuid not null references auth.users(id) on delete cascade,
  col_token_hash char(64) not null unique,
  col_versao varchar(10) not null,
  col_manter_conectado boolean not null default false,
  col_ultimo_acesso_em timestamptz not null default now(),
  col_expira_inatividade_em timestamptz not null,
  col_expira_absoluta_em timestamptz not null,
  col_revogada_em timestamptz,
  col_criado_em timestamptz not null default now()
);

-- 4. Snapshots de carga (append-only)
create table if not exists public.tb_snapshots (
  col_id uuid primary key default gen_random_uuid(),
  col_usuario_id uuid not null references auth.users(id) on delete cascade,
  col_nome_arquivo text not null,
  col_carregado_em timestamptz not null default now(),
  col_origem varchar(12) not null default 'upload',
  col_qtd_linhas integer not null default 0,
  col_qtd_linhas_ignoradas integer not null default 0,
  col_total_acoes numeric(18,2) not null default 0,
  col_total_fiis numeric(18,2) not null default 0,
  col_total_renda_fixa numeric(18,2) not null default 0,
  col_total_tesouro numeric(18,2) not null default 0,
  col_total_patrimonio numeric(18,2) not null default 0
);

-- 5. Posição atual — Ações (truncate + insert via RPC)
create table if not exists public.tb_posicao_acoes (
  col_id uuid primary key default gen_random_uuid(),
  col_usuario_id uuid not null references auth.users(id) on delete cascade,
  col_produto text not null,
  col_instituicao text not null,
  col_conta text,
  col_codigo_negociacao text not null,
  col_cnpj_empresa text,
  col_codigo_isin text,
  col_tipo text,
  col_escriturador text,
  col_quantidade numeric(18,8) not null default 0,
  col_quantidade_disponivel numeric(18,8) not null default 0,
  col_quantidade_indisponivel numeric(18,8) not null default 0,
  col_motivo text,
  col_preco_fechamento numeric(18,8) not null default 0,
  col_valor_atualizado numeric(18,2) not null default 0,
  col_snapshot_id uuid references public.tb_snapshots(col_id) on delete set null
);

-- 6. Posição atual — FIIs (truncate + insert via RPC)
create table if not exists public.tb_posicao_fiis (
  col_id uuid primary key default gen_random_uuid(),
  col_usuario_id uuid not null references auth.users(id) on delete cascade,
  col_produto text not null,
  col_instituicao text not null,
  col_conta text,
  col_codigo_negociacao text not null,
  col_cnpj_empresa text,
  col_cnpj_fundo text,
  col_administrador text,
  col_codigo_isin text,
  col_tipo text not null default 'Cotas',
  col_escriturador text,
  col_quantidade numeric(18,8) not null default 0,
  col_quantidade_disponivel numeric(18,8) not null default 0,
  col_quantidade_indisponivel numeric(18,8) not null default 0,
  col_motivo text,
  col_preco_fechamento numeric(18,8) not null default 0,
  col_valor_atualizado numeric(18,2) not null default 0,
  col_snapshot_id uuid references public.tb_snapshots(col_id) on delete set null
);

-- 7. Posição atual — Renda Fixa (truncate + insert via RPC)
create table if not exists public.tb_posicao_renda_fixa (
  col_id uuid primary key default gen_random_uuid(),
  col_usuario_id uuid not null references auth.users(id) on delete cascade,
  col_produto text not null,
  col_instituicao text not null,
  col_emissor text,
  col_codigo text,
  col_indexador text,
  col_tipo_regime text,
  col_data_emissao date,
  col_vencimento date,
  col_quantidade numeric(18,8) not null default 0,
  col_quantidade_disponivel numeric(18,8) not null default 0,
  col_quantidade_indisponivel numeric(18,8) not null default 0,
  col_motivo text,
  col_contraparte text,
  col_preco_mtm numeric(18,8),
  col_valor_mtm numeric(18,2),
  col_preco_curva numeric(18,8),
  col_valor_curva numeric(18,2),
  col_preco_fechamento numeric(18,8),
  col_valor_fechamento numeric(18,2),
  col_fonte_valor varchar(12) not null default 'FECHAMENTO',
  col_valor_utilizado numeric(18,2) not null default 0,
  col_snapshot_id uuid references public.tb_snapshots(col_id) on delete set null
);

-- 8. Posição atual — Tesouro Direto (truncate + insert via RPC)
create table if not exists public.tb_posicao_tesouro (
  col_id uuid primary key default gen_random_uuid(),
  col_usuario_id uuid not null references auth.users(id) on delete cascade,
  col_produto text not null,
  col_instituicao text not null,
  col_codigo_isin text,
  col_indexador text,
  col_vencimento date,
  col_quantidade numeric(18,8) not null default 0,
  col_quantidade_disponivel numeric(18,8) not null default 0,
  col_quantidade_indisponivel numeric(18,8) not null default 0,
  col_motivo text,
  col_valor_aplicado numeric(18,2) not null default 0,
  col_valor_bruto numeric(18,2) not null default 0,
  col_valor_liquido numeric(18,2) not null default 0,
  col_valor_atualizado numeric(18,2) not null default 0,
  col_snapshot_id uuid references public.tb_snapshots(col_id) on delete set null
);

-- 9–12. Tabelas históricas de snapshot (append-only, mesma estrutura)
create table if not exists public.tb_snapshot_acoes (
  col_id uuid primary key default gen_random_uuid(),
  col_usuario_id uuid not null references auth.users(id) on delete cascade,
  col_produto text not null,
  col_instituicao text not null,
  col_conta text,
  col_codigo_negociacao text not null,
  col_cnpj_empresa text,
  col_codigo_isin text,
  col_tipo text,
  col_escriturador text,
  col_quantidade numeric(18,8) not null default 0,
  col_quantidade_disponivel numeric(18,8) not null default 0,
  col_quantidade_indisponivel numeric(18,8) not null default 0,
  col_motivo text,
  col_preco_fechamento numeric(18,8) not null default 0,
  col_valor_atualizado numeric(18,2) not null default 0,
  col_snapshot_id uuid not null references public.tb_snapshots(col_id) on delete cascade
);

create table if not exists public.tb_snapshot_fiis (
  col_id uuid primary key default gen_random_uuid(),
  col_usuario_id uuid not null references auth.users(id) on delete cascade,
  col_produto text not null,
  col_instituicao text not null,
  col_conta text,
  col_codigo_negociacao text not null,
  col_cnpj_empresa text,
  col_cnpj_fundo text,
  col_administrador text,
  col_codigo_isin text,
  col_tipo text not null default 'Cotas',
  col_escriturador text,
  col_quantidade numeric(18,8) not null default 0,
  col_quantidade_disponivel numeric(18,8) not null default 0,
  col_quantidade_indisponivel numeric(18,8) not null default 0,
  col_motivo text,
  col_preco_fechamento numeric(18,8) not null default 0,
  col_valor_atualizado numeric(18,2) not null default 0,
  col_snapshot_id uuid not null references public.tb_snapshots(col_id) on delete cascade
);

create table if not exists public.tb_snapshot_renda_fixa (
  col_id uuid primary key default gen_random_uuid(),
  col_usuario_id uuid not null references auth.users(id) on delete cascade,
  col_produto text not null,
  col_instituicao text not null,
  col_emissor text,
  col_codigo text,
  col_indexador text,
  col_tipo_regime text,
  col_data_emissao date,
  col_vencimento date,
  col_quantidade numeric(18,8) not null default 0,
  col_quantidade_disponivel numeric(18,8) not null default 0,
  col_quantidade_indisponivel numeric(18,8) not null default 0,
  col_motivo text,
  col_contraparte text,
  col_preco_mtm numeric(18,8),
  col_valor_mtm numeric(18,2),
  col_preco_curva numeric(18,8),
  col_valor_curva numeric(18,2),
  col_preco_fechamento numeric(18,8),
  col_valor_fechamento numeric(18,2),
  col_fonte_valor varchar(12) not null default 'FECHAMENTO',
  col_valor_utilizado numeric(18,2) not null default 0,
  col_snapshot_id uuid not null references public.tb_snapshots(col_id) on delete cascade
);

create table if not exists public.tb_snapshot_tesouro (
  col_id uuid primary key default gen_random_uuid(),
  col_usuario_id uuid not null references auth.users(id) on delete cascade,
  col_produto text not null,
  col_instituicao text not null,
  col_codigo_isin text,
  col_indexador text,
  col_vencimento date,
  col_quantidade numeric(18,8) not null default 0,
  col_quantidade_disponivel numeric(18,8) not null default 0,
  col_quantidade_indisponivel numeric(18,8) not null default 0,
  col_motivo text,
  col_valor_aplicado numeric(18,2) not null default 0,
  col_valor_bruto numeric(18,2) not null default 0,
  col_valor_liquido numeric(18,2) not null default 0,
  col_valor_atualizado numeric(18,2) not null default 0,
  col_snapshot_id uuid not null references public.tb_snapshots(col_id) on delete cascade
);

-- 13. DE PARA — Movimentações (criada antes de tb_transacoes por causa da FK)
create table if not exists public.tb_depara_movimentacoes (
  col_id uuid primary key default gen_random_uuid(),
  col_usuario_id uuid not null references auth.users(id) on delete cascade,
  col_ref smallint,
  col_tipo text not null,
  col_tipo_norm text not null,
  col_movimentacao text not null,
  col_movimentacao_norm text not null,
  col_categoria text,
  col_afeta_caixa varchar(2),
  col_afeta_qtde smallint,
  col_afeta_pm boolean,
  col_afeta_ir varchar(1),
  col_observacao text,
  col_origem varchar(12) not null default 'usuario',
  col_criado_em timestamptz not null default now(),
  col_atualizado_em timestamptz not null default now()
);

-- 14. DE PARA — Ativos
create table if not exists public.tb_depara_ativos (
  col_id uuid primary key default gen_random_uuid(),
  col_usuario_id uuid not null references auth.users(id) on delete cascade,
  col_produto text not null,
  col_produto_norm text not null,
  col_ticker text not null,
  col_ticker_norm text not null,
  col_nome_produto text,
  col_tipo text,
  col_setor text,
  col_segmento text,
  col_empresa text not null default '',
  col_empresa_norm text not null default '',
  col_origem varchar(12) not null default 'usuario',
  col_criado_em timestamptz not null default now(),
  col_atualizado_em timestamptz not null default now()
);

-- 15. DE PARA — Instituições
create table if not exists public.tb_depara_instituicoes (
  col_id uuid primary key default gen_random_uuid(),
  col_usuario_id uuid not null references auth.users(id) on delete cascade,
  col_instituicao text not null,
  col_instituicao_norm text not null,
  col_corretora text not null,
  col_origem varchar(12) not null default 'usuario',
  col_criado_em timestamptz not null default now(),
  col_atualizado_em timestamptz not null default now()
);

-- 16. Transações (upsert por col_chave_hash; SEM colunas de custos)
create table if not exists public.tb_transacoes (
  col_id uuid primary key default gen_random_uuid(),
  col_usuario_id uuid not null references auth.users(id) on delete cascade,
  col_entrada_saida varchar(10) not null,
  col_data date not null,
  col_movimentacao text not null,
  col_produto text not null,
  col_instituicao text not null,
  col_codigo_negociacao text,
  col_quantidade numeric(18,8) not null default 0,
  col_preco numeric(18,8) not null default 0,
  col_valor numeric(18,2) not null default 0,
  col_chave_normalizada text not null,
  col_chave_hash char(64) not null,
  col_ticker text,
  col_depara_movimentacao_id uuid references public.tb_depara_movimentacoes(col_id) on delete set null,
  col_categoria text,
  col_afeta_caixa varchar(2),
  col_afeta_qtde smallint,
  col_afeta_pm boolean,
  col_afeta_ir varchar(1),
  col_fator numeric(18,8),
  col_pendente boolean not null default false,
  col_arquivo_origem text,
  col_criado_em timestamptz not null default now(),
  col_atualizado_em timestamptz not null default now()
);

-- 17. Preferências do usuário (1 por usuário)
create table if not exists public.tb_preferencias (
  col_id uuid primary key default gen_random_uuid(),
  col_usuario_id uuid not null references auth.users(id) on delete cascade,
  col_tema varchar(10) not null default 'light',
  col_idioma varchar(5) not null default 'pt-br',
  col_alvo_acoes numeric(5,2),
  col_alvo_fiis numeric(5,2),
  col_alvo_renda_fixa numeric(5,2),
  col_alvo_tesouro numeric(5,2),
  col_banda_tolerancia numeric(5,2),
  col_premissa_di numeric(9,4),
  col_premissa_selic numeric(9,4),
  col_despesas_mensais numeric(18,2),
  col_aporte_simulacao numeric(18,2),
  col_horizonte_anos smallint,
  col_look_through_fof boolean not null default false,
  col_tesouro_valor_liquido boolean not null default false,
  col_filtros jsonb not null default '{}'::jsonb,
  col_watchlist jsonb not null default '[]'::jsonb,
  col_atualizado_em timestamptz not null default now()
);

-- 18. Preferências por ativo
create table if not exists public.tb_preferencias_ativo (
  col_id uuid primary key default gen_random_uuid(),
  col_usuario_id uuid not null references auth.users(id) on delete cascade,
  col_chave_ativo text not null,
  col_liquidez_diaria boolean not null default false,
  col_percentual_di numeric(9,4),
  col_atualizado_em timestamptz not null default now()
);

-- 19. Visões salvas
create table if not exists public.tb_visoes_salvas (
  col_id uuid primary key default gen_random_uuid(),
  col_usuario_id uuid not null references auth.users(id) on delete cascade,
  col_nome text not null,
  col_estado jsonb not null default '{}'::jsonb,
  col_criado_em timestamptz not null default now()
);
