import type { ReactNode } from "react";
import { DraftProvider } from "@/lib/draft/draft-context";
import { StepProgress } from "@/components/step-progress";
import { SessionIndicator } from "@/components/session-indicator";
import { AuthProvider } from "@/lib/auth/auth-context";
import { createClient } from "@/lib/supabase/server";

export default async function FluxoLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = (data?.claims?.email as string | undefined) ?? null;

  return (
    <AuthProvider email={email}>
      <DraftProvider>
        <div className="flex min-h-full flex-1 flex-col">
          <SessionIndicator email={email ?? undefined} />
          <StepProgress />
          <main className="flex flex-1 flex-col px-4 pb-8">{children}</main>
        </div>
      </DraftProvider>
    </AuthProvider>
  );
}
