# Módulo 13 — Empacotamento Android (.APK)
**Base:** v4.2 · **Parte 13/13** · **Dependências:** Módulos 01, 03, 10 e 12 (PWA).
**Entrega:** especificação para empacotar o **InvestidorSolitario** em arquivo **`.apk`** instalável no Android de forma gratuita, mantendo a mesma base web, o mesmo Supabase Auth e o fluxo completo de confirmação de e-mail.

## 1. Comparativo dos Caminhos Gratuitos
| Caminho | Gera APK? | Esforço | Como funciona |
|---|---|---|---|
| **PWA** (Módulo 12) | Não (instala pelo navegador) | Baixo | `manifest.webmanifest` + Service Worker. "Adicionar à tela inicial" vira ícone e tela cheia. |
| **PWABuilder (TWA)** | **Sim** | **Baixo** | Cola a URL publicada do GitHub Pages em `pwabuilder.com` → gera projeto/APK assinado (Trusted Web Activity). |
| **Capacitor (Nativo)** | **Sim** | **Médio** | `npm i @capacitor/core @capacitor/android` → empacota `dist/` em WebView nativo → build APK no Android Studio. |

**Recomendação oficial:** iniciar sempre pelo **PWA** (Módulo 12) publicado no GitHub Pages e gerar o `.apk` via **PWABuilder (TWA)** para distribuição rápida e atualizações automáticas, ou adotar **Capacitor** caso precise de recursos nativos offline/sistema de arquivos dedicados.

## 2. Autenticação, Sessão e Segurança no APK
- **Base única de usuários:** o Supabase Auth continua centralizado — conta criada no navegador entra no APK e conta criada no APK entra no navegador.
- **Sessão por dispositivo:** cada aparelho mantém seu próprio ciclo de login (30 min de inatividade deslizante ou 7 dias com "Manter conectado", conforme Módulo 03 §6).
- **Segredos:** apenas `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` entram no build. **`service_role` nunca** é empacotado no APK nem versionado no Git.
- **RLS intacta:** todas as consultas do APK respeitam exatamente as mesmas políticas RLS do Postgres.

## 3. Tratamento do Link de Confirmação de E-mail
Como o cadastro exige confirmação por link (Regra de Ouro nº 10), o clique no e-mail no celular abre inicialmente o navegador padrão do Android. O comportamento por caminho deve seguir:

1. **No PWABuilder (TWA):**
   - Publicar `public/.well-known/assetlinks.json` no GitHub Pages vinculando o `package_name` do app e o fingerprint **SHA-256** do certificado de assinatura do APK.
   - Com o Digital Asset Links verificado, o Android reconhece a **mesma origem** (`https://luizaugsantos.github.io/InvestidorSolitario/`) e abre o link de confirmação (`?code=...`) **diretamente dentro do app instalado**, sem barra de URL do Chrome.
2. **No Capacitor:**
   - Configurar **Android App Links** (deep link com `intent-filter` `autoVerify="true"` no `AndroidManifest.xml` + `assetlinks.json` no domínio) para interceptar `https://luizaugsantos.github.io/InvestidorSolitario/` e encaminhar `?code=...` ao app via `@capacitor/app` (`appUrlOpen`), chamando `supabase.auth.exchangeCodeForSession(code)`.
   - Adicionar a URL de callback correspondente em **Supabase → Authentication → URL Configuration → Redirect URLs** caso utilize esquema customizado.
3. **Fallback simples (sempre funcional em ambos os caminhos):**
   - Mesmo se o usuário abrir o link em outro navegador/dispositivo, a confirmação ativa a conta no Supabase (`col_verificado_em`), e o usuário simplesmente retorna ao APK para fazer login normalmente.

## 4. Caminho A — Geração de APK via PWABuilder (TWA) — Recomendado
1. Garantir que o **Módulo 12 (PWA)** está publicado e validado em `https://luizaugsantos.github.io/InvestidorSolitario/`.
2. Acessar `https://www.pwabuilder.com/`, informar a URL do GitHub Pages e validar o score de Manifest + Service Worker.
3. Selecionar **Package for Stores → Android (TWA)** com:
   - **Package ID:** `io.github.luizaugsantos.investidorsolitario`
   - **App name:** `InvestidorSolitario`
   - **Display mode:** `standalone`
   - **Signing key:** gerar nova keystore (guardar `.keystore` e senhas **fora do Git**, em cofre seguro).
4. Baixar o pacote gerado: contém o `.apk` assinado, o `.aab` (para Play Store, se desejar) e o arquivo `assetlinks.json`.
5. Publicar `assetlinks.json` em `public/.well-known/assetlinks.json` no repositório (garantindo que o Vite copie a pasta `.well-known/` para `dist/`) e fazer deploy no GitHub Pages.
6. **Vantagem:** cada `git push` em `main` atualiza automaticamente o conteúdo exibido dentro do APK (sem precisar gerar novo APK a cada ajuste visual).

## 5. Caminho B — Geração de APK Nativo via Capacitor
1. Instalar dependências (sem alterar o código web):
   ```bash
   npm i @capacitor/core @capacitor/app
   npm i -D @capacitor/cli
   npm i @capacitor/android
   ```
2. Criar `capacitor.config.ts`:
   - `appId`: `'io.github.luizaugsantos.investidorsolitario'`
   - `appName`: `'InvestidorSolitario'`
   - `webDir`: `'dist'`
   - `server.androidScheme`: `'https'`
3. Ajustar build quando empacotar para Capacitor (`base: './'` ou variável de ambiente `VITE_BASE_PATH=./` no build mobile, mantendo `base: '/InvestidorSolitario/'` no GitHub Pages).
4. Gerar e sincronizar o projeto Android:
   ```bash
   npm run build
   npx cap add android
   npx cap sync android
   npx cap open android
   ```
5. No **Android Studio**: configurar ícone adaptativo, splash screen (Slate + Esmeralda), App Links no `AndroidManifest.xml` e gerar o APK assinado em **Build → Generate Signed Bundle / APK → APK**.
6. Adicionar `android/` ao `.gitignore` caso não deseje versionar artefatos binários ou versionar apenas configurações mínimas sem `.keystore`.

## 6. Distribuição e Custos
- **Distribuição direta do `.apk` (sideload / link direto / GitHub Releases):** **100% gratuito**. O usuário habilita "Instalar apps desconhecidos" no Android e instala o `.apk`.
- **Google Play Store (opcional):** exige conta Google Play Console (**taxa única de US$ 25**) e envio de pacote `.aab` assinado.

## 7. Aceite do Módulo
1. APK assinado instala e abre em aparelho Android físico ou emulador exibindo o **InvestidorSolitario** em tela cheia (sem barra de endereço no TWA verificado).
2. Login com conta existente (criada no desktop) e conta demo funciona normalmente no APK, carregando a mesma carteira e preferências do Supabase.
3. Cadastro pelo APK envia o e-mail de confirmação; após clicar no link (via TWA/App Link ou navegador), o acesso é liberado no APK.
4. Upload de arquivos `.xlsx` da B3 pelo seletor de arquivos do Android funciona corretamente.
5. Nenhuma chave `.keystore`, senha de assinatura ou `service_role` está presente no repositório Git ou no bundle do APK.
