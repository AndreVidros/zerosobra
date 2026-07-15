import type { EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Troca o magic link por sessão. Suporta os dois formatos de link:
 * - `code` (fluxo padrão do template "Magic Link" do Supabase — o único
 *   disponível no plano free, que não permite customizar o template).
 * - `token_hash` + `type` (fluxo preferido, mais robusto a prefetch
 *   automático de link em clientes de e-mail corporativos — só funciona se
 *   o template for customizado, o que exige SMTP próprio ou plano pago).
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/chapa";

  const supabase = await createClient();

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      return NextResponse.redirect(new URL(next, request.url));
    }
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(next, request.url));
    }
  }

  return NextResponse.redirect(new URL("/login?erro=link_invalido", request.url));
}
