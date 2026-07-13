import type { Cut, Offcut, Piece, Placement } from "./types";

/**
 * Tolerância numérica para comparações de ponto flutuante em mm.
 * Larga o suficiente para absorver erro de arredondamento de soma/subtração,
 * estreita o suficiente para não confundir com dimensões reais de peça.
 */
export const EPSILON = 1e-6;

export interface FreeRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PieceInstance {
  piece: Piece;
  /** índice da peça original em `pieces[]`, usado para agrupar unplacedPieces e desempatar a ordenação. */
  groupIndex: number;
  /** ordem em que a instância foi gerada ao "achatar" as quantidades — desempate final determinístico. */
  flattenOrder: number;
}

export function area(piece: { width: number; height: number }): number {
  return piece.width * piece.height;
}

function maxDimension(piece: { width: number; height: number }): number {
  return Math.max(piece.width, piece.height);
}

/** Expande `Piece[]` (com `quantity`) em uma instância por unidade. Peças com quantity <= 0 não geram instância alguma. */
export function flattenPieces(pieces: Piece[]): PieceInstance[] {
  const instances: PieceInstance[] = [];
  let flattenOrder = 0;
  pieces.forEach((piece, groupIndex) => {
    for (let i = 0; i < piece.quantity; i++) {
      instances.push({ piece, groupIndex, flattenOrder: flattenOrder++ });
    }
  });
  return instances;
}

/**
 * Ordena decrescente por área, depois por maior dimensão, depois pela ordem
 * original de entrada. Não depende da estabilidade do Array.prototype.sort
 * do engine — o desempate final é explícito, garantindo determinismo.
 */
export function sortDecreasing(instances: PieceInstance[]): PieceInstance[] {
  return [...instances].sort((a, b) => {
    const areaDiff = area(b.piece) - area(a.piece);
    if (areaDiff !== 0) return areaDiff;
    const dimDiff = maxDimension(b.piece) - maxDimension(a.piece);
    if (dimDiff !== 0) return dimDiff;
    return a.flattenOrder - b.flattenOrder;
  });
}

/**
 * Uma peça de tamanho `pieceSize` só pode ser extraída de um espaço de
 * `rectSize` se sobrar 0 (encaixe exato, sem corte nesse eixo) ou >= kerf
 * (espaço suficiente para a lâmina separar a peça do restante). Uma sobra
 * entre 0 e kerf é fisicamente impossível de cortar sem invadir a peça.
 */
export function fitsAxis(pieceSize: number, rectSize: number, kerf: number): boolean {
  if (pieceSize > rectSize + EPSILON) return false;
  const leftover = rectSize - pieceSize;
  return leftover <= EPSILON || leftover >= kerf - EPSILON;
}

function fits(pieceWidth: number, pieceHeight: number, rect: FreeRect, kerf: number): boolean {
  return fitsAxis(pieceWidth, rect.width, kerf) && fitsAxis(pieceHeight, rect.height, kerf);
}

interface FitResult {
  rectIndex: number;
  width: number;
  height: number;
  rotated: boolean;
}

/** First fit: primeiro retângulo livre (na ordem da lista) em que a peça couber, testando a orientação original antes da rotacionada. */
function findFit(freeRects: FreeRect[], piece: Piece, kerf: number): FitResult | null {
  for (let i = 0; i < freeRects.length; i++) {
    const rect = freeRects[i];
    if (fits(piece.width, piece.height, rect, kerf)) {
      return { rectIndex: i, width: piece.width, height: piece.height, rotated: false };
    }
    if (piece.allowRotation && fits(piece.height, piece.width, rect, kerf)) {
      return { rectIndex: i, width: piece.height, height: piece.width, rotated: true };
    }
  }
  return null;
}

export interface PackResult {
  placements: Placement[];
  cuts: Cut[];
  freeRects: FreeRect[];
  unplaced: PieceInstance[];
}

/**
 * Empacota as instâncias (já ordenadas FFD) numa área utilizável
 * `usableWidth x usableHeight`, usando árvore guilhotina de retângulos
 * livres. Coordenadas de saída são locais à área útil (o offset do
 * trimMargin é somado depois, em `optimize()`).
 */
export function pack(usableWidth: number, usableHeight: number, ordered: PieceInstance[], kerf: number): PackResult {
  let freeRects: FreeRect[] = [{ x: 0, y: 0, width: usableWidth, height: usableHeight }];
  const placements: Placement[] = [];
  const cuts: Cut[] = [];
  const unplaced: PieceInstance[] = [];
  let sequence = 1;

  for (const instance of ordered) {
    const fit = findFit(freeRects, instance.piece, kerf);
    if (!fit) {
      unplaced.push(instance);
      continue;
    }

    const rect = freeRects[fit.rectIndex];
    const { width: pw, height: ph, rotated } = fit;

    placements.push({
      piece: instance.piece,
      x: rect.x,
      y: rect.y,
      width: pw,
      height: ph,
      rotated,
    });

    const newRects: FreeRect[] = [];

    // corte horizontal: separa a linha da peça do espaço acima, atravessa a largura inteira do retângulo.
    const heightLeftover = rect.height - ph;
    if (heightLeftover > EPSILON) {
      cuts.push({
        orientation: "horizontal",
        position: rect.y + ph,
        start: rect.x,
        end: rect.x + rect.width,
        sequence: sequence++,
      });
      const remainderHeight = heightLeftover - kerf;
      if (remainderHeight > EPSILON) {
        newRects.push({ x: rect.x, y: rect.y + ph + kerf, width: rect.width, height: remainderHeight });
      }
    }

    // corte vertical: separa a peça do espaço à direita, atravessa só a altura da peça.
    const widthLeftover = rect.width - pw;
    if (widthLeftover > EPSILON) {
      cuts.push({
        orientation: "vertical",
        position: rect.x + pw,
        start: rect.y,
        end: rect.y + ph,
        sequence: sequence++,
      });
      const remainderWidth = widthLeftover - kerf;
      if (remainderWidth > EPSILON) {
        newRects.push({ x: rect.x + pw + kerf, y: rect.y, width: remainderWidth, height: ph });
      }
    }

    freeRects = [...freeRects.slice(0, fit.rectIndex), ...newRects, ...freeRects.slice(fit.rectIndex + 1)];
  }

  return { placements, cuts, freeRects, unplaced };
}

/** Agrupa instâncias não posicionadas de volta em `Piece[]`, com quantity = nº de instâncias não posicionadas por peça original. */
export function groupUnplaced(unplaced: PieceInstance[]): Piece[] {
  const byGroup = new Map<number, { piece: Piece; count: number }>();
  for (const instance of unplaced) {
    const entry = byGroup.get(instance.groupIndex);
    if (entry) {
      entry.count++;
    } else {
      byGroup.set(instance.groupIndex, { piece: instance.piece, count: 1 });
    }
  }
  return [...byGroup.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, { piece, count }]) => ({ ...piece, quantity: count }));
}

/**
 * Separa os retângulos livres restantes em sobras aproveitáveis (offcuts,
 * ambas dimensões >= minOffcutSize). O restante (sobras pequenas + kerf +
 * refilo) não precisa ser somado explicitamente: `waste` é calculado em
 * `optimize()` como o resíduo `área da chapa - área das peças - área dos
 * offcuts`, o que já inclui essas três perdas por construção.
 */
export function classifyFreeRects(freeRects: FreeRect[], minOffcutSize: number): Offcut[] {
  return freeRects
    .filter((rect) => rect.width >= minOffcutSize && rect.height >= minOffcutSize)
    .map((rect) => ({ x: rect.x, y: rect.y, width: rect.width, height: rect.height }));
}
