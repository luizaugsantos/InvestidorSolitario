-- ============================================================================
-- InvestidorSolitario — Migração 002: Constraints Únicas e Índices (§6)
-- ============================================================================

-- 6 Constraints únicas obrigatórias (base dos upserts)
alter table public.tb_transacoes
  add constraint ux_tb_transacoes_chave unique (col_usuario_id, col_chave_hash);

alter table public.tb_depara_ativos
  add constraint ux_tb_depara_ativos_chave unique (col_usuario_id, col_ticker_norm, col_produto_norm, col_empresa_norm);

alter table public.tb_depara_instituicoes
  add constraint ux_tb_depara_inst_chave unique (col_usuario_id, col_instituicao_norm);

alter table public.tb_depara_movimentacoes
  add constraint ux_tb_depara_mov_chave unique (col_usuario_id, col_movimentacao_norm, col_tipo_norm);

alter table public.tb_preferencias
  add constraint ux_tb_preferencias_usuario unique (col_usuario_id);

alter table public.tb_preferencias_ativo
  add constraint ux_tb_pref_ativo unique (col_usuario_id, col_chave_ativo);

-- Índices de consulta (§6)
create index if not exists ix_tb_transacoes_usuario_data
  on public.tb_transacoes (col_usuario_id, col_data);

create index if not exists ix_tb_transacoes_usuario_ticker
  on public.tb_transacoes (col_usuario_id, col_ticker);

create index if not exists ix_tb_transacoes_usuario_categoria
  on public.tb_transacoes (col_usuario_id, col_categoria);

create index if not exists ix_tb_transacoes_usuario_pendente
  on public.tb_transacoes (col_usuario_id, col_pendente);

create index if not exists ix_tb_snapshots_usuario_carregado_em
  on public.tb_snapshots (col_usuario_id, col_carregado_em desc);

create index if not exists ix_tb_posicao_acoes_usuario
  on public.tb_posicao_acoes (col_usuario_id);

create index if not exists ix_tb_posicao_fiis_usuario
  on public.tb_posicao_fiis (col_usuario_id);

create index if not exists ix_tb_posicao_renda_fixa_usuario
  on public.tb_posicao_renda_fixa (col_usuario_id);

create index if not exists ix_tb_posicao_tesouro_usuario
  on public.tb_posicao_tesouro (col_usuario_id);

create index if not exists ix_tb_snapshot_acoes_snapshot
  on public.tb_snapshot_acoes (col_usuario_id, col_snapshot_id);

create index if not exists ix_tb_snapshot_fiis_snapshot
  on public.tb_snapshot_fiis (col_usuario_id, col_snapshot_id);

create index if not exists ix_tb_snapshot_renda_fixa_snapshot
  on public.tb_snapshot_renda_fixa (col_usuario_id, col_snapshot_id);

create index if not exists ix_tb_snapshot_tesouro_snapshot
  on public.tb_snapshot_tesouro (col_usuario_id, col_snapshot_id);

create index if not exists ix_tb_depara_ativos_usuario_produto
  on public.tb_depara_ativos (col_usuario_id, col_produto_norm);

create index if not exists ix_tb_sessoes_usuario
  on public.tb_sessoes (col_usuario_id);

create index if not exists ix_tb_senhas_historico_usuario
  on public.tb_senhas_historico (col_usuario_id, col_criado_em desc);
