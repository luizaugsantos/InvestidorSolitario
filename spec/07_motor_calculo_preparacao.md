# Módulo 07 — Motor de Cálculo e Preparação de Dados
**Base:** v4.1 · **Parte 7/10** · **Dependências:** Módulos 01–06.
**Entrega:** engine TypeScript puro (consolidação, ledger, métricas, evolução) + as 4 telas de Preparação de Dados. Funções aceitam escopo de filtros (UI no Módulo 08; até lá, escopo total).

## 1. Invariantes
Engine **sem dependência de Supabase** (recebe arrays tipados, devolve métricas) → testável com os fixtures. Sem custos; proventos derivados; sem reconciliação; **PM/quantidade usam histórico completo** com filtros cadastrais (fluxos usam temporais+categoria); ordem **data → ticker alfabético → ordem do arquivo**; **centavos inteiros**. Falha de consulta → **Detalhes técnicos**.

## 2. Consolidação e Classificação
Ações/FIIs por **Código de Negociação**; RF por **Código**; Tesouro por **ISIN**. Mesma chave em várias corretoras → 1 posição; custódia preserva Instituição+Conta (corretora via DE PARA 02). Valor: Ações/FIIs `Valor Atualizado`; RF `MTM→CURVA→FECHAMENTO` (fonte registrada); Tesouro bruto ou líquido (toggle global). Classificação pelo DE PARA 01 (desempate por Empresa); sem match → Não classificado + pendência.

## 3. Ledger por ativo (flags do DE PARA 03)
`Compra`: custo += Qtd×Preço; qtd += Qtd; PM = custo/qtd.
`Venda/Resgate`: realizado += (Preço−PM)×Qtd; qtd −= Qtd; custo = PM×qtd (PM inalterado).
`Provento`: acumula rendimentos. `Taxa`: relatório apenas.
Demais com AfetaQtde≠0: qtd += flag×Qtd×(Fator||1); com AfetaPM=S recalcula PM preservando custo.
**Sem match → evento pendente, excluído dos cálculos.**

## 4. Métricas
| Métrica | Fórmula |
|---|---|
| Patrimônio (PT) | Σ valor das posições filtradas |
| Custo de Aquisição | Σ (Qtd×Preço) das Compras |
| Rendimentos | Σ Valor dos Proventos |
| Aporte Líquido | Custo − Rendimentos |
| Lucro sem rendimentos | PT − Custo |
| Lucro com rendimentos | PT + Rendimentos − Custo ≡ **PT − Aporte Líquido** |
| Não realizado / latente % | Qtd×(Preço−PM) · ÷ custo |
| Realizado | Σ (Preço_v − PM)×Qtd_v |
| Retorno total | Realizado + Não realizado + Proventos 12m |
| Renda 12m | Σ proventos dos últimos 12 meses |
| DY / YoC (ativo e médio) | prov12m/un ÷ Preço / ÷ PM; médios = Σprov ÷ Σvalor / ÷ Σcusto |
| Renda mensal projetada | FII: Qtd×último rendimento; Ações: recebido12m÷12 |
| Renda anual projetada | 12 × mensal |
| Renda no horizonte | composição pelo yield mensal + aporte×yield até o horizonte |
| Cobertura | renda projetada ÷ despesas mensais |
| Liquidez imediata % | (RV disp + Tesouro + CDB diária) ÷ PT |
| Bloqueado | Σ Indisponível×Preço |
| Duration RF+TD | Σ(peso×prazo_repricing); pós≈1/365; pré≈dias/365 |
| Escada / ≤12m / gaps | Σ valor com vencimento; Σ venc ≤365d; anos sem vencimento |
| Fluxo no vencimento | Pré Qtd×1.000; Selic bruto×(1+Selic)^anos; CDB valor×(1+DI×%DI)^anos |
| Carry anual RF | Σ valor×DI×%DI |
| HHI / emissores / maior concentração | Σ(participação)²; contagem; maior÷PT |
| Maior custodiante % | maior valor por corretora ÷ PT |
| FGC coberto / descoberto | Σmin(exp,250.000) / Σmax(exp−250.000,0) |
| Capital com voto | (ON + UNIT×1/3) ÷ total Ações |
| Tesouro aplicado/bruto/líquido/ganhos | somas e diferenças dos campos |
| Alíquota implícita média | (Σbruto−Σlíquido)÷(Σbruto−Σaplicado) |
| CAGR título / médio | (bruto/aplicado)^(365/dias)−1; média ponderada pelo aplicado |
| Evolução | por snapshot: PT, custo acumulado, aporte acumulado |
| Retorno do período | **Dietz**: (PT_fim−PT_ini−F)÷(PT_ini+F/2); F = compras − vendas/resgates |

Transferência (Caixa=X) não é aporte; Taxa sem efeito em custo/PM; Vendas/Resgates não deduzem Aporte Líquido. Projeções = estimativas com premissas editáveis.

## 5. Telas de Preparação de Dados
**Regras & Limpeza** — cards (linhas Total/vazias removidas, `-`→nulo, MTM/CURVA nulos, data do snapshot = upload, % classificado); tabela de **fallback RF** por título com **coluna %DI contratado editável** (`tb_preferencias_ativo`); toggle global **"Usar valor líquido do Tesouro"**; nota sobre ordenação e validação cruzada desativada.
**Consolidação** — KPIs (linhas brutas, ativos consolidados, tickers em múltiplas corretoras, pendências) + tabela de duplicidades (N→1, detalhe por corretora, qtd/valor); clique → drawer.
**Validação** — aviso de validação cruzada desativada; KPIs OK/revisar/total; tabela por linha (Qtd×Preço; Tesouro PU = bruto÷qtd), esperado/informado/Δ/status (tolerância R$ 0,02).
**Série Histórica** — linhas da evolução (3 séries) + card Dietz; linha do tempo de snapshots; 1 snapshot → ponto + aviso.

## 6. Testes obrigatórios (Vitest)
PM após compra/venda; identidade do lucro; transferências fora do aporte; evento sem match excluído; totais da posição (**PT 72.087,70**); Dietz com 2 snapshots.

## 7. Aceite do Módulo
1. PM/realizado batem com cálculo manual; venda não altera PM. 2. Identidade ✓ em qualquer escopo. 3. Transferência fora do aporte; Taxa sem efeito; sem match fora. 4. Fallback RF registra fonte; **%DI editável persiste**; toggle Tesouro líquido muda PT global. 5. Métricas coerentes com os fixtures. 6. Evolução ≥2 snapshots → 3 séries + Dietz. 7. As 4 telas renderizam com notas. 8. Testes do §6 passando. 9. Engine não importa Supabase.