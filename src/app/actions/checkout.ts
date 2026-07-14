"use server";

import { Preference, PreApproval } from "mercadopago";
import { getMercadoPagoConfig } from "@/lib/mercadopago/client";
import { createClient } from "@/lib/supabase/server";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

type CheckoutResult = { ok: true; url: string } | { ok: false; error: string };

async function requireSession(): Promise<{ userId: string; email?: string }> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub as string | undefined;
  if (!sub) throw new Error("not_authenticated");
  return { userId: sub, email: data?.claims?.email as string | undefined };
}

/** Pacote avulso: R$19 por 5 planos, pagamento único via Checkout Pro (Preference). */
export async function createPackageCheckout(): Promise<CheckoutResult> {
  try {
    const { userId } = await requireSession();
    const preference = new Preference(getMercadoPagoConfig());

    const result = await preference.create({
      body: {
        items: [
          {
            id: "pacote-5-planos",
            title: "Zero Sobra — pacote de 5 planos de corte",
            quantity: 1,
            unit_price: 19,
            currency_id: "BRL",
          },
        ],
        external_reference: userId,
        back_urls: {
          success: `${SITE_URL}/assinar?status=sucesso`,
          failure: `${SITE_URL}/assinar?status=falha`,
          pending: `${SITE_URL}/assinar?status=pendente`,
        },
        notification_url: `${SITE_URL}/api/mercadopago/webhook`,
      },
    });

    const url = result.sandbox_init_point ?? result.init_point;
    return url ? { ok: true, url } : { ok: false, error: "sem_init_point" };
  } catch {
    return { ok: false, error: "erro" };
  }
}

/** Assinatura mensal ilimitada: R$39/mês recorrente via PreApproval. */
export async function createSubscriptionCheckout(): Promise<CheckoutResult> {
  try {
    const { userId, email } = await requireSession();
    const preApproval = new PreApproval(getMercadoPagoConfig());

    const result = await preApproval.create({
      body: {
        reason: "Zero Sobra — assinatura mensal",
        external_reference: userId,
        payer_email: email,
        back_url: `${SITE_URL}/assinar?status=sucesso`,
        auto_recurring: {
          frequency: 1,
          frequency_type: "months",
          transaction_amount: 39,
          currency_id: "BRL",
        },
        status: "pending",
      },
    });

    const url = result.init_point;
    return url ? { ok: true, url } : { ok: false, error: "sem_init_point" };
  } catch {
    return { ok: false, error: "erro" };
  }
}
