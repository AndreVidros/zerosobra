"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Share2 } from "lucide-react";
import { useDraft } from "@/lib/draft/draft-context";
import { optimizeMultiSheet } from "@/lib/optimizer";
import { CutPlanSvg } from "@/components/cut-plan-svg";
import { Button } from "@/components/ui/button";

const WATERMARK_TEXT = "feito com Zero Sobra — zerosobra.app";
const EXPORT_WIDTH = 1600;
const FILE_NAME = "plano-de-corte-zero-sobra.png";

type ExportStatus = "gerando" | "pronto" | "erro";

function svgElementToPngBlob(svgEl: SVGSVGElement, aspectRatio: number, exportWidth: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const svgString = new XMLSerializer().serializeToString(svgEl);
    const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();

    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = exportWidth;
      canvas.height = Math.round(exportWidth * aspectRatio);
      const ctx = canvas.getContext("2d");
      URL.revokeObjectURL(url);
      if (!ctx) {
        reject(new Error("sem contexto de canvas"));
        return;
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("falha ao gerar PNG"));
      }, "image/png");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("falha ao carregar SVG"));
    };
    img.src = url;
  });
}

export default function CompartilharPage() {
  const router = useRouter();
  const { draft, hydrated } = useDraft();
  const containerRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [pngs, setPngs] = useState<{ blob: Blob; url: string }[]>([]);
  const [status, setStatus] = useState<ExportStatus>("gerando");
  const [canShareFiles, setCanShareFiles] = useState(false);

  useEffect(() => {
    if (!hydrated) return;
    if (!draft.sheet || draft.pieces.length === 0) {
      router.replace("/resultado");
    }
  }, [hydrated, draft.sheet, draft.pieces.length, router]);

  const result = useMemo(() => {
    if (!draft.sheet || draft.pieces.length === 0) return null;
    return optimizeMultiSheet(draft.sheet, draft.pieces, draft.config);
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

  // Serializa cada SVG (já com a marca d'água) e desenha num canvas pra virar PNG.
  useEffect(() => {
    if (!draft.sheet || !result || result.plans.length === 0) return;
    let cancelled = false;
    setStatus("gerando");

    async function generateAll() {
      try {
        const aspect = draft.sheet!.height / draft.sheet!.width;
        const blobs = await Promise.all(
          result!.plans.map((_, index) => {
            const svgEl = containerRefs.current[index]?.querySelector("svg");
            if (!svgEl) throw new Error("SVG não encontrado");
            return svgElementToPngBlob(svgEl, aspect, EXPORT_WIDTH);
          }),
        );
        if (cancelled) return;
        setPngs(blobs.map((blob) => ({ blob, url: URL.createObjectURL(blob) })));
        setStatus("pronto");
      } catch {
        if (!cancelled) setStatus("erro");
      }
    }

    generateAll();
    return () => {
      cancelled = true;
    };
  }, [draft.sheet, result]);

  useEffect(() => {
    return () => {
      pngs.forEach((png) => URL.revokeObjectURL(png.url));
    };
  }, [pngs]);

  function fileNameFor(index: number): string {
    return pngs.length === 1 ? FILE_NAME : FILE_NAME.replace(".png", `-chapa-${index + 1}.png`);
  }

  async function handleShareAll() {
    if (pngs.length === 0) return;
    const files = pngs.map((png, index) => new File([png.blob], fileNameFor(index), { type: "image/png" }));
    try {
      await navigator.share({ files, title: "Plano de corte — Zero Sobra" });
    } catch {
      // usuário cancelou o share sheet nativo — nada a fazer.
    }
  }

  function handleDownload(index: number) {
    const png = pngs[index];
    if (!png) return;
    const link = document.createElement("a");
    link.href = png.url;
    link.download = fileNameFor(index);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  if (!draft.sheet || !result) {
    return <div className="flex flex-1 items-center justify-center text-muted-foreground">Carregando…</div>;
  }

  const multi = result.plans.length > 1;

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 pt-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Compartilhar</h1>
        <p className="text-sm text-muted-foreground">
          {multi
            ? `Envie as ${result.plans.length} chapas pro WhatsApp ou baixe as imagens.`
            : "Envie o plano de corte pro WhatsApp ou baixe a imagem."}
        </p>
      </div>

      <div className="flex flex-col gap-6">
        {result.plans.map((plan, index) => (
          <div key={index} className="flex flex-col gap-2">
            {multi && <h2 className="text-sm font-semibold">Chapa {index + 1} de {result.plans.length}</h2>}
            <div
              ref={(el) => {
                containerRefs.current[index] = el;
              }}
              className="overflow-hidden rounded-xl border border-border"
            >
              <CutPlanSvg sheet={draft.sheet!} plan={plan} watermarkText={WATERMARK_TEXT} className="h-auto w-full" />
            </div>
            {multi && (
              <Button
                variant="outline"
                disabled={status !== "pronto"}
                onClick={() => handleDownload(index)}
              >
                <Download className="size-4" />
                Baixar chapa {index + 1}
              </Button>
            )}
          </div>
        ))}
      </div>

      {status === "gerando" && <p className="text-center text-sm text-muted-foreground">Gerando imagem…</p>}
      {status === "erro" && <p className="text-center text-sm text-destructive">Não deu pra gerar a imagem. Tenta de novo.</p>}

      <div className="mt-auto flex flex-col gap-3">
        {canShareFiles && (
          <Button size="lg" disabled={status !== "pronto"} onClick={handleShareAll}>
            <Share2 className="size-4" />
            {multi ? "Compartilhar todas" : "Compartilhar"}
          </Button>
        )}
        {!multi && (
          <Button size="lg" variant={canShareFiles ? "outline" : "default"} disabled={status !== "pronto"} onClick={() => handleDownload(0)}>
            <Download className="size-4" />
            Baixar imagem
          </Button>
        )}
      </div>
    </div>
  );
}
