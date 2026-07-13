export * from "./types";

import type { Sheet, Piece, OptimizerConfig, CutPlan } from "./types";

/**
 * Gera o plano de corte guilhotina (First Fit Decreasing) para uma chapa e
 * uma lista de peças. Determinístico: mesmo input produz sempre o mesmo output.
 *
 * Implementação pendente de aprovação do plano do heurística (Fase 1).
 */
export function optimize(
  _sheet: Sheet,
  _pieces: Piece[],
  _config: OptimizerConfig,
): CutPlan {
  throw new Error("optimize() ainda não foi implementado");
}
