# Módulo 12 — Responsividade Mobile & PWA
**Base:** v4.2 · **Parte 12/13** · **Dependências:** Módulos 01–11.
**Entrega:** experiência totalmente responsiva para celulares e tablets + empacotamento **PWA (Progressive Web App)** gratuito e instalável via navegador ("Adicionar à tela inicial"), sem alterar regras de negócio, paleta de cores ou autenticação.

## 1. Objetivo e Invariantes
- Permitir uso confortável de todas as **20 telas-folha** (Análises Visuais, Análise Avançada e Configurações) em telas pequenas de celular, mantendo exatamente a paleta **Fintech Moderna (Slate + Esmeralda)** e os temas Claro (padrão) e Escuro.
- **Autenticação unificada:** o Supabase Auth é central — conta criada no navegador desktop entra no celular/PWA e vice-versa. A sessão é independente por dispositivo, respeitando a política de 30 min / 7 dias (Módulo 03).
- **Custo zero:** instalação direta pelo navegador (Chrome/Android, Safari/iOS, Edge) sem necessidade de loja.
- **Impacto estrutural zero:** nenhuma tabela de banco, regra do motor ou filtro global é alterada.

## 2. Breakpoints e Adaptação de Layout Mobile
| Faixa | Largura | Comportamento obrigatório |
|---|---|---|
| Desktop | `> 1200px` | Sidebar fixa (`284px`), grids KPI em 4 colunas, gráficos lado a lado em 2 colunas. |
| Tablet | `921px – 1200px` | Grids KPI em 2 colunas, gráficos empilham quando necessário, header compacto. |
| Mobile | `≤ 920px` | Sidebar **off-canvas** deslizante + scrim escuro; botão hambúrguer no cabeçalho; fecha por X, scrim, Esc ou troca de rota. |
| Celular estreito | `≤ 560px` | Grids KPI em **1 ou 2 colunas** sem corte horizontal; padding reduzido (`12px–14px`); textos secundários e botões de ação compactos; alvos de toque **≥ 44×44 px**. |

### 2.1 Componentes no Mobile
- **Cabeçalho (`app-header`):** mantém botão de menu, título da tela (com `text-overflow: ellipsis`), botão Ajuda (ícone no celular) e seletores de Tema/Idioma acessíveis sem quebra de linha desordenada.
- **Barra de filtros globais (`GlobalFilterBar`):** no mobile (`≤ 768px`), exibe um resumo compacto colapsável (**"Filtros (N ativos)"**) que expande os controles sob demanda, evitando ocupar metade da tela do celular.
- **Tabelas (`data-table`):** envolvidas em container com `overflow-x: auto` e `-webkit-overflow-scrolling: touch`, cabeçalho sticky, indicadores visuais de rolagem e coluna de ações acessível sem sobreposição.
- **Gráficos (Recharts) e Heatmaps:** `ResponsiveContainer` com altura adaptada à largura da tela; legendas compactas; heatmap de proventos com rolagem horizontal suave e coluna de ativo fixa à esquerda.
- **Modais, Drawers e Overlays (Ajuda, Edição, AssetDrawer):** ocupam até `100vw` / `92vh` no celular com rolagem interna suave e respeito a `env(safe-area-inset-*)` (notch e barra de gestos).
- **Upload de arquivos XLSX:** seletor nativo do celular (`<input type="file" accept=".xlsx">`) funcionando normalmente para importar planilhas da B3 baixadas no aparelho.

## 3. Configuração PWA (Instalável em Tela Cheia)
### 3.1 Web App Manifest (`public/manifest.webmanifest`)
- `name`: `"InvestidorSolitario"`
- `short_name`: `"InvestidorSolitario"`
- `description`: `"Consolidação e análise avançada de carteira B3"`
- `start_url`: `"/InvestidorSolitario/"`
- `scope`: `"/InvestidorSolitario/"`
- `display`: `"standalone"` (abre em tela cheia sem barra de endereço do navegador)
- `orientation`: `"portrait-primary"` (permitindo rotação para gráficos/tabelas)
- `background_color`: `"#F8FAFC"` (Canvas Claro)
- `theme_color`: `"#059669"` (Esmeralda Claro)
- **Ícones obrigatórios em `public/icons/`:** `icon-192.png` (`192×192`), `icon-512.png` (`512×512`) e `icon-maskable-512.png` (`purpose: "maskable"`), seguindo a identidade **IS** (Slate + Esmeralda).

### 3.2 Meta tags em `index.html`
- `<link rel="manifest" href="/InvestidorSolitario/manifest.webmanifest" />`
- `<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />`
- `<meta name="theme-color" content="#059669" media="(prefers-color-scheme: light)" />`
- `<meta name="theme-color" content="#0B0F19" media="(prefers-color-scheme: dark)" />`
- `<meta name="apple-mobile-web-app-capable" content="yes" />` e `<link rel="apple-touch-icon" href="/InvestidorSolitario/icons/icon-192.png" />`

### 3.3 Service Worker (Escopo Seguro)
- Registrar Service Worker minimalista (ou via `vite-plugin-pwa`) apenas para **cache do shell estático** (HTML, CSS, JS, ícones e JSON de Ajuda), habilitando instalação nativa pelo navegador.
- **Regra de segurança:** **nunca** fazer cache de respostas da API do Supabase (`/rest/v1/`, `/auth/v1/`, `/functions/v1/`) no Service Worker, garantindo que dados financeiros e tokens nunca fiquem retidos indevidamente offline.
- Quando offline, exibir aviso amigável sem tela em branco.

## 4. Link de Confirmação de E-mail no PWA
- Por operar na **mesma origem** (`https://luizaugsantos.github.io/InvestidorSolitario/`), no Android/Chrome com PWA instalado o link de confirmação de e-mail (`?code=...`) abre diretamente no próprio PWA instalado e conclui o fluxo PKCE do Módulo 03 §5.
- Caso o navegador abra fora do PWA (ex.: iOS Safari ou cliente de e-mail embutido), o usuário confirma normalmente no navegador e retorna ao app instalado para entrar.

## 5. Aceite do Módulo
1. Em viewport mobile (`360×800` e `390×844`), todas as 20 telas-folha e telas de login renderizam sem overflow horizontal da página e sem texto cortado.
2. Sidebar abre/fecha em modo off-canvas com scrim; barra de filtros colapsa/expande corretamente no celular.
3. Alvos de toque (botões, links de menu, inputs) têm área confortável (`≥ 44px` de altura/toque no mobile).
4. `manifest.webmanifest`, ícones (`192`/`512`/`maskable`) e Service Worker passam na auditoria de instalabilidade PWA do Chrome DevTools.
5. Opção **"Adicionar à tela inicial" / "Instalar app"** funciona no celular e abre o **InvestidorSolitario** em modo `standalone` (tela cheia).
6. Nenhuma chamada autenticada do Supabase é cacheada pelo Service Worker.
