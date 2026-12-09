import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export interface FinancialAccountInput {
  type: "ENTRADA" | "SAIDA";
  description: string;
  amount: string;
  dueDate: string;
  category: string | null;
}

export interface FinancialAccount extends FinancialAccountInput {
  id: string;
  clientId: string;
  client: { id: string; name: string };
  settledOn: string | null;
  version: number;
}

export const financialAccountsAPI = {
  async create(input: FinancialAccountInput & { clientId: string }) {
    return (await api.post<FinancialAccount>("/financial-accounts", input)).data;
  },
  async update(account: FinancialAccount, input: FinancialAccountInput) {
    return (await api.put<FinancialAccount>(`/financial-accounts/${account.id}`, {
      ...input, version: account.version,
    })).data;
  },
  async settle(account: FinancialAccount, settledOn: string | null) {
    return (await api.put<FinancialAccount>(`/financial-accounts/${account.id}/settlement`, {
      settledOn, version: account.version,
    })).data;
  },
};

export function useFinancialAccounts(email?: string) {
  return useQuery({
    queryKey: ["financial-accounts", email],
    queryFn: async ({ signal }) => (await api.get<FinancialAccount[]>("/financial-accounts", { signal })).data,
    staleTime: 0,
  });
}

const saoPauloDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo", dateStyle: "short" });
const displayDate = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", dateStyle: "short" });
export const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function todayInBrazil() {
  return saoPauloDate.format(new Date());
}

export function addDays(date: string, days: number) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

export function formatAccountDate(date: string) {
  return displayDate.format(new Date(date));
}

export function isInDueRange(account: FinancialAccount, status: string, today: string) {
  if (status === "settled") return !!account.settledOn;
  if (status === "all") return true;
  if (account.settledOn) return false;

  const due = account.dueDate.slice(0, 10);
  if (status === "overdue") return due < today;
  if (status === "today") return due === today;
  if (status === "week") return due > today && due <= addDays(today, 7);
  return true;
}

export const dueRanges = [
  { value: "overdue", label: "Vencidas" },
  { value: "today", label: "Vencem hoje" },
  { value: "week", label: "Próximos 7 dias" },
];
