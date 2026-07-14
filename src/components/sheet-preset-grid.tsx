"use client";

import { cn } from "@/lib/utils";

export interface SheetPreset {
  width: number;
  height: number;
}

interface SheetPresetGridProps {
  presets: SheetPreset[];
  selectedWidth: number | null;
  selectedHeight: number | null;
  customActive: boolean;
  onSelect: (preset: SheetPreset) => void;
  onSelectCustom: () => void;
}

export function SheetPresetGrid({
  presets,
  selectedWidth,
  selectedHeight,
  customActive,
  onSelect,
  onSelectCustom,
}: SheetPresetGridProps) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {presets.map((preset) => {
        const active = !customActive && preset.width === selectedWidth && preset.height === selectedHeight;
        return (
          <button
            key={`${preset.width}x${preset.height}`}
            type="button"
            onClick={() => onSelect(preset)}
            className={cn(
              "rounded-xl border-2 p-4 text-left transition-colors",
              active ? "border-primary bg-primary/5" : "border-border hover:border-primary/40",
            )}
          >
            <div className="text-lg font-semibold tabular-nums">
              {preset.width} × {preset.height}
            </div>
            <div className="text-xs text-muted-foreground">mm</div>
          </button>
        );
      })}
      <button
        type="button"
        onClick={onSelectCustom}
        className={cn(
          "rounded-xl border-2 border-dashed p-4 text-left transition-colors",
          customActive ? "border-primary bg-primary/5" : "border-border hover:border-primary/40",
        )}
      >
        <div className="text-lg font-semibold">Personalizado</div>
        <div className="text-xs text-muted-foreground">outra medida</div>
      </button>
    </div>
  );
}
