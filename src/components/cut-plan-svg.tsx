import type { CutPlan, Piece, Sheet } from "@/lib/optimizer";

interface CutPlanSvgProps {
  sheet: Sheet;
  plan: CutPlan;
  /** Quando definido, desenha uma marca d'água discreta no rodapé do plano (usado na tela de compartilhar). */
  watermarkText?: string;
  className?: string;
}

const PIECE_COLORS = [
  "#0b5566",
  "#137a8f",
  "#4fa9bb",
  "#6b7a8f",
  "#8c6e4f",
  "#5c7a5c",
  "#7a5c7a",
  "#a0785a",
];

function pieceKey(piece: Piece): string {
  return piece.label?.trim() || `${piece.width}x${piece.height}`;
}

function buildColorMap(pieces: Piece[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const piece of pieces) {
    const key = pieceKey(piece);
    if (!map.has(key)) {
      map.set(key, PIECE_COLORS[map.size % PIECE_COLORS.length]);
    }
  }
  return map;
}

/**
 * Desenha o plano de corte em SVG usando mm como unidade do viewBox (não
 * pixels) — escala de forma responsiva por conta própria. O eixo Y do
 * domínio (0 = borda inferior da chapa) é invertido pro eixo Y do SVG
 * (0 = topo), senão o desenho sai de cabeça pra baixo.
 */
export function CutPlanSvg({ sheet, plan, watermarkText, className }: CutPlanSvgProps) {
  const colorMap = buildColorMap(plan.placements.map((p) => p.piece));
  const longestSide = Math.max(sheet.width, sheet.height);
  const labelFontSize = longestSide * 0.022;
  const dimFontSize = longestSide * 0.016;
  const minTextSize = longestSide * 0.06;
  const hatchSize = longestSide * 0.02;
  const strokeWidth = longestSide * 0.0015;

  function toSvgY(y: number, height: number): number {
    return sheet.height - y - height;
  }

  return (
    <svg
      viewBox={`0 0 ${sheet.width} ${sheet.height}`}
      className={className}
      role="img"
      aria-label={`Plano de corte com ${plan.utilizationPct.toFixed(1)}% de aproveitamento`}
      style={{ fontFamily: "var(--font-body), system-ui, sans-serif" }}
    >
      <defs>
        <pattern
          id="zs-offcut-hatch"
          width={hatchSize}
          height={hatchSize}
          patternTransform="rotate(45)"
          patternUnits="userSpaceOnUse"
        >
          <rect width={hatchSize} height={hatchSize} fill="#ebe6d9" />
          <line x1="0" y1="0" x2="0" y2={hatchSize} stroke="#e8a33d" strokeWidth={hatchSize * 0.22} opacity={0.6} />
        </pattern>
      </defs>

      <rect x={0} y={0} width={sheet.width} height={sheet.height} fill="#ffffff" stroke="#1c2128" strokeWidth={strokeWidth * 1.5} />

      {plan.placements.map((placement, index) => {
        const svgY = toSvgY(placement.y, placement.height);
        const color = colorMap.get(pieceKey(placement.piece)) ?? PIECE_COLORS[0];
        const showText = placement.width > minTextSize && placement.height > minTextSize;
        const centerX = placement.x + placement.width / 2;
        const centerY = svgY + placement.height / 2;

        return (
          <g key={index}>
            <rect
              x={placement.x}
              y={svgY}
              width={placement.width}
              height={placement.height}
              fill={color}
              stroke="#ffffff"
              strokeWidth={strokeWidth}
            />
            {showText && (
              <>
                <text
                  x={centerX}
                  y={centerY - labelFontSize * 0.35}
                  textAnchor="middle"
                  fontSize={labelFontSize}
                  fontWeight={600}
                  fill="#ffffff"
                >
                  {placement.piece.label || "Peça"}
                </text>
                <text
                  x={centerX}
                  y={centerY + dimFontSize * 1.2}
                  textAnchor="middle"
                  fontSize={dimFontSize}
                  fill="#ffffff"
                  opacity={0.85}
                  fontFamily="var(--font-data), monospace"
                >
                  {placement.width} × {placement.height}
                  {placement.rotated ? " ↻" : ""}
                </text>
              </>
            )}
          </g>
        );
      })}

      {plan.offcuts.map((offcut, index) => {
        const svgY = toSvgY(offcut.y, offcut.height);
        const showText = offcut.width > minTextSize && offcut.height > minTextSize;
        const centerX = offcut.x + offcut.width / 2;
        const centerY = svgY + offcut.height / 2;

        return (
          <g key={index}>
            <rect
              x={offcut.x}
              y={svgY}
              width={offcut.width}
              height={offcut.height}
              fill="url(#zs-offcut-hatch)"
              stroke="#ddd6c4"
              strokeWidth={strokeWidth}
            />
            {showText && (
              <text
                x={centerX}
                y={centerY}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={dimFontSize}
                fontWeight={600}
                fill="#6b6558"
                fontFamily="var(--font-data), monospace"
              >
                {offcut.width} × {offcut.height}
              </text>
            )}
          </g>
        );
      })}

      {watermarkText && (
        <text
          x={sheet.width / 2}
          y={sheet.height - longestSide * 0.012}
          textAnchor="middle"
          fontSize={longestSide * 0.014}
          fill="#1c2128"
          opacity={0.4}
        >
          {watermarkText}
        </text>
      )}
    </svg>
  );
}
