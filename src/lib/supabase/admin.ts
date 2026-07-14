import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Client com a service role key — ignora RLS. Só pra uso server-side em
 * contextos sem sessão de usuário (ex: webhook do Mercado Pago confirmando
 * um pagamento). NUNCA importar isso de um Client Component.
 */
export function createAdminClient() {
  return createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
