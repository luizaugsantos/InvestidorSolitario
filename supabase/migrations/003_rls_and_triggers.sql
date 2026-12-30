-- ============================================================================
-- InvestidorSolitario — Migração 003: RLS e Trigger de Perfil (§5 e §7)
-- ============================================================================

-- Trigger de criação automática de perfil no auth.users (obrigatória na v4.1)
-- Necessária porque no cadastro com confirmação de e-mail ainda não existe sessão.
create or replace function public.fn_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.tb_usuarios (
    col_id,
    col_nome,
    col_email,
    col_telefone,
    col_pergunta,
    col_resposta_hash,
    col_verificado_em
  )
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'nome'), ''), split_part(new.email, '@', 1)),
    new.email,
    coalesce(new.raw_user_meta_data->>'telefone', ''),
    coalesce(new.raw_user_meta_data->>'pergunta', ''),
    coalesce(new.raw_user_meta_data->>'resposta_hash', ''),
    new.email_confirmed_at
  )
  on conflict (col_id) do nothing;

  return new;
end;
$$;

drop trigger if exists trg_handle_new_user on auth.users;
create trigger trg_handle_new_user
after insert on auth.users
for each row execute function public.fn_handle_new_user();

revoke execute on function public.fn_handle_new_user() from public, anon, authenticated;

-- Trigger utilitário para col_atualizado_em
create or replace function public.fn_touch_atualizado_em()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.col_atualizado_em := now();
  return new;
end;
$$;

do $$
declare
  v_tbl text;
begin
  foreach v_tbl in array array[
    'tb_usuarios',
    'tb_transacoes',
    'tb_preferencias',
    'tb_preferencias_ativo',
    'tb_depara_ativos',
    'tb_depara_instituicoes',
    'tb_depara_movimentacoes'
  ]
  loop
    execute format('drop trigger if exists trg_touch_%I on public.%I', v_tbl, v_tbl);
    execute format(
      'create trigger trg_touch_%I before update on public.%I for each row execute function public.fn_touch_atualizado_em()',
      v_tbl,
      v_tbl
    );
  end loop;
end $$;

-- ============================================================================
-- Row Level Security (RLS) obrigatória em TODAS as tabelas (§7)
-- Nenhuma policy pública/anon.
-- ============================================================================

-- tb_usuarios usa col_id = auth.uid()
alter table public.tb_usuarios enable row level security;

drop policy if exists p_sel on public.tb_usuarios;
drop policy if exists p_ins on public.tb_usuarios;
drop policy if exists p_upd on public.tb_usuarios;
drop policy if exists p_del on public.tb_usuarios;

create policy p_sel on public.tb_usuarios for select using (auth.uid() = col_id);
create policy p_ins on public.tb_usuarios for insert with check (auth.uid() = col_id);
create policy p_upd on public.tb_usuarios for update using (auth.uid() = col_id) with check (auth.uid() = col_id);
create policy p_del on public.tb_usuarios for delete using (auth.uid() = col_id);

-- Demais 18 tabelas usam col_usuario_id = auth.uid()
do $$
declare
  v_tbl text;
begin
  foreach v_tbl in array array[
    'tb_senhas_historico',
    'tb_sessoes',
    'tb_snapshots',
    'tb_posicao_acoes',
    'tb_posicao_fiis',
    'tb_posicao_renda_fixa',
    'tb_posicao_tesouro',
    'tb_snapshot_acoes',
    'tb_snapshot_fiis',
    'tb_snapshot_renda_fixa',
    'tb_snapshot_tesouro',
    'tb_transacoes',
    'tb_preferencias',
    'tb_preferencias_ativo',
    'tb_depara_ativos',
    'tb_depara_instituicoes',
    'tb_depara_movimentacoes',
    'tb_visoes_salvas'
  ]
  loop
    execute format('alter table public.%I enable row level security', v_tbl);
    execute format('drop policy if exists p_sel on public.%I', v_tbl);
    execute format('drop policy if exists p_ins on public.%I', v_tbl);
    execute format('drop policy if exists p_upd on public.%I', v_tbl);
    execute format('drop policy if exists p_del on public.%I', v_tbl);

    execute format('create policy p_sel on public.%I for select using (auth.uid() = col_usuario_id)', v_tbl);
    execute format('create policy p_ins on public.%I for insert with check (auth.uid() = col_usuario_id)', v_tbl);
    execute format('create policy p_upd on public.%I for update using (auth.uid() = col_usuario_id) with check (auth.uid() = col_usuario_id)', v_tbl);
    execute format('create policy p_del on public.%I for delete using (auth.uid() = col_usuario_id)', v_tbl);
  end loop;
end $$;

-- Permissões explícitas para Data API (authenticated protegido por RLS; service_role para Edge Functions; anon sem acesso)
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
revoke select, insert, update, delete on all tables in schema public from anon;
