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
- `src/app/` — rotas Next.js (App Router). Vazio/scaffold padrão até a Fase 2.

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

## Comandos

```bash
npm run dev          # servidor Next.js em desenvolvimento
npm run build        # build de produção
npm run lint         # eslint
npm test             # roda a suíte Vitest uma vez
npm run test:watch   # Vitest em modo watch
npm run validate     # compara aproveitamento real vs. Zero Sobra (dataset em validation/cases/)
```

## Estado das fases

### Fase 1 — Motor de otimização (EM ANDAMENTO)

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
- [ ] `npm run validate` rodado contra o dataset real (aguardando os ~20
      arquivos `.json` com ordens reais da vidraçaria).

### Fase 2 — Produto (PWA)

Não iniciada. Aguarda aprovação da Fase 1.

**Presets de chapa confirmados pelo usuário (2026-07-13)** — substituem os
exemplos genéricos do briefing original (2200×3210, 1800×2600, 2000×3000).
Usar estes na tela de seleção de chapa:

- 2400 × 3300 mm
- 2134 × 3658 mm
- 2140 × 3300 mm
- 2400 × 3600 mm
- 2400 × 3210 mm

### Fase 3 — Auth + monetização

Não iniciada. Aguarda aprovação da Fase 2.

## Backlog

Ideias fora do escopo de cada fase vão para [`BACKLOG.md`](./BACKLOG.md), não
são implementadas por conta própria.
