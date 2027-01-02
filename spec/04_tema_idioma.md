# Módulo 04 — Tema e Multi-idioma
**Base:** v4.1 · **Parte 4/10** · **Dependências:** Módulos 01–03.
**Entrega:** tema e idioma funcionais **sem login**, persistidos, aplicados antes da 1ª pintura, com formatação por locale e catálogos completos (incluindo verificação de e-mail, Ajuda e Detalhes técnicos).

## 1. Invariantes
Seletores em **todas as telas, inclusive login/cadastro/confirmação**, sem autenticação. Tema padrão **Claro (`light`)** e idioma padrão **pt-BR fixo**. Aplicar antes da 1ª pintura (sem flash); troca instantânea sem perder filtros/aba/foco/scroll. Dados B3/usuário **nunca traduzidos**. Moeda **sempre BRL**. Nome do produto **InvestidorSolitario** não é traduzido.

## 2. Tema
**Claro / Escuro / Sistema** no cabeçalho (telas de auth: canto superior direito). Padrão = **Claro (`light`)**; no modo Sistema usa `prefers-color-scheme` com fallback claro; escolha explícita sobrepõe.
Persistência: `investidorsolitario.tema` no `localStorage` (independe de conta; sobrevive a logout); logado, também em `tb_preferencias.col_tema`.
Script inline no `index.html` aplicando `data-theme` **antes do bundle** + tokens CSS da paleta **Fintech Moderna (Slate + Esmeralda)** (Claro: canvas `#F8FAFC`, sidebar `#F1F5F9`, cards `#FFFFFF`, bordas `#E2E8F0`, texto `#0F172A`/`#475569`, destaque `#059669`, secundário `#2563EB`; Escuro: canvas `#0B0F19`, sidebar `#111827`, cards `#151D2E`, bordas `#263147`, texto `#F8FAFC`/`#94A3B8`, destaque `#10B981`, secundário `#38BDF8`). **AA** nos 2 temas; semânticas preservadas, incluindo **âmbar de filtro ativo**. `prefers-reduced-motion` respeitado. Ajuda e Detalhes técnicos seguem o tema.

## 3. Idioma (react-i18next)
**pt-BR (padrão), en, es**. Recursos em `src/i18n/{pt-BR,en-US,es-ES}.json`; chaves estáveis; **zero hardcoded**; `fallbackLng:'pt-BR'`; atualizar `document.documentElement.lang`.
Persistência: `investidorsolitario.idioma` + `tb_preferencias.col_idioma` quando logado.
**Traduzir:** toda a UI, títulos/abas, botões, erros, tooltips, vazios, **explicações em letra menor e notas de metodologia**, meses em gráficos, **textos da Ajuda**, **telas e mensagens de verificação de e-mail**, rótulos de **Detalhes técnicos**, aviso de sessão expirada.
**Não traduzir:** nome do produto, tickers, produtos, empresas, instituições, CNPJ/ISIN, nomes de arquivos, **valores de DE PARA**, pergunta de segurança do usuário, **conteúdo técnico do erro**.
Trocar idioma não recalcula nem altera filtros/aba/estado. Layout suporta expansão EN/ES sem truncar.

### 3.1 Formatação (Intl)
Números/%: pt-BR/es `1.234,56`; en `1,234.56`. Datas: pt-BR/es DD/MM/AAAA; en MM/DD/AAAA. Moeda **BRL**. Plurais via i18next (incluindo o contador de reenvio). Armazenamento inalterado (ISO/centavos).

### 3.2 Namespaces de chaves (completar nos 3 idiomas)
`app` (`name` = **InvestidorSolitario**) · `nav` (inclui **Análises Visuais**, **Análise Avançada** com suas 5 sub-abas e **Outros KPIs**) · `screens` · `kpi` (+`.explain`) · `cards` · `table` · `filters` · `buttons` (inclui **Ajuda**, **Reenviar link**) · **`auth`** (login, cadastro, **`auth.pending.*`**, **`auth.verify.*`**) · `recovery` · `modals` · `toasts` · `errors` (`loadFail`, `techDetails`, `query`, `code`, `message`, `sessionExpired`, **`emailNotConfirmed`**, **`linkExpired`**, **`sendRateLimit`**) · `upload` · `prefs` · `notes` · **`docs`**.
**Não criar chaves da tela removida (Série Histórica).**

### 3.3 Textos canônicos pt-BR (traduzir para en/es)
**Verificação de e-mail (novo):**
- Título: **"Confirme seu e-mail"** / Confirm your e-mail / Confirme su correo
- Corpo: **"Enviamos um link para o seu e-mail. Clique nele para liberar o acesso."** / We sent a link to your e-mail. Click it to unlock access. / Enviamos un enlace a su correo. Haga clic para habilitar el acceso.
- Validade: **"O link vale por 24 horas. Verifique também o spam."**
- Bloqueio no login: **"Confirme seu e-mail para entrar."**
- Sucesso: **"E-mail confirmado."**
- Falha: **"Link inválido ou expirado."**
- Botões: **Reenviar link** / Resend link / Reenviar enlace · **Voltar ao login** · **Trocar e-mail**
- Cooldown: **"Aguarde {n}s para reenviar."**
- Limite: **"Muitos envios. Tente mais tarde."**

**KPIs:** Patrimônio → "Total dos valores dos ativos em carteira." · Custo de Aquisição → "Soma de todas as compras." · Aporte Líquido → "Total comprado menos rendimentos recebidos." · Lucro sem rendimentos → "Carteira menos o total comprado." · Lucro com rendimentos → "Carteira mais rendimentos, menos o comprado." · Renda mensal projetada → "FIIs: último rendimento vezes quantidade; ações: média 12m." · Liquidez imediata → "Percentual resgatável em até D+2." · Valor imediato → "Soma dos ativos com resgate em até D+2." · Preso no vencimento → "CDBs sem liquidez diária." · Bloqueado → "Quantidade indisponível vezes preço." · HHI → "Soma dos quadrados das participações; menor é melhor." · Cobertura de despesas → "Renda projetada dividida pelas despesas mensais." · FGC → "Exposição em CDBs dentro do teto por emissor." · Capital com voto → "ON mais fração ON das units sobre o total de ações." · Duration → "Prazo médio de repricing em anos."

**Rótulos:** **Análises Visuais / Visual Analysis / Análisis Visuales** · **Outros KPIs / Other KPIs / Otros KPIs** · **Ajuda / Help / Ayuda** · **Detalhes técnicos / Technical details / Detalles técnicos** · **Não foi possível carregar os dados. / Could not load the data. / No fue posible cargar los datos.** · **Sua sessão expirou. Entre novamente. / Your session expired. Sign in again. / Su sesión expiró. Ingrese de nuevo.**
**Nomes de botões e gráficos em negrito na Ajuda = exatamente os rótulos da UI no idioma ativo.**

## 4. Aceite do Módulo
1. Troca no login/cadastro/confirmação, persiste após reload/logout, aplica antes da 1ª pintura sem flash. 2. Padrão pt-BR; EN/ES cobrem toda a UI, **verificação de e-mail**, **Ajuda** e **Detalhes técnicos**. 3. Nome do produto, dados B3/DE PARA/pergunta e conteúdo técnico permanecem originais. 4. Formatos por locale; moeda R$; contador de reenvio pluralizado. 5. Não perde filtros/aba/foco/scroll nem recalcula. 6. Sem hardcoded; chave ausente cai em pt-BR. 7. AA nos 2 temas; sem truncamento EN/ES.