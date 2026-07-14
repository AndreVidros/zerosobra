import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AssinarClient } from "./assinar-client";

export default async function AssinarPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();

  if (!data?.claims) {
    redirect(`/login?next=${encodeURIComponent("/assinar")}`);
  }

  return <AssinarClient />;
}
