# Módulo 10 — Documentação (Ajuda), Deploy no GitHub Pages e Aceite Final
**Base:** v4.1 · **Parte 10/10** · **Dependências:** Módulos 01–09.
**Entrega:** Ajuda com o conteúdo abaixo (incluindo a confirmação de e-mail), pipeline de deploy e verificação final integrada.

## 1. Regras da documentação
**Linguagem simples**, nível ensino médio. **Frases curtas. Poucas palavras.** **Negrito** nos trechos importantes e em **nomes de botões e gráficos** (rótulos exatos da UI no idioma ativo).
Acesso: link **Ajuda** no **login/cadastro/confirmação** + botão **Ajuda** no **cabeçalho**. Overlay com **sumário**, **busca**, fechar por X/scrim/Esc. Funciona **sem login**, no idioma e tema ativos. Traduzir para **en/es**. Não traduzir o nome do produto, tickers, produtos, instituições nem valores de DE PARA.
Conteúdo em `src/docs/*.json` carregado no bundle — não depende de rede.

## 2. Conteúdo (pt-BR) — usar este texto

### O que é
O **InvestidorSolitario** mostra **sua carteira da B3** em gráficos e números. Você carrega os arquivos da B3 e acompanha tudo.

### Começar
1. Toque em **Criar conta**.
2. Preencha **E-mail**, **Telefone**, **Senha**, **Confirmar senha**, **Pergunta** e **Resposta**.
3. Abra seu e-mail e **clique no link** que enviamos.
4. Pronto: o acesso é **liberado**.
**Sem clicar no link, você não entra.** O link vale por **24 horas**. Olhe também o **spam**.
Não chegou? Use **Reenviar link** (espere **60 segundos** entre tentativas).
Para testar rápido, use **Entrar com conta demo** — ela já está confirmada.

### Entrar e sair
- **Entrar**: e-mail e senha.
- Se aparecer **Confirme seu e-mail para entrar**, clique no link recebido ou use **Reenviar link**.
- Marque **Manter conectado** para ficar logado por **7 dias**.
- Sem marcar, a sessão cai após **30 minutos parado**.
- Se aparecer **Sua sessão expirou**, entre de novo. É normal.
- **Sair** encerra na hora.

### Esqueci a senha
1. Toque em **Esqueci a senha**.
2. Digite o **E-mail** e o **Telefone** do cadastro.
3. Responda a **pergunta de segurança**.
4. Crie a **nova senha** e confirme.

### Tema e idioma
No alto da tela: **Tema** (**Claro**, **Escuro**, **Sistema**) e **Idioma** (**PT-BR**, **EN**, **ES**). Funciona **antes de entrar**.

### Carregar arquivos
Vá em **Configurações › Dados e Upload › Arquivos & Snapshots**. Toque em **Selecionar arquivos** e depois em **Importar**.
- **Posição**: o arquivo novo **substitui tudo**. Se já houver dados, eles são **apagados** e o arquivo entra inteiro.
- **Movimentações**: o arquivo novo **se junta** ao que existe. Linha com a mesma chave é **atualizada**; linha nova é **adicionada**.
- A chave é **Entrada/Saída + Data + Movimentação + Produto + Instituição**.
- Pode escolher **vários arquivos** de movimentação de uma vez.
- Antes de importar, a tela mostra o que vai acontecer: **Substituir**, **novos** e **a atualizar**.
Cada carga de posição cria um **Snapshot** (foto da carteira naquele dia).

### Filtros
A **barra de filtros** fica no topo das telas de análise. Escolha **Ano**, **Mês**, **Corretora**, **Ticker**, **Classe**, **Setor** ou **Categoria**.
- Filtro ligado aparece em **amarelo**.
- **Todos os números e gráficos mudam** junto.
- **Limpar todos** volta ao total.
- Os filtros **continuam** quando você troca de tela.

### Análises Visuais
- **Visão Geral**: números principais, o gráfico **Evolução patrimonial**, o **Distribuição por classe**, **Favoritos**, **Alertas** e **Maiores posições**.
- **Alocações**: quanto você tem por classe, setor, tipo, corretora e indexador. Em **Alvos e desvio** você define a **meta** e vê o quanto falta.
- **Liquidez**: o que dá para resgatar rápido e o que fica **preso no vencimento**. Marque **Liquidez diária** nos CDBs que têm.
- **Ativos Agregados**: sua lista de ativos, com **PM**, preço, valor e peso. Clique numa linha para ver os **detalhes**.
- **Aportes & Lucro**: quanto você **comprou**, quanto **recebeu** e quanto **lucrou**.
- **Outros KPIs**: só números, sem gráficos. Mude as **Premissas** no topo para simular.

### Análise Avançada
- **Preço Médio**: rentabilidade latente por ativo, custo, realizado e não realizado.
- **Renda Fixa & Tesouro**: marcação MTM/CURVA/FECHAMENTO, `%DI` editável, carry, alíquota implícita e CAGR do Tesouro.
- **Prazos**: duration, vencimentos por ano, faixas, fluxo projetado e alertas de **gaps**.
- **Renda & Proventos**: DY, YoC, calendário de 12 meses e simulação de reinvestimento.
- **Risco & Concentração**: HHI, concentração por emissor, gauges **FGC**, custódia por classe e governança ON/PN/UNIT.

### Configurações
- **Transações**: veja, crie, edite e apague lançamentos.
- **Pendências DE PARA**: itens que o app não reconheceu. Toque em **Classificar agora**.
- **De Para**: seus apelidos e regras. **Ativos** (Ticker, Produto, Empresa), **Instituições** e **Tipos de Movimentação**. Ao **Importar**, o que já existe é **atualizado**; o que é novo é **adicionado**.
- **Preparação de Dados**: como os arquivos foram lidos, o que foi somado e o que precisa de revisão.

### Limpar e excluir
Em **Arquivos & Snapshots**: **Limpar carteira**, **Limpar transações** ou **Limpar tudo**. Sempre pede confirmação e dá para **Desfazer**.
**Excluir conta** apaga **tudo, para sempre**. Não tem volta.

### Backup
**Backup** salva um arquivo com seus dados. **Importar backup** devolve esses dados.

### Quando dá erro
Aparece **Não foi possível carregar os dados.**
Abra **Detalhes técnicos** para ver **qual consulta falhou**, o **código** e a **mensagem**. Use **Copiar detalhes** para pedir ajuda e **Tentar novamente** para repetir.

### Dúvidas rápidas
- **Não recebi o e-mail.** Olhe o **spam**. Espere **60 segundos** e use **Reenviar link**.
- **O link não funciona.** Ele vale **24 horas**. Peça outro em **Reenviar link**.
- **Sumiu um ativo?** A posição nova **substitui** a antiga.
- **Duplicou lançamento?** Não duplica: a mesma chave é **atualizada**.
- **Por que o PM não muda com o ano?** O **PM** usa **todo o histórico**, para ficar correto.
- **Ficou fora do ar?** O plano gratuito do banco **pausa após alguns dias sem uso**. Reative no painel.
- **Cripto?** Não faz parte do app.

## 3. Deploy no GitHub Pages
### 3.1 Projeto
`vite.config.ts` com `base: '/InvestidorSolitario/'`; **HashRouter**; build `npm run build` → `dist/`.
### 3.2 Secrets no GitHub
`VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`. **Nunca** `service_role`.
### 3.3 Supabase — URLs de retorno (obrigatório para o link de e-mail funcionar em produção)
**Authentication → URL Configuration**
- **Site URL:** `https://luizaugsantos.github.io/InvestidorSolitario/`
- **Redirect URLs:** `http://localhost:5173/`, `http://localhost:5173/InvestidorSolitario/`, `https://luizaugsantos.github.io/InvestidorSolitario/`
**Confirm email: ON** · **Email OTP Expiration: 86400** · template **Confirm signup** com o nome **InvestidorSolitario**.
**SMTP:** configurar provedor próprio para uso real (o padrão tem limite baixo de envio).
### 3.4 Workflow `.github/workflows/deploy.yml`
```yaml
name: Deploy
on:
  push: { branches: [main] }
permissions: { contents: read, pages: write, id-token: write }
concurrency: { group: pages, cancel-in-progress: true }
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm }
      - run: npm ci
      - run: npm run build
        env:
          VITE_SUPABASE_URL: ${{ secrets.VITE_SUPABASE_URL }}
          VITE_SUPABASE_ANON_KEY: ${{ secrets.VITE_SUPABASE_ANON_KEY }}
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with: { path: dist }
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment: { name: github-pages, url: ${{ steps.d.outputs.page_url }} }
    steps:
      - id: d
        uses: actions/deploy-pages@v4
```
### 3.5 Ativar e conferir
**Settings → Pages → Source: GitHub Actions**. URL: `https://luizaugsantos.github.io/InvestidorSolitario/`.
Testar no celular; conferir no DevTools que **nenhuma chave de serviço** aparece no bundle; **fazer um cadastro real em produção e clicar no link do e-mail**.
### 3.6 Distribuição Mobile (PWA e APK)
- **PWA instalável** (manifest, ícones e Service Worker): seguir **Módulo 12** (`12_responsividade_mobile_pwa.md`).
- **Build do `.apk` Android** (PWABuilder/TWA ou Capacitor + `assetlinks.json`): seguir **Módulo 13** (`13_empacotamento_android_apk.md`). Distribuição direta do APK é gratuita; Play Store custa taxa única de US$ 25.

## 4. Aceite do Módulo
1. **Ajuda** abre pelo login/cadastro/confirmação e pelo cabeçalho, sem login, com o texto do §2 (negrito nos botões/gráficos) e o nome **InvestidorSolitario**. 2. Sumário e busca funcionam; fecha por X/scrim/Esc sem perder estado. 3. Nos 3 idiomas e 2 temas. 4. Push em `main` publica no Pages. 5. **Cadastro → e-mail → link → acesso** funciona **no site publicado**, não só local. 6. Bundle sem `service_role`.

## 5. Aceite Final Integrado
1. Árvore com **Análises Visuais** (6 sub-abas), **Análise Avançada** (5 sub-abas) e **Configurações** (3 grupos, sem Série Histórica). 2. Marca e título mostram **InvestidorSolitario** em toda a UI, e-mails e backup. 3. **Cadastro NÃO entra no sistema**: cai em Aguardando confirmação; perfil criado por trigger. 4. **Login antes de confirmar é bloqueado** com oferta de reenvio. 5. **Clicar no link libera o acesso**; `?code=` removido da URL; `col_verificado_em` gravado. 6. Link expirado/inválido → tela de erro com Reenviar; cooldown de 60 s respeitado. 7. Recuperação em 3 etapas ok; reuso das 3 últimas bloqueado. 8. **Sessão 30 min renovável / 7 dias com Manter conectado; sessão antiga descartada exige novo login**. 9. Tema/idioma no login, persistem, sem flash; pt-BR padrão; dados originais; R$. 10. **Posição vazia → insert; com dados → truncate + recarga** via RPC atômica. 11. Fixture movimentação → 8 eventos corretos; **reimportar → 0 novos, 8 atualizados**; alterar 1 Valor → só ela atualiza. 12. **DE PARA Ativos**: mesmo Ticker+Produto+Empresa → atualiza; Empresa diferente → insere. 13. Multi-arquivo com diagnóstico e importação única. 14. Layout divergente → bloqueio listando cabeçalhos. 15. Totais: 17.791,78 / 24.838,32 / 1.861,23 / 27.596,37 / **PT 72.087,70**. 16. Filtros restringem **tudo**, inclusive Outros KPIs; persistem reload/relogin. 17. Alvos/banda/premissas/%DI ao vivo; toggle liquidez sobrevive à carga; toggle Tesouro líquido afeta tudo. 18. DE PARA alterado reflete imediatamente; Restaurar padrão substitui; Aplicar sugestões zera a fila. 19. Identidade do lucro ✓; Renda 12m igual nas duas telas. 20. Limpezas com confirmação+Desfazer preservam DE PARA/preferências; excluir conta apaga tudo. 21. **Erro mostra Detalhes técnicos** (consulta, código, mensagem) + Tentar novamente + Copiar detalhes, sem dados sensíveis. 22. **RLS**: usuário A não acessa dados do B. 23. Evolução ≥2 snapshots → 3 séries + Dietz; drawer, drag, visões salvas, lote com undo, backup ok. 24. **Ajuda** acessível no login e na plataforma; app publicado funcionando no desktop e no mobile; sem tela em branco; AA nos 2 temas.