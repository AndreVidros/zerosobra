"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Share2 } from "lucide-react";
import { useDraft } from "@/lib/draft/draft-context";
import { optimize } from "@/lib/optimizer";
import { CutPlanSvg } from "@/components/cut-plan-svg";
import { Button } from "@/components/ui/button";

const WATERMARK_TEXT = "feito com Zero Sobra — zerosobra.app";
const EXPORT_WIDTH = 1600;
const FILE_NAME = "plano-de-corte-zero-sobra.png";

type ExportStatus = "gerando" | "pronto" | "erro";

export default function CompartilharPage() {
  const router = useRouter();
  const { draft, hydrated } = useDraft();
  const containerRef = useRef<HTMLDivElement>(null);

  const [pngUrl, setPngUrl] = useState<string | null>(null);
  const [pngBlob, setPngBlob] = useState<Blob | null>(null);
  const [status, setStatus] = useState<ExportStatus>("gerando");
  const [canShareFiles, setCanShareFiles] = useState(false);

  useEffect(() => {
    if (!hydrated) return;
    if (!draft.sheet || draft.pieces.length === 0) {
      router.replace("/resultado");
    }
  }, [hydrated, draft.sheet, draft.pieces.length, router]);

  const plan = useMemo(() => {
    if (!draft.sheet || draft.pieces.length === 0) return null;
    return optimize(draft.sheet, draft.pieces, draft.config);
  }, [draft.sheet, draft.pieces, draft.config]);

  useEffect(() => {
    try {
      const probe = new File([], "probe.png", { type: "image/png" });
      setCanShareFiles(
        typeof navigator !== "undefined" && "share" in navigator && "canShare" in navigator && navigator.canShare({ files: [probe] }),
      );
    } catch {
      setCanShareFiles(false);
    }
  }, []);

  // Serializa o SVG (já com a marca d'água) e desenha num canvas pra virar PNG.
  useEffect(() => {
    if (!draft.sheet || !plan) return;
    const svgEl = containerRef.current?.querySelector("svg");
    if (!svgEl) return;

    setStatus("gerando");
    const svgString = new XMLSerializer().serializeToString(svgEl);
    const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    const svgUrl = URL.createObjectURL(svgBlob);
    const img = new Image();

    img.onload = () => {
      const aspect = draft.sheet!.height / draft.sheet!.width;
      const canvas = document.createElement("canvas");
      canvas.width = EXPORT_WIDTH;
      canvas.height = Math.round(EXPORT_WIDTH * aspect);
      const ctx = canvas.getContext("2d");
      URL.revokeObjectURL(svgUrl);
      if (!ctx) {
        setStatus("erro");
        return;
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        if (!blob) {
          setStatus("erro");
          return;
        }
        setPngBlob(blob);
        setPngUrl(URL.createObjectURL(blob));
        setStatus("pronto");
      }, "image/png");
    };
    img.onerror = () => {
      URL.revokeObjectURL(svgUrl);
      setStatus("erro");
    };
    img.src = svgUrl;
  }, [draft.sheet, plan]);

  async function handleShare() {
    if (!pngBlob) return;
    const file = new File([pngBlob], FILE_NAME, { type: "image/png" });
    try {
      await navigator.share({ files: [file], title: "Plano de corte — Zero Sobra" });
    } catch {
      // usuário cancelou o share sheet nativo — nada a fazer.
    }
  }

  function handleDownload() {
    if (!pngUrl) return;
    const link = document.createElement("a");
    link.href = pngUrl;
    link.download = FILE_NAME;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  if (!draft.sheet || !plan) {
    return <div className="flex flex-1 items-center justify-center text-muted-foreground">Carregando…</div>;
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 pt-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Compartilhar</h1>
        <p className="text-sm text-muted-foreground">Envie o plano de corte pro WhatsApp ou baixe a imagem.</p>
      </div>

      <div ref={containerRef} className="overflow-hidden rounded-xl border border-border">
        <CutPlanSvg sheet={draft.sheet} plan={plan} watermarkText={WATERMARK_TEXT} className="h-auto w-full" />
      </div>

      {status === "gerando" && <p className="text-center text-sm text-muted-foreground">Gerando imagem…</p>}
      {status === "erro" && <p className="text-center text-sm text-destructive">Não deu pra gerar a imagem. Tenta de novo.</p>}

      <div className="mt-auto flex flex-col gap-3">
        {canShareFiles && (
          <Button size="lg" disabled={status !== "pronto"} onClick={handleShare}>
            <Share2 className="size-4" />
            Compartilhar
          </Button>
        )}
        <Button size="lg" variant={canShareFiles ? "outline" : "default"} disabled={status !== "pronto"} onClick={handleDownload}>
          <Download className="size-4" />
          Baixar imagem
        </Button>
      </div>
    </div>
  );
}
