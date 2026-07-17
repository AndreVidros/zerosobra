# Zero Sobra

Micro SaaS PWA mobile-first que otimiza o corte de chapas de vidro para
vidraçarias pequenas: o usuário informa a chapa e a lista de peças, o app
gera o plano de corte visual com máximo aproveitamento e lista de sobras.

## Stack

- Next.js 15 (App Router) + TypeScript estrito
- Supabase (auth + Postgres) — a partir da Fase 3
- Tailwind CSS + shadcn/ui — a partir da Fase 2
- PWA (manifest + service worker) — a partir da Fase 2
- Vitest — testes
- Mercado Pago — apenas na Fase 3

Nenhuma dependência além dessa lista deve ser adicionada sem justificativa
registrada aqui.

## Arquitetura

- `src/lib/optimizer/` — motor de otimização de corte. Pacote **puro**:
  sem import de React, Next.js, Supabase ou qualquer coisa de UI/banco.
  Roda igual em Node (testes, script de validação) e no browser (client-side
  no fluxo do produto, Fase 2). Import via alias `@/lib/optimizer`.
  - `types.ts` — contratos de entrada/saída (`Sheet`, `Piece`,
    `OptimizerConfig`, `CutPlan`, `Placement`, `Cut`, `Offcut`).
  - `internal.ts` — implementação interna (não exportada pelo barrel):
    achatamento/ordenação FFD das peças, árvore guilhotina de retângulos
    livres (`pack`), classificação de sobras.
  - `index.ts` — API pública: reexporta `types.ts` e as funções
    `optimize(sheet, pieces, config): CutPlan` (uma chapa; orquestra
    `internal.ts` e aplica o offset do `trimMargin`) e
    `optimizeMultiSheet(sheet, pieces, config): MultiSheetPlan` (chama
    `optimize()` repetidamente sobre `unplacedPieces` até tudo caber, usar
    quantas chapas do mesmo tipo forem necessárias, ou identificar peças
    que não cabem em nenhuma).
  - `test-helpers.ts` — utilitários só de teste: checagem cega (sem usar
    nada do algoritmo de produção) de sobreposição, limites da chapa e
    separabilidade guilhotina recursiva, usados para validar o invariante
    "todo corte atravessa a sub-região inteira" a partir só das peças
    posicionadas.
  - `validation/` — harness para comparar o aproveitamento do Zero Sobra
    contra ordens reais da vidraçaria (`npm run validate`). Casos ficam em
    `validation/cases/*.json` (fora do escopo do código, fornecidos pelo
    usuário).
- `src/app/` — rotas Next.js (App Router).
  - `layout.tsx` — fontes, manifest/theme-color, registro do service worker.
  - `page.tsx` — `redirect("/chapa")`; o app é a ferramenta, sem landing page.
  - `(fluxo)/` — route group com as 4 telas do fluxo (não aparece na URL):
    `layout.tsx` (envolve com `AuthProvider` + `DraftProvider` +
    `SessionIndicator` + `StepProgress`), `chapa/`, `pecas/`, `resultado/`,
    `compartilhar/`.
  - `login/page.tsx` — formulário de magic link (client component).
  - `auth/confirm/route.ts` — troca o magic link por sessão.
  - `assinar/page.tsx` + `assinar-client.tsx` — paywall (checa sessão
    server-side, redireciona pro `/login` se anônimo; a UI interativa é
    um client component separado).
  - `historico/page.tsx` + `historico/[id]/page.tsx` — lista e detalhe dos
    planos salvos (Server Components, RLS garante isolamento por usuário).
  - `api/mercadopago/webhook/route.ts` — recebe confirmação de pagamento.
  - `actions/` — Server Actions: `auth.ts` (signOut), `usage.ts`
    (consumeQuota), `checkout.ts` (cria Preference/PreApproval),
    `cut-plans.ts` (salva no histórico).
- `src/lib/draft/` — estado do rascunho da sessão atual (chapa/peças/config
  em edição), independente de login. `draft-context.tsx` expõe
  `DraftProvider`/`useDraft()` via `useReducer` sincronizado com
  `localStorage` (chave `zero-sobra:draft`); `draft-types.ts` define o
  formato do rascunho.
- `src/lib/auth/auth-context.tsx` — `AuthProvider`/`useAuth()`: repassa o
  e-mail da sessão (resolvido server-side no layout do fluxo) pros client
  components do fluxo, sem fetch/flicker extra.
- `src/lib/usage/anonymous-usage.ts` — contador de free tier em
  `localStorage` pra quem ainda não logou (`zero-sobra:usage`).
- `src/lib/supabase/` — `client.ts` (browser), `server.ts` (Server
  Components/Actions/Route Handlers, RLS ativo), `admin.ts` (service role,
  ignora RLS — só usado no webhook), `middleware.ts` (helper chamado por
  `src/middleware.ts`, revalida sessão a cada request).
- `src/lib/mercadopago/` — `client.ts` (`MercadoPagoConfig`),
  `webhook-signature.ts` (validação HMAC manual — o SDK não traz isso
  pronto).
- `supabase/migrations/0001_auth_billing.sql` (tabelas + RLS) e
  `0002_auth_billing_functions.sql` (funções, incluindo
  `check_and_consume_quota()` — ver decisões abaixo). Roda manualmente no
  SQL Editor do painel Supabase, em dois arquivos separados de propósito:
  o editor do painel tem uma proteção automática que tenta detectar
  tabelas sem RLS e, numa versão anterior (schema + funções no mesmo
  arquivo), confundiu o nome de uma variável `plpgsql` (`v_has_sub`) com
  o nome de uma tabela e injetou um `ALTER TABLE` no meio de um corpo de
  função `$$...$$`, corrompendo o script. Sem `create table` no arquivo
  de funções, o bug não aparece. Não crio/aplico migrations no banco do
  usuário automaticamente.
- `src/components/` — `cut-plan-svg.tsx` (desenho do plano, reusado em
  `/resultado`, `/compartilhar` e `/historico/[id]`), `sheet-preset-grid.tsx`,
  `piece-row-form.tsx`, `step-progress.tsx`, `register-sw.tsx`,
  `session-indicator.tsx`, e `ui/` (gerados pelo shadcn).
- `public/manifest.json` + `public/sw.js` + `public/icons/` — PWA (ver
  decisão abaixo).

## Decisões técnicas

- **`lib/optimizer` mora em `src/lib/optimizer`, não em `/lib` na raiz.**
  O projeto foi criado com `--src-dir`, então o alias `@/*` aponta para
  `./src/*`. Para manter `@/lib/optimizer` funcionando e não ter dois
  diretórios-raiz de código-fonte (`/lib` e `/src`), o pacote do otimizador
  vive dentro de `src/`. Continua isolado de UI/banco — a localização no
  disco não muda o contrato de pureza do pacote.
- **Next.js fixado em 15.5.20.** `create-next-app@latest` instala a versão
  mais recente disponível (16.x); o briefing exige Next 15 explicitamente
  ("obrigatória — não substituir"), então a versão foi fixada manualmente.
- **Vitest sem ambiente jsdom na Fase 1.** O otimizador é lógica pura, os
  testes rodam em `environment: "node"`. jsdom/testing-library só entram
  quando houver componentes React para testar (Fase 2).
- **`tsx` como dependência de dev** para rodar `validation/run.ts`
  diretamente em TypeScript via `npm run validate`, sem etapa de build.
- **`utilizationPct` é calculado sobre a área TOTAL da chapa** (`sheet.width
  × sheet.height`), não só a área útil pós-refilo. Decisão confirmada com o
  usuário: é assim que um vidraceiro pensa o aproveitamento na prática, e
  permite comparar direto com o `realUtilizationPct` do dataset real.
- **`waste` inclui a área do `trimMargin`**, além das sobras menores que
  `minOffcutSize` e da perda de `kerf`. Decisão confirmada com o usuário.
  Garante o invariante testável: soma das áreas das peças posicionadas +
  `waste` + soma dos `offcuts` = área total da chapa (mod arredondamento).
- **Algoritmo**: First Fit Decreasing sobre árvore guilhotina de retângulos
  livres. Peças ordenadas por área decrescente (empate: maior dimensão
  decrescente, depois ordem de entrada). Busca "first fit" nos retângulos
  livres na ordem em que aparecem na lista; ao encaixar uma peça, o
  retângulo é dividido em até 2 novos (corte horizontal de largura total
  primeiro, depois corte vertical só na altura da peça), que substituem o
  retângulo consumido na mesma posição da lista — prioriza preencher a
  região atual antes de abrir uma frente nova. Sem cortes explícitos para
  o refilo das bordas (assumido como operação separada).
- **Validação com dataset real adiada a pedido do usuário (2026-07-13).**
  O critério de aceite original da Fase 1 incluía rodar `npm run validate`
  contra ~20 ordens reais antes de avançar; o usuário optou por seguir
  direto pra Fase 2 sem esse dataset por ora. Fica pendente, não descartado.
- **shadcn/ui inicializado com preset "Nova"** (`npx shadcn@latest init`),
  que já traz `radix-ui`, `lucide-react`, `class-variance-authority`,
  `clsx`, `tailwind-merge` e `tw-animate-css` como dependências diretas —
  vêm junto do shadcn/ui (já aprovado no stack), não são adições extras.
- **PWA com service worker manual (`public/sw.js`), sem `next-pwa`.**
  Decisão técnica: `next-pwa` tem histórico de atrito com Next.js App
  Router em versões recentes, e o requisito ("funciona offline após
  primeiro load") é simples o bastante pra um SW vanilla de ~60 linhas —
  cache-first pra assets estáticos, network-first com fallback pro cache
  pra navegação. Registrado só em produção (`register-sw.tsx` checa
  `NODE_ENV`), já que o cache do SW atrapalha o hot-reload em `npm run dev`.
  **Cuidado**: nunca cachear uma `Response` com `redirected: true` sob a
  chave da URL original (ex: `"/"` → `redirect("/chapa")`) — isso faz essa
  URL devolver a página errada quando servida offline do cache. Ver o
  guard `!response.redirected` em `networkFirst()`.
- **Paleta visual própria** (grafite `#1c2128` + petróleo `#0b5566`/`#137a8f`
  + acento âmbar `#e8a33d`), tema claro como padrão — não o "zinc" default
  do shadcn. Decisão deliberada: tela escura sob luz forte de loja/oficina
  perde contraste com reflexo; fundo claro com texto bem escuro lê melhor
  nessas condições. Definida em `src/app/globals.css`.
  **Cuidado com `--font-sans`**: o `shadcn init` reescreve `globals.css` e
  troca `--font-sans: var(--font-geist-sans)` (correto, aponta pra fonte
  do `next/font` registrada em `layout.tsx`) por `--font-sans: var(--font-sans)`
  (circular/quebrado — cai no fallback serif do browser). Sempre conferir
  esse mapeamento depois de rodar `shadcn add`/`init`.
- **Redesign de 2026-07-14** (pedido do usuário, guiado pela skill
  `frontend-design`): tipografia trocou de Geist (padrão do scaffold)
  pra três papéis deliberados — **Space Grotesk** (títulos/voz da marca,
  `--font-display`), **IBM Plex Sans** (corpo/UI, `--font-sans`) e **IBM
  Plex Mono** (`--font-mono`, aplicado a toda medida/número — mm, %,
  qtd — em `/chapa`, `/pecas`, `/resultado`, `/compartilhar` e dentro do
  próprio `CutPlanSvg`). A ideia: números são dado técnico, não texto
  corrido, e a mono reforça isso visualmente sem precisar de cor/ícone.
  Fundo mudou de cinza frio (`#f6f7f8`) pra "papel vegetal" quente
  (`#f5f2ea`) — referência a prancheta de desenho técnico, ainda claro o
  bastante pra legibilidade sob luz de loja (não muda a decisão de tema
  claro acima, só a temperatura da cor).
- **Seleção de tamanho/material/espessura da chapa virou `Select`**
  (`src/components/ui/select.tsx`, shadcn), substituindo a grade de
  cards de preset (`sheet-preset-grid.tsx`, removido) — pedido do
  usuário por algo "mais simples". Padrão unificado nos três campos:
  opções comuns + item "Outro(a)…" que revela um input de texto/número
  pra valor customizado, em vez de só o tamanho ter uma via de escape
  personalizada.
- **`SheetShapePreview` (`src/components/sheet-shape-preview.tsx`)** —
  elemento novo em `/chapa`: miniatura cotada (linhas de cota + medida em
  Plex Mono) com a proporção real da chapa escolhida, atualiza ao vivo
  conforme o tamanho muda. É o mesmo vocabulário visual de desenho
  técnico do `CutPlanSvg` de `/resultado`, só que como confirmação
  imediata da escolha em vez do plano de corte em si.
- **Sem histórico de planos na Fase 2** — `DraftProvider` guarda só o
  rascunho *corrente* em `localStorage`. Múltiplos planos salvos é Fase 3
  (`cut_plans` no Supabase).
- **Rotas do fluxo são páginas normais do App Router** (`/chapa`, `/pecas`,
  `/resultado`, `/compartilhar`), não um wizard de single-page — permite
  voltar/avançar pelo histórico do navegador e cada tela ser cacheada
  separadamente pelo service worker.
- **Marca d'água usa domínio placeholder** (`zerosobra.app`, em
  `compartilhar/page.tsx`) até o usuário definir o domínio real do produto.
- **PNG exportado via canvas a partir do próprio SVG renderizado em tela**
  (mesmo componente `CutPlanSvg` pras telas de resultado e compartilhar,
  com/sem `watermarkText`) — sem duplicar a lógica de desenho.
- **Multi-chapa implementado em 2026-07-14**, a pedido do usuário depois de
  testar a Fase 2 (não esperava ver só uma chapa quando as peças não
  cabiam numa só). `optimizeMultiSheet()` continua um pacote puro/testável
  igual o resto do otimizador; `/resultado` e `/compartilhar` renderizam
  um `CutPlanSvg` por chapa usada, com % agregado e rótulo "Chapa X de N".
  `unplacedPieces` no nível do `MultiSheetPlan` só contém peças que não
  cabem em NENHUMA chapa desse tamanho (maior que a própria chapa).
- **`kerf`/`trimMargin`/`minOffcutSize` viraram campos ajustáveis** na tela
  `/chapa` ("Configurações avançadas", recolhido por padrão), gravados em
  `draft.config`. Motivo: o usuário testou 2 peças de 1200mm numa chapa de
  2400mm esperando que coubessem lado a lado, e não tinha como saber que
  os 10mm de refilo + 3mm de espessura de corte (antes hardcoded,
  `DEFAULT_OPTIMIZER_CONFIG`) impediam isso. Os defaults continuam os
  mesmos (kerf 3mm, refilo 10mm, sobra mínima 150mm) — só ficaram visíveis
  e editáveis, incluindo poder zerar pra testar um cenário sem perda.
- **Login por magic link (e-mail), não OTP por telefone** — decisão do
  usuário (2026-07-14): mais simples de configurar (sem provedor de
  SMS/WhatsApp pago) pra começar; dá pra trocar depois sem afetar o resto
  da Fase 3.
- **`@supabase/ssr` (não `@supabase/auth-helpers-nextjs`, que está
  obsoleto)**, com `@supabase/supabase-js` e `mercadopago` — os 3 pacotes
  novos da Fase 3, ambos no stack já aprovado (Supabase + Mercado Pago).
- **Magic link usa o fluxo padrão do Supabase (`code` + `exchangeCodeForSession`),
  não `verifyOtp({ token_hash })` como planejado inicialmente.** O plano
  original era customizar o template "Magic Link" no painel (Authentication
  → Email Templates) pra usar `token_hash` em vez de `{{ .ConfirmationURL }}`
  — mais robusto contra prefetch automático de link em clientes de e-mail
  corporativos. **Mas a Supabase bloqueia customização de template no plano
  free** (retorna 400: "Email template modification is not available for
  free tier projects using the default email provider") a menos que o
  projeto tenha SMTP próprio configurado ou seja plano pago — não é o caso
  agora. `/auth/confirm/route.ts` suporta os dois formatos (`code` via
  `exchangeCodeForSession`, e `token_hash`/`type` via `verifyOtp`, esse
  último pronto pra quando o template puder ser customizado no futuro).
  **Cuidado que já pegou a gente**: `emailRedirectTo` precisa ser uma URL
  absoluta (`${origin}/auth/confirm?next=...`), não um path relativo — um
  path relativo faz o redirect pós-login falhar silenciosamente.
- **`uri_allow_list` do projeto Supabase precisa incluir
  `http://localhost:3000/**`** (Authentication → URL Configuration) —
  sem isso, o Supabase recusa redirecionar de volta pro app depois do
  login, mesmo com o `site_url` certo. Ajustado via Management API com
  aprovação explícita do usuário (é uma configuração de segurança).
- **A primeira tentativa de rodar a migration "teve sucesso" no SQL
  Editor do painel mas não criou nenhuma tabela de verdade** (confirmado
  via `Table Editor` mostrando "No tables or views" e via consulta direta
  em `information_schema.tables`). Causa exata não identificada (possível
  projeto/branch diferente do configurado no `.env.local`). Resolvido
  rodando a migration direto via Management API
  (`POST /v1/projects/{ref}/database/query`) contra o projeto certo, com
  token de acesso pessoal fornecido e aprovado explicitamente pelo
  usuário pra essa tarefa pontual (revogável depois em
  supabase.com/dashboard/account/tokens). **Sempre confirmar no Table
  Editor** depois de rodar SQL manualmente no painel, não confiar só na
  mensagem de sucesso da tela.
- **SMTP próprio (Resend) configurado no Supabase** — o provedor de
  e-mail embutido do Supabase (usado por padrão) tem um limite de envio
  baixíssimo (poucos e-mails/hora), insuficiente mesmo pra teste. Resend
  tem plano grátis (100 e-mails/dia) e foi configurado via Management API
  (`smtp_host`/`smtp_port`/`smtp_user`/`smtp_pass`/`smtp_sender_name`/
  `smtp_admin_email`, com aprovação explícita do usuário). **Cuidado**:
  sem verificar um domínio próprio no Resend, o remetente
  `onboarding@resend.dev` só entrega pro mesmo e-mail cadastrado na conta
  Resend — qualquer outro destinatário falha com "Error sending
  confirmation email". Configurar domínio próprio quando for pra
  produção de verdade. Como bônus, SMTP próprio também desbloqueou a
  customização do template "Magic Link" (só disponível com SMTP próprio
  ou plano pago), então o fluxo `token_hash`/`verifyOtp` já está ativo.
- **`getClaims()` em vez de `getUser()` no middleware** (`src/lib/supabase/middleware.ts`) —
  é a recomendação atual da Supabase (2026). Valida o JWT localmente sem
  round-trip de rede se o projeto usa chaves de assinatura assimétricas;
  cai pra uma chamada de rede (equivalente a `getUser()`) em projetos mais
  antigos com segredo HS256 legado. Funciona nos dois casos — só muda a
  performance. Vale checar em Project Settings → API → JWT Keys se dá pra
  migrar pra chave assimétrica.
- **`src/middleware.ts`, não `src/proxy.ts`.** O Next.js 16 renomeou
  `middleware.ts` → `proxy.ts`, mas o projeto está fixado em 15.5.20 — essa
  troca não se aplica aqui. Fica em `src/` por causa do `--src-dir`.
- **Nomes de env var (`NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`)
  mantidos mesmo com a Supabase migrando pro formato novo de chave
  (`sb_publishable_...`/`sb_secret_...`).** As funções `createBrowserClient`/
  `createServerClient` aceitam qualquer um dos dois formatos como string —
  só o valor muda, não o nome da variável nem o código.
- **`check_and_consume_quota()` é uma função Postgres (`security definer`),
  não lógica no client.** Faz atomicamente, nessa ordem: (1) libera sem
  contar se houver assinatura ativa; (2) consome 1 crédito se houver
  pacote avulso com saldo; (3) senão, confere/incrementa `usage_counters`
  do mês contra o limite de 3. Ficar no banco evita que o client
  manipule o próprio contador (não há policy de insert/update direta nas
  tabelas `usage_counters`/`subscriptions` — só essa função, ou o client
  `admin` do webhook).
- **Contador de free tier incrementa no clique de "Gerar plano de corte"**,
  não a cada visita/recomputo de `/resultado`. Regenerar um plano conta
  como um novo uso — decisão simples e deliberada, evita ter que rastrear
  "planos distintos" pra decidir o que conta.
- **Anônimo usa `localStorage` (`zero-sobra:usage`), sem correlação com o
  contador server-side.** É contornável limpando o localStorage — decisão
  aceita conscientemente: o público (pequenas vidraçarias) não tem
  incentivo forte pra isso, e não vale a engenharia extra de
  fingerprinting/anti-abuso pra esse estágio do produto.
- **Dois produtos Mercado Pago diferentes, não um só**: pacote avulso
  (R$19/5 planos) usa `Preference` (Checkout Pro, pagamento único);
  assinatura (R$39/mês) usa `PreApproval` (produto de recorrência nativo,
  endpoint `/preapproval`, separado do Checkout Pro). Cada um tem seu
  próprio fluxo de criação em `src/app/actions/checkout.ts`.
- **Webhook do Mercado Pago valida a assinatura HMAC-SHA256 manualmente**
  (`src/lib/mercadopago/webhook-signature.ts`) — o SDK oficial não traz um
  validador pronto. Formato: header `x-signature` (`ts=...,v1=...`) +
  `x-request-id`, manifesto `id:{data.id em minúsculas};request-id:...;ts:...;`,
  comparação com `crypto.timingSafeEqual`. **Nunca confia no status do
  corpo da notificação** — sempre rebusca o payment/preapproval na API do
  Mercado Pago pelo id antes de atualizar `subscriptions`. Sandbox e
  produção têm segredos de webhook diferentes (não reaproveitar).
- **`subscriptions.mercado_pago_id` é `unique`**, e o webhook faz `upsert`
  nele — idempotente contra reentrega de webhook (Mercado Pago reenvia se
  não receber 200 a tempo). Pacote usa `ignoreDuplicates: true` (compra
  duplicada notificada 2x não duplica os créditos); assinatura faz
  upsert normal (cada renovação atualiza `current_period_end` na mesma
  linha).
- **`/chapa`, `/pecas`, `/resultado`, `/compartilhar`, `/assinar`,
  `/historico` viraram rotas dinâmicas (`ƒ`), não mais estáticas (`○`),** a
  partir da Fase 3 — consequência de `(fluxo)/layout.tsx` chamar
  `createClient()`/`cookies()` pra saber se tem sessão. Não afeta o
  service worker (`networkFirst` já lida com HTML gerado por request,
  offline continua funcionando após o primeiro load).
- **`.env.local` não versionado** (`.env.local.example` documenta os nomes).
  Credenciais do usuário nunca passam pelo chat — ele preenche o arquivo
  diretamente.

## Comandos

```bash
npm run dev          # servidor Next.js em desenvolvimento (sem service worker)
npm run build        # build de produção
npm start            # serve o build de produção (service worker ativo — testar offline aqui)
npm run lint         # eslint
npm test             # roda a suíte Vitest uma vez
npm run test:watch   # Vitest em modo watch
npm run validate     # compara aproveitamento real vs. Zero Sobra (dataset em validation/cases/)
```

## Estado das fases

### Fase 1 — Motor de otimização (algoritmo concluído; validação real adiada)

- [x] Projeto Next.js 15 estruturado (TypeScript estrito, Tailwind, ESLint).
- [x] Tipos de `src/lib/optimizer/types.ts` definidos conforme o briefing.
- [x] Harness de validação (`npm run validate`) pronto, aguardando dataset
      real (~20 ordens) em `src/lib/optimizer/validation/cases/*.json`.
- [x] Plano de implementação da heurística aprovado pelo usuário (2026-07-13).
- [x] Implementação do algoritmo (First Fit Decreasing + árvore de cortes
      guilhotina) em `src/lib/optimizer/internal.ts` + `index.ts`.
- [x] Todos os testes unitários passando (15/15) — regras críticas e casos
      extremos do briefing, incluindo checagem cega de separabilidade
      guilhotina e ausência de sobreposição (`src/lib/optimizer/test-helpers.ts`).
- [ ] `npm run validate` rodado contra o dataset real — **adiado a pedido
      do usuário (2026-07-13)** pra seguir direto pra Fase 2. Pendente,
      não descartado; rodar assim que houver os arquivos `.json`.

### Fase 2 — Produto (PWA) (APROVADA pelo usuário em 2026-07-14)

**Presets de chapa confirmados pelo usuário (2026-07-13)** — substituem os
exemplos genéricos do briefing original (2200×3210, 1800×2600, 2000×3000):
2400×3300, 2134×3658, 2140×3300, 2400×3600, 2400×3210 mm.

- [x] Base visual: shadcn/ui + paleta grafite/petróleo/âmbar (tema claro).
- [x] PWA: `manifest.json`, ícones, service worker manual, offline
      verificado (`npm run build && npm start`, servidor desligado).
- [x] Estado do rascunho (`DraftProvider`) com persistência em `localStorage`,
      testado com reload completo da página.
- [x] Tela `/chapa` — presets + personalizado + material/espessura +
      configurações avançadas (kerf/trimMargin/minOffcutSize).
- [x] Tela `/pecas` — adicionar/editar/remover peças, toggle de rotação.
- [x] Tela `/resultado` — `CutPlanSvg` por chapa (peças, sobras hachuradas,
      % por chapa e agregado, lista de sobras, aviso visível de peças que
      não coube em nenhuma chapa), suporte a múltiplas chapas.
- [x] Tela `/compartilhar` — export PNG (uma imagem por chapa) via canvas
      com marca d'água + Web Share API multi-arquivo (com fallback de
      download individual por chapa testado).
- [x] `optimizeMultiSheet()` no pacote otimizador — 5 testes Vitest.
- [x] Fluxo completo testado no browser em viewport mobile (375px):
      chapa → peças → resultado → compartilhar, incluindo peça que não
      coube em nenhuma chapa e cenário exigindo 3 chapas.
- [x] `npx tsc --noEmit`, `npm run lint`, `npm test` (20/20) e
      `npm run build` limpos.
- [x] **Aprovado pelo usuário (2026-07-14)** — seguir pra Fase 3.

### Fase 3 — Auth + monetização (EM ANDAMENTO — código pronto, aguardando credenciais reais)

- [x] Plano da Fase 3 pesquisado e aprovado pelo usuário (2026-07-14) —
      decisões: login por magic link, `@supabase/ssr`, `mercadopago` SDK.
- [x] Clients Supabase (`client.ts`/`server.ts`/`admin.ts`) + `middleware.ts`.
- [x] Migration SQL (`supabase/migrations/0001_auth_billing.sql`) — schema,
      RLS, função `check_and_consume_quota()`.
- [x] Login por magic link (`/login`, `/auth/confirm`) + indicador de
      sessão no header do fluxo.
- [x] Gate do free tier: `localStorage` pra anônimo, RPC atômica pra
      logado, plugado no botão "Gerar plano de corte".
- [x] Paywall Mercado Pago (`/assinar`): `Preference` (pacote avulso) e
      `PreApproval` (assinatura), webhook com validação HMAC.
- [x] Histórico (`/historico`, `/historico/[id]`) + botão "Salvar no
      histórico" em `/resultado`.
- [x] `npx tsc --noEmit`, `npm run lint`, `npm test` (20/20) e
      `npm run build` limpos (rotas do fluxo viraram dinâmicas — ver
      decisão acima).
- [x] `.env.local` preenchido com as credenciais reais do projeto Supabase
      do usuário (URL + chaves novo formato `sb_publishable_`/`sb_secret_`).
- [x] Migrations rodadas com sucesso (ver decisão sobre o SQL Editor do
      painel abaixo — a primeira tentativa "teve sucesso" na tela mas não
      criou nada de verdade; rodei via Management API pra confirmar).
- [x] `uri_allow_list` do Supabase ajustado pra permitir redirect de volta
      pro app após o login (`http://localhost:3000/**`).
- [x] Fluxo de magic link corrigido pro formato padrão (`code`, não
      `token_hash`) por causa do bloqueio de customização de template no
      plano free — ver decisão técnica acima.
- [x] Login testado de ponta a ponta pelo usuário com e-mail real
      (2026-07-14) — funcionou após configurar SMTP próprio (ver decisão
      abaixo).
- [ ] **Ainda falta**: criar a sandbox Mercado Pago (conta seller + buyer
      de teste) e preencher `MP_ACCESS_TOKEN`/`MP_WEBHOOK_SECRET`.
- [ ] Testar fim-a-fim: anônimo → estoura free tier → login → paywall →
      pagamento sandbox → plano liberado (critério de aceite da Fase 3).

## Backlog

Ideias fora do escopo de cada fase vão para [`BACKLOG.md`](./BACKLOG.md), não
são implementadas por conta própria.
