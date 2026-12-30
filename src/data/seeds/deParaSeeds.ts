/**
 * Seeds oficiais do Módulo 06 (Anexos A, B e C) — SEM Cripto.
 * Carregados por usuário no primeiro acesso confirmado.
 */

export interface SeedAtivo {
  readonly produto: string
  readonly ticker: string
  readonly nomeProduto: string
  readonly tipo: 'Ação' | 'Ação (BDR)' | 'FII' | 'Renda Fixa'
  readonly setor: string
  readonly segmento: string
  readonly empresa: string
}

export interface SeedInstituicao {
  readonly instituicao: string
  readonly corretora: string
}

export interface SeedMovimentacao {
  readonly ref: number
  readonly tipo: 'Credito' | 'Debito'
  readonly movimentacao: string
  readonly categoria: string
  readonly afetaCaixa: '1' | '-1' | '0' | 'X'
  readonly afetaQtde: 1 | -1 | 0
  readonly afetaPm: boolean
  readonly afetaIr: 'S' | 'N' | 'D'
  readonly observacao: string
}

export const SEED_DEPARA_ATIVOS: readonly SeedAtivo[] = [
  { produto: 'A1MD34 - ADVANCED MICRO DEVICES INC', ticker: 'A1MD34', nomeProduto: 'ADVANCED MICRO DEVICES INC', tipo: 'Ação (BDR)', setor: 'Semicondutores', segmento: 'Tecnologia', empresa: 'AMD' },
  { produto: 'AAPL34 - APPLE INC.', ticker: 'AAPL34', nomeProduto: 'APPLE INC.', tipo: 'Ação (BDR)', setor: 'Eletrônicos/Software', segmento: 'Tecnologia', empresa: 'Apple' },
  { produto: 'ABCB2 - BANCO ABC BRASIL S/A', ticker: 'ABCB2', nomeProduto: 'BANCO ABC BRASIL S/A', tipo: 'Ação', setor: 'Bancos', segmento: 'Financeiro', empresa: 'Banco ABC Brasil' },
  { produto: 'ABCB4 - BANCO ABC BRASIL S/A', ticker: 'ABCB4', nomeProduto: 'BANCO ABC BRASIL S/A', tipo: 'Ação', setor: 'Bancos', segmento: 'Financeiro', empresa: 'Banco ABC Brasil' },
  { produto: 'ABEV3 - AMBEV S.A.', ticker: 'ABEV3', nomeProduto: 'AMBEV S.A.', tipo: 'Ação', setor: 'Bebidas', segmento: 'Consumo não Cíclico', empresa: 'Ambev' },
  { produto: 'AIEC11 - AUTONOMY EDIFÍCIOS CORPORATIVOS FUND. INV. IMOB.', ticker: 'AIEC11', nomeProduto: 'AUTONOMY EDIFÍCIOS CORPORATIVOS', tipo: 'FII', setor: 'Lajes Corporativas', segmento: 'Imobiliário (Tijolo)', empresa: 'FII Autonomy Edifícios' },
  { produto: 'ALUP11 - ALUPAR INVESTIMENTO S/A', ticker: 'ALUP11', nomeProduto: 'ALUPAR INVESTIMENTO S/A', tipo: 'Ação', setor: 'Energia Elétrica', segmento: 'Utilidade Pública', empresa: 'Alupar' },
  { produto: 'AMZO34 - AMAZON.COM, INC.', ticker: 'AMZO34', nomeProduto: 'AMAZON.COM, INC.', tipo: 'Ação (BDR)', setor: 'Varejo/Cloud', segmento: 'Consumo Cíclico / Tecnologia', empresa: 'Amazon' },
  { produto: 'AZUL4 - AZUL', ticker: 'AZUL4', nomeProduto: 'AZUL', tipo: 'Ação', setor: 'Transporte Aéreo', segmento: 'Bens Industriais', empresa: 'Azul Linhas Aéreas' },
  { produto: 'BBAS3 - BCO BRASIL S.A.', ticker: 'BBAS3', nomeProduto: 'BANCO DO BRASIL S/A', tipo: 'Ação', setor: 'Financeiro', segmento: 'Bancos', empresa: 'Banco do Brasil' },
  { produto: 'BBDC4 - BANCO BRADESCO S/A', ticker: 'BBDC4', nomeProduto: 'BANCO BRADESCO S/A', tipo: 'Ação', setor: 'Financeiro', segmento: 'Bancos', empresa: 'Bradesco' },
  { produto: 'BBSE3 - BB SEGURIDADE PARTICIPAÇÕES S.A.', ticker: 'BBSE3', nomeProduto: 'BB SEGURIDADE PARTICIPACOES S.A.', tipo: 'Ação', setor: 'Financeiro', segmento: 'Seguros', empresa: 'BB Seguridade' },
  { produto: 'BCRI11 - BANESTES RECEBIVEIS IMOBILIARIOS FII', ticker: 'BCRI11', nomeProduto: 'BANESTES RECEBIVEIS IMOBILIARIOS FII', tipo: 'FII', setor: 'Recebíveis', segmento: 'Imobiliário (Papel)', empresa: 'FII Banestes Recebíveis' },
  { produto: 'BRCO11 - FII BRESCO', ticker: 'BRCO11', nomeProduto: 'FII BRESCO', tipo: 'FII', setor: 'Logística', segmento: 'Imobiliário (Tijolo)', empresa: 'FII Bresco Logística' },
  { produto: 'BRKM5 - BRASKEM S.A.', ticker: 'BRKM5', nomeProduto: 'BRASKEM S.A.', tipo: 'Ação', setor: 'Petroquímicos', segmento: 'Materiais Básicos', empresa: 'Braskem' },
  { produto: 'BTLG11 - BTG PACTUAL LOGISTICA FDO INV IMOB - FII', ticker: 'BTLG11', nomeProduto: 'BTG PACTUAL LOGISTICA FII', tipo: 'FII', setor: 'Logística', segmento: 'Imobiliário (Tijolo)', empresa: 'FII BTG Logística' },
  { produto: 'BTLG11 - BTG PACTUAL LOGISTICA FDO INV IMOB RESP LIM', ticker: 'BTLG11', nomeProduto: 'BTG PACTUAL LOGISTICA FII', tipo: 'FII', setor: 'Logística', segmento: 'Imobiliário (Tijolo)', empresa: 'FII BTG Logística' },
  { produto: 'BTLG12 - BTG PACTUAL LOGISTICA FUNDO DE INVESTIMENTO IMOBILIARIO', ticker: 'BTLG12', nomeProduto: 'BTG PACTUAL LOGISTICA FII', tipo: 'FII', setor: 'Logística', segmento: 'Imobiliário (Tijolo)', empresa: 'FII BTG Logística' },
  { produto: 'CGAS3 - CIA GAS DE SAO PAULO - COMGAS', ticker: 'CGAS3', nomeProduto: 'CIA GAS DE SAO PAULO - COMGAS', tipo: 'Ação', setor: 'Gás Canalizado', segmento: 'Utilidade Pública', empresa: 'Comgás' },
  { produto: 'CGAS3 - COMPANHIA DE GAS DE SAO PAULO - COMGAS', ticker: 'CGAS3', nomeProduto: 'COMPANHIA DE GAS DE SAO PAULO', tipo: 'Ação', setor: 'Gás Canalizado', segmento: 'Utilidade Pública', empresa: 'Comgás' },
  { produto: 'CSCO34 - CISCO SYSTEMS, INC.', ticker: 'CSCO34', nomeProduto: 'CISCO SYSTEMS, INC.', tipo: 'Ação (BDR)', setor: 'Redes/Hardware', segmento: 'Tecnologia', empresa: 'Cisco' },
  { produto: 'CSNA3 - COMPANHIA SIDERURGICA NACIONAL', ticker: 'CSNA3', nomeProduto: 'COMPANHIA SIDERURGICA NACIONAL', tipo: 'Ação', setor: 'Siderurgia', segmento: 'Materiais Básicos', empresa: 'CSN' },
  { produto: 'CXSE3 - CAIXA SEGURIDADE PARTICIPAÇÕES S.A.', ticker: 'CXSE3', nomeProduto: 'CAIXA SEGURIDADE PARTICIPACOES S.A.', tipo: 'Ação', setor: 'Financeiro', segmento: 'Seguros', empresa: 'Caixa Seguridade' },
  { produto: 'CYRE3 - CYRELA BRAZIL REALTY S/A EMPREENDIMENTOS E PARTICIPACOES', ticker: 'CYRE3', nomeProduto: 'CYRELA', tipo: 'Ação', setor: 'Incorporação/Construção', segmento: 'Consumo Cíclico', empresa: 'Cyrela' },
  { produto: 'EMBR3 - EMBRAER S.A', ticker: 'EMBR3', nomeProduto: 'EMBRAER S.A', tipo: 'Ação', setor: 'Aeroespacial/Defesa', segmento: 'Bens Industriais', empresa: 'Embraer' },
  { produto: 'FBOK34 - FACEBOOK, INC.', ticker: 'FBOK34', nomeProduto: 'FACEBOOK, INC.', tipo: 'Ação (BDR)', setor: 'Mídia/Redes Sociais', segmento: 'Comunicações', empresa: 'Meta' },
  { produto: 'FCXO34 - FREEPORT - MCMORAN COPPER GOLD INC.', ticker: 'FCXO34', nomeProduto: 'FREEPORT-MCMORAN', tipo: 'Ação (BDR)', setor: 'Mineração (Cobre)', segmento: 'Materiais Básicos', empresa: 'Freeport-McMoRan' },
  { produto: 'GGBR4 - GERDAU S.A.', ticker: 'GGBR4', nomeProduto: 'GERDAU S.A.', tipo: 'Ação', setor: 'Siderurgia', segmento: 'Materiais Básicos', empresa: 'Gerdau' },
  { produto: 'GOGL34 - ALPHABET INC.', ticker: 'GOGL34', nomeProduto: 'ALPHABET INC.', tipo: 'Ação (BDR)', setor: 'Internet/Software', segmento: 'Comunicações', empresa: 'Google' },
  { produto: 'HFOF11 - HEDGE TOP FOFII 3 FII RESP LIM', ticker: 'HFOF11', nomeProduto: 'HEDGE TOP FOFII 3 FII', tipo: 'FII', setor: 'Fundo de Fundos (FoF)', segmento: 'Imobiliário (Gestão)', empresa: 'FII Hedge Top FOF' },
  { produto: 'HFOF12 - HEDGE TOP FOFII 3 FDO INV IMOB', ticker: 'HFOF12', nomeProduto: 'HEDGE TOP FOFII 3 FII', tipo: 'FII', setor: 'Fundo de Fundos (FoF)', segmento: 'Imobiliário (Gestão)', empresa: 'FII Hedge Top FOF' },
  { produto: 'HSML11 - HSI MALLS FDO INV IMOB RESP LIM', ticker: 'HSML11', nomeProduto: 'HSI MALLS FII', tipo: 'FII', setor: 'Shoppings', segmento: 'Imobiliário (Tijolo)', empresa: 'FII HSI Malls' },
  { produto: 'HSML12 - HSI MALL FDO INV IMOB', ticker: 'HSML12', nomeProduto: 'HSI MALLS FII', tipo: 'FII', setor: 'Shoppings', segmento: 'Imobiliário (Tijolo)', empresa: 'FII HSI Malls' },
  { produto: 'ITSA4 - ITAUSA S/A', ticker: 'ITSA4', nomeProduto: 'ITAUSA S/A', tipo: 'Ação', setor: 'Holding (Itaú)', segmento: 'Financeiro', empresa: 'Itaúsa' },
  { produto: 'ITSA4 - ITAUSA S.A.', ticker: 'ITSA4', nomeProduto: 'ITAUSA S.A.', tipo: 'Ação', setor: 'Holding (Itaú)', segmento: 'Financeiro', empresa: 'Itaúsa' },
  { produto: 'ITUB4 - ITAU UNIBANCO HOLDING S/A', ticker: 'ITUB4', nomeProduto: 'ITAU UNIBANCO HOLDING S/A', tipo: 'Ação', setor: 'Financeiro', segmento: 'Bancos', empresa: 'Itaú Unibanco' },
  { produto: 'JBSS3 - JBS S/A', ticker: 'JBSS3', nomeProduto: 'JBS S/A', tipo: 'Ação', setor: 'Carnes e Derivados', segmento: 'Consumo não Cíclico', empresa: 'JBS' },
  { produto: 'JSRE11 - JS REAL ESTATE MULTIGESTÃO - FII RESP LIM', ticker: 'JSRE11', nomeProduto: 'JS REAL ESTATE FII', tipo: 'FII', setor: 'Lajes Corporativas', segmento: 'Imobiliário (Tijolo)', empresa: 'FII JS Real Estate' },
  { produto: 'KLBN11 - KLABIN S/A', ticker: 'KLBN11', nomeProduto: 'KLABIN S/A', tipo: 'Ação', setor: 'Papel e Celulose', segmento: 'Materiais Básicos', empresa: 'Klabin' },
  { produto: 'KNRI11 - KINEA RENDA IMOBILIÁRIA FDO INV IMOB RESP LIM', ticker: 'KNRI11', nomeProduto: 'KINEA RENDA IMOBILIARIA FII', tipo: 'FII', setor: 'Híbrido', segmento: 'Imobiliário (Tijolo)', empresa: 'FII Kinea Renda' },
  { produto: 'M1TA34 - FACEBOOK, INC.', ticker: 'M1TA34', nomeProduto: 'FACEBOOK, INC.', tipo: 'Ação (BDR)', setor: 'Mídia/Redes Sociais', segmento: 'Comunicações', empresa: 'Meta' },
  { produto: 'MALL11 - MALLS BRASIL PLURAL FDO INV IMOB', ticker: 'MALL11', nomeProduto: 'MALLS BRASIL PLURAL FII', tipo: 'FII', setor: 'Shoppings', segmento: 'Imobiliário (Tijolo)', empresa: 'FII Malls Brasil Plural' },
  { produto: 'MCDC34 - MCDONALDS CORP.', ticker: 'MCDC34', nomeProduto: 'MCDONALDS CORP.', tipo: 'Ação (BDR)', setor: 'Restaurantes', segmento: 'Consumo Cíclico', empresa: "McDonald's" },
  { produto: 'MEAL3 - IMC S/A', ticker: 'MEAL3', nomeProduto: 'IMC S/A', tipo: 'Ação', setor: 'Restaurantes', segmento: 'Consumo Cíclico', empresa: 'IMC' },
  { produto: 'MELI34 - MERCADOLIBRE INC', ticker: 'MELI34', nomeProduto: 'MERCADOLIBRE INC', tipo: 'Ação (BDR)', setor: 'E-commerce/Fintech', segmento: 'Consumo Cíclico', empresa: 'Mercado Livre' },
  { produto: 'MFII11 - MÉRITO DESENVOLVIMENTO IMOBILIÁRIO I FII', ticker: 'MFII11', nomeProduto: 'MERITO DESENVOLVIMENTO FII', tipo: 'FII', setor: 'Desenvolvimento', segmento: 'Imobiliário (Híbrido)', empresa: 'FII Mérito Desenvolvimento' },
  { produto: 'MGLU3 - MAGAZINE LUIZA S/A', ticker: 'MGLU3', nomeProduto: 'MAGAZINE LUIZA S/A', tipo: 'Ação', setor: 'Varejo', segmento: 'Consumo Cíclico', empresa: 'Magazine Luiza' },
  { produto: 'MULT3 - MULTIPLAN EMPREENDIMENTOS IMOBILIARIOS S/A', ticker: 'MULT3', nomeProduto: 'MULTIPLAN', tipo: 'Ação', setor: 'Exploração de Imóveis', segmento: 'Consumo Cíclico', empresa: 'Multiplan' },
  { produto: 'NEOE3 - NEOENERGIA S/A', ticker: 'NEOE3', nomeProduto: 'NEOENERGIA S/A', tipo: 'Ação', setor: 'Energia Elétrica', segmento: 'Utilidade Pública', empresa: 'Neoenergia' },
  { produto: 'NVDC34 - NVIDIA CORP', ticker: 'NVDC34', nomeProduto: 'NVIDIA CORP', tipo: 'Ação (BDR)', setor: 'Semicondutores/IA', segmento: 'Tecnologia', empresa: 'Nvidia' },
  { produto: 'PCAR3 - COMPANHIA BRASILEIRA DE DISTRIBUICAO', ticker: 'PCAR3', nomeProduto: 'CIA BRASILEIRA DE DISTRIBUICAO', tipo: 'Ação', setor: 'Varejo de Alimentos', segmento: 'Consumo não Cíclico', empresa: 'Pão de Açúcar' },
  { produto: 'PETR4 - PETROLEO BRASILEIRO S/A - PETROBRAS', ticker: 'PETR4', nomeProduto: 'PETROBRAS', tipo: 'Ação', setor: 'Petróleo e Gás', segmento: 'Petróleo / Energia', empresa: 'Petrobras' },
  { produto: 'PETR4 - PETROLEO BRASILEIRO S.A. PETROBRAS', ticker: 'PETR4', nomeProduto: 'PETROBRAS', tipo: 'Ação', setor: 'Petróleo e Gás', segmento: 'Petróleo / Energia', empresa: 'Petrobras' },
  { produto: 'PFIZ34 - PFIZER INC.', ticker: 'PFIZ34', nomeProduto: 'PFIZER INC.', tipo: 'Ação (BDR)', setor: 'Farmacêutico', segmento: 'Saúde', empresa: 'Pfizer' },
  { produto: 'PGMN3 - EMPREENDIMENTOS PAGUE MENOS S/A', ticker: 'PGMN3', nomeProduto: 'PAGUE MENOS', tipo: 'Ação', setor: 'Varejo Farmacêutico', segmento: 'Saúde', empresa: 'Pague Menos' },
  { produto: 'PSSA3 - PORTO SEGURO S.A.', ticker: 'PSSA3', nomeProduto: 'PORTO SEGURO S.A.', tipo: 'Ação', setor: 'Financeiro', segmento: 'Seguros', empresa: 'Porto Seguro' },
  { produto: 'PSSA3 - PORTO SEGURO S/A', ticker: 'PSSA3', nomeProduto: 'PORTO SEGURO S/A', tipo: 'Ação', setor: 'Financeiro', segmento: 'Seguros', empresa: 'Porto Seguro' },
  { produto: 'RADL3 - RAIA DROGASIL S.A.', ticker: 'RADL3', nomeProduto: 'RAIA DROGASIL S.A.', tipo: 'Ação', setor: 'Varejo Farmacêutico', segmento: 'Saúde', empresa: 'Raia Drogasil' },
  { produto: 'RADL3 - RAIA DROGASIL S/A', ticker: 'RADL3', nomeProduto: 'RAIA DROGASIL S/A', tipo: 'Ação', setor: 'Varejo Farmacêutico', segmento: 'Saúde', empresa: 'Raia Drogasil' },
  { produto: 'RBRF11 - FDO INV IMOB RBR ALPHA FUNDOS DE FUNDOS', ticker: 'RBRF11', nomeProduto: 'RBR ALPHA FOF', tipo: 'FII', setor: 'Fundo de Fundos (FoF)', segmento: 'Imobiliário (Gestão)', empresa: 'FII RBR Alpha FOF' },
  { produto: 'RBRL11 - RBR LOG - FUNDO DE INVESTIMENTO IMOBILIARIO', ticker: 'RBRL11', nomeProduto: 'RBR LOG FII', tipo: 'FII', setor: 'Logística', segmento: 'Imobiliário (Tijolo)', empresa: 'FII RBR Logística' },
  { produto: 'RECR11 - FDO INV IMOB - FII UBS (BR) RECEB IMOB', ticker: 'RECR11', nomeProduto: 'UBS RECEBIVEIS FII', tipo: 'FII', setor: 'Recebíveis', segmento: 'Imobiliário (Papel)', empresa: 'FII REC Recebíveis' },
  { produto: 'SANB11 - BANCO SANTANDER (BRASIL) S.A.', ticker: 'SANB11', nomeProduto: 'SANTANDER BRASIL', tipo: 'Ação', setor: 'Financeiro', segmento: 'Bancos', empresa: 'Santander' },
  { produto: 'SARE11 - SANTANDER RENDA DE ALUGUEIS FII', ticker: 'SARE11', nomeProduto: 'SANTANDER RENDA DE ALUGUEIS', tipo: 'FII', setor: 'Híbrido', segmento: 'Imobiliário (Tijolo)', empresa: 'FII Santander Renda' },
  { produto: 'SBSP3 - CIA SANEAMENTO BASICO EST SAO PAULO', ticker: 'SBSP3', nomeProduto: 'SABESP', tipo: 'Ação', setor: 'Saneamento', segmento: 'Utilidade Pública', empresa: 'Sabesp' },
  { produto: 'SSFO34 - SALESFORCE.COM, INC.', ticker: 'SSFO34', nomeProduto: 'SALESFORCE.COM', tipo: 'Ação (BDR)', setor: 'Software (SaaS)', segmento: 'Tecnologia', empresa: 'Salesforce' },
  { produto: 'SUZB3 - SUZANO S.A.', ticker: 'SUZB3', nomeProduto: 'SUZANO S.A.', tipo: 'Ação', setor: 'Papel e Celulose', segmento: 'Materiais Básicos', empresa: 'Suzano' },
  { produto: 'TAEE11 - TRANSMISSORA ALIANÇA DE ENERGIA ELÉTRICA S.A.', ticker: 'TAEE11', nomeProduto: 'TAESA', tipo: 'Ação', setor: 'Transmissão de Energia', segmento: 'Utilidade Pública', empresa: 'Taesa' },
  { produto: 'TAEE3 - TRANSMISSORA ALIANCA DE ENERGIA ELETRICA S/A', ticker: 'TAEE3', nomeProduto: 'TAESA ON', tipo: 'Ação', setor: 'Transmissão de Energia', segmento: 'Utilidade Pública', empresa: 'Taesa' },
  { produto: 'TAEE4 - TRANSMISSORA ALIANCA DE ENERGIA ELETRICA S/A', ticker: 'TAEE4', nomeProduto: 'TAESA PN', tipo: 'Ação', setor: 'Transmissão de Energia', segmento: 'Utilidade Pública', empresa: 'Taesa' },
  { produto: 'Tesouro IPCA+ 2026', ticker: 'Tesouro IPCA+ 2026', nomeProduto: 'Tesouro IPCA+ 2026', tipo: 'Renda Fixa', setor: 'Tesouro', segmento: 'Inflação', empresa: 'Tesouro IPCA+ 2026' },
  { produto: 'Tesouro Prefixado 2026', ticker: 'Tesouro Prefixado 2026', nomeProduto: 'Tesouro Prefixado 2026', tipo: 'Renda Fixa', setor: 'Tesouro', segmento: 'Prefixado', empresa: 'Tesouro Prefixado 2026' },
  { produto: 'Tesouro Prefixado com Juros Semestrais 2031', ticker: 'Tesouro Prefixado com Juros Semestrais 2031', nomeProduto: 'Tesouro Prefixado c/ Juros Semestrais 2031', tipo: 'Renda Fixa', setor: 'Tesouro', segmento: 'Prefixado', empresa: 'Tesouro Prefixado 2031' },
  { produto: 'Tesouro Selic 2025', ticker: 'Tesouro Selic 2025', nomeProduto: 'Tesouro Selic 2025', tipo: 'Renda Fixa', setor: 'Tesouro', segmento: 'Selic', empresa: 'Tesouro Selic 2025' },
  { produto: 'Tesouro Selic 2026', ticker: 'Tesouro Selic 2026', nomeProduto: 'Tesouro Selic 2026', tipo: 'Renda Fixa', setor: 'Tesouro', segmento: 'Selic', empresa: 'Tesouro Selic 2026' },
  { produto: 'Tesouro Selic 2027', ticker: 'Tesouro Selic 2027', nomeProduto: 'Tesouro Selic 2027', tipo: 'Renda Fixa', setor: 'Tesouro', segmento: 'Selic', empresa: 'Tesouro Selic 2027' },
  { produto: 'Tesouro Selic 2028', ticker: 'Tesouro Selic 2028', nomeProduto: 'Tesouro Selic 2028', tipo: 'Renda Fixa', setor: 'Tesouro', segmento: 'Selic', empresa: 'Tesouro Selic 2028' },
  { produto: 'Tesouro Selic 2031', ticker: 'Tesouro Selic 2031', nomeProduto: 'Tesouro Selic 2031', tipo: 'Renda Fixa', setor: 'Tesouro', segmento: 'Selic', empresa: 'Tesouro Selic 2031' },
  { produto: 'TRPL4 - CTEEP - CIA TRANSMISSÃO ENERGIA ELÉTRICA PAULISTA', ticker: 'TRPL4', nomeProduto: 'ISA CTEEP', tipo: 'Ação', setor: 'Transmissão de Energia', segmento: 'Utilidade Pública', empresa: 'ISA CTEEP' },
  { produto: 'TRXF11 - TRX REAL ESTATE FDO. INV. IMOB. - FII RESP LIM', ticker: 'TRXF11', nomeProduto: 'TRX REAL ESTATE FII', tipo: 'FII', setor: 'Renda Urbana', segmento: 'Imobiliário (Tijolo)', empresa: 'FII TRX Real Estate' },
  { produto: 'VALE3 - VALE S.A.', ticker: 'VALE3', nomeProduto: 'VALE S.A.', tipo: 'Ação', setor: 'Mineração', segmento: 'Materiais Básicos', empresa: 'Vale' },
  { produto: 'VGIP11 - VALORA CRI ÍNDICE DE PREÇO FII RESP LIM', ticker: 'VGIP11', nomeProduto: 'VALORA CRI IPCA FII', tipo: 'FII', setor: 'Recebíveis', segmento: 'Imobiliário (Papel)', empresa: 'FII Valora IPCA' },
  { produto: 'VILG11 - VINCI LOGÍSTICA FII RESP LIM', ticker: 'VILG11', nomeProduto: 'VINCI LOGISTICA FII', tipo: 'FII', setor: 'Logística', segmento: 'Imobiliário (Tijolo)', empresa: 'FII Vinci Logística' },
  { produto: 'VINO11 - VINCI OFFICES FUNDO DE INVESTIMENTO IMOBILIARIO', ticker: 'VINO11', nomeProduto: 'VINCI OFFICES FII', tipo: 'FII', setor: 'Lajes Corporativas', segmento: 'Imobiliário (Tijolo)', empresa: 'FII Vinci Offices' },
  { produto: 'VISC11 - VINCI SHOPPING CENTERS FI IMOBILIÁRIO - FII', ticker: 'VISC11', nomeProduto: 'VINCI SHOPPING FII', tipo: 'FII', setor: 'Shoppings', segmento: 'Imobiliário (Tijolo)', empresa: 'FII Vinci Shopping' },
  { produto: 'VISC12 - VINCI SHOPPING CENTERS FI IMOBILIÁRIO - FII', ticker: 'VISC12', nomeProduto: 'VINCI SHOPPING FII', tipo: 'FII', setor: 'Shoppings', segmento: 'Imobiliário (Tijolo)', empresa: 'FII Vinci Shopping' },
  { produto: 'WALM34 - WAL MART STORES INC.', ticker: 'WALM34', nomeProduto: 'WAL MART STORES INC.', tipo: 'Ação (BDR)', setor: 'Varejo', segmento: 'Consumo não Cíclico', empresa: 'Walmart' },
  { produto: 'XPIN11 - FII XP INDL', ticker: 'XPIN11', nomeProduto: 'XP INDUSTRIAL FII', tipo: 'FII', setor: 'Galpões/Industrial', segmento: 'Imobiliário (Tijolo)', empresa: 'FII XP Industrial' },
  { produto: 'XPIN12 - FII XP INDL', ticker: 'XPIN12', nomeProduto: 'XP INDUSTRIAL FII', tipo: 'FII', setor: 'Galpões/Industrial', segmento: 'Imobiliário (Tijolo)', empresa: 'FII XP Industrial' },
  { produto: 'XPLG11 - XP LOG FUNDO DE INVESTIMENTO IMOBILIARIO FII', ticker: 'XPLG11', nomeProduto: 'XP LOG FII', tipo: 'FII', setor: 'Logística', segmento: 'Imobiliário (Tijolo)', empresa: 'FII XP Logística' },
  { produto: 'XPSF11 - XP SELECTION FDO DE FII RESP LIM', ticker: 'XPSF11', nomeProduto: 'XP SELECTION FOF', tipo: 'FII', setor: 'Fundo de Fundos (FoF)', segmento: 'Imobiliário (Gestão)', empresa: 'FII XP Selection FOF' },
  { produto: 'CDB - CDB126071CS - BANCO INTER S/A', ticker: 'CDB126071CS', nomeProduto: 'CDB Inter', tipo: 'Renda Fixa', setor: 'CDB', segmento: 'CDB', empresa: 'CDB Inter' },
  { produto: 'CDB - CDB126071R3 - BANCO INTER S/A', ticker: 'CDB126071R3', nomeProduto: 'CDB Inter', tipo: 'Renda Fixa', setor: 'CDB', segmento: 'CDB', empresa: 'CDB Inter' },
  { produto: 'CDB - CDB32642TLI - BANCO INTER S/A', ticker: 'CDB32642TLI', nomeProduto: 'CDB Inter', tipo: 'Renda Fixa', setor: 'CDB', segmento: 'CDB', empresa: 'CDB Inter' },
  { produto: 'CDB - CDB32642TX0 - BANCO INTER S/A', ticker: 'CDB32642TX0', nomeProduto: 'CDB Inter', tipo: 'Renda Fixa', setor: 'CDB', segmento: 'CDB', empresa: 'CDB Inter' },
  { produto: 'CDB - CDB4262HJM8', ticker: 'CDB4262HJM8', nomeProduto: 'CDB Inter', tipo: 'Renda Fixa', setor: 'CDB', segmento: 'CDB', empresa: 'CDB Inter' },
  { produto: 'CDB - CDB4262HJM8 - BANCO INTER S/A', ticker: 'CDB4262HJM8', nomeProduto: 'CDB Inter', tipo: 'Renda Fixa', setor: 'CDB', segmento: 'CDB', empresa: 'CDB Inter' },
  { produto: 'CDB - CDB4262HRZW', ticker: 'CDB4262HRZW', nomeProduto: 'CDB Inter', tipo: 'Renda Fixa', setor: 'CDB', segmento: 'CDB', empresa: 'CDB Inter' },
  { produto: 'CDB - CDB4262HRZW - BANCO INTER S/A', ticker: 'CDB4262HRZW', nomeProduto: 'CDB Inter', tipo: 'Renda Fixa', setor: 'CDB', segmento: 'CDB', empresa: 'CDB Inter' },
  { produto: 'CDB - CDB5264NKAI', ticker: 'CDB5264NKAI', nomeProduto: 'CDB Inter', tipo: 'Renda Fixa', setor: 'CDB', segmento: 'CDB', empresa: 'CDB Inter' },
  { produto: 'CDB - CDB5264NKAI - BANCO INTER S/A', ticker: 'CDB5264NKAI', nomeProduto: 'CDB Inter', tipo: 'Renda Fixa', setor: 'CDB', segmento: 'CDB', empresa: 'CDB Inter' },
  { produto: 'CDB - CDB6264KY7P', ticker: 'CDB6264KY7P', nomeProduto: 'CDB Inter', tipo: 'Renda Fixa', setor: 'CDB', segmento: 'CDB', empresa: 'CDB Inter' },
  { produto: 'CDB - CDB6264KY7P - BANCO INTER S/A', ticker: 'CDB6264KY7P', nomeProduto: 'CDB Inter', tipo: 'Renda Fixa', setor: 'CDB', segmento: 'CDB', empresa: 'CDB Inter' },
  { produto: 'CDB - CDB72649QLB', ticker: 'CDB72649QLB', nomeProduto: 'CDB Inter', tipo: 'Renda Fixa', setor: 'CDB', segmento: 'CDB', empresa: 'CDB Inter' },
  { produto: 'CDB - CDB72649QLB - BANCO INTER S/A', ticker: 'CDB72649QLB', nomeProduto: 'CDB Inter', tipo: 'Renda Fixa', setor: 'CDB', segmento: 'CDB', empresa: 'CDB Inter' },
  { produto: 'CDB - CDB7267AYMC', ticker: 'CDB7267AYMC', nomeProduto: 'CDB Inter', tipo: 'Renda Fixa', setor: 'CDB', segmento: 'CDB', empresa: 'CDB Inter' },
  { produto: 'CDB - CDB7267AYMC - BANCO INTER S/A', ticker: 'CDB7267AYMC', nomeProduto: 'CDB Inter', tipo: 'Renda Fixa', setor: 'CDB', segmento: 'CDB', empresa: 'CDB Inter' },
  { produto: 'CDB7267AYMC', ticker: 'CDB7267AYMC', nomeProduto: 'CDB Inter', tipo: 'Renda Fixa', setor: 'CDB', segmento: 'CDB', empresa: 'CDB Inter' },
  { produto: 'CDB32642TLI', ticker: 'CDB32642TLI', nomeProduto: 'CDB Inter', tipo: 'Renda Fixa', setor: 'CDB', segmento: 'CDB', empresa: 'CDB Inter' },
]

export const SEED_DEPARA_INSTITUICOES: readonly SeedInstituicao[] = [
  { instituicao: 'BANCO INTER S/A', corretora: 'Inter' },
  { instituicao: 'CLEAR CORRETORA - GRUPO XP', corretora: 'Clear' },
  { instituicao: 'NU INVEST CORRETORA DE VALORES S.A.', corretora: 'NuBank' },
  { instituicao: 'NU INVESTIMENTOS S.A. - CTVM', corretora: 'NuBank' },
  { instituicao: 'TORO CTVM LTDA', corretora: 'Toro' },
  { instituicao: 'XP INVESTIMENTOS CCTVM S/A', corretora: 'Clear' },
  { instituicao: 'XP INVESTIMENTOS CCTVM S/A.', corretora: 'Clear' },
  { instituicao: 'XP INVESTIMENTOS CORRETORA DE CAMBIO TITULOS E VALORES MOBILIARIOS S/A', corretora: 'Clear' },
  { instituicao: 'XP INVESTIMENTOS CORRETORA DE CAMBIO, TITULOS E VALORES MOBI', corretora: 'Clear' },
]

export const SEED_DEPARA_MOVIMENTACOES: readonly SeedMovimentacao[] = [
  { ref: 1, tipo: 'Credito', movimentacao: 'Compra', categoria: 'Compra', afetaCaixa: '-1', afetaQtde: 1, afetaPm: true, afetaIr: 'N', observacao: 'Compra de ativos.' },
  { ref: 2, tipo: 'Debito', movimentacao: 'Venda', categoria: 'Venda', afetaCaixa: '1', afetaQtde: -1, afetaPm: true, afetaIr: 'S', observacao: 'Venda de ativos.' },
  { ref: 3, tipo: 'Credito', movimentacao: 'Dividendo', categoria: 'Provento', afetaCaixa: '1', afetaQtde: 0, afetaPm: false, afetaIr: 'N', observacao: 'Recebimento de dividendos.' },
  { ref: 4, tipo: 'Credito', movimentacao: 'Juros', categoria: 'Provento', afetaCaixa: '1', afetaQtde: 0, afetaPm: false, afetaIr: 'D', observacao: 'Juros recebidos.' },
  { ref: 5, tipo: 'Credito', movimentacao: 'Juros Sobre Capital Próprio', categoria: 'Provento', afetaCaixa: '1', afetaQtde: 0, afetaPm: false, afetaIr: 'S', observacao: 'JCP.' },
  { ref: 6, tipo: 'Credito', movimentacao: 'Rendimento', categoria: 'Provento', afetaCaixa: '1', afetaQtde: 0, afetaPm: false, afetaIr: 'D', observacao: 'Rendimentos diversos (FII, Tesouro, CDB...).' },
  { ref: 7, tipo: 'Credito', movimentacao: 'Leilão de Fração', categoria: 'Provento', afetaCaixa: '1', afetaQtde: 0, afetaPm: false, afetaIr: 'D', observacao: 'Venda automática de frações.' },
  { ref: 8, tipo: 'Debito', movimentacao: 'Cobrança de Taxa Semestral', categoria: 'Taxa', afetaCaixa: '-1', afetaQtde: 0, afetaPm: false, afetaIr: 'N', observacao: 'Taxa administrativa (sem efeito em custo/PM).' },
  { ref: 9, tipo: 'Credito', movimentacao: 'Bonificação em Ativos', categoria: 'Bonificação', afetaCaixa: '0', afetaQtde: 1, afetaPm: true, afetaIr: 'N', observacao: 'Bonificação em ações.' },
  { ref: 10, tipo: 'Credito', movimentacao: 'Desdobro', categoria: 'Desdobro', afetaCaixa: '0', afetaQtde: 1, afetaPm: true, afetaIr: 'N', observacao: 'Split; requer Fator; ausente = pendência.' },
  { ref: 11, tipo: 'Credito', movimentacao: 'Fração em Ativos', categoria: 'Evento Societário', afetaCaixa: '0', afetaQtde: 1, afetaPm: true, afetaIr: 'N', observacao: 'Ajuste de evento societário.' },
  { ref: 12, tipo: 'Credito', movimentacao: 'Direito de Subscrição', categoria: 'Subscrição / Direitos', afetaCaixa: '0', afetaQtde: 0, afetaPm: false, afetaIr: 'N', observacao: 'Recebimento de direito.' },
  { ref: 13, tipo: 'Credito', movimentacao: 'Direitos de Subscrição - Não Exercido', categoria: 'Subscrição / Direitos', afetaCaixa: '0', afetaQtde: 0, afetaPm: false, afetaIr: 'N', observacao: 'Direito expirado.' },
  { ref: 14, tipo: 'Credito', movimentacao: 'Cessão de Direitos', categoria: 'Subscrição / Direitos', afetaCaixa: '1', afetaQtde: 0, afetaPm: false, afetaIr: 'S', observacao: 'Venda de direitos.' },
  { ref: 15, tipo: 'Credito', movimentacao: 'Cessão de Direitos - Solicitada', categoria: 'Subscrição / Direitos', afetaCaixa: '0', afetaQtde: 0, afetaPm: false, afetaIr: 'N', observacao: 'Operação pendente.' },
  { ref: 16, tipo: 'Credito', movimentacao: 'Transferencia', categoria: 'Transferência', afetaCaixa: 'X', afetaQtde: 1, afetaPm: false, afetaIr: 'N', observacao: 'Entrada por transferência.' },
  { ref: 17, tipo: 'Debito', movimentacao: 'Transferencia', categoria: 'Transferência', afetaCaixa: 'X', afetaQtde: -1, afetaPm: false, afetaIr: 'N', observacao: 'Saída por transferência.' },
  { ref: 18, tipo: 'Credito', movimentacao: 'Transferência - Liquidação', categoria: 'Transferência', afetaCaixa: 'X', afetaQtde: 1, afetaPm: false, afetaIr: 'N', observacao: 'Entrada após liquidação.' },
  { ref: 19, tipo: 'Debito', movimentacao: 'Transferência - Liquidação', categoria: 'Transferência', afetaCaixa: 'X', afetaQtde: -1, afetaPm: false, afetaIr: 'N', observacao: 'Saída após liquidação.' },
  { ref: 20, tipo: 'Debito', movimentacao: 'Resgate', categoria: 'Resgate', afetaCaixa: '1', afetaQtde: -1, afetaPm: false, afetaIr: 'D', observacao: 'Resgate de aplicações.' },
  { ref: 21, tipo: 'Credito', movimentacao: 'Atualização', categoria: 'Ajuste', afetaCaixa: '0', afetaQtde: 0, afetaPm: false, afetaIr: 'N', observacao: 'Ajuste administrativo.' },
  { ref: 22, tipo: 'Debito', movimentacao: 'RESGATE ANTECIPADO/', categoria: 'Resgate', afetaCaixa: '1', afetaQtde: -1, afetaPm: false, afetaIr: 'D', observacao: 'Resgate antes do vencimento.' },
  { ref: 23, tipo: 'Credito', movimentacao: 'APLICACAO', categoria: 'Compra', afetaCaixa: '-1', afetaQtde: 1, afetaPm: true, afetaIr: 'N', observacao: 'Equivalente a Compra.' },
]
