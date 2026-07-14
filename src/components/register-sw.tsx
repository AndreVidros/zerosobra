"use client";

import { useEffect } from "react";

/**
 * Registra o service worker só em produção — em dev o cache do SW só
 * atrapalha o hot-reload. Testar o comportamento offline com
 * `npm run build && npm start`.
 */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    navigator.serviceWorker.register("/sw.js").catch((err) => {
      console.error("Falha ao registrar o service worker:", err);
    });
  }, []);

  return null;
}
