# Módulo 11 — Análise Avançada (5 sub-abas)
**Base:** v4.2 · **Parte 11/11** · **Dependências:** Módulos 01–10.
**Entrega:** grupo **Análise Avançada** na barra lateral com 5 telas completas (**Preço Médio**, **Renda Fixa & Tesouro**, **Prazos**, **Renda & Proventos** e **Risco & Concentração**), todas 100% integradas aos filtros globais, Drawer de ativo, tema Fintech Moderna (Slate + Esmeralda), i18n (pt-BR/en-US/es-ES) e **Detalhes técnicos**.

## 1. Invariantes
- **Filtros globais afetam TUDO** (KPIs, gráficos, tabelas, heatmaps, gauges, drawer e rodapés). Barra de filtros fixa no topo de todas as 5 sub-abas.
- **Todo gráfico e KPI** exibe **Título** + **explicação em letra menor** + nota de metodologia colapsável por aba. Projeções exibem selo **"estimativa"**.
- **Sem custos/emolumentos**; proventos derivam exclusivamente das transações (`Categoria = Provento`); DE PARA do usuário é a fonte de verdade; **PM e quantidade** usam histórico completo sob filtros cadastrais.
- **Acesso somente com e-mail confirmado e sessão ativa**; RLS por usuário; falhas exibem **Detalhes técnicos** (sem expor segredos).
- **Fora de escopo:** rating de crédito externo, governança oficial B3, taxas de FII, APIs de mercado e Cripto.
- **Tema e cores:** manter exatamente a paleta **Fintech Moderna (Slate + Esmeralda)** definida no Módulo 01 §7.

## 2. Sub-aba 1 — Preço Médio (`/avancada/preco-medio`)
- **KPIs (4):** Resultado realizado · Resultado não realizado · Proventos 12m · Retorno total (soma dos três).
- **Gráfico divergente:** rentabilidade latente % por ativo de renda variável (esmeralda à direita para positivo / coral à esquerda para negativo, eixo zero central).
- **Tabela de performance:** Ticker/Nome, Qtd, **PM**, Preço, Custo, Mercado, Latente (R$ e %), Realizado, Proventos. Busca, ordenação e rodapé filtrado. Clique na linha abre o **Drawer do ativo**.
- **Motor:** Compra → `PM = Σ(Qtd × Preço) / ΣQtd`; Venda → PM inalterado e `Realizado = (Preço_v − PM) × Qtd_v`; eventos societários ajustam quantidade conforme `Fator`. Link rápido para **Transações**.

## 3. Sub-aba 2 — Renda Fixa & Tesouro (`/avancada/renda-fixa-tesouro`)
- **Aviso de fallback:** quando MTM/CURVA estiverem vazios, destacar o uso de fallback **FECHAMENTO** por título.
- **Tabela Renda Fixa:** Código, Emissor, Qtd, **PU (8 casas decimais)**, Valor MTM, Valor CURVA, **Valor usado + badge de fonte** (`MTM`/`CURVA`/`FECHAMENTO`), **`%DI` contratado editável por título** (persistido em `tb_preferencias_ativo`, sobrevive ao truncate) e **Carry anual** (`valor × DI × %DI`).
- **Cards de Tesouro por título:** Valor aplicado, Valor bruto, Valor líquido, Ganho (R$ e %), **Alíquota implícita** `(bruto − líquido) ÷ (bruto − aplicado)`, **IR teórico** pela tabela regressiva (dias desde a 1ª compra: 22,5% ≤180d · 20% 181–360d · 17,5% 361–720d · 15% >720d) e **CAGR** `(bruto / aplicado)^(365 / dias) − 1`.
- **Controles globais persistidos (`tb_preferencias`):** premissa **DI (% a.a.)** editável ao vivo + toggle global **"Usar valor líquido do Tesouro"** (recalcula todas as telas).

## 4. Sub-aba 3 — Prazos (`/avancada/prazos`)
- **KPIs (3):** **Duration** da parcela RF+TD (pós-fixado ≈ 1/365 ano; prefixado ≈ dias/365; média ponderada pelo valor) · Total da escada · Nº de **gaps** (anos sem vencimento).
- **Gráficos:** colunas **Vencimentos por ano** + donut **Faixas de vencimento** (`≤12m` · `1–3a` · `>3a`).
- **Tabela de títulos por prazo:** Título, Classe, Indexador, Vencimento, Dias, Anos, Valor hoje, **Fluxo projetado** (estimativa) e Duration. Clique na linha abre o **Drawer do ativo**.
- **Projeções (premissas editáveis Selic e DI em `tb_preferencias`):**
  - Prefixado → `Qtd × R$ 1.000` (valor de face)
  - Selic → `bruto × (1 + Selic)^anos`
  - CDB → `valor × (1 + DI × %DI)^anos`
- **Cards de anos:** destaque visual para **gaps** (anos sem vencimento → alerta de risco de reinvestimento).

## 5. Sub-aba 4 — Renda & Proventos (`/avancada/renda-proventos`)
- **KPIs (4):** **Renda mensal projetada** ("FIIs: último rendimento vezes quantidade; ações: média 12m.", selo estimativa) · **Projeção 12m** (12× mensal, selo estimativa) · **Recebido 12m** (mesmo valor da Visão Geral e Outros KPIs sob os mesmos filtros) · **Cobertura de despesas** (`renda projetada ÷ despesas mensais editáveis`).
- **Tabela de projeção por ativo:** Ticker, Classe, Último provento/un, Data, Renda mensal projetada, Recebido 12m, **DY** (`prov12m ÷ preço`) e **YoC** (`prov12m ÷ PM`). Clique abre o **Drawer do ativo**.
- **Heatmap calendário (12 meses):** matriz **Mês × Ativo** exibindo o valor recebido com intensidade de cor proporcional ao valor.
- **Simulação de reinvestimento (estimativa simplificada):** sliders de **Aporte mensal** e **Horizonte (anos)** + input de **Despesas mensais** (persistidos em `tb_preferencias`), gráfico de linha da **renda mensal projetada** ao longo do horizonte (`yield mensal + aporte × yield`) e **gauge de cobertura de despesas**.

## 6. Sub-aba 5 — Risco & Concentração (`/avancada/risco-concentracao`)
- **KPIs (4):** **HHI** ("Soma dos quadrados das participações; menor é melhor." + nº efetivo `1/HHI`) · **Emissores distintos** · **Capital com voto** `(ON + UNIT × 1/3) ÷ total de Ações` · **Cobertura FGC** `Σ min(exposição por emissor, R$ 250.000)`.
- **Barras por emissor/empresa:** agrupamento pelo campo **Empresa** do DE PARA 01 (Tesouro classificado como risco soberano).
- **Gauges FGC por emissor (CDBs):** barra/gauge com teto de **R$ 250.000**, percentual coberto e eventual parcela descoberta destacada em coral (`--c5`).
- **Matriz Custódia × Classe:** barras empilhadas por corretora consolidada (DE PARA 02), exibindo nº de contas e flag de atenção quando `emissor = custodiante`.
- **Donut Governança por tipo:** distribuição de ações entre **ON**, **PN** e **UNIT** (sem segmentos oficiais da B3).

## 7. Aceite do Módulo
1. Grupo **Análise Avançada** exibido na barra lateral com as 5 sub-abas e hierarquia visual preservada.
2. Barra de filtros globais fixa e funcional em todas as 5 telas; todos os KPIs, gráficos, heatmap, gauges e tabelas respeitam filtros ativos.
3. **Preço Médio**: gráfico divergente + tabela de performance + clique no Drawer funcionando.
4. **Renda Fixa & Tesouro**: PU 8 casas, fallback FECHAMENTO, `%DI` editável persistido, cards Tesouro (alíquota implícita/IR/CAGR) e toggle global Tesouro líquido ok.
5. **Prazos**: Duration, vencimentos/ano, donut de faixas, tabela com fluxo projetado (selos estimativa) e cards de gaps ok.
6. **Renda & Proventos**: Recebido 12m idêntico à Visão Geral, tabela DY/YoC, heatmap 12 meses e simulação de reinvestimento com gauge ok.
7. **Risco & Concentração**: HHI, barras por emissor, gauges FGC (teto R$ 250k), matriz Custódia×Classe e donut ON/PN/UNIT ok.
8. Tema Fintech Moderna (Slate + Esmeralda), i18n (pt-BR/en-US/es-ES), notas de metodologia e **Detalhes técnicos** em caso de falha.
