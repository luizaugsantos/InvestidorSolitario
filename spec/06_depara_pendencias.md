# Módulo 06 — DE PARA (upsert por chave) e Pendências
**Base:** v4.1 · **Parte 6/10** · **Dependências:** Módulos 01–05.
**Entrega:** 3 abas de De Para com CRUD e **importação com upsert por chave**, classificação/regras orientadas a dados, tela Pendências e seeds dos Anexos.

## 1. Invariantes
DE PARA é a **fonte de verdade**; alterou → recalcular tudo. Tipo sem match fica **fora dos cálculos** até mapear. **Sem Cripto**. Valores do usuário **não traduzidos**. **Importação faz upsert por chave**. RLS por usuário; acesso só com e-mail confirmado.

## 2. Chaves de upsert
Normalização: **minúsculas, sem acentos, sem espaços**. Verificar existência **no momento da importação** (pré-busca em lotes de 500).

| Mapa | Campos-chave | onConflict | Comportamento |
|---|---|---|---|
| **Ativos** | **Ticker · Produto · Empresa** | `col_usuario_id,col_ticker_norm,col_produto_norm,col_empresa_norm` | igual → atualiza Nome, Tipo, Setor, Segmento; nova → insere |
| Instituições | Instituição | `col_usuario_id,col_instituicao_norm` | igual → atualiza Corretora; nova → insere |
| Movimentações | Tipo · Movimentação | `col_usuario_id,col_movimentacao_norm,col_tipo_norm` | igual → atualiza Categoria, flags, Observação; nova → insere |

Tabela vazia → tudo inserção. Prévia **X novos · Y a atualizar**; erros com **Detalhes técnicos**. **Restaurar padrão** substitui o mapa (confirmar + Desfazer) — não é upsert. Duplicata exata de chave no arquivo: manter a **última** e sinalizar.

## 3. Schemas e classificação
**01 Classificação de Ativos**: `Produto → Ticker · Nome Produto · Tipo (Ação|Ação (BDR)|FII|Renda Fixa) · Setor · Segmento · Empresa`.
Match: por **Produto normalizado**; fallback Ticker/Código/ISIN; Tesouro pelo nome; CDB pelo código. Vários registros para o mesmo Produto → preferir **Empresa compatível**; empate → mais recente e sinalizar ambiguidade. Sem match → `Não classificado` + pendência.
**02 Instituições & Corretoras**: `Instituição → Corretora`. Sem match → nome bruto + pendência.
**03 Tipos de Movimentação**: `ID · Tipo (Credito/Debito ≙ Entrada/Saída) · Movimentação → Categoria · Afeta Caixa · Afeta Qtde · Afeta PM · Afeta IR · Observação`.

| Flag | Valores | Significado |
|---|---|---|
| Afeta Caixa | 1/-1/0/X | entrada/saída/neutro/**não aplicável (transferência: não é aporte nem rendimento)** |
| Afeta Qtde | 1/-1/0 | soma/subtrai/neutro |
| Afeta PM | S/N | recalcula ou não |
| Afeta IR | S/N/D | sim/não/**depende** |

**IR=D:** RF/Tesouro → regressiva **22,5% ≤180d · 20% 181–360 · 17,5% 361–720 · 15% >720**; **JCP 15%**; **Dividendo e Rendimento de FII isentos**; demais D → sinalizar revisão.
**Categorias no motor:** Compra/APLICACAO → custo+aporte+PM; Venda/Resgate → realizado (PM inalterado); Provento → rendimentos; **Taxa → reportada, sem efeito em custo/PM**; Bonificação/Desdobro/Fração → qtd e PM sem aporte (**Desdobro exige `Fator`; ausente → pendência**); Subscrição/Direitos → conforme flags; Transferência → neutra p/ aporte, afeta qtd/custódia; Ajuste → neutro. **Grupamento/incorporação/fusão/cisão desconsiderados.**

## 4. Telas De Para (comum às 3 abas)
Busca, ordenação, seleção em lote; **Adicionar/Editar**, **Excluir** com Desfazer, **Excluir selecionados**, **Restaurar padrão** (confirmar + Desfazer), **Exportar** JSON/CSV, **Importar** JSON/CSV com upsert (§2); contagem; **recálculo imediato**. **Última coluna "Ações" com ícone de lápis (editar qualquer campo na própria tela sem sair dela) e ícone de lixeira (remover).** Itens pendentes de apontamento também aparecem no respectivo DE PARA marcados com a tag **`CLASSIFICAR`** (em maiúsculas para destaque). Classificação exige Ticker; em **Tipos de Movimentação**, exige Categoria (vazia → badge), selects de flags nos domínios e **descrição clara dos campos `Caixa`, `Qtde`, `PM` e `IR` exibida em legenda e em tooltip ao passar o mouse** sobre o cabeçalho e/ou valor de cada coluna.
Escritas: `.upsert(...,{onConflict})`, `.update().eq('col_id',...)`, `.delete().in('col_id',...)` — sempre com RLS.

## 5. Tela Pendências
Fila dos 3 mapas exibindo **apenas valores distintos** (deduplicados por chave pendente — ex.: 10 movimentações iguais sem classificação aparecem como um único item) com valor exposto quando aplicável; **"Classificar agora"** abre um **pop-up/modal** para editar os campos faltantes **mantendo a tela de Pendências aberta ao fundo (sem sair do sub-menu)**; os mesmos pendentes aparecem no respectivo DE PARA com a tag **`CLASSIFICAR`** em maiúsculas; **"Aplicar sugestões a todos"** (upsert em lote); vazio = "Tudo classificado"; badge na navegação + alerta na Visão Geral.

## 6. Anexo A — Seed Classificação de Ativos (sem Cripto)
| Produto | Ticker | Nome Produto | Tipo | Setor | Segmento | Empresa |
|---|---|---|---|---|---|---|
| A1MD34 - ADVANCED MICRO DEVICES INC | A1MD34 | ADVANCED MICRO DEVICES INC | Ação (BDR) | Semicondutores | Tecnologia | AMD |
| AAPL34 - APPLE INC. | AAPL34 | APPLE INC. | Ação (BDR) | Eletrônicos/Software | Tecnologia | Apple |
| ABCB2 - BANCO ABC BRASIL S/A | ABCB2 | BANCO ABC BRASIL S/A | Ação | Bancos | Financeiro | Banco ABC Brasil |
| ABCB4 - BANCO ABC BRASIL S/A | ABCB4 | BANCO ABC BRASIL S/A | Ação | Bancos | Financeiro | Banco ABC Brasil |
| ABEV3 - AMBEV S.A. | ABEV3 | AMBEV S.A. | Ação | Bebidas | Consumo não Cíclico | Ambev |
| AIEC11 - AUTONOMY EDIFÍCIOS CORPORATIVOS FUND. INV. IMOB. | AIEC11 | AUTONOMY EDIFÍCIOS CORPORATIVOS | FII | Lajes Corporativas | Imobiliário (Tijolo) | FII Autonomy Edifícios |
| ALUP11 - ALUPAR INVESTIMENTO S/A | ALUP11 | ALUPAR INVESTIMENTO S/A | Ação | Energia Elétrica | Utilidade Pública | Alupar |
| AMZO34 - AMAZON.COM, INC. | AMZO34 | AMAZON.COM, INC. | Ação (BDR) | Varejo/Cloud | Consumo Cíclico / Tecnologia | Amazon |
| AZUL4 - AZUL | AZUL4 | AZUL | Ação | Transporte Aéreo | Bens Industriais | Azul Linhas Aéreas |
| BBAS3 - BCO BRASIL S.A. | BBAS3 | BANCO DO BRASIL S/A | Ação | Financeiro | Bancos | Banco do Brasil |
| BBDC4 - BANCO BRADESCO S/A | BBDC4 | BANCO BRADESCO S/A | Ação | Financeiro | Bancos | Bradesco |
| BBSE3 - BB SEGURIDADE PARTICIPAÇÕES S.A. | BBSE3 | BB SEGURIDADE PARTICIPACOES S.A. | Ação | Financeiro | Seguros | BB Seguridade |
| BCRI11 - BANESTES RECEBIVEIS IMOBILIARIOS FII | BCRI11 | BANESTES RECEBIVEIS IMOBILIARIOS FII | FII | Recebíveis | Imobiliário (Papel) | FII Banestes Recebíveis |
| BRCO11 - FII BRESCO | BRCO11 | FII BRESCO | FII | Logística | Imobiliário (Tijolo) | FII Bresco Logística |
| BRKM5 - BRASKEM S.A. | BRKM5 | BRASKEM S.A. | Ação | Petroquímicos | Materiais Básicos | Braskem |
| BTLG11 - BTG PACTUAL LOGISTICA FDO INV IMOB - FII | BTLG11 | BTG PACTUAL LOGISTICA FII | FII | Logística | Imobiliário (Tijolo) | FII BTG Logística |
| BTLG11 - BTG PACTUAL LOGISTICA FDO INV IMOB RESP LIM | BTLG11 | BTG PACTUAL LOGISTICA FII | FII | Logística | Imobiliário (Tijolo) | FII BTG Logística |
| BTLG12 - BTG PACTUAL LOGISTICA FUNDO DE INVESTIMENTO IMOBILIARIO | BTLG12 | BTG PACTUAL LOGISTICA FII | FII | Logística | Imobiliário (Tijolo) | FII BTG Logística |
| CGAS3 - CIA GAS DE SAO PAULO - COMGAS | CGAS3 | CIA GAS DE SAO PAULO - COMGAS | Ação | Gás Canalizado | Utilidade Pública | Comgás |
| CGAS3 - COMPANHIA DE GAS DE SAO PAULO - COMGAS | CGAS3 | COMPANHIA DE GAS DE SAO PAULO | Ação | Gás Canalizado | Utilidade Pública | Comgás |
| CSCO34 - CISCO SYSTEMS, INC. | CSCO34 | CISCO SYSTEMS, INC. | Ação (BDR) | Redes/Hardware | Tecnologia | Cisco |
| CSNA3 - COMPANHIA SIDERURGICA NACIONAL | CSNA3 | COMPANHIA SIDERURGICA NACIONAL | Ação | Siderurgia | Materiais Básicos | CSN |
| CXSE3 - CAIXA SEGURIDADE PARTICIPAÇÕES S.A. | CXSE3 | CAIXA SEGURIDADE PARTICIPACOES S/A | Ação | Financeiro | Seguros | Caixa Seguridade |
| CYRE3 - CYRELA BRAZIL REALTY S/A EMPREENDIMENTOS E PARTICIPACOES | CYRE3 | CYRELA | Ação | Incorporação/Construção | Consumo Cíclico | Cyrela |
| EMBR3 - EMBRAER S.A | EMBR3 | EMBRAER S.A | Ação | Aeroespacial/Defesa | Bens Industriais | Embraer |
| FBOK34 - FACEBOOK, INC. | FBOK34 | FACEBOOK, INC. | Ação (BDR) | Mídia/Redes Sociais | Comunicações | Meta |
| FCXO34 - FREEPORT - MCMORAN COPPER GOLD INC. | FCXO34 | FREEPORT-MCMORAN | Ação (BDR) | Mineração (Cobre) | Materiais Básicos | Freeport-McMoRan |
| GGBR4 - GERDAU S.A. | GGBR4 | GERDAU S.A. | Ação | Siderurgia | Materiais Básicos | Gerdau |
| GOGL34 - ALPHABET INC. | GOGL34 | ALPHABET INC. | Ação (BDR) | Internet/Software | Comunicações | Google |
| HFOF11 - HEDGE TOP FOFII 3 FII RESP LIM | HFOF11 | HEDGE TOP FOFII 3 FII | FII | Fundo de Fundos (FoF) | Imobiliário (Gestão) | FII Hedge Top FOF |
| HFOF12 - HEDGE TOP FOFII 3 FDO INV IMOB | HFOF12 | HEDGE TOP FOFII 3 FII | FII | Fundo de Fundos (FoF) | Imobiliário (Gestão) | FII Hedge Top FOF |
| HSML11 - HSI MALLS FDO INV IMOB RESP LIM | HSML11 | HSI MALLS FII | FII | Shoppings | Imobiliário (Tijolo) | FII HSI Malls |
| HSML12 - HSI MALL FDO INV IMOB | HSML12 | HSI MALLS FII | FII | Shoppings | Imobiliário (Tijolo) | FII HSI Malls |
| ITSA4 - ITAUSA S/A | ITSA4 | ITAUSA S/A | Ação | Holding (Itaú) | Financeiro | Itaúsa |
| ITSA4 - ITAUSA S.A. | ITSA4 | ITAUSA S.A. | Ação | Holding (Itaú) | Financeiro | Itaúsa |
| ITUB4 - ITAU UNIBANCO HOLDING S/A | ITUB4 | ITAU UNIBANCO HOLDING S/A | Ação | Financeiro | Bancos | Itaú Unibanco |
| JBSS3 - JBS S/A | JBSS3 | JBS S/A | Ação | Carnes e Derivados | Consumo não Cíclico | JBS |
| JSRE11 - JS REAL ESTATE MULTIGESTÃO - FII RESP LIM | JSRE11 | JS REAL ESTATE FII | FII | Lajes Corporativas | Imobiliário (Tijolo) | FII JS Real Estate |
| KLBN11 - KLABIN S/A | KLBN11 | KLABIN S/A | Ação | Papel e Celulose | Materiais Básicos | Klabin |
| KNRI11 - KINEA RENDA IMOBILIÁRIA FDO INV IMOB RESP LIM | KNRI11 | KINEA RENDA IMOBILIARIA FII | FII | Híbrido | Imobiliário (Tijolo) | FII Kinea Renda |
| M1TA34 - FACEBOOK, INC. | M1TA34 | FACEBOOK, INC. | Ação (BDR) | Mídia/Redes Sociais | Comunicações | Meta |
| MALL11 - MALLS BRASIL PLURAL FDO INV IMOB | MALL11 | MALLS BRASIL PLURAL FII | FII | Shoppings | Imobiliário (Tijolo) | FII Malls Brasil Plural |
| MCDC34 - MCDONALDS CORP. | MCDC34 | MCDONALDS CORP. | Ação (BDR) | Restaurantes | Consumo Cíclico | McDonald's |
| MEAL3 - IMC S/A | MEAL3 | IMC S/A | Ação | Restaurantes | Consumo Cíclico | IMC |
| MELI34 - MERCADOLIBRE INC | MELI34 | MERCADOLIBRE INC | Ação (BDR) | E-commerce/Fintech | Consumo Cíclico | Mercado Livre |
| MFII11 - MÉRITO DESENVOLVIMENTO IMOBILIÁRIO I FII | MFII11 | MERITO DESENVOLVIMENTO FII | FII | Desenvolvimento | Imobiliário (Híbrido) | FII Mérito Desenvolvimento |
| MGLU3 - MAGAZINE LUIZA S/A | MGLU3 | MAGAZINE LUIZA S/A | Ação | Varejo | Consumo Cíclico | Magazine Luiza |
| MULT3 - MULTIPLAN EMPREENDIMENTOS IMOBILIARIOS S/A | MULT3 | MULTIPLAN | Ação | Exploração de Imóveis | Consumo Cíclico | Multiplan |
| NEOE3 - NEOENERGIA S/A | NEOE3 | NEOENERGIA S/A | Ação | Energia Elétrica | Utilidade Pública | Neoenergia |
| NVDC34 - NVIDIA CORP | NVDC34 | NVIDIA CORP | Ação (BDR) | Semicondutores/IA | Tecnologia | Nvidia |
| PCAR3 - COMPANHIA BRASILEIRA DE DISTRIBUICAO | PCAR3 | CIA BRASILEIRA DE DISTRIBUICAO | Ação | Varejo de Alimentos | Consumo não Cíclico | Pão de Açúcar |
| PETR4 - PETROLEO BRASILEIRO S/A - PETROBRAS | PETR4 | PETROBRAS | Ação | Petróleo e Gás | Petróleo / Energia | Petrobras |
| PETR4 - PETROLEO BRASILEIRO S.A. PETROBRAS | PETR4 | PETROBRAS | Ação | Petróleo e Gás | Petróleo / Energia | Petrobras |
| PFIZ34 - PFIZER INC. | PFIZ34 | PFIZER INC. | Ação (BDR) | Farmacêutico | Saúde | Pfizer |
| PGMN3 - EMPREENDIMENTOS PAGUE MENOS S/A | PGMN3 | PAGUE MENOS | Ação | Varejo Farmacêutico | Saúde | Pague Menos |
| PSSA3 - PORTO SEGURO S.A. | PSSA3 | PORTO SEGURO S.A. | Ação | Financeiro | Seguros | Porto Seguro |
| PSSA3 - PORTO SEGURO S/A | PSSA3 | PORTO SEGURO S/A | Ação | Financeiro | Seguros | Porto Seguro |
| RADL3 - RAIA DROGASIL S.A. | RADL3 | RAIA DROGASIL S.A. | Ação | Varejo Farmacêutico | Saúde | Raia Drogasil |
| RADL3 - RAIA DROGASIL S/A | RADL3 | RAIA DROGASIL S/A | Ação | Varejo Farmacêutico | Saúde | Raia Drogasil |
| RBRF11 - FDO INV IMOB RBR ALPHA FUNDOS DE FUNDOS | RBRF11 | RBR ALPHA FOF | FII | Fundo de Fundos (FoF) | Imobiliário (Gestão) | FII RBR Alpha FOF |
| RBRL11 - RBR LOG - FUNDO DE INVESTIMENTO IMOBILIARIO | RBRL11 | RBR LOG FII | FII | Logística | Imobiliário (Tijolo) | FII RBR Logística |
| RECR11 - FDO INV IMOB - FII UBS (BR) RECEB IMOB | RECR11 | UBS RECEBIVEIS FII | FII | Recebíveis | Imobiliário (Papel) | FII REC Recebíveis |
| SANB11 - BANCO SANTANDER (BRASIL) S.A. | SANB11 | SANTANDER BRASIL | Ação | Financeiro | Bancos | Santander |
| SARE11 - SANTANDER RENDA DE ALUGUEIS FII | SARE11 | SANTANDER RENDA DE ALUGUEIS | FII | Híbrido | Imobiliário (Tijolo) | FII Santander Renda |
| SBSP3 - CIA SANEAMENTO BASICO EST SAO PAULO | SBSP3 | SABESP | Ação | Saneamento | Utilidade Pública | Sabesp |
| SSFO34 - SALESFORCE.COM, INC. | SSFO34 | SALESFORCE.COM | Ação (BDR) | Software (SaaS) | Tecnologia | Salesforce |
| SUZB3 - SUZANO S.A. | SUZB3 | SUZANO S.A. | Ação | Papel e Celulose | Materiais Básicos | Suzano |
| TAEE11 - TRANSMISSORA ALIANÇA DE ENERGIA ELÉTRICA S.A. | TAEE11 | TAESA | Ação | Transmissão de Energia | Utilidade Pública | Taesa |
| TAEE3 - TRANSMISSORA ALIANCA DE ENERGIA ELETRICA S/A | TAEE3 | TAESA ON | Ação | Transmissão de Energia | Utilidade Pública | Taesa |
| TAEE4 - TRANSMISSORA ALIANCA DE ENERGIA ELETRICA S/A | TAEE4 | TAESA PN | Ação | Transmissão de Energia | Utilidade Pública | Taesa |
| Tesouro IPCA+ 2026 | Tesouro IPCA+ 2026 | Tesouro IPCA+ 2026 | Renda Fixa | Tesouro | Inflação | Tesouro IPCA+ 2026 |
| Tesouro Prefixado 2026 | Tesouro Prefixado 2026 | Tesouro Prefixado 2026 | Renda Fixa | Tesouro | Prefixado | Tesouro Prefixado 2026 |
| Tesouro Prefixado com Juros Semestrais 2031 | Tesouro Prefixado com Juros Semestrais 2031 | Tesouro Prefixado c/ Juros Semestrais 2031 | Renda Fixa | Tesouro | Prefixado | Tesouro Prefixado 2031 |
| Tesouro Selic 2025 | Tesouro Selic 2025 | Tesouro Selic 2025 | Renda Fixa | Tesouro | Selic | Tesouro Selic 2025 |
| Tesouro Selic 2026 | Tesouro Selic 2026 | Tesouro Selic 2026 | Renda Fixa | Tesouro | Selic | Tesouro Selic 2026 |
| Tesouro Selic 2027 | Tesouro Selic 2027 | Tesouro Selic 2027 | Renda Fixa | Tesouro | Selic | Tesouro Selic 2027 |
| Tesouro Selic 2028 | Tesouro Selic 2028 | Tesouro Selic 2028 | Renda Fixa | Tesouro | Selic | Tesouro Selic 2028 |
| Tesouro Selic 2031 | Tesouro Selic 2031 | Tesouro Selic 2031 | Renda Fixa | Tesouro | Selic | Tesouro Selic 2031 |
| TRPL4 - CTEEP - CIA TRANSMISSÃO ENERGIA ELÉTRICA PAULISTA | TRPL4 | ISA CTEEP | Ação | Transmissão de Energia | Utilidade Pública | ISA CTEEP |
| TRXF11 - TRX REAL ESTATE FDO. INV. IMOB. - FII RESP LIM | TRXF11 | TRX REAL ESTATE FII | FII | Renda Urbana | Imobiliário (Tijolo) | FII TRX Real Estate |
| VALE3 - VALE S.A. | VALE3 | VALE S.A. | Ação | Mineração | Materiais Básicos | Vale |
| VGIP11 - VALORA CRI ÍNDICE DE PREÇO FII RESP LIM | VGIP11 | VALORA CRI IPCA FII | FII | Recebíveis | Imobiliário (Papel) | FII Valora IPCA |
| VILG11 - VINCI LOGÍSTICA FII RESP LIM | VILG11 | VINCI LOGISTICA FII | FII | Logística | Imobiliário (Tijolo) | FII Vinci Logística |
| VINO11 - VINCI OFFICES FUNDO DE INVESTIMENTO IMOBILIARIO | VINO11 | VINCI OFFICES FII | FII | Lajes Corporativas | Imobiliário (Tijolo) | FII Vinci Offices |
| VISC11 - VINCI SHOPPING CENTERS FI IMOBILIÁRIO - FII | VISC11 | VINCI SHOPPING FII | FII | Shoppings | Imobiliário (Tijolo) | FII Vinci Shopping |
| VISC12 - VINCI SHOPPING CENTERS FI IMOBILIÁRIO - FII | VISC12 | VINCI SHOPPING FII | FII | Shoppings | Imobiliário (Tijolo) | FII Vinci Shopping |
| WALM34 - WAL MART STORES INC. | WALM34 | WAL MART STORES INC. | Ação (BDR) | Varejo | Consumo não Cíclico | Walmart |
| XPIN11 - FII XP INDL | XPIN11 | XP INDUSTRIAL FII | FII | Galpões/Industrial | Imobiliário (Tijolo) | FII XP Industrial |
| XPIN12 - FII XP INDL | XPIN12 | XP INDUSTRIAL FII | FII | Galpões/Industrial | Imobiliário (Tijolo) | FII XP Industrial |
| XPLG11 - XP LOG FUNDO DE INVESTIMENTO IMOBILIARIO FII | XPLG11 | XP LOG FII | FII | Logística | Imobiliário (Tijolo) | FII XP Logística |
| XPSF11 - XP SELECTION FDO DE FII RESP LIM | XPSF11 | XP SELECTION FOF | FII | Fundo de Fundos (FoF) | Imobiliário (Gestão) | FII XP Selection FOF |
| CDB - CDB126071CS - BANCO INTER S/A | CDB126071CS | CDB Inter | Renda Fixa | CDB | CDB | CDB Inter |
| CDB - CDB126071R3 - BANCO INTER S/A | CDB126071R3 | CDB Inter | Renda Fixa | CDB | CDB | CDB Inter |
| CDB - CDB32642TLI - BANCO INTER S/A | CDB32642TLI | CDB Inter | Renda Fixa | CDB | CDB | CDB Inter |
| CDB - CDB32642TX0 - BANCO INTER S/A | CDB32642TX0 | CDB Inter | Renda Fixa | CDB | CDB | CDB Inter |
| CDB - CDB4262HJM8 | CDB4262HJM8 | CDB Inter | Renda Fixa | CDB | CDB | CDB Inter |
| CDB - CDB4262HJM8 - BANCO INTER S/A | CDB4262HJM8 | CDB Inter | Renda Fixa | CDB | CDB | CDB Inter |
| CDB - CDB4262HRZW | CDB4262HRZW | CDB Inter | Renda Fixa | CDB | CDB | CDB Inter |
| CDB - CDB4262HRZW - BANCO INTER S/A | CDB4262HRZW | CDB Inter | Renda Fixa | CDB | CDB | CDB Inter |
| CDB - CDB5264NKAI | CDB5264NKAI | CDB Inter | Renda Fixa | CDB | CDB | CDB Inter |
| CDB - CDB5264NKAI - BANCO INTER S/A | CDB5264NKAI | CDB Inter | Renda Fixa | CDB | CDB | CDB Inter |
| CDB - CDB6264KY7P | CDB6264KY7P | CDB Inter | Renda Fixa | CDB | CDB | CDB Inter |
| CDB - CDB6264KY7P - BANCO INTER S/A | CDB6264KY7P | CDB Inter | Renda Fixa | CDB | CDB | CDB Inter |
| CDB - CDB72649QLB | CDB72649QLB | CDB Inter | Renda Fixa | CDB | CDB | CDB Inter |
| CDB - CDB72649QLB - BANCO INTER S/A | CDB72649QLB | CDB Inter | Renda Fixa | CDB | CDB | CDB Inter |
| CDB - CDB7267AYMC | CDB7267AYMC | CDB Inter | Renda Fixa | CDB | CDB | CDB Inter |
| CDB - CDB7267AYMC - BANCO INTER S/A | CDB7267AYMC | CDB Inter | Renda Fixa | CDB | CDB | CDB Inter |
| CDB7267AYMC | CDB7267AYMC | CDB Inter | Renda Fixa | CDB | CDB | CDB Inter |
| CDB32642TLI | CDB32642TLI | CDB Inter | Renda Fixa | CDB | CDB | CDB Inter |

## 7. Anexo B — Seed Instituições & Corretoras
| Instituição | Corretora |
|---|---|
| BANCO INTER S/A | Inter |
| CLEAR CORRETORA - GRUPO XP | Clear |
| NU INVEST CORRETORA DE VALORES S.A. | NuBank |
| NU INVESTIMENTOS S.A. - CTVM | NuBank |
| TORO CTVM LTDA | Toro |
| XP INVESTIMENTOS CCTVM S/A | Clear |
| XP INVESTIMENTOS CCTVM S/A. | Clear |
| XP INVESTIMENTOS CORRETORA DE CAMBIO TITULOS E VALORES MOBILIARIOS S/A | Clear |
| XP INVESTIMENTOS CORRETORA DE CAMBIO, TITULOS E VALORES MOBI | Clear |

## 8. Anexo C — Seed Tipos de Movimentação
| ID | Tipo | Movimentação | Categoria | Caixa | Qtde | PM | IR | Observação |
|---|---|---|---|---|---|---|---|---|
| 1 | Credito | Compra | Compra | -1 | 1 | S | N | Compra de ativos. |
| 2 | Debito | Venda | Venda | 1 | -1 | S | S | Venda de ativos. |
| 3 | Credito | Dividendo | Provento | 1 | 0 | N | N | Recebimento de dividendos. |
| 4 | Credito | Juros | Provento | 1 | 0 | N | D | Juros recebidos. |
| 5 | Credito | Juros Sobre Capital Próprio | Provento | 1 | 0 | N | S | JCP. |
| 6 | Credito | Rendimento | Provento | 1 | 0 | N | D | Rendimentos diversos (FII, Tesouro, CDB...). |
| 7 | Credito | Leilão de Fração | Provento | 1 | 0 | N | D | Venda automática de frações. |
| 8 | Debito | Cobrança de Taxa Semestral | Taxa | -1 | 0 | N | N | Taxa administrativa (sem efeito em custo/PM). |
| 9 | Credito | Bonificação em Ativos | Bonificação | 0 | 1 | S | N | Bonificação em ações. |
| 10 | Credito | Desdobro | Desdobro | 0 | 1 | S | N | Split; requer Fator; ausente = pendência. |
| 11 | Credito | Fração em Ativos | Evento Societário | 0 | 1 | S | N | Ajuste de evento societário. |
| 12 | Credito | Direito de Subscrição | Subscrição / Direitos | 0 | 0 | N | N | Recebimento de direito. |
| 13 | Credito | Direitos de Subscrição - Não Exercido | Subscrição / Direitos | 0 | 0 | N | N | Direito expirado. |
| 14 | Credito | Cessão de Direitos | Subscrição / Direitos | 1 | 0 | N | S | Venda de direitos. |
| 15 | Credito | Cessão de Direitos - Solicitada | Subscrição / Direitos | 0 | 0 | N | N | Operação pendente. |
| 16 | Credito | Transferencia | Transferência | X | 1 | N | N | Entrada por transferência. |
| 17 | Debito | Transferencia | Transferência | X | -1 | N | N | Saída por transferência. |
| 18 | Credito | Transferência - Liquidação | Transferência | X | 1 | N | N | Entrada após liquidação. |
| 19 | Debito | Transferência - Liquidação | Transferência | X | -1 | N | N | Saída após liquidação. |
| 20 | Debito | Resgate | Resgate | 1 | -1 | N | D | Resgate de aplicações. |
| 21 | Credito | Atualização | Ajuste | 0 | 0 | N | N | Ajuste administrativo. |
| 22 | Debito | RESGATE ANTECIPADO/ | Resgate | 1 | -1 | N | D | Resgate antes do vencimento. |
| 23 | Credito | APLICACAO | Compra | -1 | 1 | S | N | Equivalente a Compra. |

## 9. Aceite do Módulo
1. Seeds carregados por usuário **no primeiro acesso confirmado**; sem Cripto. 2. **Importar Ativos com mesmo Ticker+Produto+Empresa → atualiza**; Empresa diferente → insere. 3. Instituições/Movimentações repetidas → atualiza; novas → insere; prévia novos×atualizar. 4. CRUD/lote com Desfazer; **Restaurar padrão substitui**. 5. Mapear TAEE4 → pendência some e classificação aparece em todas as telas. 6. Tipo sem match fora dos cálculos; Desdobro sem Fator → pendência. 7. Falha → **Detalhes técnicos**. 8. RLS: usuário A não vê mapas do B.