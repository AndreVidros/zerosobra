import { MercadoPagoConfig } from "mercadopago";

export function getMercadoPagoConfig(): MercadoPagoConfig {
  return new MercadoPagoConfig({ accessToken: process.env.MP_ACCESS_TOKEN! });
}
