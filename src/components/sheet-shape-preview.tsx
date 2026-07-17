interface SheetShapePreviewProps {
  width: number;
  height: number;
  className?: string;
}

const CONTENT = 132;
const TOP_MARGIN = 34;
const RIGHT_MARGIN = 52;
const LEFT_MARGIN = 6;
const BOTTOM_MARGIN = 6;
const TICK = 5;

/**
 * Miniatura com as proporções reais da chapa escolhida, cotada como um
 * desenho técnico (linhas de cota + medida em mm) — o mesmo vocabulário
 * visual do plano de corte em /resultado, só que em ponto de partida.
 */
export function SheetShapePreview({ width, height, className }: SheetShapePreviewProps) {
  const scale = CONTENT / Math.max(width, height);
  const rectWidth = width * scale;
  const rectHeight = height * scale;
  const rectX = LEFT_MARGIN;
  const rectY = TOP_MARGIN + (CONTENT - rectHeight);

  const viewBoxWidth = LEFT_MARGIN + CONTENT + RIGHT_MARGIN;
  const viewBoxHeight = TOP_MARGIN + CONTENT + BOTTOM_MARGIN;

  const dimY = rectY - 14;
  const dimX = rectX + rectWidth + 14;

  return (
    <svg
      viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
      className={className}
      role="img"
      aria-label={`Proporção da chapa: ${width} por ${height} milímetros`}
      style={{ fontFamily: "var(--font-data)" }}
    >
      <rect x={rectX} y={rectY} width={rectWidth} height={rectHeight} fill="var(--card)" stroke="var(--primary)" strokeWidth={1.5} />

      {/* cota horizontal (largura) */}
      <line x1={rectX} y1={dimY} x2={rectX + rectWidth} y2={dimY} stroke="var(--muted-foreground)" strokeWidth={1} />
      <line x1={rectX} y1={dimY - TICK} x2={rectX} y2={dimY + TICK} stroke="var(--muted-foreground)" strokeWidth={1} />
      <line
        x1={rectX + rectWidth}
        y1={dimY - TICK}
        x2={rectX + rectWidth}
        y2={dimY + TICK}
        stroke="var(--muted-foreground)"
        strokeWidth={1}
      />
      <text x={rectX + rectWidth / 2} y={dimY - 8} textAnchor="middle" fontSize={11} fill="var(--foreground)">
        {width}
      </text>

      {/* cota vertical (altura) */}
      <line x1={dimX} y1={rectY} x2={dimX} y2={rectY + rectHeight} stroke="var(--muted-foreground)" strokeWidth={1} />
      <line x1={dimX - TICK} y1={rectY} x2={dimX + TICK} y2={rectY} stroke="var(--muted-foreground)" strokeWidth={1} />
      <line
        x1={dimX - TICK}
        y1={rectY + rectHeight}
        x2={dimX + TICK}
        y2={rectY + rectHeight}
        stroke="var(--muted-foreground)"
        strokeWidth={1}
      />
      <text
        x={dimX + 14}
        y={rectY + rectHeight / 2}
        textAnchor="middle"
        fontSize={11}
        fill="var(--foreground)"
        transform={`rotate(90 ${dimX + 14} ${rectY + rectHeight / 2})`}
      >
        {height}
      </text>
    </svg>
  );
}
