# Módulo 09 — Análises Visuais (6 sub-abas)
**Base:** v4.1 · **Parte 9/10** · **Dependências:** Módulos 01–08.
**Entrega:** Visão Geral, Alocações, Liquidez, Ativos Agregados, Aportes & Lucro e **Outros KPIs** — completas e totalmente filtráveis.

## 1. Invariantes
Tudo filtrado (incl. KPIs e rodapés); Título + explicação em letra menor; nota de metodologia por aba; sem custos; proventos derivados; DE PARA é a fonte de verdade; telas de **Análise Avançada** vivem no Módulo 11 (não misturar objetos delas dentro de Outros KPIs); acesso só com e-mail confirmado. Falha → **Detalhes técnicos**.

## 2. Visão Geral
**KPIs (5):** Patrimônio ("Total dos valores dos ativos em carteira." + chips RV%/RF%) · Custo de Aquisição ("Soma de todas as compras.") · Aporte Líquido ("Total comprado menos rendimentos recebidos.") · Lucro Total ("Carteira mais rendimentos, menos o comprado." + % sobre aporte) · Renda 12m ("Proventos recebidos nos últimos 12 meses.").
**Objetos:** linhas **Evolução patrimonial** (Patrimônio × Custo × Aporte Líquido; legenda; valores nas pontas) + resumo **Dietz**; donut **Distribuição por classe**; **Favoritos** com Δ% e drag-reorder; **Alertas** clicáveis (Módulo 08 §8); barras **Maiores posições** (top 6).

## 3. Alocações
Donut por classe + tabela **Alvos e desvio** (valor, % atual, **% alvo editável**, desvio pp, status vs **banda editável**, valor a movimentar). Barras por **Setor**, **Tipo**, **Corretora**; donut por **Indexador**. Toggle **Look-through de FoF** (estimativa). Nota com as 3 fórmulas. Alvos/banda em `tb_preferencias`.

## 4. Liquidez
**KPIs (4):** Liquidez imediata % · Valor imediato · Preso no vencimento · Bloqueado (explicações canônicas). Buckets: RV disp + Tesouro + CDB diária → imediata; demais CDB → vencimento; indisponível×preço → bloqueado. Donut dos buckets. Tabela de CDBs com **toggle Liquidez diária por título** (padrão: no vencimento), em `tb_preferencias_ativo`, **imune ao truncate**.

## 5. Ativos Agregados
Tabela consolidada (mesmo ticker em várias corretoras = 1 linha): Ticker+Nome, Classe, Setor (não classificado destacado), Corretoras, Qtd, **PM**, Preço, Valor, Δ% latente, Peso %. Busca, ordenação, chips de **visões salvas**. Clique → drawer. Rodapé filtrado.

## 6. Aportes & Lucro
**KPIs (5):** Custo de Aquisição · Rendimentos recebidos · Aporte Líquido · Lucro sem rendimentos (+% sobre custo) · Lucro Total (+% sobre aporte). Card **Identidade**: `Lucro com rendimentos = Patrimônio − Aporte Líquido` ✓/⚠ ao vivo. Colunas mensais **Compras** e **Rendimentos**. Tabela por ativo. Transferência não é aporte; Taxa sem efeito; Vendas não deduzem.

## 7. Outros KPIs (somente cards)
**Nenhum gráfico e nenhuma tabela.** Barra **Premissas** no topo (persistida, recálculo ao vivo): `DI (% a.a.)` · `Selic (% a.a.)` · `Despesas mensais` · `Aporte mensal` · `Horizonte (anos)`. Sem dados no filtro → "—" com aviso. Projeções com selo **estimativa**. Nota de metodologia no rodapé.

**A — Resultado:** Resultado Realizado "Soma de (preço de venda menos PM) vezes quantidade." · Resultado Não Realizado "Quantidade vezes (preço menos PM)." · Rentabilidade latente % "Resultado não realizado sobre o custo das posições." · Renda 12m "Proventos recebidos nos últimos 12 meses." · Retorno Total "Realizado mais não realizado mais proventos."
**B — Renda:** Renda mensal projetada "FIIs: último rendimento vezes quantidade; ações: média 12m." · Renda anual projetada "Doze vezes a renda mensal projetada." · Cobertura de despesas "Renda projetada dividida pelas despesas mensais." · DY médio (12m) "Proventos de 12 meses sobre o valor de mercado da renda variável." · YoC médio (12m) "Proventos de 12 meses sobre o seu custo de aquisição." · Renda projetada no horizonte "Estimativa de renda mensal ao fim do horizonte, com reinvestimento."
**C — Prazos:** Duration RF+TD "Prazo médio de repricing em anos." · Total da escada "Valor total com vencimento previsto." · Vencimentos em ≤12 meses "Valor que vence nos próximos 12 meses." · Nº de gaps "Anos sem vencimento na escada." · Fluxo projetado no vencimento "Estimativa do total a receber nos vencimentos, com premissas de juros."
**D — Risco:** HHI de emissores "Soma dos quadrados das participações; menor é melhor." · Emissores distintos "Empresas, fundos, bancos e Tesouro." · Maior concentração % "Percentual do maior emissor sobre o total." · Maior custodiante % "Percentual na corretora com maior custódia." · Capital com voto "ON mais fração ON das units sobre o total de ações." · Cobertura FGC "Exposição em CDBs dentro do teto por emissor." · Descoberto FGC "Exposição em CDBs acima do teto do FGC."
**E — RF & Tesouro (agregados):** Valor aplicado "Total investido nos títulos do Tesouro." · Valor bruto "Valor atual antes de IR e taxas." · Valor líquido "Valor estimado de resgate hoje, já com IR e taxas." · Ganho bruto "Valor bruto menos o total aplicado." · Ganho líquido "Valor líquido menos o total aplicado." · Alíquota implícita média "IR e taxas sobre o ganho bruto." · CAGR médio "Taxa média anualizada desde a compra, ponderada pelo valor aplicado." · Carry anual estimado "Estimativa de rendimento anual dos CDBs com as premissas atuais."
Fórmulas: Módulo 07 §4. **Renda 12m** com o mesmo valor da Visão Geral sob os mesmos filtros.

## 8. Aceite do Módulo
1. As 6 sub-abas com dados reais do Supabase; todos os objetos filtrados. 2. Título+explicação em tudo; nota por aba. 3. **Outros KPIs só com cards** + Premissas; sem gráfico/tabela. 4. Alvos/banda/premissas ao vivo e persistidos; toggle de liquidez sobrevive à carga. 5. Drag e visões salvas ok; drawer abre. 6. Alertas só para telas existentes; identidade ✓ em qualquer filtro. 7. Renda 12m igual nas duas telas. 8. Erro → **Detalhes técnicos**.