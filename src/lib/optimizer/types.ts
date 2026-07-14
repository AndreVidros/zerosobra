/**
 * Tipos do motor de otimização de corte de chapas de vidro.
 * Pacote puro: sem dependência de UI, banco de dados ou runtime específico
 * (roda em Node e no browser).
 */

export interface Sheet {
  width: number; // mm
  height: number; // mm
  thickness: number; // mm (informativo)
  material: string; // ex: "incolor 8mm", "fumê 6mm"
}

export interface Piece {
  width: number; // mm
  height: number; // mm
  quantity: number;
  label?: string; // ex: "porta box", "fixo lateral"
  allowRotation: boolean; // false para vidro serigrafado/com veio
}

export interface OptimizerConfig {
  kerf: number; // espessura do risco de corte em mm (default: 3)
  trimMargin: number; // margem de refilo nas bordas da chapa em mm (default: 10)
  minOffcutSize: number; // menor dimensão para uma sobra ser considerada aproveitável em mm (default: 150)
}

/** Configuração default aplicada quando o chamador não informa um valor. */
export const DEFAULT_OPTIMIZER_CONFIG: OptimizerConfig = {
  kerf: 3,
  trimMargin: 10,
  minOffcutSize: 150,
};

/** Uma peça posicionada na chapa. */
export interface Placement {
  piece: Piece;
  x: number; // mm, a partir da borda esquerda da chapa
  y: number; // mm, a partir da borda inferior da chapa
  width: number; // mm, largura já considerando rotação
  height: number; // mm, altura já considerando rotação
  rotated: boolean;
}

/** Um corte guilhotina: atravessa toda a sub-região em que é aplicado. */
export interface Cut {
  orientation: "horizontal" | "vertical";
  /** Posição do corte ao longo do eixo perpendicular à orientação (mm). */
  position: number;
  /** Início do corte no eixo paralelo à orientação (mm). */
  start: number;
  /** Fim do corte no eixo paralelo à orientação (mm). */
  end: number;
  /** Ordem de execução do corte (1 = primeiro). */
  sequence: number;
}

/** Sobra aproveitável (>= minOffcutSize nas duas dimensões). */
export interface Offcut {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CutPlan {
  placements: Placement[]; // peça, posição x/y, rotacionada ou não
  cuts: Cut[]; // sequência de cortes guilhotina (ordem de execução)
  offcuts: Offcut[]; // sobras aproveitáveis (>= minOffcutSize), com dimensões e posição
  waste: number; // área perdida em mm² (sobras < minOffcutSize + kerf)
  utilizationPct: number; // % de aproveitamento da chapa
  unplacedPieces: Piece[]; // peças que não couberam (nunca falhe silenciosamente)
}

/**
 * Plano de corte distribuído em uma ou mais chapas do mesmo tipo — usado
 * quando as peças não cabem numa única chapa. `unplacedPieces` só contém
 * peças que não coube em NENHUMA chapa (ex: maior que a própria chapa em
 * qualquer orientação); qualquer peça que só precisou de uma chapa extra
 * já aparece posicionada em algum `plans[i]`.
 */
export interface MultiSheetPlan {
  plans: CutPlan[]; // um CutPlan por chapa usada, na ordem em que foram preenchidas
  unplacedPieces: Piece[];
}
