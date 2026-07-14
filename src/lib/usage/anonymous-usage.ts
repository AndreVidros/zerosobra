const STORAGE_KEY = "zero-sobra:usage";
const FREE_LIMIT = 3;

interface UsageState {
  monthKey: string;
  count: number;
}

function currentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function readUsage(): UsageState {
  const monthKey = currentMonthKey();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { monthKey, count: 0 };
    const parsed = JSON.parse(raw) as UsageState;
    return parsed.monthKey === monthKey ? parsed : { monthKey, count: 0 };
  } catch {
    return { monthKey, count: 0 };
  }
}

/** Tenta consumir 1 unidade do free tier anônimo (localStorage). false = já estourou o limite do mês. */
export function consumeAnonymousUsage(): boolean {
  const usage = readUsage();
  if (usage.count >= FREE_LIMIT) return false;

  const next: UsageState = { monthKey: usage.monthKey, count: usage.count + 1 };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return true;
}
