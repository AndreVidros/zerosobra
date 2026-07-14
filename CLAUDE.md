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
  - `index.ts` — API pública: reexporta `types.ts` e a função
    `optimize(sheet, pieces, config): CutPlan`, que orquestra `internal.ts`
    e aplica o offset do `trimMargin` nas coordenadas de saída.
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
    `layout.tsx` (envolve com `DraftProvider` + `StepProgress`), `chapa/`,
    `pecas/`, `resultado/`, `compartilhar/`.
- `src/lib/draft/` — estado do rascunho da sessão (sem login/histórico —
  isso é Fase 3). `draft-context.tsx` expõe `DraftProvider`/`useDraft()`
  via `useReducer` sincronizado com `localStorage` (chave
  `zero-sobra:draft`); `draft-types.ts` define o formato do rascunho.
- `src/components/` — `cut-plan-svg.tsx` (desenho do plano, reusado em
  `/resultado` e `/compartilhar`), `sheet-preset-grid.tsx`,
  `piece-row-form.tsx`, `step-progress.tsx`, `register-sw.tsx`, e
  `ui/` (gerados pelo shadcn).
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

### Fase 2 — Produto (PWA) (EM ANDAMENTO — implementado, aguardando aprovação)

**Presets de chapa confirmados pelo usuário (2026-07-13)** — substituem os
exemplos genéricos do briefing original (2200×3210, 1800×2600, 2000×3000):
2400×3300, 2134×3658, 2140×3300, 2400×3600, 2400×3210 mm.

- [x] Base visual: shadcn/ui + paleta grafite/petróleo/âmbar (tema claro).
- [x] PWA: `manifest.json`, ícones, service worker manual, offline
      verificado (`npm run build && npm start`, servidor desligado).
- [x] Estado do rascunho (`DraftProvider`) com persistência em `localStorage`,
      testado com reload completo da página.
- [x] Tela `/chapa` — presets + personalizado + material/espessura.
- [x] Tela `/pecas` — adicionar/editar/remover peças, toggle de rotação.
- [x] Tela `/resultado` — `CutPlanSvg` (peças, sobras hachuradas, %,
      lista de sobras, aviso visível de peças não posicionadas).
- [x] Tela `/compartilhar` — export PNG via canvas com marca d'água +
      Web Share API (com fallback de download testado).
- [x] Fluxo completo testado no browser em viewport mobile (375px):
      chapa → peças → resultado → compartilhar, incluindo caso com peças
      não posicionadas.
- [x] `npx tsc --noEmit`, `npm run lint`, `npm test` (15/15) e
      `npm run build` limpos.
- [ ] **Aguardando aprovação do usuário** dos critérios de aceite da Fase 2
      antes de avançar pra Fase 3.

### Fase 3 — Auth + monetização

Não iniciada. Aguarda aprovação da Fase 2.

## Backlog

Ideias fora do escopo de cada fase vão para [`BACKLOG.md`](./BACKLOG.md), não
são implementadas por conta própria.
