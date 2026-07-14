"use client";

import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { Piece } from "@/lib/optimizer";

export interface PieceRowFormProps {
  initialValue?: Piece;
  submitLabel: string;
  onSubmit: (piece: Piece) => void;
  onCancel?: () => void;
}

export function PieceRowForm({ initialValue, submitLabel, onSubmit, onCancel }: PieceRowFormProps) {
  const [width, setWidth] = useState(initialValue ? String(initialValue.width) : "");
  const [height, setHeight] = useState(initialValue ? String(initialValue.height) : "");
  const [quantity, setQuantity] = useState(initialValue ? String(initialValue.quantity) : "1");
  const [label, setLabel] = useState(initialValue?.label ?? "");
  const [allowRotation, setAllowRotation] = useState(initialValue?.allowRotation ?? true);

  useEffect(() => {
    setWidth(initialValue ? String(initialValue.width) : "");
    setHeight(initialValue ? String(initialValue.height) : "");
    setQuantity(initialValue ? String(initialValue.quantity) : "1");
    setLabel(initialValue?.label ?? "");
    setAllowRotation(initialValue?.allowRotation ?? true);
  }, [initialValue]);

  const widthNum = Number(width);
  const heightNum = Number(height);
  const quantityNum = Math.trunc(Number(quantity));
  const valid = widthNum > 0 && heightNum > 0 && quantityNum >= 1;

  function handleSubmit() {
    if (!valid) return;
    onSubmit({
      width: widthNum,
      height: heightNum,
      quantity: quantityNum,
      label: label.trim() || undefined,
      allowRotation,
    });
    if (!initialValue) {
      setWidth("");
      setHeight("");
      setQuantity("1");
      setLabel("");
      setAllowRotation(true);
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div className="grid grid-cols-3 gap-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="piece-width">Largura</Label>
          <Input
            id="piece-width"
            type="number"
            inputMode="decimal"
            value={width}
            onChange={(e) => setWidth(e.target.value)}
            placeholder="mm"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="piece-height">Altura</Label>
          <Input
            id="piece-height"
            type="number"
            inputMode="decimal"
            value={height}
            onChange={(e) => setHeight(e.target.value)}
            placeholder="mm"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="piece-qty">Qtd.</Label>
          <Input
            id="piece-qty"
            type="number"
            inputMode="numeric"
            min={1}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="piece-label">Rótulo (opcional)</Label>
        <Input id="piece-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="ex: porta box" />
      </div>

      <div className="flex items-center justify-between">
        <Label htmlFor="piece-rotation">Permite rotação</Label>
        <Switch id="piece-rotation" checked={allowRotation} onCheckedChange={setAllowRotation} />
      </div>

      <div className="flex gap-2">
        {onCancel && (
          <Button type="button" variant="outline" className="flex-1" onClick={onCancel}>
            Cancelar
          </Button>
        )}
        <Button type="button" className="flex-1" disabled={!valid} onClick={handleSubmit}>
          {submitLabel}
        </Button>
      </div>
    </div>
  );
}
