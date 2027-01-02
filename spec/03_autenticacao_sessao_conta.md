# Módulo 03 — Autenticação com Verificação por Link, Sessão, Recuperação e Conta
**Base:** v4.1 · **Parte 3/10** · **Dependências:** Módulos 01–02.
**Entrega:** cadastro **com confirmação de e-mail**, tela de aguardando confirmação, reenvio, login bloqueado até confirmar, tratamento do link de retorno, sessão 30 min/7 dias com descarte de sessões antigas, recuperação em 3 etapas, exclusão de conta e conta demo.

## 1. Invariantes
- **Cadastro exige verificação de e-mail por link.** Sem confirmar, **não há acesso ao sistema**.
- Login de conta não confirmada → **bloqueado**, com oferta de reenvio.
- Recuperação de senha por **e-mail + telefone + pergunta de segurança** (independente do link de cadastro).
- Senha gerenciada pelo Supabase Auth; **resposta hasheada**; nunca em texto puro.
- **Sessões antigas descartadas**. **Ajuda** acessível nas telas de autenticação. `service_role` **só** nas Edge Functions.

## 2. Configuração do Supabase (obrigatória)
### 2.1 Confirmação
**Authentication → Providers → Email**: habilitado e **Confirm email: ON**.
**Email OTP Expiration**: 86400 s (**24 h**) — validade do link.
### 2.2 URLs
**Authentication → URL Configuration**
- **Site URL:** `https://luizaugsantos.github.io/InvestidorSolitario/`
- **Redirect URLs (allow list):**
  - `http://localhost:5173/InvestidorSolitario/`
  - `http://localhost:5173/`
  - `https://luizaugsantos.github.io/InvestidorSolitario/`
Sem isso o link do e-mail falha ou aponta para lugar errado.
### 2.3 Template de e-mail
**Authentication → Email Templates → Confirm signup**: assunto e remetente com **InvestidorSolitario**; corpo curto com o link `{{ .ConfirmationURL }}` e aviso de validade de **24 h**. Traduzir para o idioma do cadastro se possível (opcional: template único em pt-BR).
### 2.4 Limite de envio (atenção prática)
O **SMTP padrão do Supabase tem limite baixo de e-mails por hora** e serve só para testes. Para uso real, configurar **SMTP próprio** em **Authentication → SMTP Settings** com um provedor gratuito (ex.: Resend ou Brevo). Sem isso, os testes de cadastro/reenvio vão falhar por limite, não por bug.

## 3. Criar conta — campos obrigatórios, nesta ordem
1. **E-mail** — validação em tempo real (um `@`, domínio com ponto, TLD ≥2 letras, sem espaços); detectar já cadastrado.
2. **Telefone** — máscara `(DD) NNNNN-NNNN`; 10 ou 11 dígitos; guardar só dígitos.
3. **Senha** — mín. 8 com letra e número.
4. **Confirmação de senha** — idêntica.
5. **Pergunta de segurança** — select com 5 padrão + "Personalizada…" (texto, mín. 5).
6. **Resposta** — mín. 3; hint "Guarde bem: é ela que recupera sua senha.".

**Perguntas padrão (pt/en/es):** primeiro animal de estimação / first pet / primera mascota · cidade em que nasceu / city born / ciudad nació · escola primária / primary school / escuela primaria · sobrenome de solteira da mãe / mother maiden name / apellido de soltera de la madre · modelo do primeiro carro / first car model / modelo del primer coche.

### 3.1 Fluxo técnico do cadastro
```ts
const resposta_hash = sha256(saltPorUsuario + normalizar(resposta)) // minúsculas, sem acentos/espaços
const { data, error } = await supabase.auth.signUp({
  email, password,
  options: {
    data: { nome, telefone, pergunta, resposta_hash },   // vira user_metadata → trigger cria o perfil
    emailRedirectTo: window.location.origin + import.meta.env.BASE_URL // SEM hash
  }
})
```
- **Sem sessão retornada** (esperado com Confirm email ON) → ir para a tela **Aguardando confirmação**.
- O perfil em `tb_usuarios` é criado pela **trigger** do Módulo 02 §5 (o cliente não tem sessão para inserir).
- Se `data.session` vier preenchida (projeto mal configurado), tratar como erro de configuração e avisar.
- E-mail já cadastrado e não confirmado → oferecer **Reenviar link**; já confirmado → oferecer **Entrar**.

### 3.2 Tela "Aguardando confirmação"
Mostrar: e-mail cadastrado (destacado), texto **"Enviamos um link para o seu e-mail. Clique nele para liberar o acesso."**, validade **24 h**, dica de verificar spam.
Ações: **Reenviar link** (cooldown de **60 s** com contador visível), **Trocar e-mail** (volta ao cadastro), **Voltar ao login**, **Ajuda**.
Reenvio: `supabase.auth.resend({ type:'signup', email, options:{ emailRedirectTo } })`. Cooldown persistido em `investidorsolitario.reenvio.<email>`; respeitar também o rate limit do Supabase e mostrar erro com **Detalhes técnicos** se estourar.

## 4. Entrar
`supabase.auth.signInWithPassword`. Abas **Entrar / Criar conta**; "Manter conectado".
- Erro `email_not_confirmed` → **bloquear acesso**, mensagem **"Confirme seu e-mail para entrar."** + botão **Reenviar link** (mesmo cooldown).
- Conta inexistente / senha incorreta → mensagens específicas.
- **Bloqueio de 5 min após 5 falhas** (contadores em `tb_usuarios`).
- Link **Ajuda** visível.

## 5. Tratamento do link de confirmação (PKCE + HashRouter)
O link do e-mail volta para a **raiz do app com `?code=...`** (por isso `emailRedirectTo` **não** leva hash). No boot, **antes de montar o router**:
1. Ler `window.location.search`.
2. Se houver `code` → `await supabase.auth.exchangeCodeForSession(code)` → **sessão criada** → limpar a query com `history.replaceState` → entrar no app com toast **"E-mail confirmado."** e gravar `col_verificado_em`.
3. Se houver `error`/`error_code` (ex.: `otp_expired`, `access_denied`) → tela **Link inválido ou expirado** com **Reenviar link** e **Voltar ao login**.
4. Sem `code` nem `error` → fluxo normal (sessão existente ou login).
**Nunca** deixar o `code` na URL após o processamento. Não processar o mesmo `code` duas vezes (guardar flag em `sessionStorage`).
**Mobile / APK (Módulos 12 e 13):** no PWA/TWA (mesma origem + `assetlinks.json`), o link abre diretamente o app instalado; no Capacitor, configurar **Android App Links** (deep link) para trazer o clique de volta ao app, mantendo o fallback simples (confirmar no navegador e retornar ao app para entrar).

## 6. Política de sessão
- Chaves locais com prefixo **`investidorsolitario.`**: `.sessao.versao`, `.ultimo_uso`, `.manter`, `.expira_absoluta`.
- **30 minutos de inatividade**, renovados a cada interação (throttle de 30 s).
- **"Manter conectado"** → validade absoluta de **7 dias**; sem ele, encerrar ao fechar o navegador.
- **Descarte de sessões antigas:** no boot, versão ausente/diferente ou prazo expirado → `signOut()`, limpar chaves legadas (inclusive as com prefixo antigo) e **exigir novo login** com **"Sua sessão expirou. Entre novamente."**.
- `onAuthStateChange` sincroniza o estado. Logout, redefinição de senha e exclusão de conta invalidam tudo.
- **Usuário não confirmado nunca recebe sessão de acesso** (exceto a criada pelo próprio link de confirmação, que é o ato de confirmar).

## 7. Recuperação de senha — 3 etapas (Edge Functions com `service_role`)
| Etapa | Função | Entrada → Saída |
|---|---|---|
| 1 Identificação | `forgot-identify` | email + telefone → pergunta **ou** erro genérico |
| 2 Pergunta | `forgot-verify` | email + resposta → token curto de reset **ou** "Resposta incorreta" |
| 3 Nova senha | `forgot-reset` | token + nova senha + confirmação → senha atualizada |

Erro da etapa 1 é **genérico**; a pergunta exibida é o **texto do usuário** (não traduzir); etapa 3 só libera após resposta correta; **não reutilizar as 3 últimas senhas**; ao salvar, **invalidar todas as sessões**. Rate limit por IP/e-mail.
Recuperação **não substitui** a confirmação de cadastro: conta não confirmada continua sem acesso.
Secrets: `supabase secrets set SUPABASE_SERVICE_ROLE_KEY=...` — nunca no frontend.

## 8. Conta demo
`demo@b3.app` / `demo123` · telefone `(11) 98888-7777` · pergunta: primeira mascota · resposta `thor`.
Criada por script/Edge Function com **`email_confirm: true`** (via `auth.admin.createUser`) para **não depender de e-mail**. Pré-carregada com posição do fixture + movimentações/proventos + 1 snapshot histórico. Botão de acesso rápido no login; dica da demo na etapa 1 da recuperação. **Na conta demo, os botões "Excluir conta" e "Backup" devem ficar ocultos.**

## 9. Exclusão de conta
Botão no rodapé lateral (oculto na conta demo) → modal com aviso exato: **"Todos os dados serão excluídos permanentemente: usuário, carteira, snapshots, transações, DE PARAs e preferências. Esta ação não pode ser desfeita."**
Confirmar → Edge Function `delete-account` (`service_role`) apaga dados e o registro em `auth.users` (cascade) → `signOut` → login com confirmação.

## 10. Erros
Falha de consulta/cadastro/reenvio/login → aviso claro + **Detalhes técnicos** (consulta, código, mensagem). Códigos típicos: `email_not_confirmed`, `otp_expired`, `over_email_send_rate_limit`, `user_already_exists`. Nunca expor senha/token/resposta.

## 11. Aceite do Módulo
1. Cadastro com os 6 campos **não entra no sistema**: cai em **Aguardando confirmação** e o perfil é criado pela trigger. 2. **Login antes de confirmar é bloqueado** com oferta de reenvio. 3. **Clicar no link do e-mail libera o acesso** (sessão criada, `col_verificado_em` gravado, `?code=` removido da URL). 4. Link expirado/inválido → tela de erro com **Reenviar link**. 5. **Reenviar** respeita cooldown de 60 s e mostra erro do limite de envio com Detalhes técnicos. 6. Entradas inválidas bloqueadas com mensagens específicas; 5 senhas erradas → bloqueio 5 min. 7. **Sessão 30 min renovável / 7 dias com Manter conectado; sessão antiga descartada exige novo login**. 8. Recuperação em 3 etapas ok; reuso das 3 últimas bloqueado; sessões invalidadas. 9. Excluir conta remove tudo, inclusive em `auth.users`. 10. Demo entra com 1 clique **sem precisar de e-mail**. 11. `service_role` ausente do bundle e do Git. 12. **Ajuda** abre nas telas de login, cadastro e confirmação.