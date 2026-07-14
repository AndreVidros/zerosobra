import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CutPlanSvg } from "@/components/cut-plan-svg";
import type { MultiSheetPlan, Sheet } from "@/lib/optimizer";

export default async function HistoricoDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  if (!claimsData?.claims) {
    redirect(`/login?next=${encodeURIComponent(`/historico/${id}`)}`);
  }

  const { data: plan } = await supabase.from("cut_plans").select("sheet, result, created_at").eq("id", id).single();
  if (!plan) notFound();

  const sheet = plan.sheet as Sheet;
  const result = plan.result as MultiSheetPlan;

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 pt-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Plano salvo</h1>
        <p className="text-sm text-muted-foreground">
          {sheet.width} × {sheet.height} mm · {sheet.material} {sheet.thickness}mm ·{" "}
          {new Date(plan.created_at).toLocaleDateString("pt-BR")}
        </p>
      </div>

      <div className="flex flex-col gap-6">
        {result.plans.map((sheetPlan, index) => (
          <div key={index} className="overflow-hidden rounded-xl border border-border">
            <CutPlanSvg sheet={sheet} plan={sheetPlan} className="h-auto w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
