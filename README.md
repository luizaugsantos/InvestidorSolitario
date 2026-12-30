# InvestidorSolitario

Aplicação web para importar extrações da B3, consolidar a carteira de investimentos e acompanhar o progresso por **Análises Visuais** e **Configurações**, com DE PARA personalizável, filtros globais persistentes, multi-idioma (`pt-BR` / `en-US`), temas claro/escuro e Ajuda integrada.

**URL pública (GitHub Pages):** https://luizaugsantos.github.io/InvestidorSolitario/

## Stack

- **Frontend:** React + Vite + TypeScript
- **Estilo:** CSS custom properties / tokens de Design System (Escuro e Claro com contraste AA)
- **Estado:** Zustand
- **Rotas:** React Router (`HashRouter`)
- **Dados / Auth:** Supabase (Postgres + Auth + Edge Functions)
- **Gráficos / Tabelas:** Recharts + TanStack Table
- **Formulários / Validação:** React Hook Form + Zod
- **Internacionalização:** react-i18next (`pt-BR` padrão e `en-US`)
- **Importação XLSX:** SheetJS (`xlsx`) no cliente

## Estrutura de pastas

```text
src/
  data/     # Navegação, stores persistentes (investidorsolitario.*) e cliente Supabase
  docs/     # Conteúdo da Central de Ajuda
  engine/   # Regras de precisão em centavos e ordenação canônica
  i18n/     # Dicionários pt-BR e en-US
  screens/  # 16 telas-folha + telas de autenticação
  styles/   # Tokens, estilos globais e Shell responsivo
  ui/       # Design System, AppShell, GlobalFilterBar, HelpOverlay e ErrorBoundary
```

## Como rodar localmente

1. Instale as dependências:
   ```bash
   npm install
   ```
2. Crie o arquivo `.env.local` na raiz (nunca commite este arquivo):
   ```env
   VITE_SUPABASE_URL=sua_url_supabase
   VITE_SUPABASE_ANON_KEY=sua_chave_anon_publica
   ```
3. Inicie o servidor de desenvolvimento:
   ```bash
   npm run dev
   ```
4. Build de produção e lint:
   ```bash
   npm run build
   npm run lint
   ```
