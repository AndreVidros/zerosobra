"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { useDraft } from "@/lib/draft/draft-context";
import { useAuth } from "@/lib/auth/auth-context";
import { consumeAnonymousUsage } from "@/lib/usage/anonymous-usage";
import { consumeQuota } from "@/app/actions/usage";
import { PieceRowForm } from "@/components/piece-row-form";
import { Button } from "@/components/ui/button";
import type { Piece } from "@/lib/optimizer";

export default function PecasPage() {
  const router = useRouter();
  const { email } = useAuth();
  const { draft, addPiece, updatePiece, removePiece } = useDraft();
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [gerando, setGerando] = useState(false);

  function handleSubmit(piece: Piece) {
    if (editingIndex !== null) {
      updatePiece(editingIndex, piece);
      setEditingIndex(null);
    } else {
      addPiece(piece);
    }
  }

  function handleRemove(index: number) {
    removePiece(index);
    if (editingIndex === index) setEditingIndex(null);
    else if (editingIndex !== null && index < editingIndex) setEditingIndex(editingIndex - 1);
  }

  const editingPiece = editingIndex !== null ? draft.pieces[editingIndex] : undefined;

  async function handleGerarPlano() {
    setGerando(true);

    if (!email) {
      const allowed = consumeAnonymousUsage();
      if (!allowed) {
        router.push(`/login?next=${encodeURIComponent("/pecas")}`);
        return;
      }
      router.push("/resultado");
      return;
    }

    const result = await consumeQuota();
    if (!result.allowed) {
      router.push("/assinar");
      return;
    }
    router.push("/resultado");
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 pt-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Peças</h1>
        <p className="text-sm text-muted-foreground">Adicione as peças que precisa cortar dessa chapa.</p>
      </div>

      <PieceRowForm
        key={editingIndex ?? "new"}
        initialValue={editingPiece}
        submitLabel={editingIndex !== null ? "Salvar" : "Adicionar peça"}
        onSubmit={handleSubmit}
        onCancel={editingIndex !== null ? () => setEditingIndex(null) : undefined}
      />

      {draft.pieces.length > 0 && (
        <div className="flex flex-col gap-2">
          {draft.pieces.map((piece, index) => (
            <div
              key={index}
              className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3"
            >
              <div className="flex flex-col">
                <span className="font-mono text-sm font-medium tabular-nums">
                  {piece.width} × {piece.height} mm{" "}
                  <span className="font-normal text-muted-foreground">× {piece.quantity}</span>
                </span>
                <span className="text-xs text-muted-foreground">
                  {piece.label ? `${piece.label} · ` : ""}
                  {piece.allowRotation ? "pode rotacionar" : "sem rotação"}
                </span>
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setEditingIndex(index)}
                  className="p-2 text-muted-foreground hover:text-foreground"
                  aria-label="Editar peça"
                >
                  <Pencil className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleRemove(index)}
                  className="p-2 text-muted-foreground hover:text-destructive"
                  aria-label="Remover peça"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Button size="lg" disabled={draft.pieces.length === 0 || gerando} onClick={handleGerarPlano} className="mt-auto">
        {gerando ? "Gerando…" : "Gerar plano de corte"}
      </Button>
    </div>
  );
}
