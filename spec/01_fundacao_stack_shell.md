# Módulo 01 — Fundação, Stack e Shell
**Base:** v4.1 · **Parte 1/10** · **Dependências:** nenhuma.
**Entrega:** repositório no GitHub, projeto React+Vite rodando local, shell com navegação, design system, convenções e resiliência. Telas podem ser placeholders.

## 0. O que mudou na v4.1
- **Nome do produto: InvestidorSolitario** (UI, título da aba, e-mails, backup, chaves locais, repositório). Substitui "Pulso B3" em qualquer lugar.
- **Regra de Ouro nº 10: cadastro COM verificação de e-mail por link.** A conta só libera acesso após o clique no link recebido. Impacto maior nos Módulos 03 e 10.

## 1. Objetivo
App web **InvestidorSolitario** para importar extrações da B3, consolidar a carteira e acompanhar progresso por **Análises Visuais**, **Análise Avançada** e **Configurações**, com DE PARA personalizável, filtros globais persistentes, multi-idioma, temas e Ajuda integrada.
**Fora de escopo:** rating externo; governança oficial B3; taxas de FII; APIs de mercado; cripto.

## 2. Stack obrigatória
| Camada | Tecnologia | Custo |
|---|---|---|
| Frontend | **React 18 + Vite + TypeScript** | grátis |
| Estilo | CSS Modules ou Tailwind + tokens CSS (§7) | grátis |
| Estado | Zustand (ou Context) | grátis |
| Dados/Auth | **Supabase** (Postgres + Auth + Edge Functions) | free tier |
| Gráficos | Recharts | grátis |
| Tabelas | TanStack Table | grátis |
| Formulários | React Hook Form + Zod | grátis |
| i18n | react-i18next | grátis |
| XLSX | SheetJS (`xlsx`) — parsing **no cliente** | grátis |
| Rotas | **HashRouter** (obrigatório no GitHub Pages) | grátis |
| Hospedagem | **GitHub Pages** via GitHub Actions | grátis |
| IDE | **Antigravity** (vibe coding) | grátis |

**Repositório:** `luizaugsantos/InvestidorSolitario` · **URL pública:** `https://luizaugsantos.github.io/InvestidorSolitario/`.
**Limites do free tier Supabase:** ~500 MB de banco, ~50k usuários ativos/mês, ~1 GB de storage, ~500k invocações de Edge Function/mês; projeto **pausa após ~7 dias sem uso**. **SMTP padrão tem limite baixo de envio de e-mails** — ver Módulo 03 §2.4.

## 3. Regras de Ouro (invariantes globais)
1. **Filtros afetam TUDO** — gráficos, tabelas, alertas, drawer e **totalizadores (KPI)**.
2. **Carga verifica dados existentes**: posição com dados → **truncate + insert** (RPC atômica); vazia → insert.
3. **Movimentação = upsert** por `Entrada/Saída + Data + Movimentação + Produto + Instituição`.
4. **DE PARA = upsert** por chave: Ativos `Ticker + Produto + Empresa`; Instituições `Instituição`; Movimentações `Tipo + Movimentação`.
5. **Validação cruzada movimentação × posição ativa** na aba Validação, com correção manual de inconsistências.
6. **Sem custos/emolumentos (N/A)** — usar `Quantidade × Preço` (ou Valor da Operação).
7. **Proventos derivam das transações** (Categoria=Provento). Sem tabela própria.
8. **DE PARA do usuário é a fonte de verdade**; alterou → recalcular tudo.
9. **Tema e idioma sem login**, persistidos, aplicados antes da 1ª pintura. Padrão **tema Claro** e **pt-BR**.
10. **Cadastro com verificação de e-mail por link.** Ao criar a conta, o usuário recebe um link; **o acesso ao sistema só é liberado após a confirmação**. Login antes disso é bloqueado, com opção de reenviar. Recuperação de senha por e-mail + telefone + pergunta de segurança.
11. **Todo gráfico/KPI: Título + explicação em letra menor** (§5).
12. Banco: `tb_*` / `col_*`, minúsculo com underline. **RLS obrigatória em todas as tabelas.**
13. Dados B3/usuário **nunca traduzidos**.
14. **Análise Avançada** (5 telas) especificada no Módulo 11.
15. **Sessão**: 30 min inatividade deslizante ou 7 dias com "Manter conectado"; **sessões antigas/sem versão atual descartadas** → novo login.
16. **Falha de consulta** → aviso + **Detalhes técnicos** (consulta, código, mensagem). Nunca expor senha/token/chave de serviço.
17. **Ajuda** acessível no login e dentro da plataforma (§4.4).
18. **`service_role` nunca no frontend nem no repositório** — apenas em secrets das Edge Functions.

## 4. Navegação
### 4.1 Árvore exata (20 telas-folha)
```
Análises Visuais
  ├ Visão Geral ├ Alocações ├ Liquidez ├ Ativos Agregados ├ Aportes & Lucro └ Outros KPIs
Análise Avançada
  ├ Preço Médio ├ Renda Fixa & Tesouro ├ Prazos ├ Renda & Proventos └ Risco & Concentração
Configurações
  ├ Dados e Upload → Arquivos & Snapshots · Transações · Pendências DE PARA
  ├ De Para → Classificação dos Ativos · Instituições & Corretoras · Tipos de Movimentação
  └ Preparação de Dados → Regras & Limpeza · Consolidação · Validação
```
Telas de autenticação (fora da árvore): **Entrar**, **Criar conta**, **Aguardando confirmação**, **E-mail confirmado / Link inválido**, **Recuperar senha**.
### 4.2 Shell
No topo, logo abaixo do nome/logo da aplicação (**InvestidorSolitario**), exibir a assinatura em letras pequenas e em itálico **`Luiz Augusto ( pretobdv )`**, com largura limitada a não ultrapassar a largura do nome da aplicação e usando as cores dos sub-menus. Grupos expansíveis com **destaque visual claro entre menu, sub-menu e sub-sub-menu** na barra lateral esquerda; item ativo; breadcrumb; badge de pendências. **Barra de filtros** fixa nas Análises Visuais e Análise Avançada (oculta em Configurações). Cabeçalho: título + **Ajuda** + tema + idioma. Rodapé lateral: usuário, Backup, Sair, Excluir conta (**na conta demo, ocultar Backup e Excluir conta**). Mobile ≤920px: sidebar off-canvas + scrim; breakpoints ~1200/920/560.
### 4.3 Proibido criar
Tela **Série Histórica**; rating de crédito externo; governança oficial B3; taxas de FII; APIs de mercado; criptoativos.
### 4.4 Acesso à Ajuda
Link **Ajuda** na tela de login (e nas telas de cadastro/confirmação) + botão **Ajuda** no cabeçalho. Abre em **overlay** (não cria item na árvore). Funciona sem login, no idioma e tema ativos. Conteúdo no Módulo 10.

## 5. Convenção de Apresentação
Todo gráfico/KPI = **Título** + **explicação em letra menor**. Nota de metodologia colapsável por aba. Projeções com selo **"estimativa"**.
Textos canônicos pt-BR: Patrimônio → "Total dos valores dos ativos em carteira."; Custo de Aquisição → "Soma de todas as compras."; Aporte Líquido → "Total comprado menos rendimentos recebidos."; Lucro sem rendimentos → "Carteira menos o total comprado."; Lucro com rendimentos → "Carteira mais rendimentos, menos o comprado."; Renda mensal projetada → "FIIs: último rendimento vezes quantidade; ações: média 12m."; Liquidez imediata → "Percentual resgatável em até D+2."; HHI → "Soma dos quadrados das participações; menor é melhor."

## 6. Precisão e Ordenação
**Engine trabalha em centavos inteiros**. Repositório converte `numeric` do Postgres (vem como **string**) → centavos. PM/PU 8 casas internas; exibição 2 (PU de CDB 8). Qtd: Ações/FIIs inteiras, **Tesouro 2 casas**, CDB conforme arquivo. Percentuais 2 casas (1 em chips). Tolerância **R$ 0,02**. Datas ISO. **Ordem de eventos: data → ticker alfabético → ordem do arquivo.**

## 7. Design System — Fintech Moderna (Slate + Esmeralda)
Claro (padrão): fundo principal (Canvas) `#F8FAFC`; sidebar `#F1F5F9`; cards `#FFFFFF`; bordas (1px) `#E2E8F0`; texto principal `#0F172A` / secundário `#475569`; destaque/positivo (`--c1` esmeralda) `#059669`; secundário Aportes/RF (`--c3`) `#2563EB`.
Escuro: fundo principal (Canvas) `#0B0F19`; sidebar `#111827`; cards `#151D2E`; bordas (1px) `#263147`; texto principal `#F8FAFC` / secundário `#94A3B8`; destaque/positivo (`--c1` esmeralda) `#10B981`; secundário Aportes/RF (`--c3`) `#38BDF8`.
Acentos: `--c1` esmeralda (`#059669` claro / `#10B981` escuro — ganho/Ações/primário), `--c2` dourado (Tesouro/alerta/**filtro ativo**), `--c3` azul/ciano (`#2563EB` claro / `#38BDF8` escuro — Aportes/RF/info), `--c4` violeta (FIIs), `--c5` coral (perda/destrutivo), `--c6` lima, `--c7` laranja, `--c8` teal. Contraste **AA**.
Tipografia: **Space Grotesk** (display), **Inter** (corpo), **IBM Plex Mono** (números). Marca exibida como **InvestidorSolitario**.
Componentes: botão, input/select, switch, slider, badge, chip, card título+explicação, KPI, tabela sticky/ordenável, tabs, modal, drawer, toast com Desfazer, dropzone, popover, gauge, empty-state, nota de metodologia, **overlay de Ajuda**, **bloco Detalhes técnicos**. **Quadros de KPIs e botões** devem possuir sombra elevada com efeito flutuante (adaptada aos temas Claro e Escuro).
Gráficos: donut com legenda, barras horizontais, colunas verticais, linhas multi-série — recebem dados **já filtrados**. `prefers-reduced-motion` respeitado.

## 8. Setup do repositório
```bash
npm create vite@latest InvestidorSolitario -- --template react-ts
cd InvestidorSolitario && npm i @supabase/supabase-js zustand recharts @tanstack/react-table react-hook-form zod react-i18next i18next xlsx
```
- `package.json`: `"name": "investidorsolitario"`.
- `index.html`: `<title>InvestidorSolitario</title>`.
- `vite.config.ts`: **`base: '/InvestidorSolitario/'`** (case-sensitive).
- Router: **HashRouter**.
- `.env.local` (não commitar): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
- `.gitignore`: `node_modules`, `dist`, `.env*`.
- Estrutura: `src/ui/`, `src/screens/`, `src/engine/`, `src/data/`, `src/i18n/`, `src/docs/`, `src/styles/`.
- **Prefixo de chaves locais: `investidorsolitario.`** (ex.: `investidorsolitario.tema`, `.idioma`, `.filtros`, `.sessao.versao`).
- `README.md` com nome, objetivo, stack e como rodar. Commit inicial + push em `main`.

## 9. Vibe coding no Antigravity
**Um módulo por prompt.** Anexar o `.md` e pedir implementação + aceite.
Prompt padrão: *"Implemente o Módulo NN deste documento no projeto InvestidorSolitario. Não crie telas fora da árvore especificada. Ao final, liste como validar cada critério de aceite."*
Validar localmente antes do próximo módulo. Pedir tipos TS, sem `any` em contratos de dados, e testes dos cálculos com os fixtures.

## 10. Não-Funcionais
Responsivo (mobile + PWA detalhados no Módulo 12, incluindo `manifest.webmanifest`, ícones e Service Worker); acessível (foco, teclado, Esc, `lang`); recálculo imediato com dezenas de milhares de transações; debounce; RLS + hashes; i18n sem hardcoded; moeda BRL. Empacotamento Android `.apk` especificado no Módulo 13.

## 11. Aceite do Módulo
1. `npm run dev` abre sem erro e **sem tela em branco**; título e marca mostram **InvestidorSolitario**. 2. Árvore = §4.1 (20 folhas), com Análise Avançada e sem Série Histórica. 3. Barra de filtros nas Análises Visuais e Avançada, oculta em Configurações. 4. **Ajuda** no login e no cabeçalho abrindo overlay. 5. Dois temas com contraste AA. 6. HashRouter + `base` corretos. 7. `.env.local` fora do Git; nenhuma chave de serviço no código. 8. Erro proposital → card + navegação + diagnóstico. 9. Mobile ok.