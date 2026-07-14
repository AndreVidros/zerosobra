import { DEFAULT_OPTIMIZER_CONFIG, type OptimizerConfig, type Piece, type Sheet } from "@/lib/optimizer";

/** Rascunho corrente da sessão (sem login, sem histórico — isso é Fase 3). */
export interface DraftState {
  sheet: Sheet | null;
  pieces: Piece[];
  config: OptimizerConfig;
}

export const EMPTY_DRAFT: DraftState = {
  sheet: null,
  pieces: [],
  config: DEFAULT_OPTIMIZER_CONFIG,
};
