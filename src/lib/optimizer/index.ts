export * from "./types";

import type { CutPlan, Cut, OptimizerConfig, Piece, Sheet } from "./types";
import { classifyFreeRects, flattenPieces, groupUnplaced, pack, sortDecreasing } from "./internal";

function offsetCut(cut: Cut, offset: number): Cut {
  return {
    ...cut,
    position: cut.position + offset,
    start: cut.start + offset,
    end: cut.end + offset,
  };
}

/**
 * Gera o plano de corte guilhotina (First Fit Decreasing) para uma chapa e
 * uma lista de peças. Determinístico: mesmo input produz sempre o mesmo output.
 *
 * Nunca falha silenciosamente: peças que não couberem voltam em `unplacedPieces`.
 */
export function optimize(sheet: Sheet, pieces: Piece[], config: OptimizerConfig): CutPlan {
  const usableWidth = sheet.width - 2 * config.trimMargin;
  const usableHeight = sheet.height - 2 * config.trimMargin;

  const ordered = sortDecreasing(flattenPieces(pieces));
  const { placements: rawPlacements, cuts: rawCuts, freeRects, unplaced } = pack(
    Math.max(usableWidth, 0),
    Math.max(usableHeight, 0),
    ordered,
    config.kerf,
  );

  const placements = rawPlacements.map((placement) => ({
    ...placement,
    x: placement.x + config.trimMargin,
    y: placement.y + config.trimMargin,
  }));
  const cuts = rawCuts.map((cut) => offsetCut(cut, config.trimMargin));
  const offcuts = classifyFreeRects(freeRects, config.minOffcutSize).map((offcut) => ({
    ...offcut,
    x: offcut.x + config.trimMargin,
    y: offcut.y + config.trimMargin,
  }));

  const sheetArea = sheet.width * sheet.height;
  const placedArea = placements.reduce((sum, p) => sum + p.width * p.height, 0);
  const offcutArea = offcuts.reduce((sum, o) => sum + o.width * o.height, 0);

  // Resíduo: inclui refilo (trimMargin) + kerf consumido + sobras menores que minOffcutSize.
  const waste = sheetArea - placedArea - offcutArea;
  const utilizationPct = sheetArea > 0 ? (placedArea / sheetArea) * 100 : 0;

  return {
    placements,
    cuts,
    offcuts,
    waste,
    utilizationPct,
    unplacedPieces: groupUnplaced(unplaced),
  };
}
