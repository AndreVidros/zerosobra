import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Revalida o token de sessão a cada request (senão ele expira e o usuário é
 * deslogado "do nada"). Não decide se a rota é protegida — isso é feito na
 * própria página (ex: `historico/page.tsx` redireciona se não tiver sessão).
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => supabaseResponse.cookies.set(name, value, options));
      },
    },
  });

  // Não adicionar lógica entre createServerClient() e getClaims() — pode
  // quebrar o refresh de token de um jeito difícil de depurar.
  await supabase.auth.getClaims();

  return supabaseResponse;
}
