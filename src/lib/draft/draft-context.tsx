"use client";

import { createContext, useContext, useEffect, useMemo, useReducer, useState, type ReactNode } from "react";
import type { OptimizerConfig, Piece, Sheet } from "@/lib/optimizer";
import { EMPTY_DRAFT, type DraftState } from "./draft-types";

const STORAGE_KEY = "zero-sobra:draft";

type DraftAction =
  | { type: "setSheet"; sheet: Sheet }
  | { type: "setConfig"; config: OptimizerConfig }
  | { type: "addPiece"; piece: Piece }
  | { type: "updatePiece"; index: number; piece: Piece }
  | { type: "removePiece"; index: number }
  | { type: "reset" }
  | { type: "hydrate"; draft: DraftState };

function draftReducer(state: DraftState, action: DraftAction): DraftState {
  switch (action.type) {
    case "setSheet":
      return { ...state, sheet: action.sheet };
    case "setConfig":
      return { ...state, config: action.config };
    case "addPiece":
      return { ...state, pieces: [...state.pieces, action.piece] };
    case "updatePiece":
      return { ...state, pieces: state.pieces.map((p, i) => (i === action.index ? action.piece : p)) };
    case "removePiece":
      return { ...state, pieces: state.pieces.filter((_, i) => i !== action.index) };
    case "reset":
      return EMPTY_DRAFT;
    case "hydrate":
      return action.draft;
    default:
      return state;
  }
}

interface DraftContextValue {
  draft: DraftState;
  /** true depois que o rascunho salvo em localStorage (se houver) já foi carregado. */
  hydrated: boolean;
  setSheet: (sheet: Sheet) => void;
  setConfig: (config: OptimizerConfig) => void;
  addPiece: (piece: Piece) => void;
  updatePiece: (index: number, piece: Piece) => void;
  removePiece: (index: number) => void;
  reset: () => void;
}

const DraftContext = createContext<DraftContextValue | null>(null);

export function DraftProvider({ children }: { children: ReactNode }) {
  const [draft, dispatch] = useReducer(draftReducer, EMPTY_DRAFT);
  const [hydrated, setHydrated] = useState(false);

  // Carrega o rascunho salvo (se houver) uma vez, ao montar no client.
  useEffect(() => {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        dispatch({ type: "hydrate", draft: JSON.parse(raw) as DraftState });
      } catch {
        // rascunho corrompido — ignora e começa vazio.
      }
    }
    setHydrated(true);
  }, []);

  // Persiste toda mudança, só depois da hidratação inicial (senão sobrescreve o salvo com o estado vazio).
  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  }, [draft, hydrated]);

  const value = useMemo<DraftContextValue>(
    () => ({
      draft,
      hydrated,
      setSheet: (sheet) => dispatch({ type: "setSheet", sheet }),
      setConfig: (config) => dispatch({ type: "setConfig", config }),
      addPiece: (piece) => dispatch({ type: "addPiece", piece }),
      updatePiece: (index, piece) => dispatch({ type: "updatePiece", index, piece }),
      removePiece: (index) => dispatch({ type: "removePiece", index }),
      reset: () => {
        window.localStorage.removeItem(STORAGE_KEY);
        dispatch({ type: "reset" });
      },
    }),
    [draft, hydrated],
  );

  return <DraftContext.Provider value={value}>{children}</DraftContext.Provider>;
}

export function useDraft(): DraftContextValue {
  const ctx = useContext(DraftContext);
  if (!ctx) throw new Error("useDraft() precisa estar dentro de um <DraftProvider>");
  return ctx;
}
