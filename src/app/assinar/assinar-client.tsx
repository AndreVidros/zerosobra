"use client";

import { useState } from "react";
import { createPackageCheckout, createSubscriptionCheckout } from "@/app/actions/checkout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type Loading = "assinatura" | "pacote" | null;

export function AssinarClient() {
  const [loading, setLoading] = useState<Loading>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function handle(kind: "assinatura" | "pacote") {
    setLoading(kind);
    setErro(null);

    const result = kind === "assinatura" ? await createSubscriptionCheckout() : await createPackageCheckout();

    if (!result.ok) {
      setErro("Não deu pra iniciar o pagamento. Tenta de novo em alguns segundos.");
      setLoading(null);
      return;
    }

    window.location.href = result.url;
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 pt-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Continuar gerando planos</h1>
        <p className="text-sm text-muted-foreground">Você já usou os 3 planos grátis desse mês. Escolha uma opção:</p>
      </div>

      {erro && <p className="text-sm text-destructive">{erro}</p>}

      <Card>
        <CardContent className="flex flex-col gap-3">
          <div>
            <h2 className="font-semibold">Assinatura mensal</h2>
            <p className="text-sm text-muted-foreground">Planos ilimitados, R$39/mês.</p>
          </div>
          <Button onClick={() => handle("assinatura")} disabled={loading !== null}>
            {loading === "assinatura" ? "Abrindo…" : "Assinar por R$39/mês"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col gap-3">
          <div>
            <h2 className="font-semibold">Pacote avulso</h2>
            <p className="text-sm text-muted-foreground">5 planos por R$19, sem mensalidade.</p>
          </div>
          <Button variant="outline" onClick={() => handle("pacote")} disabled={loading !== null}>
            {loading === "pacote" ? "Abrindo…" : "Comprar 5 planos por R$19"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
