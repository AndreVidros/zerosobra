"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { useDraft } from "@/lib/draft/draft-context";
import { DEFAULT_OPTIMIZER_CONFIG } from "@/lib/optimizer";
import { SheetShapePreview } from "@/components/sheet-shape-preview";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

interface SheetPreset {
  width: number;
  height: number;
}

const PRESETS: SheetPreset[] = [
  { width: 2400, height: 3300 },
  { width: 2134, height: 3658 },
  { width: 2140, height: 3300 },
  { width: 2400, height: 3600 },
  { width: 2400, height: 3210 },
];

const CUSTOM_SIZE = "personalizado";
const OUTRO = "outro";

function presetKey(preset: SheetPreset): string {
  return `${preset.width}x${preset.height}`;
}

const MATERIAIS_COMUNS = ["Incolor", "Fumê", "Verde", "Bronze"];
const ESPESSURAS_COMUNS = ["4", "6", "8", "10", "12"];

export default function ChapaPage() {
  const router = useRouter();
  const { draft, setSheet, setConfig, hydrated } = useDraft();

  const [sizeChoice, setSizeChoice] = useState<string>(presetKey(PRESETS[0]));
  const [width, setWidth] = useState(String(PRESETS[0].width));
  const [height, setHeight] = useState(String(PRESETS[0].height));

  const [materialChoice, setMaterialChoice] = useState<string>(MATERIAIS_COMUNS[0]);
  const [material, setMaterial] = useState(MATERIAIS_COMUNS[0]);

  const [thicknessChoice, setThicknessChoice] = useState<string>(ESPESSURAS_COMUNS[2]);
  const [thickness, setThickness] = useState(ESPESSURAS_COMUNS[2]);

  const [showAdvanced, setShowAdvanced] = useState(false);
  const [kerf, setKerf] = useState(String(DEFAULT_OPTIMIZER_CONFIG.kerf));
  const [trimMargin, setTrimMargin] = useState(String(DEFAULT_OPTIMIZER_CONFIG.trimMargin));
  const [minOffcutSize, setMinOffcutSize] = useState(String(DEFAULT_OPTIMIZER_CONFIG.minOffcutSize));

  // Preenche o formulário com o rascunho salvo, uma vez, quando o localStorage termina de carregar.
  useEffect(() => {
    if (!hydrated) return;
    if (draft.sheet) {
      const match = PRESETS.find((p) => p.width === draft.sheet!.width && p.height === draft.sheet!.height);
      setSizeChoice(match ? presetKey(match) : CUSTOM_SIZE);
      setWidth(String(draft.sheet.width));
      setHeight(String(draft.sheet.height));

      const materialMatch = MATERIAIS_COMUNS.includes(draft.sheet.material);
      setMaterialChoice(materialMatch ? draft.sheet.material : OUTRO);
      setMaterial(draft.sheet.material);

      const thicknessStr = String(draft.sheet.thickness);
      const thicknessMatch = ESPESSURAS_COMUNS.includes(thicknessStr);
      setThicknessChoice(thicknessMatch ? thicknessStr : OUTRO);
      setThickness(thicknessStr);
    }
    setKerf(String(draft.config.kerf));
    setTrimMargin(String(draft.config.trimMargin));
    setMinOffcutSize(String(draft.config.minOffcutSize));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  function handleSizeChoice(value: string) {
    setSizeChoice(value);
    if (value === CUSTOM_SIZE) return;
    const preset = PRESETS.find((p) => presetKey(p) === value);
    if (!preset) return;
    setWidth(String(preset.width));
    setHeight(String(preset.height));
  }

  function handleMaterialChoice(value: string) {
    setMaterialChoice(value);
    if (value !== OUTRO) setMaterial(value);
  }

  function handleThicknessChoice(value: string) {
    setThicknessChoice(value);
    if (value !== OUTRO) setThickness(value);
  }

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

  const kerfNum = Number(kerf);
  const trimMarginNum = Number(trimMargin);
  const minOffcutSizeNum = Number(minOffcutSize);
  const configValid = kerfNum >= 0 && trimMarginNum >= 0 && minOffcutSizeNum >= 0;

  useEffect(() => {
    if (!configValid) return;
    setConfig({ kerf: kerfNum, trimMargin: trimMarginNum, minOffcutSize: minOffcutSizeNum });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kerfNum, trimMarginNum, minOffcutSizeNum, configValid]);

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 pt-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Chapa</h1>
        <p className="text-sm text-muted-foreground">Escolha o tamanho e o material da chapa de vidro.</p>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="size">Tamanho</Label>
            <Select value={sizeChoice} onValueChange={handleSizeChoice}>
              <SelectTrigger id="size" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PRESETS.map((preset) => (
                  <SelectItem key={presetKey(preset)} value={presetKey(preset)}>
                    {preset.width} × {preset.height} mm
                  </SelectItem>
                ))}
                <SelectItem value={CUSTOM_SIZE}>Personalizado…</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {sizeChoice === CUSTOM_SIZE && (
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

          {widthNum > 0 && heightNum > 0 && (
            <div className="flex items-center justify-center rounded-lg bg-muted/50 py-3">
              <SheetShapePreview width={widthNum} height={heightNum} className="h-[150px] w-full max-w-[220px]" />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="material">Material</Label>
            <Select value={materialChoice} onValueChange={handleMaterialChoice}>
              <SelectTrigger id="material" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MATERIAIS_COMUNS.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
                <SelectItem value={OUTRO}>Outro…</SelectItem>
              </SelectContent>
            </Select>
            {materialChoice === OUTRO && (
              <Input
                value={material}
                onChange={(e) => setMaterial(e.target.value)}
                placeholder="ex: Laminado"
                className="mt-1"
              />
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="thickness">Espessura</Label>
            <Select value={thicknessChoice} onValueChange={handleThicknessChoice}>
              <SelectTrigger id="thickness" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ESPESSURAS_COMUNS.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t} mm
                  </SelectItem>
                ))}
                <SelectItem value={OUTRO}>Outra…</SelectItem>
              </SelectContent>
            </Select>
            {thicknessChoice === OUTRO && (
              <Input
                type="number"
                inputMode="decimal"
                value={thickness}
                onChange={(e) => setThickness(e.target.value)}
                placeholder="mm"
                className="mt-1"
              />
            )}
          </div>
        </CardContent>
      </Card>

      <div>
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="flex w-full items-center justify-between py-1 text-sm font-medium text-muted-foreground"
        >
          Configurações avançadas
          <ChevronDown className={cn("size-4 transition-transform", showAdvanced && "rotate-180")} />
        </button>

        {showAdvanced && (
          <Card className="mt-2">
            <CardContent className="flex flex-col gap-4">
              <p className="text-xs text-muted-foreground">
                Afetam quanto material é aproveitado. Os valores default (3mm de espessura de corte e 10mm de
                refilo) já refletem a prática real — mude só se souber o que está fazendo.
              </p>
              <div className="grid grid-cols-3 gap-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="kerf">Espess. corte (mm)</Label>
                  <Input id="kerf" type="number" inputMode="decimal" min={0} value={kerf} onChange={(e) => setKerf(e.target.value)} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="trim">Refilo (mm)</Label>
                  <Input
                    id="trim"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    value={trimMargin}
                    onChange={(e) => setTrimMargin(e.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="min-offcut">Sobra mín. (mm)</Label>
                  <Input
                    id="min-offcut"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    value={minOffcutSize}
                    onChange={(e) => setMinOffcutSize(e.target.value)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <Button size="lg" disabled={!sheetValid} onClick={() => router.push("/pecas")} className="mt-auto">
        Adicionar peças
      </Button>
    </div>
  );
}
