import { describe, it } from "vitest";

/**
 * Testes vazios (TDD) do motor de otimização — Fase 1.
 * Cada `it.todo` corresponde a uma regra crítica do briefing e será
 * implementado junto com a heurística, após aprovação do plano.
 */

describe("optimize() — regras críticas", () => {
  it.todo("aplica o kerf entre peças adjacentes (nenhum corte ignora a espessura do risco)");

  it.todo("desconta o trimMargin das quatro bordas da chapa antes de posicionar peças");

  it.todo(
    "respeita o invariante de corte guilhotina: todo corte atravessa a sub-região inteira em que é aplicado",
  );

  it.todo("nunca sobrepõe duas peças posicionadas");

  it.todo("mantém todas as peças posicionadas dentro dos limites úteis da chapa (após trim)");

  it.todo("não rotaciona peças com allowRotation: false");

  it.todo("rotaciona peças com allowRotation: true quando isso melhora o encaixe");

  it.todo("é determinístico: o mesmo input sempre produz o mesmo CutPlan");

  it.todo("calcula utilizationPct consistente com a área ocupada / área útil da chapa");

  it.todo("retorna apenas sobras com dimensões >= minOffcutSize em offcuts");

  it.todo("soma em waste a área de sobras menores que minOffcutSize");
});

describe("optimize() — casos extremos", () => {
  it.todo("retorna a peça em unplacedPieces quando ela é maior que a chapa útil (não falha silenciosamente)");

  it.todo("ignora peças com quantity: 0 sem erro");

  it.todo("funciona com uma chapa no tamanho mínimo viável (próxima do trim + kerf)");

  it.todo("processa 50 peças em menos de 2 segundos");
});
