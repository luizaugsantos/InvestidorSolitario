-- ============================================================================
-- InvestidorSolitario — Migração 004: RPCs Atômicas e Views (§8 e §9)
-- ============================================================================

-- 1. RPC atômica de substituição de posição + gravação de snapshot (§8)
create or replace function public.fn_replace_position(
  p_snap jsonb,
  p_acoes jsonb default '[]'::jsonb,
  p_fiis jsonb default '[]'::jsonb,
  p_rf jsonb default '[]'::jsonb,
  p_td jsonb default '[]'::jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_snap uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  insert into public.tb_snapshots (
    col_usuario_id,
    col_nome_arquivo,
    col_origem,
    col_qtd_linhas,
    col_qtd_linhas_ignoradas,
    col_total_acoes,
    col_total_fiis,
    col_total_renda_fixa,
    col_total_tesouro,
    col_total_patrimonio
  )
  values (
    v_uid,
    coalesce(p_snap->>'nome', 'upload.xlsx'),
    coalesce(p_snap->>'origem', 'upload'),
    coalesce((p_snap->>'linhas')::int, 0),
    coalesce((p_snap->>'ignoradas')::int, 0),
    coalesce((p_snap->>'total_acoes')::numeric(18,2), 0),
    coalesce((p_snap->>'total_fiis')::numeric(18,2), 0),
    coalesce((p_snap->>'total_rf')::numeric(18,2), 0),
    coalesce((p_snap->>'total_td')::numeric(18,2), 0),
    coalesce((p_snap->>'total_pt')::numeric(18,2), 0)
  )
  returning col_id into v_snap;

  -- Limpa as 4 tabelas de posição atual do usuário (truncate lógico atômico)
  delete from public.tb_posicao_acoes where col_usuario_id = v_uid;
  delete from public.tb_posicao_fiis where col_usuario_id = v_uid;
  delete from public.tb_posicao_renda_fixa where col_usuario_id = v_uid;
  delete from public.tb_posicao_tesouro where col_usuario_id = v_uid;

  -- Ações (atual + snapshot)
  if jsonb_typeof(coalesce(p_acoes, '[]'::jsonb)) = 'array' and jsonb_array_length(coalesce(p_acoes, '[]'::jsonb)) > 0 then
    insert into public.tb_posicao_acoes (
      col_usuario_id, col_produto, col_instituicao, col_conta, col_codigo_negociacao,
      col_cnpj_empresa, col_codigo_isin, col_tipo, col_escriturador,
      col_quantidade, col_quantidade_disponivel, col_quantidade_indisponivel,
      col_motivo, col_preco_fechamento, col_valor_atualizado, col_snapshot_id
    )
    select
      v_uid,
      r.col_produto, r.col_instituicao, r.col_conta, r.col_codigo_negociacao,
      r.col_cnpj_empresa, r.col_codigo_isin, r.col_tipo, r.col_escriturador,
      coalesce(r.col_quantidade, 0), coalesce(r.col_quantidade_disponivel, 0), coalesce(r.col_quantidade_indisponivel, 0),
      r.col_motivo, coalesce(r.col_preco_fechamento, 0), coalesce(r.col_valor_atualizado, 0), v_snap
    from jsonb_to_recordset(p_acoes) as r(
      col_produto text,
      col_instituicao text,
      col_conta text,
      col_codigo_negociacao text,
      col_cnpj_empresa text,
      col_codigo_isin text,
      col_tipo text,
      col_escriturador text,
      col_quantidade numeric(18,8),
      col_quantidade_disponivel numeric(18,8),
      col_quantidade_indisponivel numeric(18,8),
      col_motivo text,
      col_preco_fechamento numeric(18,8),
      col_valor_atualizado numeric(18,2)
    );

    insert into public.tb_snapshot_acoes (
      col_usuario_id, col_produto, col_instituicao, col_conta, col_codigo_negociacao,
      col_cnpj_empresa, col_codigo_isin, col_tipo, col_escriturador,
      col_quantidade, col_quantidade_disponivel, col_quantidade_indisponivel,
      col_motivo, col_preco_fechamento, col_valor_atualizado, col_snapshot_id
    )
    select
      col_usuario_id, col_produto, col_instituicao, col_conta, col_codigo_negociacao,
      col_cnpj_empresa, col_codigo_isin, col_tipo, col_escriturador,
      col_quantidade, col_quantidade_disponivel, col_quantidade_indisponivel,
      col_motivo, col_preco_fechamento, col_valor_atualizado, col_snapshot_id
    from public.tb_posicao_acoes
    where col_usuario_id = v_uid and col_snapshot_id = v_snap;
  end if;

  -- FIIs (atual + snapshot)
  if jsonb_typeof(coalesce(p_fiis, '[]'::jsonb)) = 'array' and jsonb_array_length(coalesce(p_fiis, '[]'::jsonb)) > 0 then
    insert into public.tb_posicao_fiis (
      col_usuario_id, col_produto, col_instituicao, col_conta, col_codigo_negociacao,
      col_cnpj_empresa, col_cnpj_fundo, col_administrador, col_codigo_isin, col_tipo, col_escriturador,
      col_quantidade, col_quantidade_disponivel, col_quantidade_indisponivel,
      col_motivo, col_preco_fechamento, col_valor_atualizado, col_snapshot_id
    )
    select
      v_uid,
      r.col_produto, r.col_instituicao, r.col_conta, r.col_codigo_negociacao,
      r.col_cnpj_empresa, r.col_cnpj_fundo, r.col_administrador, r.col_codigo_isin,
      coalesce(nullif(r.col_tipo, ''), 'Cotas'), r.col_escriturador,
      coalesce(r.col_quantidade, 0), coalesce(r.col_quantidade_disponivel, 0), coalesce(r.col_quantidade_indisponivel, 0),
      r.col_motivo, coalesce(r.col_preco_fechamento, 0), coalesce(r.col_valor_atualizado, 0), v_snap
    from jsonb_to_recordset(p_fiis) as r(
      col_produto text,
      col_instituicao text,
      col_conta text,
      col_codigo_negociacao text,
      col_cnpj_empresa text,
      col_cnpj_fundo text,
      col_administrador text,
      col_codigo_isin text,
      col_tipo text,
      col_escriturador text,
      col_quantidade numeric(18,8),
      col_quantidade_disponivel numeric(18,8),
      col_quantidade_indisponivel numeric(18,8),
      col_motivo text,
      col_preco_fechamento numeric(18,8),
      col_valor_atualizado numeric(18,2)
    );

    insert into public.tb_snapshot_fiis (
      col_usuario_id, col_produto, col_instituicao, col_conta, col_codigo_negociacao,
      col_cnpj_empresa, col_cnpj_fundo, col_administrador, col_codigo_isin, col_tipo, col_escriturador,
      col_quantidade, col_quantidade_disponivel, col_quantidade_indisponivel,
      col_motivo, col_preco_fechamento, col_valor_atualizado, col_snapshot_id
    )
    select
      col_usuario_id, col_produto, col_instituicao, col_conta, col_codigo_negociacao,
      col_cnpj_empresa, col_cnpj_fundo, col_administrador, col_codigo_isin, col_tipo, col_escriturador,
      col_quantidade, col_quantidade_disponivel, col_quantidade_indisponivel,
      col_motivo, col_preco_fechamento, col_valor_atualizado, col_snapshot_id
    from public.tb_posicao_fiis
    where col_usuario_id = v_uid and col_snapshot_id = v_snap;
  end if;

  -- Renda Fixa (atual + snapshot)
  if jsonb_typeof(coalesce(p_rf, '[]'::jsonb)) = 'array' and jsonb_array_length(coalesce(p_rf, '[]'::jsonb)) > 0 then
    insert into public.tb_posicao_renda_fixa (
      col_usuario_id, col_produto, col_instituicao, col_emissor, col_codigo, col_indexador,
      col_tipo_regime, col_data_emissao, col_vencimento,
      col_quantidade, col_quantidade_disponivel, col_quantidade_indisponivel,
      col_motivo, col_contraparte,
      col_preco_mtm, col_valor_mtm, col_preco_curva, col_valor_curva,
      col_preco_fechamento, col_valor_fechamento, col_fonte_valor, col_valor_utilizado, col_snapshot_id
    )
    select
      v_uid,
      r.col_produto, r.col_instituicao, r.col_emissor, r.col_codigo, r.col_indexador,
      r.col_tipo_regime, r.col_data_emissao, r.col_vencimento,
      coalesce(r.col_quantidade, 0), coalesce(r.col_quantidade_disponivel, 0), coalesce(r.col_quantidade_indisponivel, 0),
      r.col_motivo, r.col_contraparte,
      r.col_preco_mtm, r.col_valor_mtm, r.col_preco_curva, r.col_valor_curva,
      r.col_preco_fechamento, r.col_valor_fechamento,
      coalesce(nullif(r.col_fonte_valor, ''), 'FECHAMENTO'),
      coalesce(r.col_valor_utilizado, 0),
      v_snap
    from jsonb_to_recordset(p_rf) as r(
      col_produto text,
      col_instituicao text,
      col_emissor text,
      col_codigo text,
      col_indexador text,
      col_tipo_regime text,
      col_data_emissao date,
      col_vencimento date,
      col_quantidade numeric(18,8),
      col_quantidade_disponivel numeric(18,8),
      col_quantidade_indisponivel numeric(18,8),
      col_motivo text,
      col_contraparte text,
      col_preco_mtm numeric(18,8),
      col_valor_mtm numeric(18,2),
      col_preco_curva numeric(18,8),
      col_valor_curva numeric(18,2),
      col_preco_fechamento numeric(18,8),
      col_valor_fechamento numeric(18,2),
      col_fonte_valor varchar(12),
      col_valor_utilizado numeric(18,2)
    );

    insert into public.tb_snapshot_renda_fixa (
      col_usuario_id, col_produto, col_instituicao, col_emissor, col_codigo, col_indexador,
      col_tipo_regime, col_data_emissao, col_vencimento,
      col_quantidade, col_quantidade_disponivel, col_quantidade_indisponivel,
      col_motivo, col_contraparte,
      col_preco_mtm, col_valor_mtm, col_preco_curva, col_valor_curva,
      col_preco_fechamento, col_valor_fechamento, col_fonte_valor, col_valor_utilizado, col_snapshot_id
    )
    select
      col_usuario_id, col_produto, col_instituicao, col_emissor, col_codigo, col_indexador,
      col_tipo_regime, col_data_emissao, col_vencimento,
      col_quantidade, col_quantidade_disponivel, col_quantidade_indisponivel,
      col_motivo, col_contraparte,
      col_preco_mtm, col_valor_mtm, col_preco_curva, col_valor_curva,
      col_preco_fechamento, col_valor_fechamento, col_fonte_valor, col_valor_utilizado, col_snapshot_id
    from public.tb_posicao_renda_fixa
    where col_usuario_id = v_uid and col_snapshot_id = v_snap;
  end if;

  -- Tesouro Direto (atual + snapshot)
  if jsonb_typeof(coalesce(p_td, '[]'::jsonb)) = 'array' and jsonb_array_length(coalesce(p_td, '[]'::jsonb)) > 0 then
    insert into public.tb_posicao_tesouro (
      col_usuario_id, col_produto, col_instituicao, col_codigo_isin, col_indexador, col_vencimento,
      col_quantidade, col_quantidade_disponivel, col_quantidade_indisponivel, col_motivo,
      col_valor_aplicado, col_valor_bruto, col_valor_liquido, col_valor_atualizado, col_snapshot_id
    )
    select
      v_uid,
      r.col_produto, r.col_instituicao, r.col_codigo_isin, r.col_indexador, r.col_vencimento,
      coalesce(r.col_quantidade, 0), coalesce(r.col_quantidade_disponivel, 0), coalesce(r.col_quantidade_indisponivel, 0),
      r.col_motivo,
      coalesce(r.col_valor_aplicado, 0), coalesce(r.col_valor_bruto, 0),
      coalesce(r.col_valor_liquido, 0), coalesce(r.col_valor_atualizado, 0),
      v_snap
    from jsonb_to_recordset(p_td) as r(
      col_produto text,
      col_instituicao text,
      col_codigo_isin text,
      col_indexador text,
      col_vencimento date,
      col_quantidade numeric(18,8),
      col_quantidade_disponivel numeric(18,8),
      col_quantidade_indisponivel numeric(18,8),
      col_motivo text,
      col_valor_aplicado numeric(18,2),
      col_valor_bruto numeric(18,2),
      col_valor_liquido numeric(18,2),
      col_valor_atualizado numeric(18,2)
    );

    insert into public.tb_snapshot_tesouro (
      col_usuario_id, col_produto, col_instituicao, col_codigo_isin, col_indexador, col_vencimento,
      col_quantidade, col_quantidade_disponivel, col_quantidade_indisponivel, col_motivo,
      col_valor_aplicado, col_valor_bruto, col_valor_liquido, col_valor_atualizado, col_snapshot_id
    )
    select
      col_usuario_id, col_produto, col_instituicao, col_codigo_isin, col_indexador, col_vencimento,
      col_quantidade, col_quantidade_disponivel, col_quantidade_indisponivel, col_motivo,
      col_valor_aplicado, col_valor_bruto, col_valor_liquido, col_valor_atualizado, col_snapshot_id
    from public.tb_posicao_tesouro
    where col_usuario_id = v_uid and col_snapshot_id = v_snap;
  end if;

  return v_snap;
end;
$$;

-- 2. RPC para limpeza seletiva de dados (preservando DE PARA e preferências)
create or replace function public.fn_clear_data(p_scope text)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_deleted_position integer := 0;
  v_deleted_transactions integer := 0;
  v_rows integer := 0;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  if p_scope not in ('position', 'transactions', 'all') then
    raise exception 'invalid_scope: %', p_scope;
  end if;

  if p_scope in ('position', 'all') then
    delete from public.tb_posicao_acoes where col_usuario_id = v_uid;
    get diagnostics v_rows = row_count;
    v_deleted_position := v_deleted_position + v_rows;

    delete from public.tb_posicao_fiis where col_usuario_id = v_uid;
    get diagnostics v_rows = row_count;
    v_deleted_position := v_deleted_position + v_rows;

    delete from public.tb_posicao_renda_fixa where col_usuario_id = v_uid;
    get diagnostics v_rows = row_count;
    v_deleted_position := v_deleted_position + v_rows;

    delete from public.tb_posicao_tesouro where col_usuario_id = v_uid;
    get diagnostics v_rows = row_count;
    v_deleted_position := v_deleted_position + v_rows;
  end if;

  if p_scope in ('transactions', 'all') then
    delete from public.tb_transacoes where col_usuario_id = v_uid;
    get diagnostics v_deleted_transactions = row_count;
  end if;

  return jsonb_build_object(
    'scope', p_scope,
    'deleted_position_rows', v_deleted_position,
    'deleted_transaction_rows', v_deleted_transactions
  );
end;
$$;

-- 3. RPC de status da posição (contagem por tabela)
create or replace function public.fn_position_status()
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_acoes integer;
  v_fiis integer;
  v_rf integer;
  v_td integer;
  v_transacoes integer;
  v_snapshots integer;
  v_ultimo_snapshot timestamptz;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  select count(*) into v_acoes from public.tb_posicao_acoes where col_usuario_id = v_uid;
  select count(*) into v_fiis from public.tb_posicao_fiis where col_usuario_id = v_uid;
  select count(*) into v_rf from public.tb_posicao_renda_fixa where col_usuario_id = v_uid;
  select count(*) into v_td from public.tb_posicao_tesouro where col_usuario_id = v_uid;
  select count(*) into v_transacoes from public.tb_transacoes where col_usuario_id = v_uid;
  select count(*), max(col_carregado_em)
    into v_snapshots, v_ultimo_snapshot
    from public.tb_snapshots
   where col_usuario_id = v_uid;

  return jsonb_build_object(
    'acoes', v_acoes,
    'fiis', v_fiis,
    'renda_fixa', v_rf,
    'tesouro', v_td,
    'total_posicao', v_acoes + v_fiis + v_rf + v_td,
    'transacoes', v_transacoes,
    'snapshots', v_snapshots,
    'ultimo_snapshot_em', v_ultimo_snapshot
  );
end;
$$;

-- ============================================================================
-- Views com security_invoker = true (§9)
-- Sem tabela própria de proventos e sem view de reconciliação.
-- ============================================================================

-- 1. vw_proventos: deriva exclusivamente de tb_transacoes (Categoria = Provento)
create or replace view public.vw_proventos
with (security_invoker = true) as
select
  t.col_id,
  t.col_usuario_id,
  t.col_data,
  t.col_movimentacao,
  t.col_produto,
  t.col_instituicao,
  t.col_codigo_negociacao,
  t.col_ticker,
  t.col_quantidade,
  t.col_preco,
  t.col_valor,
  t.col_categoria,
  t.col_arquivo_origem
from public.tb_transacoes t
where lower(coalesce(t.col_categoria, '')) = 'provento';

-- 2. vw_posicao_consolidada: visão unificada das 4 tabelas de posição atual
create or replace view public.vw_posicao_consolidada
with (security_invoker = true) as
select
  a.col_id,
  a.col_usuario_id,
  'ACAO'::text as col_classe_origem,
  a.col_codigo_negociacao as col_codigo,
  a.col_produto,
  a.col_instituicao,
  a.col_quantidade,
  a.col_preco_fechamento as col_preco_referencia,
  a.col_valor_atualizado as col_valor_atual,
  null::date as col_vencimento,
  null::text as col_indexador,
  a.col_snapshot_id
from public.tb_posicao_acoes a
union all
select
  f.col_id,
  f.col_usuario_id,
  'FII'::text as col_classe_origem,
  f.col_codigo_negociacao as col_codigo,
  f.col_produto,
  f.col_instituicao,
  f.col_quantidade,
  f.col_preco_fechamento as col_preco_referencia,
  f.col_valor_atualizado as col_valor_atual,
  null::date as col_vencimento,
  null::text as col_indexador,
  f.col_snapshot_id
from public.tb_posicao_fiis f
union all
select
  r.col_id,
  r.col_usuario_id,
  'RENDA_FIXA'::text as col_classe_origem,
  coalesce(r.col_codigo, r.col_produto) as col_codigo,
  r.col_produto,
  r.col_instituicao,
  r.col_quantidade,
  coalesce(r.col_preco_fechamento, r.col_preco_curva, r.col_preco_mtm, 0) as col_preco_referencia,
  r.col_valor_utilizado as col_valor_atual,
  r.col_vencimento,
  r.col_indexador,
  r.col_snapshot_id
from public.tb_posicao_renda_fixa r
union all
select
  td.col_id,
  td.col_usuario_id,
  'TESOURO'::text as col_classe_origem,
  coalesce(td.col_codigo_isin, td.col_produto) as col_codigo,
  td.col_produto,
  td.col_instituicao,
  td.col_quantidade,
  case when td.col_quantidade > 0 then round(td.col_valor_atualizado / td.col_quantidade, 8) else 0 end as col_preco_referencia,
  td.col_valor_atualizado as col_valor_atual,
  td.col_vencimento,
  td.col_indexador,
  td.col_snapshot_id
from public.tb_posicao_tesouro td;

-- 3. vw_pendencias: transações marcadas como pendentes de DE PARA
create or replace view public.vw_pendencias
with (security_invoker = true) as
select
  t.col_id,
  t.col_usuario_id,
  t.col_data,
  t.col_entrada_saida,
  t.col_movimentacao,
  t.col_produto,
  t.col_instituicao,
  t.col_codigo_negociacao,
  t.col_ticker,
  t.col_valor,
  t.col_categoria,
  t.col_depara_movimentacao_id,
  t.col_arquivo_origem
from public.tb_transacoes t
where t.col_pendente = true
   or t.col_depara_movimentacao_id is null;
