import { readdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { optimize } from "../index";
import { DEFAULT_OPTIMIZER_CONFIG } from "../types";
import type { ValidationCase } from "./types";

/**
 * Roda todos os casos reais em ./cases/*.json contra o otimizador e imprime
 * uma tabela: caso | aproveitamento real | aproveitamento Zero Sobra | delta.
 *
 * Uso: npm run validate
 */

const CASES_DIR = join(dirname(fileURLToPath(import.meta.url)), "cases");

function loadCases(): ValidationCase[] {
  let files: string[];
  try {
    files = readdirSync(CASES_DIR).filter((f) => f.endsWith(".json"));
  } catch {
    files = [];
  }

  return files.map((file) => {
    const raw = readFileSync(join(CASES_DIR, file), "utf-8");
    return JSON.parse(raw) as ValidationCase;
  });
}

function formatPct(value: number): string {
  return `${value.toFixed(1)}%`;
}

function main() {
  const cases = loadCases();

  if (cases.length === 0) {
    console.log(
      "Nenhum caso encontrado em src/lib/optimizer/validation/cases/. " +
        "Adicione arquivos .json no formato { name, sheet, pieces, realUtilizationPct } e rode novamente.",
    );
    return;
  }

  const rows = cases.map((testCase) => {
    let zeroSobraPct: number | string = "erro";
    try {
      const plan = optimize(testCase.sheet, testCase.pieces, DEFAULT_OPTIMIZER_CONFIG);
      zeroSobraPct = plan.utilizationPct;
    } catch (err) {
      zeroSobraPct = `erro: ${(err as Error).message}`;
    }

    const delta =
      typeof zeroSobraPct === "number"
        ? formatPct(zeroSobraPct - testCase.realUtilizationPct)
        : "-";

    return {
      caso: testCase.name,
      real: formatPct(testCase.realUtilizationPct),
      zeroSobra: typeof zeroSobraPct === "number" ? formatPct(zeroSobraPct) : zeroSobraPct,
      delta,
    };
  });

  console.table(rows);
}

main();
