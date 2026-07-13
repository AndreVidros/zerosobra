import type { Sheet, Piece } from "../types";

/**
 * Um caso de validação com dado real de ordem de serviço da vidraçaria,
 * usado para comparar o aproveitamento do Zero Sobra contra o realizado.
 */
export interface ValidationCase {
  /** Nome/identificador do caso (ex: número da ordem de serviço). */
  name: string;
  sheet: Sheet;
  pieces: Piece[];
  /** Aproveitamento realizado na prática, em % (0-100). */
  realUtilizationPct: number;
}
