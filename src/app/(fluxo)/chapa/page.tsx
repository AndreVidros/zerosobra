"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useDraft } from "@/lib/draft/draft-context";
import { SheetPresetGrid, type SheetPreset } from "@/components/sheet-preset-grid";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const PRESETS: SheetPreset[] = [
  { width: 2400, height: 3300 },
  { width: 2134, height: 3658 },
  { width: 2140, height: 3300 },
  { width: 2400, height: 3600 },
  { width: 2400, height: 3210 },
];

const MATERIAIS_COMUNS = ["Incolor", "Fumê", "Verde", "Bronze"];
const ESPESSURAS_COMUNS = [4, 6, 8, 10, 12];

export default function ChapaPage() {
  const router = useRouter();
  const { draft, setSheet, hydrated } = useDraft();

  const [custom, setCustom] = useState(false);
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [thickness, setThickness] = useState("");
  const [material, setMaterial] = useState("");

  // Preenche o formulário com o rascunho salvo, uma vez, quando o localStorage termina de carregar.
  useEffect(() => {
    if (!hydrated || !draft.sheet) return;
    setWidth(String(draft.sheet.width));
    setHeight(String(draft.sheet.height));
    setThickness(String(draft.sheet.thickness));
    setMaterial(draft.sheet.material);
    setCustom(!PRESETS.some((p) => p.width === draft.sheet!.width && p.height === draft.sheet!.height));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  const widthNum = Number(width);
  const heightNum = Number(height);
  const thicknessNum = Number(thickness);
  const materialTrim = material.trim();
  const sheetValid = widthNum > 0 && heightNum > 0 && thicknessNum > 0 && materialTrim.length > 0;

  useEffect(() => {
    if (!sheetValid) return;
    setSheet({ width: widthNum, height: heightNum, thickness: thicknessNum, material: materialTrim });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [widthNum, heightNum, thicknessNum, materialTrim, sheetValid]);

  function selectPreset(preset: SheetPreset) {
    setCustom(false);
    setWidth(String(preset.width));
    setHeight(String(preset.height));
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 pt-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Chapa</h1>
        <p className="text-sm text-muted-foreground">Escolha o tamanho e o material da chapa de vidro.</p>
      </div>

      <SheetPresetGrid
        presets={PRESETS}
        selectedWidth={!custom ? widthNum : null}
        selectedHeight={!custom ? heightNum : null}
        customActive={custom}
        onSelect={selectPreset}
        onSelectCustom={() => setCustom(true)}
      />

      {custom && (
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="width">Largura (mm)</Label>
            <Input
              id="width"
              type="number"
              inputMode="decimal"
              value={width}
              onChange={(e) => setWidth(e.target.value)}
              placeholder="ex: 2400"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="height">Altura (mm)</Label>
            <Input
              id="height"
              type="number"
              inputMode="decimal"
              value={height}
              onChange={(e) => setHeight(e.target.value)}
              placeholder="ex: 3300"
            />
          </div>
        </div>
      )}

      <Card>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="material">Material</Label>
            <Input
              id="material"
              value={material}
              onChange={(e) => setMaterial(e.target.value)}
              placeholder="ex: Incolor"
            />
            <div className="flex flex-wrap gap-2 pt-1">
              {MATERIAIS_COMUNS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMaterial(m)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                    material === m
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:border-primary/50",
                  )}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="thickness">Espessura (mm)</Label>
            <Input
              id="thickness"
              type="number"
              inputMode="decimal"
              value={thickness}
              onChange={(e) => setThickness(e.target.value)}
              placeholder="ex: 8"
            />
            <div className="flex flex-wrap gap-2 pt-1">
              {ESPESSURAS_COMUNS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setThickness(String(t))}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                    thickness === String(t)
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:border-primary/50",
                  )}
                >
                  {t}mm
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Button size="lg" disabled={!sheetValid} onClick={() => router.push("/pecas")} className="mt-auto">
        Próximo
      </Button>
    </div>
  );
}
