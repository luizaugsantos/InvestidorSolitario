# Módulo 02 — Supabase: Schema, RLS, RPC e Contrato de Dados
**Base:** v4.1 · **Parte 2/10** · **Dependências:** Módulo 01.
**Entrega:** projeto Supabase, migrações, RLS, trigger de perfil, funções RPC de carga, cliente tipado. Sem telas novas.

## 1. Invariantes
`tb_/col_`; **RLS em todas as tabelas**; posição truncate+insert **atômica via RPC**; upserts por constraint única; snapshots append-only; **sem coluna de custos**; **proventos só via view**; **validação cruzada ativa na aba Validação**; `service_role` só no servidor.
**Novo na v4.1:** o perfil é criado por **trigger** no `auth.users`, porque no cadastro com confirmação de e-mail **ainda não existe sessão** e a RLS bloquearia o insert feito pelo cliente.

## 2. Setup Supabase
1. Projeto no plano **Free** (nome **InvestidorSolitario**).
2. **Authentication → Providers → Email: ON** e **Confirm email: ON** (verificação por link obrigatória).
3. URL e **anon/publishable key** no `.env.local`.
4. Aplicar as migrações no **SQL Editor**.
5. `service_role` apenas em secrets das Edge Functions.

## 3. Convenções
PK `col_id uuid default gen_random_uuid()`; FK `col_<entidade>_id`; índices `ix_/ux_`; views `vw_*`; `timestamptz` UTC; dinheiro `numeric(18,2)`; preço/PU/qtd `numeric(18,8)`; taxas `numeric(9,4)`; toda tabela de dados tem `col_usuario_id uuid references auth.users on delete cascade`.

## 4. Tabelas
```sql
create table tb_usuarios(
  col_id uuid primary key references auth.users on delete cascade,
  col_nome text not null,
  col_email text not null,
  col_telefone varchar(11) not null,
  col_pergunta text not null,
  col_resposta_hash text not null,
  col_verificado_em timestamptz,                 -- espelha auth.users.email_confirmed_at
  col_tentativas_falhas smallint default 0,
  col_bloqueado_ate timestamptz,
  col_criado_em timestamptz default now(),
  col_atualizado_em timestamptz default now());
```
**tb_senhas_historico**: col_id · col_usuario_id · col_senha_hash · col_criado_em (≥3 últimas).
**tb_sessoes**: col_id · col_usuario_id · col_token_hash char(64) único · **col_versao varchar(10)** · col_manter_conectado bool · col_ultimo_acesso_em · col_expira_inatividade_em · col_expira_absoluta_em · col_revogada_em · col_criado_em.
**tb_snapshots** (append-only): col_id · col_usuario_id · col_nome_arquivo · col_carregado_em (= upload) · col_origem varchar(12) · col_qtd_linhas int · col_qtd_linhas_ignoradas int · col_total_acoes/fiis/renda_fixa/tesouro/patrimonio numeric(18,2).
**tb_posicao_acoes** (truncate+insert): col_id · col_usuario_id · col_produto · col_instituicao · col_conta · col_codigo_negociacao · col_cnpj_empresa · col_codigo_isin · col_tipo · col_escriturador · col_quantidade/col_quantidade_disponivel/col_quantidade_indisponivel numeric(18,8) · col_motivo · col_preco_fechamento numeric(18,8) · col_valor_atualizado numeric(18,2) · col_snapshot_id uuid.
**tb_posicao_fiis**: idem + col_cnpj_fundo, col_administrador, col_tipo default 'Cotas'.
**tb_posicao_renda_fixa**: col_produto · col_instituicao · col_emissor · col_codigo · col_indexador · col_tipo_regime · col_data_emissao date · col_vencimento date · qtds(3) · col_motivo · col_contraparte · col_preco_mtm/col_valor_mtm · col_preco_curva/col_valor_curva · col_preco_fechamento/col_valor_fechamento · col_fonte_valor varchar(12) default 'FECHAMENTO' · col_valor_utilizado numeric(18,2) · col_snapshot_id.
**tb_posicao_tesouro**: col_produto · col_instituicao · col_codigo_isin · col_indexador · col_vencimento date · qtds(3) · col_motivo · col_valor_aplicado/bruto/liquido/atualizado numeric(18,2) · col_snapshot_id.
**tb_snapshot_acoes/_fiis/_renda_fixa/_tesouro**: mesma estrutura, **append-only**.
**tb_transacoes** (upsert): col_id · col_usuario_id · col_entrada_saida varchar(10) · col_data date · col_movimentacao · col_produto · col_instituicao · col_codigo_negociacao · col_quantidade numeric(18,8) · col_preco numeric(18,8) · col_valor numeric(18,2) · col_chave_normalizada text · **col_chave_hash char(64)** · col_ticker · col_depara_movimentacao_id uuid · col_categoria · col_afeta_caixa varchar(2) · col_afeta_qtde smallint · col_afeta_pm bool · col_afeta_ir varchar(1) · col_fator numeric(18,8) · col_pendente bool default false · col_arquivo_origem · col_criado_em · col_atualizado_em. **Sem custos.**
**tb_preferencias** (1/usuário): col_id · col_usuario_id · col_tema varchar(10) · col_idioma varchar(5) default 'pt-br' · col_alvo_acoes/fiis/renda_fixa/tesouro numeric(5,2) · col_banda_tolerancia numeric(5,2) · col_premissa_di/selic numeric(9,4) · col_despesas_mensais/col_aporte_simulacao numeric(18,2) · col_horizonte_anos smallint · col_look_through_fof bool · col_tesouro_valor_liquido bool · **col_filtros jsonb** · col_watchlist jsonb · col_atualizado_em.
**tb_preferencias_ativo**: col_id · col_usuario_id · col_chave_ativo · col_liquidez_diaria bool default false · col_percentual_di numeric(9,4) · col_atualizado_em.
**tb_depara_ativos**: col_id · col_usuario_id · col_produto · col_produto_norm · col_ticker · col_ticker_norm · col_nome_produto · col_tipo · col_setor · col_segmento · col_empresa · col_empresa_norm · col_origem varchar(12) · timestamps.
**tb_depara_instituicoes**: col_id · col_usuario_id · col_instituicao · col_instituicao_norm · col_corretora · col_origem · timestamps.
**tb_depara_movimentacoes**: col_id · col_usuario_id · col_ref smallint · col_tipo · col_tipo_norm · col_movimentacao · col_movimentacao_norm · col_categoria · col_afeta_caixa · col_afeta_qtde · col_afeta_pm · col_afeta_ir · col_observacao · col_origem · timestamps.
**tb_visoes_salvas**: col_id · col_usuario_id · col_nome · col_estado jsonb · col_criado_em.

## 5. Trigger de criação de perfil (obrigatória na v4.1)
No cadastro, os dados do perfil vão em `options.data` (user_metadata) do `signUp`. Como ainda não há sessão, o insert em `tb_usuarios` é feito por trigger:
```sql
create or replace function fn_handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into tb_usuarios(col_id,col_nome,col_email,col_telefone,col_pergunta,col_resposta_hash)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nome', split_part(new.email,'@',1)),
    new.email,
    coalesce(new.raw_user_meta_data->>'telefone',''),
    coalesce(new.raw_user_meta_data->>'pergunta',''),
    coalesce(new.raw_user_meta_data->>'resposta_hash','')
  ) on conflict (col_id) do nothing;
  return new;
end $$;

create trigger trg_handle_new_user
after insert on auth.users
for each row execute function fn_handle_new_user();
```
Complementos:
- No **primeiro acesso autenticado**, gravar `col_verificado_em = auth.user.email_confirmed_at` e **limpar do user_metadata** os campos sensíveis (`resposta_hash`, `telefone`) via `supabase.auth.updateUser({ data:{ resposta_hash:null, telefone:null } })`. A partir daí, **ler sempre de `tb_usuarios`**, nunca do metadata.
- `user_metadata` é editável pelo próprio usuário; por isso o hash da resposta **não pode permanecer lá**. Documentar como risco residual e endurecer depois (Edge Function de cadastro).

## 6. Constraints únicas (base dos upserts)
```sql
alter table tb_transacoes add constraint ux_tb_transacoes_chave unique (col_usuario_id, col_chave_hash);
alter table tb_depara_ativos add constraint ux_tb_depara_ativos_chave unique (col_usuario_id, col_ticker_norm, col_produto_norm, col_empresa_norm);
alter table tb_depara_instituicoes add constraint ux_tb_depara_inst_chave unique (col_usuario_id, col_instituicao_norm);
alter table tb_depara_movimentacoes add constraint ux_tb_depara_mov_chave unique (col_usuario_id, col_movimentacao_norm, col_tipo_norm);
alter table tb_preferencias add constraint ux_tb_preferencias_usuario unique (col_usuario_id);
alter table tb_preferencias_ativo add constraint ux_tb_pref_ativo unique (col_usuario_id, col_chave_ativo);
```
Normalização: **minúsculas, sem acentos, sem espaços**; datas **só dígitos (DDMMAAAA)**. Independente de locale.
Índices: `ix_tb_transacoes(usuario,data)`, `(usuario,ticker)`, `(usuario,categoria)`, `(usuario,pendente)`; `ix_tb_snapshots(usuario,carregado_em)`; `ix_tb_posicao_*(usuario)`; `ix_tb_depara_ativos(usuario,produto_norm)`.

## 7. RLS
```sql
alter table <tabela> enable row level security;
create policy p_sel on <tabela> for select using (auth.uid() = col_usuario_id);
create policy p_ins on <tabela> for insert with check (auth.uid() = col_usuario_id);
create policy p_upd on <tabela> for update using (auth.uid() = col_usuario_id);
create policy p_del on <tabela> for delete using (auth.uid() = col_usuario_id);
```
`tb_usuarios`: `col_id = auth.uid()`. **Recuperação de senha lê por e-mail sem sessão → somente via Edge Function com `service_role`.** Nenhuma policy pública/anon.

## 8. RPC de carga (atômica)
```sql
create or replace function fn_replace_position(
  p_snap jsonb, p_acoes jsonb, p_fiis jsonb, p_rf jsonb, p_td jsonb)
returns uuid language plpgsql security invoker set search_path = public as $$
declare v_uid uuid := auth.uid(); v_snap uuid;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  insert into tb_snapshots(col_usuario_id,col_nome_arquivo,col_origem,col_qtd_linhas,
    col_qtd_linhas_ignoradas,col_total_acoes,col_total_fiis,col_total_renda_fixa,col_total_tesouro,col_total_patrimonio)
  values (v_uid,p_snap->>'nome',coalesce(p_snap->>'origem','upload'),
    (p_snap->>'linhas')::int,(p_snap->>'ignoradas')::int,
    (p_snap->>'total_acoes')::numeric,(p_snap->>'total_fiis')::numeric,
    (p_snap->>'total_rf')::numeric,(p_snap->>'total_td')::numeric,(p_snap->>'total_pt')::numeric)
  returning col_id into v_snap;

  delete from tb_posicao_acoes where col_usuario_id=v_uid;
  delete from tb_posicao_fiis where col_usuario_id=v_uid;
  delete from tb_posicao_renda_fixa where col_usuario_id=v_uid;
  delete from tb_posicao_tesouro where col_usuario_id=v_uid;
  -- inserir as 4 tabelas atuais + as 4 tb_snapshot_* com col_snapshot_id = v_snap
  -- usando jsonb_to_recordset com a lista de colunas de cada tabela
  return v_snap;
end $$;
```
Outras RPC: `fn_clear_data(p_scope text)` (`position|transactions|all`, preservando DE PARA/preferências) e `fn_position_status()` (contagem por tabela).

## 9. Views
`vw_proventos` · `vw_posicao_consolidada` · `vw_pendencias`, com `security_invoker = true`. Validação cruzada calculada no motor e exibida na aba Validação.

## 10. Cliente no frontend
```ts
createClient(URL, ANON_KEY, {
  auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true }
})
```
**PKCE é obrigatório** para o link de e-mail conviver com HashRouter (Módulo 03 §5).
Gerar tipos: `supabase gen types typescript --project-id <id> > src/data/db.types.ts`.
Repositórios por entidade são a **única camada** que fala com Supabase; telas nunca chamam o client direto. `numeric` (string) → centavos na borda. `.range()` em lotes de 1000; `.in()` em lotes de 500.

## 11. Contrato de erro
`{ consulta, codigo, mensagem, detalhes?, hint? }` — `consulta` = tabela/RPC/endpoint; `codigo` = `error.code` (`23505`, `42501`, `PGRST116`, `email_not_confirmed`, `otp_expired`…); `mensagem` = `error.message`. **Nunca** senha, token, `service_role` ou resposta de segurança.

## 12. Aceite do Módulo
1. Tabelas/tipos/nomenclatura corretos, incluindo `col_verificado_em`. 2. **Trigger cria o perfil no signUp mesmo sem sessão**. 3. **RLS**: usuário A não lê dados do B. 4. As 6 constraints únicas existem. 5. `fn_replace_position` substitui as 4 tabelas e cria snapshot em uma transação. 6. Upsert por `onConflict` atualiza (não duplica). 7. Views corretas; sem tabela de proventos. 8. Cliente com `flowType:'pkce'`; tipos gerados; conversão numeric→centavos. 9. Erros expõem consulta/código/mensagem.