import Link from "next/link";
import { signOut } from "@/app/actions/auth";

export function SessionIndicator({ email }: { email?: string }) {
  if (!email) {
    return (
      <div className="flex justify-end px-4 pt-3">
        <Link href="/login" className="text-xs font-medium text-muted-foreground hover:text-foreground">
          Entrar
        </Link>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-end gap-3 px-4 pt-3 text-xs text-muted-foreground">
      <Link href="/historico" className="font-medium hover:text-foreground">
        Histórico
      </Link>
      <span className="truncate">{email}</span>
      <form action={signOut}>
        <button type="submit" className="font-medium hover:text-foreground">
          Sair
        </button>
      </form>
    </div>
  );
}
