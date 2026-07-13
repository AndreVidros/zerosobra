import { describe, expect, it } from "vitest";
import { optimize } from "./index";
import type { OptimizerConfig, Piece, Sheet } from "./types";
import { hasNoOverlaps, isGuillotineSeparable, isWithinBounds } from "./test-helpers";

const config: OptimizerConfig = { kerf: 3, trimMargin: 10, minOffcutSize: 150 };

function piece(overrides: Partial<Piece>): Piece {
  return { width: 100, height: 100, quantity: 1, allowRotation: false, ...overrides };
}

describe("optimize() — regras críticas", () => {
  it("aplica o kerf entre peças adjacentes (nenhum corte ignora a espessura do risco)", () => {
    const kerf = 5;
    const trimMargin = 10;
    // duas peças de 300x300 lado a lado + 1 kerf entre elas = usableWidth 605, sheet 625.
    const sheet: Sheet = { width: 625, height: 320, thickness: 8, material: "incolor 8mm" };
    const pieces: Piece[] = [piece({ width: 300, height: 300, quantity: 2, label: "A" })];

    const plan = optimize(sheet, pieces, { kerf, trimMargin, minOffcutSize: 150 });

    expect(plan.placements).toHaveLength(2);
    const [p1, p2] = [...plan.placements].sort((a, b) => a.x - b.x);
    expect(p2.x - (p1.x + p1.width)).toBeCloseTo(kerf, 6);
  });

  it("desconta o trimMargin das quatro bordas da chapa antes de posicionar peças", () => {
    const trimMargin = 10;
    const sheet: Sheet = { width: 625, height: 320, thickness: 8, material: "incolor 8mm" };
    const pieces: Piece[] = [piece({ width: 300, height: 300, quantity: 2, label: "A" })];

    const plan = optimize(sheet, pieces, { kerf: 5, trimMargin, minOffcutSize: 150 });

    const usable = { x: trimMargin, y: trimMargin, width: sheet.width - 2 * trimMargin, height: sheet.height - 2 * trimMargin };
    for (const p of plan.placements) {
      expect(isWithinBounds(p, usable)).toBe(true);
    }
  });

  it("respeita o invariante de corte guilhotina: todo corte atravessa a sub-região inteira em que é aplicado", () => {
    const sheet: Sheet = { width: 2200, height: 1210, thickness: 8, material: "incolor 8mm" };
    const pieces: Piece[] = [
      piece({ width: 800, height: 600, quantity: 2, label: "A", allowRotation: true }),
      piece({ width: 500, height: 400, quantity: 3, label: "B", allowRotation: false }),
      piece({ width: 300, height: 200, quantity: 4, label: "C", allowRotation: true }),
      piece({ width: 1200, height: 100, quantity: 1, label: "D", allowRotation: true }),
    ];

    const plan = optimize(sheet, pieces, config);
    const usable = {
      x: config.trimMargin,
      y: config.trimMargin,
      width: sheet.width - 2 * config.trimMargin,
      height: sheet.height - 2 * config.trimMargin,
    };

    expect(isGuillotineSeparable(plan.placements, usable)).toBe(true);
  });

  it("nunca sobrepõe duas peças posicionadas", () => {
    const sheet: Sheet = { width: 2200, height: 1210, thickness: 8, material: "incolor 8mm" };
    const pieces: Piece[] = [
      piece({ width: 800, height: 600, quantity: 2, label: "A", allowRotation: true }),
      piece({ width: 500, height: 400, quantity: 3, label: "B", allowRotation: false }),
      piece({ width: 300, height: 200, quantity: 4, label: "C", allowRotation: true }),
      piece({ width: 1200, height: 100, quantity: 1, label: "D", allowRotation: true }),
    ];

    const plan = optimize(sheet, pieces, config);
    expect(hasNoOverlaps(plan.placements)).toBe(true);
  });

  it("mantém todas as peças posicionadas dentro dos limites úteis da chapa (após trim)", () => {
    const sheet: Sheet = { width: 2200, height: 1210, thickness: 8, material: "incolor 8mm" };
    const pieces: Piece[] = [
      piece({ width: 800, height: 600, quantity: 2, label: "A", allowRotation: true }),
      piece({ width: 500, height: 400, quantity: 3, label: "B", allowRotation: false }),
    ];

    const plan = optimize(sheet, pieces, config);
    const usable = {
      x: config.trimMargin,
      y: config.trimMargin,
      width: sheet.width - 2 * config.trimMargin,
      height: sheet.height - 2 * config.trimMargin,
    };

    for (const p of plan.placements) {
      expect(isWithinBounds(p, usable)).toBe(true);
    }
  });

  it("não rotaciona peças com allowRotation: false", () => {
    // usable 210x310 (sheet 230x330, trim 10). Peça 250x100 só cabe rotacionada (100x250).
    const sheet: Sheet = { width: 230, height: 330, thickness: 8, material: "incolor 8mm" };
    const pieces: Piece[] = [piece({ width: 250, height: 100, quantity: 1, allowRotation: false, label: "P" })];

    const plan = optimize(sheet, pieces, config);

    expect(plan.placements).toHaveLength(0);
    expect(plan.unplacedPieces).toEqual([expect.objectContaining({ label: "P", quantity: 1 })]);
  });

  it("rotaciona peças com allowRotation: true quando isso melhora o encaixe", () => {
    const sheet: Sheet = { width: 230, height: 330, thickness: 8, material: "incolor 8mm" };
    const pieces: Piece[] = [piece({ width: 250, height: 100, quantity: 1, allowRotation: true, label: "P" })];

    const plan = optimize(sheet, pieces, config);

    expect(plan.placements).toHaveLength(1);
    expect(plan.placements[0].rotated).toBe(true);
    expect(plan.placements[0].width).toBe(100);
    expect(plan.placements[0].height).toBe(250);
  });

  it("é determinístico: o mesmo input sempre produz o mesmo CutPlan", () => {
    const sheet: Sheet = { width: 2200, height: 1210, thickness: 8, material: "incolor 8mm" };
    const pieces: Piece[] = [
      piece({ width: 800, height: 600, quantity: 2, label: "A", allowRotation: true }),
      piece({ width: 500, height: 400, quantity: 3, label: "B", allowRotation: false }),
      piece({ width: 300, height: 200, quantity: 4, label: "C", allowRotation: true }),
    ];

    const plan1 = optimize(sheet, pieces, config);
    const plan2 = optimize(sheet, structuredClone(pieces), config);

    expect(plan2).toEqual(plan1);
  });

  it("calcula utilizationPct consistente com a área ocupada / área total da chapa", () => {
    const sheet: Sheet = { width: 2200, height: 1210, thickness: 8, material: "incolor 8mm" };
    const pieces: Piece[] = [
      piece({ width: 800, height: 600, quantity: 2, label: "A", allowRotation: true }),
      piece({ width: 500, height: 400, quantity: 3, label: "B", allowRotation: false }),
    ];

    const plan = optimize(sheet, pieces, config);
    const placedArea = plan.placements.reduce((sum, p) => sum + p.width * p.height, 0);
    const expectedPct = (placedArea / (sheet.width * sheet.height)) * 100;

    expect(plan.utilizationPct).toBeCloseTo(expectedPct, 6);
    expect(plan.utilizationPct).toBeGreaterThanOrEqual(0);
    expect(plan.utilizationPct).toBeLessThanOrEqual(100);
  });

  it("retorna apenas sobras com dimensões >= minOffcutSize em offcuts", () => {
    const sheet: Sheet = { width: 2200, height: 1210, thickness: 8, material: "incolor 8mm" };
    const pieces: Piece[] = [
      piece({ width: 800, height: 600, quantity: 2, label: "A", allowRotation: true }),
      piece({ width: 500, height: 400, quantity: 3, label: "B", allowRotation: false }),
      piece({ width: 300, height: 200, quantity: 4, label: "C", allowRotation: true }),
    ];

    const plan = optimize(sheet, pieces, config);
    for (const offcut of plan.offcuts) {
      expect(offcut.width).toBeGreaterThanOrEqual(config.minOffcutSize);
      expect(offcut.height).toBeGreaterThanOrEqual(config.minOffcutSize);
    }
  });

  it("soma em waste a área de refilo + kerf + sobras menores que minOffcutSize (invariante de área)", () => {
    const sheet: Sheet = { width: 2200, height: 1210, thickness: 8, material: "incolor 8mm" };
    const pieces: Piece[] = [
      piece({ width: 800, height: 600, quantity: 2, label: "A", allowRotation: true }),
      piece({ width: 500, height: 400, quantity: 3, label: "B", allowRotation: false }),
      piece({ width: 300, height: 200, quantity: 4, label: "C", allowRotation: true }),
    ];

    const plan = optimize(sheet, pieces, config);
    const placedArea = plan.placements.reduce((sum, p) => sum + p.width * p.height, 0);
    const offcutArea = plan.offcuts.reduce((sum, o) => sum + o.width * o.height, 0);
    const sheetArea = sheet.width * sheet.height;

    expect(placedArea + plan.waste + offcutArea).toBeCloseTo(sheetArea, 6);
  });
});

describe("optimize() — casos extremos", () => {
  it("retorna a peça em unplacedPieces quando ela é maior que a chapa útil (não falha silenciosamente)", () => {
    const sheet: Sheet = { width: 230, height: 230, thickness: 8, material: "incolor 8mm" };
    const pieces: Piece[] = [
      piece({ width: 500, height: 500, quantity: 1, allowRotation: true, label: "grande demais" }),
      piece({ width: 100, height: 100, quantity: 1, allowRotation: false, label: "cabe" }),
    ];

    const plan = optimize(sheet, pieces, config);

    expect(plan.unplacedPieces).toEqual([expect.objectContaining({ label: "grande demais", quantity: 1 })]);
    expect(plan.placements).toHaveLength(1);
    expect(plan.placements[0].piece.label).toBe("cabe");
  });

  it("ignora peças com quantity: 0 sem erro", () => {
    const sheet: Sheet = { width: 230, height: 230, thickness: 8, material: "incolor 8mm" };
    const pieces: Piece[] = [
      piece({ width: 100, height: 100, quantity: 0, allowRotation: false, label: "zero" }),
      piece({ width: 100, height: 100, quantity: 1, allowRotation: false, label: "real" }),
    ];

    const plan = optimize(sheet, pieces, config);

    expect(plan.placements).toHaveLength(1);
    expect(plan.placements[0].piece.label).toBe("real");
    expect(plan.unplacedPieces).toEqual([]);
  });

  it("funciona com uma chapa no tamanho mínimo viável (próxima do trim + kerf)", () => {
    // usable exatamente 200x200, uma peça que preenche por completo.
    const sheet: Sheet = { width: 220, height: 220, thickness: 8, material: "incolor 8mm" };
    const pieces: Piece[] = [piece({ width: 200, height: 200, quantity: 1, allowRotation: false, label: "única" })];

    const plan = optimize(sheet, pieces, config);

    expect(plan.unplacedPieces).toEqual([]);
    expect(plan.placements).toHaveLength(1);
    expect(plan.placements[0].x).toBeCloseTo(10, 6);
    expect(plan.placements[0].y).toBeCloseTo(10, 6);
    expect(plan.offcuts).toEqual([]);
  });

  it("processa 50 peças em menos de 2 segundos", () => {
    const sheet: Sheet = { width: 2400, height: 3300, thickness: 8, material: "incolor 8mm" };
    const pieces: Piece[] = Array.from({ length: 25 }, (_, i) => {
      const size = 100 + (i % 10) * 40;
      return piece({
        width: size,
        height: size + 50,
        quantity: 2,
        allowRotation: i % 2 === 0,
        label: `peça-${i}`,
      });
    });

    const start = performance.now();
    const plan = optimize(sheet, pieces, config);
    const elapsed = performance.now() - start;

    const totalRequested = pieces.reduce((sum, p) => sum + p.quantity, 0);
    expect(totalRequested).toBe(50);
    expect(plan.placements.length + plan.unplacedPieces.reduce((s, p) => s + p.quantity, 0)).toBe(50);
    expect(elapsed).toBeLessThan(2000);
  });
});
