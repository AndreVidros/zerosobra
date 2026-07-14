import type { ReactNode } from "react";
import { DraftProvider } from "@/lib/draft/draft-context";
import { StepProgress } from "@/components/step-progress";

export default function FluxoLayout({ children }: { children: ReactNode }) {
  return (
    <DraftProvider>
      <div className="flex min-h-full flex-1 flex-col">
        <StepProgress />
        <main className="flex flex-1 flex-col px-4 pb-8">{children}</main>
      </div>
    </DraftProvider>
  );
}
