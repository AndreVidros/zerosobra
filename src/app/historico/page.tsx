import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { MultiSheetPlan, Sheet } from "@/lib/optimizer";

interface CutPlanRow {
  id: string;
  sheet: Sheet;
  result: MultiSheetPlan;
  created_at: string;
}

export default async function HistoricoPage() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  if (!claimsData?.claims) {
    redirect(`/login?next=${encodeURIComponent("/historico")}`);
  }

  const { data } = await supabase
    .from("cut_plans")
    .select("id, sheet, result, created_at")
    .order("created_at", { ascending: false });

  const plans = (data as CutPlanRow[] | null) ?? [];

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 pt-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Histórico</h1>
        <p className="text-sm text-muted-foreground">Seus planos de corte salvos.</p>
      </div>

      {plans.length === 0 && <p className="text-sm text-muted-foreground">Nenhum plano salvo ainda.</p>}

      <div className="flex flex-col gap-2">
        {plans.map((plan) => {
          const sheetCount = plan.result?.plans?.length ?? 1;
          return (
            <Link
              key={plan.id}
              href={`/historico/${plan.id}`}
              className="rounded-lg border border-border bg-card px-4 py-3 transition-colors hover:border-primary/40"
            >
              <p className="font-medium">
                {plan.sheet.width} × {plan.sheet.height} mm · {plan.sheet.material} {plan.sheet.thickness}mm
              </p>
              <p className="text-xs text-muted-foreground">
                {sheetCount} chapa{sheetCount > 1 ? "s" : ""} ·{" "}
                {new Date(plan.created_at).toLocaleDateString("pt-BR")}
              </p>
            </Link>
          );
        })}
      </div>

      <Link href="/chapa" className="text-sm font-medium text-primary hover:underline">
        Criar novo plano
      </Link>
    </div>
  );
}
