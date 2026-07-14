"use server";

import { createClient } from "@/lib/supabase/server";

const FREE_LIMIT = 3;

function currentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

interface QuotaResult {
  allowed: boolean;
  reason: "subscription" | "package" | "free_tier" | "limit_reached" | "not_authenticated" | "error";
}

/** Confere e consome a cota do usuário logado (assinatura > pacote > free tier), via RPC atômica no banco. */
export async function consumeQuota(): Promise<QuotaResult> {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  if (!claimsData?.claims) {
    return { allowed: false, reason: "not_authenticated" };
  }

  const { data, error } = await supabase.rpc("check_and_consume_quota", {
    p_month_key: currentMonthKey(),
    p_free_limit: FREE_LIMIT,
  });

  if (error || !data) {
    return { allowed: false, reason: "error" };
  }

  return data as QuotaResult;
}
