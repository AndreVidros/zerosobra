"use client";

import { Suspense, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

type Status = "idle" | "enviando" | "enviado" | "erro";

function LoginForm() {
  const searchParams = useSearchParams();
  const next = searchParams.get("next") ?? "/chapa";
  const linkInvalido = searchParams.get("erro") === "link_invalido";

  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setStatus("enviando");

    const supabase = createClient();
    const redirectTo = `${window.location.origin}/auth/confirm?next=${encodeURIComponent(next)}`;
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: redirectTo },
    });

    setStatus(error ? "erro" : "enviado");
  }

  if (status === "enviado") {
    return (
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Confira seu e-mail</h1>
        <p className="text-sm text-muted-foreground">
          Mandamos um link de acesso pra <strong>{email}</strong>. Abre o e-mail e clica no link pra entrar.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Entrar</h1>
        <p className="text-sm text-muted-foreground">Digite seu e-mail e mandamos um link de acesso.</p>
      </div>

      {linkInvalido && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
          Esse link expirou ou já foi usado. Peça um novo abaixo.
        </p>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">E-mail</Label>
          <Input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="voce@exemplo.com"
          />
        </div>

        {status === "erro" && (
          <p className="text-sm text-destructive">Não deu pra enviar o link. Confere o e-mail e tenta de novo.</p>
        )}

        <Button type="submit" size="lg" disabled={status === "enviando"}>
          {status === "enviando" ? "Enviando…" : "Enviar link de acesso"}
        </Button>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
