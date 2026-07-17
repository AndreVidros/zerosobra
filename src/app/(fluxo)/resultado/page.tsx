"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useDraft } from "@/lib/draft/draft-context";
import { useAuth } from "@/lib/auth/auth-context";
import { saveCutPlan } from "@/app/actions/cut-plans";
import { optimizeMultiSheet, type CutPlan, type Sheet } from "@/lib/optimizer";
import { CutPlanSvg } from "@/components/cut-plan-svg";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

function SheetResult({ sheet, plan, index, total }: { sheet: Sheet; plan: CutPlan; index: number; total: number }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">{total > 1 ? `Chapa ${index + 1} de ${total}` : "Chapa"}</h2>
        <Badge className="h-auto shrink-0 bg-accent px-2.5 py-1 font-mono text-sm tabular-nums text-accent-foreground">
          {plan.utilizationPct.toFixed(1)}%
        </Badge>
      </div>

      <div className="overflow-hidden rounded-xl border border-border">
        <CutPlanSvg sheet={sheet} plan={plan} className="h-auto w-full" />
      </div>

      {plan.offcuts.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {plan.offcuts.map((offcut, offcutIndex) => (
            <li
              key={offcutIndex}
              className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2 text-sm"
            >
              <span>Sobra {offcutIndex + 1}</span>
              <span className="font-mono tabular-nums text-muted-foreground">
                {Math.round(offcut.width)} × {Math.round(offcut.height)} mm
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function ResultadoPage() {
  const router = useRouter();
  const { email } = useAuth();
  const { draft, hydrated } = useDraft();
  const [salvando, setSalvando] = useState(false);
  const [salvo, setSalvo] = useState(false);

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

  const result = useMemo(() => {
    if (!draft.sheet || draft.pieces.length === 0) return null;
    return optimizeMultiSheet(draft.sheet, draft.pieces, draft.config);
  }, [draft.sheet, draft.pieces, draft.config]);

  if (!draft.sheet || !result) {
    return <div className="flex flex-1 items-center justify-center text-muted-foreground">Carregando…</div>;
  }

  async function handleSalvar() {
    if (!draft.sheet || !result) return;
    setSalvando(true);
    const outcome = await saveCutPlan({ sheet: draft.sheet, pieces: draft.pieces, config: draft.config, result });
    setSalvando(false);
    if (outcome.ok) setSalvo(true);
  }

  const sheetArea = draft.sheet.width * draft.sheet.height;
  const totalSheetArea = sheetArea * result.plans.length;
  const totalPlacedArea = result.plans.reduce(
    (sum, plan) => sum + plan.placements.reduce((s, p) => s + p.width * p.height, 0),
    0,
  );
  const overallPct = totalSheetArea > 0 ? (totalPlacedArea / totalSheetArea) * 100 : 0;
  const totalUnplaced = result.unplacedPieces.reduce((sum, p) => sum + p.quantity, 0);

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 pt-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Resultado</h1>
          <p className="font-mono text-sm tabular-nums text-muted-foreground">
            {draft.sheet.width} × {draft.sheet.height} mm · {draft.sheet.material} {draft.sheet.thickness}mm
          </p>
          {result.plans.length > 1 && (
            <p className="text-sm font-medium">
              {result.plans.length} chapas necessárias
            </p>
          )}
        </div>
        <Badge className="h-auto shrink-0 bg-accent px-3 py-1.5 font-mono text-base tabular-nums text-accent-foreground">
          {overallPct.toFixed(1)}%
        </Badge>
      </div>

      {totalUnplaced > 0 && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4">
          <p className="text-sm font-medium text-destructive">
            {totalUnplaced} peça{totalUnplaced > 1 ? "s" : ""} não coube{totalUnplaced > 1 ? "ram" : ""} em nenhuma
            chapa desse tamanho
          </p>
          <ul className="mt-2 flex flex-col gap-1 text-sm text-muted-foreground">
            {result.unplacedPieces.map((piece, index) => (
              <li key={index} className="font-mono tabular-nums">
                {piece.width} × {piece.height} mm × {piece.quantity}
                {piece.label ? ` — ${piece.label}` : ""}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col gap-8">
        {result.plans.map((plan, index) => (
          <SheetResult key={index} sheet={draft.sheet!} plan={plan} index={index} total={result.plans.length} />
        ))}
      </div>

      <div className="mt-auto flex flex-col gap-3">
        {email && (
          <Button variant="outline" disabled={salvando || salvo} onClick={handleSalvar}>
            {salvo ? "Salvo no histórico" : salvando ? "Salvando…" : "Salvar no histórico"}
          </Button>
        )}
        <Button size="lg" onClick={() => router.push("/compartilhar")}>
          Compartilhar
        </Button>
      </div>
    </div>
  );
}
