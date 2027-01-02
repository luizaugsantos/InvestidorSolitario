# Módulo 05 — Carga, Parsing e Telas de Dados & Upload
**Base:** v4.1 · **Parte 5/10** · **Dependências:** Módulos 01–04.
**Entrega:** verificação de dados existentes + importação de posição (RPC de truncate) e movimentações (upsert, multi-arquivo), parsing com diagnóstico, telas **Arquivos & Snapshots** e **Transações**, limpeza, backup e erros com **Detalhes técnicos**.

## 1. Invariantes
**Verificar existência antes de importar.** Posição com dados → **truncate + insert via `fn_replace_position`**; vazia → insert. Snapshot append-only, **data = momento do upload**. Movimentação **upsert** pela chave de 5 campos; nunca duplicar/apagar ausentes. **Sem custos**; Valor ausente → Qtd×Preço. **Validação cruzada movimentação × posição ativa na aba Validação**. Múltiplos arquivos por carga. Preferências por ativo sobrevivem ao truncate. Parsing **no cliente** (SheetJS). **Só usuário com e-mail confirmado e sessão ativa acessa estas telas.**

## 2. Verificação e decisão de carga
1. Contagem por tabela: `.select('col_id',{count:'exact',head:true})` (×4) ou RPC `fn_position_status()`.
2. **Posição** — com dados: `fn_replace_position` (apaga as 4 tabelas do usuário e carrega 100% do arquivo + snapshot, em transação). Sem dados: mesma RPC.
3. **Movimentações** — pré-buscar chaves em lotes: `.select('col_chave_hash').in('col_chave_hash', lote500)` → classificar em **novo** ou **a atualizar**; depois `.upsert(rows,{onConflict:'col_usuario_id,col_chave_hash'})` em lotes de 500.
4. Prévia mostra **"Substituir N linhas"** (posição) ou **"X novos · Y a atualizar"** (movimentações).
5. Falha → abortar e mostrar **Detalhes técnicos**.

## 3. Posição (.xlsx) — 4 abas
| Aba | Colunas |
|---|---|
| Acoes | Produto · Instituição · Conta · Código de Negociação · CNPJ da Empresa · Código ISIN/Distribuição · Tipo · Escriturador · Quantidade · Qtd Disponível · Qtd Indisponível · Motivo · Preço de Fechamento · Valor Atualizado |
| Fundo de Investimento | idem + CNPJ do Fundo, Administrador; Tipo=Cotas |
| Renda Fixa | Produto · Instituição · Emissor · Código · Indexador · Tipo de regime · Data de Emissão · Vencimento · Quantidade · Disponível/Indisponível · Motivo · Contraparte · Preço/Valor MTM, CURVA, FECHAMENTO |
| Tesouro Direto | Produto · Instituição · Código ISIN · Indexador · Vencimento · Quantidade · Disponível/Indisponível · Motivo · Valor Aplicado · Valor bruto · Valor líquido · Valor Atualizado |

Validação: apenas **presença das abas** (match normalizado `acoe`, `fundo`, `renda`, `tesouro`); colunas lidas por nome; sem lista obrigatória/opcional. Remover linhas vazias e de `Total`; `-`→nulo/zero.

## 4. Movimentações (.xlsx) — 2 layouts
**Novo:** `Entrada/Saída · Data · Movimentação · Produto · Instituição · Quantidade · Preço unitário · Valor da Operação`
**Antigo:** `Data do Negócio · Tipo de Movimentação · Código de Negociação · Quantidade · Preço · Valor · Instituição · Crédito/Débito`

**Detecção de cabeçalho:** pontuar as primeiras ~25 linhas (+1 por célula que casa com `data, moviment, negocio, produto, institu, quantidade, preco, valor, entrada, saida, codigo, tipo, credito, debito`; **+6 se houver célula de data E outra de movimentação, separadas**); exigir ≥3 células não vazias e score mínimo. **Nunca** exigir as duas palavras na mesma célula.

**Aliases (exato → substring; sem reutilizar coluna):** Data `data do negocio|data negocio|data` · Movimentação `tipo de movimentacao|tipo movimentacao|movimentacao|movimento|tipo` · Entrada/Saída `entrada/saida|entrada saida|entrada|credito/debito|natureza` · Preço `preco unitario|preco unit|preco|valor unitario|pu` · Valor `valor da operacao|valor operacao|valor total|valor|total` · Quantidade `quantidade|qtde|qtd` · Produto `produto|titulo|ativo` · Código `codigo de negociacao|codigo|ticker|simbolo` · Instituição `instituicao|corretora|banco`.

**Parsing:** colunas minúsculas/sem acentos/espaços colapsados; data DD/MM/AAAA (aceitar ISO); dinheiro remove `R$`/espaços, aceita `1,233.25` e `1.233,25` pelo último separador, `0.07` fracionário, `-`→nulo; Valor ausente → Qtd×Preço; ticker = Código, senão prefixo do Produto antes de `" - "`; Tesouro sem código → nome do produto como chave; Entrada/Saída `Credito`/`Debito` (com/sem acento; `saida|debito`→Debito); coluna ausente → heurística `venda|resgate|taxa|debito`→Debito, senão Credito; produtos com espaços sobrando → normalizar; linhas sem data/movimentação → ignorar e contar.

**Chave de upsert:** minúsculas, sem acentos, sem espaços, **data só dígitos (DDMMAAAA)**; `col_chave_hash` = SHA-256 da chave normalizada com separador fixo; salvar `col_chave_normalizada` para auditoria.

**Diagnóstico por arquivo:** colunas reconhecidas, período min→max, contagem por categoria, **tipos sem DE PARA**, linhas ignoradas, **novos × a atualizar**. Falha de layout → mensagem listando cabeçalhos encontrados.

## 5. Tela Arquivos & Snapshots
Dropzone (drag&drop + clique, **múltiplos**); aviso se SheetJS não carregou. **Fila** com tipo, nome, resumo da verificação (§2), **diagnóstico**, remover item; **Importar N** / Cancelar. Botões **Backup JSON**, **Importar backup**, **Restaurar exemplo**. Card **Banco** (Supabase, contagens, telefone). **Snapshots** (nome, data de carga, total, linhas, badge exemplo/ativo; excluir com Desfazer). **Zona de perigo**: Limpar carteira · Limpar transações · Limpar tudo via `fn_clear_data` — modal de escopo + toast **Desfazer**; **DE PARA e preferências sempre mantidos**. Múltiplas posições na fila: último vence (avisar).
**Backup**: download local de JSON nomeado **`investidorsolitario-backup-AAAA-MM-DD.json`**. Opcional: bucket privado no Supabase Storage com policy por usuário.

## 6. Tela Transações
Tabela com seleção (+selecionar todas), Data, Ticker, Movimentação, **Categoria** (badge; pendente destacado), Qtd, Preço, Valor, Corretora (DE PARA 02), **Flags** (C/Q/PM/IR), editar/excluir. Busca por ticker, filtro por tipo, ordenação, paginação server-side (`.range`). **Nova transação** (modal: data, ticker, movimentação — select do DE PARA 03 com categoria —, instituição, quantidade, preço). Exclusão individual e em lote com **Desfazer**. Rodapé filtrado: contagem, Σ compras, Σ proventos.

## 7. Erros com Detalhes técnicos
Falha de leitura/consulta/carga → **"Não foi possível carregar os dados."** + bloco colapsável **Detalhes técnicos**: **Consulta**, **Código** (`error.code`), **Mensagem**, mais `details`/`hint`. Ações: **Tentar novamente**, **Copiar detalhes**. Nunca senha/token/service_role.

## 8. Fixtures e valores esperados
**`B3Movimentacoes2020.xlsx` — 8 eventos, todos `Credito`:**
| Data | Movimentação | Produto | Instituição | Qtd | Preço | Valor |
|---|---|---|---|---|---|---|
| 22/12/2020 | Transferência - Liquidação | AZUL4 - AZUL | CLEAR | 5 | 38.38 | 191.90 |
| 22/12/2020 | Transferência - Liquidação | ITSA4 - ITAUSA S/A | CLEAR | 22 | 11.60 | 255.20 |
| 22/12/2020 | Transferência - Liquidação | MCDC34 - MCDONALDS CORP. | CLEAR | 5 | 54.43 | 272.15 |
| 22/12/2020 | Transferência - Liquidação | TAEE4 - TRANSMISSORA ALIANCA… | CLEAR | 20 | 11.21 | 224.20 |
| 22/12/2020 | Transferência - Liquidação | VISC11 - VINCI SHOPPING… | NU INVEST CORRETORA | 3 | 113.40 | 340.20 |
| 21/12/2020 | Compra | Tesouro Prefixado 2026 | CLEAR | 0.07 | 722.97 | 50.61 |
| 21/12/2020 | Compra | Tesouro Prefixado com Juros Semestrais 2031 | NU INVEST CORRETORA | 0.04 | 1,233.25 | 49.33 |
| 21/12/2020 | Compra | Tesouro Selic 2025 | NU INVEST CORRETORA | 0.01 | 10,678.13 | 106.78 |

**`posicao-2026-12-08-13-50-17.xlsx`:** 13 Ações · 14 FIIs · 7 CDBs · 4 Tesouro. Totais: **Ações 17.791,78 · FIIs 24.838,32 · RF 1.861,23 · Tesouro 27.596,37 · PT 72.087,70**. Linhas de Total descartadas. RF sem MTM/CURVA → fonte FECHAMENTO.

## 9. Aceite do Módulo
1. Posição vazia → insert; com dados → **truncate + recarga** (prévia "Substituir N linhas"). 2. Fixture → 8 eventos corretos; **reimportar → 0 novos, 8 atualizados**; alterar 1 Valor → só ela atualiza. 3. 2+ arquivos de uma vez → fila com diagnóstico e importação única. 4. Layout divergente → bloqueio listando cabeçalhos. 5. Totais batem com §8. 6. Falha → **Detalhes técnicos** + Tentar novamente. 7. Limpezas preservam DE PARA/preferências, com Desfazer. 8. Backup nomeado `investidorsolitario-backup-…`; restaurar exemplo ok; Transações CRUD/lote com Desfazer. 9. Nenhuma chamada com `service_role` no cliente; telas inacessíveis sem e-mail confirmado.