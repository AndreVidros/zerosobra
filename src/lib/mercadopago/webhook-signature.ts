import crypto from "node:crypto";

/**
 * Valida a assinatura HMAC-SHA256 do webhook do Mercado Pago. Não existe
 * validador pronto no SDK — o formato é documentado, não implementado por
 * eles: https://www.mercadopago.com.br/developers (Webhooks > Notificações).
 *
 * Cuidado: `dataId` precisa estar em minúsculas no manifesto, e sandbox e
 * produção têm segredos de webhook DIFERENTES (copiar um pro outro é a causa
 * mais comum de "assinatura válida no teste, inválida em produção").
 */
export function verifyMercadoPagoSignature(params: {
  xSignature: string | null;
  xRequestId: string | null;
  dataId: string;
  secret: string;
}): boolean {
  const { xSignature, xRequestId, dataId, secret } = params;
  if (!xSignature || !xRequestId) return false;

  const parts = new Map<string, string>();
  for (const part of xSignature.split(",")) {
    const [key, value] = part.split("=");
    if (key && value) parts.set(key.trim(), value.trim());
  }

  const ts = parts.get("ts");
  const hash = parts.get("v1");
  if (!ts || !hash) return false;

  const manifest = `id:${dataId.toLowerCase()};request-id:${xRequestId};ts:${ts};`;
  const computed = crypto.createHmac("sha256", secret).update(manifest).digest("hex");

  const computedBuffer = Buffer.from(computed);
  const hashBuffer = Buffer.from(hash);
  if (computedBuffer.length !== hashBuffer.length) return false;

  return crypto.timingSafeEqual(computedBuffer, hashBuffer);
}
