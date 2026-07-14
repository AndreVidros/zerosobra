"use client";

import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const STEPS = [
  { path: "/chapa", label: "Chapa" },
  { path: "/pecas", label: "Peças" },
  { path: "/resultado", label: "Resultado" },
  { path: "/compartilhar", label: "Compartilhar" },
];

export function StepProgress() {
  const pathname = usePathname();
  const currentIndex = Math.max(
    0,
    STEPS.findIndex((step) => step.path === pathname),
  );

  return (
    <div className="w-full px-4 pt-4 pb-2">
      <div className="mx-auto flex max-w-md items-center gap-2">
        {STEPS.map((step, index) => (
          <div key={step.path} className="flex flex-1 flex-col items-center gap-1.5">
            <div
              className={cn(
                "h-1.5 w-full rounded-full transition-colors",
                index <= currentIndex ? "bg-primary" : "bg-muted",
              )}
            />
            <span
              className={cn(
                "text-xs font-medium",
                index === currentIndex ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {step.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
