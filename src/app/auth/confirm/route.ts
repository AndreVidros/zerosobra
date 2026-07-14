import type { EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Troca o magic link por sessão. Usa verifyOtp(token_hash) em vez de
 * exchangeCodeForSession(code) — este último é pro fluxo OAuth/PKCE e quebra
 * com prefetch automático de link em clientes de e-mail corporativos.
 *
 * Depende do template de e-mail "Magic Link" no painel Supabase apontar pra
 * cá com token_hash em vez do ConfirmationURL padrão — ver CLAUDE.md.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = searchParams.get("next") ?? "/chapa";

  if (tokenHash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      return NextResponse.redirect(new URL(next, request.url));
    }
  }

  return NextResponse.redirect(new URL("/login?erro=link_invalido", request.url));
}
