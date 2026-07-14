"use server";

import { createClient } from "@/lib/supabase/server";
import type { MultiSheetPlan, OptimizerConfig, Piece, Sheet } from "@/lib/optimizer";

type SaveResult = { ok: true } | { ok: false; error: string };

export async function saveCutPlan(params: {
  sheet: Sheet;
  pieces: Piece[];
  config: OptimizerConfig;
  result: MultiSheetPlan;
}): Promise<SaveResult> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub as string | undefined;
  if (!userId) return { ok: false, error: "not_authenticated" };

  const { error } = await supabase.from("cut_plans").insert({
    user_id: userId,
    sheet: params.sheet,
    pieces: params.pieces,
    config: params.config,
    result: params.result,
  });

  return error ? { ok: false, error: error.message } : { ok: true };
}
