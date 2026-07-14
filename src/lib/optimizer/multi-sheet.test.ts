import { describe, expect, it } from "vitest";
import { optimizeMultiSheet } from "./index";
import type { OptimizerConfig, Piece, Sheet } from "./types";

const config: OptimizerConfig = { kerf: 5, trimMargin: 10, minOffcutSize: 150 };

function piece(overrides: Partial<Piece>): Piece {
  return { width: 100, height: 100, quantity: 1, allowRotation: false, ...overrides };
}

describe("optimizeMultiSheet()", () => {
  it("usa uma única chapa quando tudo cabe", () => {
    const sheet: Sheet = { width: 620, height: 310, thickness: 8, material: "incolor 8mm" };
    const pieces: Piece[] = [piece({ width: 250, height: 290, quantity: 2, label: "A" })];

    const result = optimizeMultiSheet(sheet, pieces, config);

    expect(result.plans).toHaveLength(1);
    expect(result.unplacedPieces).toEqual([]);
    expect(result.plans[0].placements).toHaveLength(2);
  });

  it("distribui em múltiplas chapas quando as peças não cabem numa só", () => {
    // usable = 600x290 (chapa 620x310, trim 10). Peça 600x290 preenche a chapa inteira: 1 por chapa.
    const sheet: Sheet = { width: 620, height: 310, thickness: 8, material: "incolor 8mm" };
    const pieces: Piece[] = [piece({ width: 600, height: 290, quantity: 3, label: "A" })];

    const result = optimizeMultiSheet(sheet, pieces, config);

    expect(result.plans).toHaveLength(3);
    expect(result.unplacedPieces).toEqual([]);
    for (const plan of result.plans) {
      expect(plan.placements).toHaveLength(1);
    }
    const totalPlaced = result.plans.reduce((sum, plan) => sum + plan.placements.length, 0);
    expect(totalPlaced).toBe(3);
  });

  it("retorna peça maior que a chapa em unplacedPieces sem loop infinito, mesmo misturada com peças normais", () => {
    const sheet: Sheet = { width: 620, height: 310, thickness: 8, material: "incolor 8mm" };
    const pieces: Piece[] = [
      piece({ width: 900, height: 900, quantity: 1, allowRotation: true, label: "grande demais" }),
      piece({ width: 300, height: 290, quantity: 2, label: "normal" }),
    ];

    const result = optimizeMultiSheet(sheet, pieces, config);

    expect(result.unplacedPieces).toEqual([expect.objectContaining({ label: "grande demais", quantity: 1 })]);
    const totalPlaced = result.plans.reduce((sum, plan) => sum + plan.placements.length, 0);
    expect(totalPlaced).toBe(2);
    for (const plan of result.plans) {
      expect(plan.placements.length).toBeGreaterThan(0);
    }
  });

  it("não gera chapa nenhuma quando não há peças (ou só peças com quantity: 0)", () => {
    const sheet: Sheet = { width: 620, height: 310, thickness: 8, material: "incolor 8mm" };
    const pieces: Piece[] = [piece({ width: 100, height: 100, quantity: 0 })];

    const result = optimizeMultiSheet(sheet, pieces, config);

    expect(result.plans).toEqual([]);
    expect(result.unplacedPieces).toEqual([]);
  });

  it("é determinístico: o mesmo input sempre produz o mesmo MultiSheetPlan", () => {
    const sheet: Sheet = { width: 620, height: 310, thickness: 8, material: "incolor 8mm" };
    const pieces: Piece[] = [piece({ width: 300, height: 290, quantity: 5, label: "A" })];

    const result1 = optimizeMultiSheet(sheet, pieces, config);
    const result2 = optimizeMultiSheet(sheet, structuredClone(pieces), config);

    expect(result2).toEqual(result1);
  });
});
