# Módulo 08 — Filtros Globais, Interações e Erros
**Base:** v4.1 · **Parte 8/10** · **Dependências:** Módulos 01–07.
**Entrega:** filtros aplicados a **todos** os objetos (incl. totalizadores), visões salvas, drawer, undo, lote, drag, roteamento de alertas, overlay de Ajuda e o bloco **Detalhes técnicos**.

## 1. Invariante central
**Filtros afetam TUDO** — gráficos, tabelas, alertas, drawer e **KPIs**. Nenhum número ignora filtro ativo.

## 2. Dimensões
Ano · Mês · Período (de/até); Corretora · Conta; Ticker; Classe (Ações/FIIs/Renda Fixa/Tesouro); Setor · Segmento · Empresa · Tipo (DE PARA 01); Emissor · Indexador · Faixa de vencimento (≤12m/1–3a/>3a); Categoria de movimentação (DE PARA 03).

## 3. Matriz de aplicação
| Métrica | Cadastrais | Temporais | Categoria |
|---|---|---|---|
| Patrimônio, alocações, liquidez, posições, KPIs de risco/prazos/Tesouro-RF | ✅ | selecionam **snapshot mais recente do período** (sem período → posição atual) | — |
| Fluxos (compras, rendimentos, aporte, lucro, renda recebida) e KPIs de resultado/renda | ✅ | ✅ por data | ✅ |
| **PM e quantidade** | ✅ por escopo | ❌ histórico completo (documentar) | ❌ |
| Evolução/Dietz | ✅ | janela conforme período | — |

## 4. UI e persistência
Barra fixa nas Análises Visuais (oculta em Configurações). Estado global em Zustand, persistido em `investidorsolitario.filtros` **e** `tb_preferencias.col_filtros` (debounce 500 ms) → restaura no login. Padrão **Visão Total**; multi-seleção; **AND** entre dimensões. Filtro ativo = **chip âmbar removível** + contador + **Limpar todos** + selo **"Filtrado · N"**. Popover por dimensão (checkbox + busca) e modal **Todos os filtros**. **Visões salvas** em `tb_visoes_salvas`. Tema/idioma não alteram filtros. Recálculo imediato sem perder foco/scroll.

## 5. Interações
**Drawer do ativo**: badges, KPIs valor/latente, linhas (classificação, empresa, qtd, PM, preço, custo, realizado, proventos 12m, vencimento+dias), custódia, **Classificar agora**, **Favoritar**, **Ver transações**; fecha por X/scrim/Esc; **conteúdo filtrado**.
**Toasts com Desfazer** em toda exclusão; **modais de confirmação** com escopo exato; **lote** com selecionar todas; **drag-reorder** na watchlist (persistida); busca/filtro/ordenação em todas as tabelas; vazios com CTA; rodapés filtrados.
**Esc:** Ajuda → modal → drawer → popover → sidebar mobile.

## 6. Overlay de Ajuda
Botão **Ajuda** no cabeçalho (todas as telas) e link nas telas de login/cadastro/confirmação. Overlay com sumário, busca e conteúdo em linguagem simples (Módulo 10). Não cria item na árvore. Funciona sem login, no idioma e tema ativos. Fecha sem perder estado da tela.

## 7. Erros — "Detalhes técnicos" (obrigatório)
Falha de consulta/carga → **"Não foi possível carregar os dados."** + bloco colapsável **Detalhes técnicos**:
- **Consulta** — tabela/RPC/endpoint (ex.: `tb_transacoes.upsert`, `fn_replace_position`, `auth.resend`).
- **Código** — `error.code` (`23505` duplicidade, `42501` RLS, `PGRST116` sem linha, `email_not_confirmed`, `otp_expired`, `over_email_send_rate_limit`).
- **Mensagem** — `error.message`; mais `details`/`hint` quando existirem.
Ações: **Tentar novamente**, **Copiar detalhes**. **Nunca** senha, token, `service_role` ou resposta de segurança. Vale para telas, upload, DE PARA, backup, login e reenvio de e-mail.

## 8. Alertas → destinos (somente telas existentes)
| Alerta | Destino |
|---|---|
| Pendências DE PARA | Configurações › Dados e Upload › Pendências DE PARA |
| Concentração por emissor | Análises Visuais › **Outros KPIs** (grupo Risco) |
| Custódia concentrada | Análises Visuais › **Outros KPIs** (grupo Risco) |
| Ativos abaixo do PM | Análises Visuais › **Ativos Agregados** |
| Gaps de vencimento | Análises Visuais › **Outros KPIs** (grupo Prazos) |

## 9. Aceite do Módulo
1. Ano=2020 → tudo filtrado; chips/contador/selo; Limpar restaura. 2. Corretora=Clear restringe tudo; PM no escopo; totalizadores filtrados. 3. Filtros persistem reload/relogin (local + banco); visões salvas aplicam. 4. Drawer filtrado; fecha por X/scrim/Esc. 5. Exclusões com Desfazer; confirmações com escopo. 6. Drag persiste; lote ok. 7. **Ajuda** abre do cabeçalho e das telas de auth. 8. Erro mostra **Detalhes técnicos** + Tentar novamente + Copiar detalhes, sem dados sensíveis. 9. Alertas só para telas existentes.