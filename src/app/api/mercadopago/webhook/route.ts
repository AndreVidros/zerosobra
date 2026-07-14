import { NextResponse, type NextRequest } from "next/server";
import { Payment, PreApproval } from "mercadopago";
import { getMercadoPagoConfig } from "@/lib/mercadopago/client";
import { verifyMercadoPagoSignature } from "@/lib/mercadopago/webhook-signature";
import { createAdminClient } from "@/lib/supabase/admin";

const PACKAGE_CREDITS = 5;

/**
 * Webhook do Mercado Pago. Nunca confia no corpo da notificação como fonte de
 * verdade — sempre rebusca o recurso (payment/preapproval) na API deles pelo
 * id antes de decidir algo. Usa o client admin (service role) porque não há
 * sessão de usuário nessa request; é o próprio servidor confirmando um
 * pagamento de terceiro.
 */
export async function POST(request: NextRequest) {
  const xSignature = request.headers.get("x-signature");
  const xRequestId = request.headers.get("x-request-id");

  const body = (await request.json().catch(() => null)) as
    | { type?: string; data?: { id?: string } }
    | null;
  const url = new URL(request.url);
  const dataId = body?.data?.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id");
  const type = body?.type ?? url.searchParams.get("type") ?? url.searchParams.get("topic");

  if (!dataId || !type) {
    return NextResponse.json({ error: "payload_invalido" }, { status: 400 });
  }

  const validSignature = verifyMercadoPagoSignature({
    xSignature,
    xRequestId,
    dataId: String(dataId),
    secret: process.env.MP_WEBHOOK_SECRET!,
  });

  if (!validSignature) {
    return NextResponse.json({ error: "assinatura_invalida" }, { status: 401 });
  }

  const config = getMercadoPagoConfig();
  const admin = createAdminClient();

  if (type.includes("payment")) {
    const payment = await new Payment(config).get({ id: String(dataId) });

    if (payment.status === "approved" && payment.external_reference && payment.id) {
      await admin.from("subscriptions").upsert(
        {
          user_id: payment.external_reference,
          type: "package",
          status: "active",
          credits_remaining: PACKAGE_CREDITS,
          mercado_pago_id: String(payment.id),
        },
        { onConflict: "mercado_pago_id", ignoreDuplicates: true },
      );
    }
  } else if (type.includes("preapproval")) {
    const preApproval = await new PreApproval(config).get({ id: String(dataId) });

    if (preApproval.status === "authorized" && preApproval.external_reference && preApproval.id) {
      const periodEnd = new Date();
      periodEnd.setMonth(periodEnd.getMonth() + 1);

      await admin.from("subscriptions").upsert(
        {
          user_id: preApproval.external_reference,
          type: "subscription",
          status: "active",
          mercado_pago_id: String(preApproval.id),
          current_period_end: periodEnd.toISOString(),
        },
        { onConflict: "mercado_pago_id" },
      );
    }
  }

  return NextResponse.json({ received: true });
}
