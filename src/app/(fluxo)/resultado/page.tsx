"use client";

import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useDraft } from "@/lib/draft/draft-context";
import { optimize } from "@/lib/optimizer";
import { CutPlanSvg } from "@/components/cut-plan-svg";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function ResultadoPage() {
  const router = useRouter();
  const { draft, hydrated } = useDraft();

  useEffect(() => {
    if (!hydrated) return;
    if (!draft.sheet) {
      router.replace("/chapa");
      return;
    }
    if (draft.pieces.length === 0) {
      router.replace("/pecas");
    }
  }, [hydrated, draft.sheet, draft.pieces.length, router]);

  const plan = useMemo(() => {
    if (!draft.sheet || draft.pieces.length === 0) return null;
    return optimize(draft.sheet, draft.pieces, draft.config);
  }, [draft.sheet, draft.pieces, draft.config]);

  if (!draft.sheet || !plan) {
    return <div className="flex flex-1 items-center justify-center text-muted-foreground">Carregando…</div>;
  }

  const totalUnplaced = plan.unplacedPieces.reduce((sum, p) => sum + p.quantity, 0);

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 pt-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Resultado</h1>
          <p className="text-sm text-muted-foreground">
            {draft.sheet.width} × {draft.sheet.height} mm · {draft.sheet.material} {draft.sheet.thickness}mm
          </p>
        </div>
        <Badge className="h-auto shrink-0 bg-accent px-3 py-1.5 text-base text-accent-foreground">
          {plan.utilizationPct.toFixed(1)}%
        </Badge>
      </div>

      <div className="overflow-hidden rounded-xl border border-border">
        <CutPlanSvg sheet={draft.sheet} plan={plan} className="h-auto w-full" />
      </div>

      {totalUnplaced > 0 && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4">
          <p className="text-sm font-medium text-destructive">
            {totalUnplaced} peça{totalUnplaced > 1 ? "s" : ""} não coube{totalUnplaced > 1 ? "ram" : ""} nessa chapa
          </p>
          <ul className="mt-2 flex flex-col gap-1 text-sm text-muted-foreground">
            {plan.unplacedPieces.map((piece, index) => (
              <li key={index}>
                {piece.width} × {piece.height} mm × {piece.quantity}
                {piece.label ? ` — ${piece.label}` : ""}
              </li>
            ))}
          </ul>
        </div>
      )}

      {plan.offcuts.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold">Sobras aproveitáveis</h2>
          <ul className="mt-2 flex flex-col gap-1.5">
            {plan.offcuts.map((offcut, index) => (
              <li
                key={index}
                className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2 text-sm"
              >
                <span>Sobra {index + 1}</span>
                <span className="tabular-nums text-muted-foreground">
                  {Math.round(offcut.width)} × {Math.round(offcut.height)} mm
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Button size="lg" className="mt-auto" onClick={() => router.push("/compartilhar")}>
        Compartilhar
      </Button>
    </div>
  );
}
