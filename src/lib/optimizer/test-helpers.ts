/**
 * Helpers usados só pelos testes do otimizador (não fazem parte da API pública).
 */

import { EPSILON as EPS } from "./internal";

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  const overlapX = a.x < b.x + b.width - EPS && b.x < a.x + a.width - EPS;
  const overlapY = a.y < b.y + b.height - EPS && b.y < a.y + a.height - EPS;
  return overlapX && overlapY;
}

export function hasNoOverlaps(rects: Rect[]): boolean {
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      if (rectsOverlap(rects[i], rects[j])) return false;
    }
  }
  return true;
}

export function isWithinBounds(rect: Rect, container: Rect): boolean {
  return (
    rect.x >= container.x - EPS &&
    rect.y >= container.y - EPS &&
    rect.x + rect.width <= container.x + container.width + EPS &&
    rect.y + rect.height <= container.y + container.height + EPS
  );
}

/**
 * Verifica, independentemente de como o plano foi gerado, se um conjunto de
 * retângulos (sem sobreposição) dentro de um container pode ser separado
 * inteiramente por cortes retos ponta-a-ponta (guilhotina), recursivamente.
 * Não usa nada do algoritmo de produção — é uma checagem geométrica cega.
 */
export function isGuillotineSeparable(rects: Rect[], container: Rect): boolean {
  if (rects.length <= 1) return true;

  // tenta um corte vertical em cada x candidato (bordas esquerda/direita das peças)
  const xCandidates = new Set<number>();
  for (const r of rects) {
    xCandidates.add(r.x);
    xCandidates.add(r.x + r.width);
  }
  for (const x of xCandidates) {
    if (x <= container.x + EPS || x >= container.x + container.width - EPS) continue;
    const left = rects.filter((r) => r.x + r.width <= x + EPS);
    const right = rects.filter((r) => r.x >= x - EPS);
    if (left.length > 0 && right.length > 0 && left.length + right.length === rects.length) {
      const leftContainer: Rect = { x: container.x, y: container.y, width: x - container.x, height: container.height };
      const rightContainer: Rect = {
        x,
        y: container.y,
        width: container.x + container.width - x,
        height: container.height,
      };
      if (isGuillotineSeparable(left, leftContainer) && isGuillotineSeparable(right, rightContainer)) {
        return true;
      }
    }
  }

  // tenta um corte horizontal em cada y candidato (bordas inferior/superior das peças)
  const yCandidates = new Set<number>();
  for (const r of rects) {
    yCandidates.add(r.y);
    yCandidates.add(r.y + r.height);
  }
  for (const y of yCandidates) {
    if (y <= container.y + EPS || y >= container.y + container.height - EPS) continue;
    const below = rects.filter((r) => r.y + r.height <= y + EPS);
    const above = rects.filter((r) => r.y >= y - EPS);
    if (below.length > 0 && above.length > 0 && below.length + above.length === rects.length) {
      const belowContainer: Rect = { x: container.x, y: container.y, width: container.width, height: y - container.y };
      const aboveContainer: Rect = {
        x: container.x,
        y,
        width: container.width,
        height: container.y + container.height - y,
      };
      if (isGuillotineSeparable(below, belowContainer) && isGuillotineSeparable(above, aboveContainer)) {
        return true;
      }
    }
  }

  return false;
}
