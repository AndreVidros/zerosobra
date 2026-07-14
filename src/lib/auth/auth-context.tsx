"use client";

import { createContext, useContext, type ReactNode } from "react";

interface AuthContextValue {
  email: string | null;
}

const AuthContext = createContext<AuthContextValue>({ email: null });

/** Resolvido server-side no layout do fluxo e repassado aqui — sem fetch/flicker no client. */
export function AuthProvider({ email, children }: { email: string | null; children: ReactNode }) {
  return <AuthContext.Provider value={{ email }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
