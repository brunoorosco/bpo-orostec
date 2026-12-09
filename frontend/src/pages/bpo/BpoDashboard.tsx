import { dueRanges, isInDueRange, todayInBrazil, useFinancialAccounts } from "@/lib/financial-accounts";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight, CalendarDays, CheckCircle2, ClipboardList, FileText, Users, Wallet,
} from "lucide-react";
import { Link } from "wouter";
import BpoLayout from "@/components/BpoLayout";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api-client";

interface Client {
  id: string;
  name: string;
  plan: string;
  status: string;
  monthlyValue: number | string;
}

interface Reconciliation {
  id: string;
  client: { name: string } | null;
  period: string;
  status: string;
  dueDate: string | null;
}

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const calendar = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long" });
const deadline = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "UTC" });
const month = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
const clientStatus: Record<string, string> = { active: "Ativo", inactive: "Inativo", pending: "Pendente" };

const shortcuts = [
  { href: "/bpo/clients", label: "Clientes", description: "Consulte sua carteira", icon: Users },
  { href: "/bpo/cashflow", label: "Fluxo de caixa", description: "Acompanhe entradas e saídas", icon: Wallet },
  { href: "/bpo/reports", label: "Relatórios", description: "Consulte e exporte resultados", icon: FileText },
];

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset";

function LoadIssue({ loading, onRetry }: { loading: boolean; onRetry?: () => void }) {
  if (loading) {
    return <div role="status" className="p-5"><span className="sr-only">Carregando…</span><Skeleton className="h-12 w-full" /></div>;
  }
  return (
    <div className="space-y-3 p-5">
      <p role="alert" className="text-sm text-muted-foreground">Não foi possível carregar os dados.</p>
      <Button variant="outline" size="sm" onClick={onRetry}>Tentar novamente</Button>
    </div>
  );
}

export default function BpoDashboard() {
  const { user } = useAuth();
  const financialAccounts = useFinancialAccounts(user?.email);
  const brazilDate = todayInBrazil();
  const financialAgenda = financialAccounts.data ?? [];
  const clientsQuery = useQuery({
    queryKey: ["bpo-home", user?.email, "clients"],
    queryFn: async ({ signal }) => (await api.get<Client[]>("/clients", { signal })).data,
    staleTime: 0,
  });
  const reconciliationsQuery = useQuery({
    queryKey: ["bpo-home", user?.email, "reconciliations"],
    queryFn: async ({ signal }) => (await api.get<Reconciliation[]>("/reconciliations", { signal })).data,
    staleTime: 0,
  });

  const clients = clientsQuery.data ?? [];
  const reconciliations = reconciliationsQuery.data ?? [];
  const activeClients = clients.filter(client => client.status === "active");
  const monthlyValue = activeClients.reduce((sum, client) => sum + Number(client.monthlyValue), 0);
  const pending = reconciliations
    .filter(item => ["PENDING", "IN_PROGRESS", "DELAYED"].includes(item.status))
    .sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"));
  const completed = reconciliations.filter(item => item.status === "COMPLETED").length;
  const today = new Date();
  const todayKey = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())).toISOString().slice(0, 10);
  const firstName = user?.name?.trim().split(/\s+/)[0];
  const stats = [
    { label: "Clientes na carteira", value: clients.length, detail: `${activeClients.length} em atividade`, icon: Users, query: clientsQuery },
    { label: "Mensalidades contratadas", value: currency.format(monthlyValue), detail: "Soma dos planos de clientes ativos", icon: Wallet, query: clientsQuery },
    { label: "Conciliações em aberto", value: pending.length, detail: "Pendentes, em andamento ou atrasadas", icon: ClipboardList, query: reconciliationsQuery },
    { label: "Conciliações concluídas", value: completed, detail: "Total de todos os períodos", icon: CheckCircle2, query: reconciliationsQuery },
  ];

  return (
    <BpoLayout>
      <div className="mx-auto max-w-7xl space-y-8 pb-6">
        <header className="relative isolate overflow-hidden rounded-3xl bg-[#34344e] px-6 py-8 text-white shadow-sm sm:px-9 sm:py-10">
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-40 -z-10 h-96 w-96 rounded-full border border-white/15 bg-[#89a7b1]/20 shadow-[0_0_0_40px_#ffffff0e,0_0_0_80px_#ffffff08]" />
          <p className="mb-4 flex items-center gap-2 text-sm text-slate-200">
            <CalendarDays aria-hidden="true" className="size-4" />
            <time dateTime={todayKey}>{calendar.format(today)}</time>
          </p>
          <h1 className="break-words font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
            {firstName ? `Olá, ${firstName}` : "Início"}
          </h1>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-200 sm:text-base">
            Acompanhe sua carteira e veja quais conciliações precisam da sua atenção.
          </p>
          <Button asChild className="mt-6 bg-white text-[#34344e] hover:bg-slate-100 focus-visible:ring-white">
            <Link href="/bpo/reconciliation">Abrir conciliações <ArrowRight aria-hidden="true" className="size-4" /></Link>
          </Button>
        </header>

        <section aria-labelledby="summary-title">
          <h2 id="summary-title" className="mb-3 text-lg font-semibold">Visão geral</h2>
          <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map(({ label, value, detail, icon: Icon, query }) => (
              <div key={label} className="min-w-0 rounded-2xl border bg-card p-4 shadow-sm">
                <dt className="flex items-center gap-3 text-sm font-medium">
                  <span className="rounded-lg bg-muted p-2 text-foreground"><Icon aria-hidden="true" className="size-4" /></span>
                  {label}
                </dt>
                <dd className="mt-3 break-words text-2xl font-semibold tabular-nums">
                  {query.isPending ? <Skeleton className="h-8 w-20" /> : query.data ? value : "—"}
                </dd>
                <dd className="mt-1 text-xs leading-relaxed text-muted-foreground">{query.data ? detail : query.isPending ? "Carregando…" : "Dados indisponíveis"}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="financial-agenda-title" className="space-y-3 rounded-2xl border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="financial-agenda-title" className="text-lg font-semibold">Agenda financeira</h2>
            <Button asChild variant="outline" size="sm"><Link href="/bpo/contas">Ver contas <ArrowRight aria-hidden="true" className="size-4" /></Link></Button>
          </div>
          {financialAccounts.isPending && <p role="status" className="text-sm text-muted-foreground">Carregando vencimentos…</p>}
          {financialAccounts.isError && (
            <div className="flex flex-wrap items-center gap-2">
              <p role="alert" className="text-sm text-muted-foreground">Não foi possível carregar os vencimentos.</p>
              <Button variant="outline" size="sm" onClick={() => void financialAccounts.refetch()}>Tentar novamente</Button>
            </div>
          )}
          {financialAccounts.data && (
            <ul className="grid gap-2 sm:grid-cols-3">
              {dueRanges.map(({ value, label }) => (
                <li key={value}>
                  <Link href={`/bpo/contas?status=${value}`} className={`flex items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-3 text-sm hover:bg-muted ${focus}`}>
                    <span>{label}</span>
                    <span className={`font-semibold tabular-nums ${value === "overdue" ? "text-finance-outflow" : ""}`}>
                      {financialAgenda.filter(account => isInDueRange(account, value, brazilDate)).length}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="grid items-start gap-5 lg:grid-cols-[1.2fr_1fr]">
          <section aria-labelledby="pending-title" className="min-w-0 overflow-hidden rounded-2xl border bg-card shadow-sm">
            <div className="border-b p-5">
              <h2 id="pending-title" className="text-lg font-semibold">Conciliações para acompanhar</h2>
              <p className="mt-1 text-sm text-muted-foreground">Até cinco pendências, com os prazos mais próximos primeiro.</p>
            </div>
            {reconciliationsQuery.data === undefined ? (
              <LoadIssue loading={reconciliationsQuery.isPending || reconciliationsQuery.isFetching} onRetry={() => void reconciliationsQuery.refetch()} />
            ) : pending.length === 0 ? (
              <p className="p-5 text-sm text-muted-foreground">Nenhuma conciliação em aberto.</p>
            ) : (
              <ul className="divide-y">
                {pending.slice(0, 5).map(item => {
                  const due = item.dueDate?.slice(0, 10);
                  const overdue = item.status === "DELAYED" || Boolean(due && due < todayKey);
                  const status = overdue ? "Atrasada" : item.status === "IN_PROGRESS" ? "Em andamento" : "Pendente";
                  const periodLabel = /^\d{4}-(0[1-9]|1[0-2])$/.test(item.period)
                    ? month.format(new Date(`${item.period}-01T00:00:00Z`))
                    : item.period;
                  return (
                    <li key={item.id}>
                      <Link href={`/bpo/reconciliation/${item.id}`} className={`flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 hover:bg-muted/50 ${focus}`}>
                        <div className="min-w-0 flex-1 basis-32">
                          <p className="break-words text-sm font-semibold">{item.client?.name ?? "Cliente"}</p>
                          <p className="text-xs text-muted-foreground">{periodLabel}</p>
                        </div>
                        <div className="text-right">
                          <span className={`rounded-full px-2 py-1 text-xs font-medium ${overdue ? "bg-destructive text-destructive-foreground" : "bg-muted text-foreground"}`}>{status}</span>
                          <p className="mt-1.5 text-xs text-muted-foreground">
                            {due ? <>Prazo <time dateTime={due}>{deadline.format(new Date(due))}</time></> : "Sem prazo"}
                          </p>
                        </div>
                        <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section aria-labelledby="clients-title" className="min-w-0 overflow-hidden rounded-2xl border bg-card shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b p-5">
              <h2 id="clients-title" className="text-lg font-semibold">Clientes recentes</h2>
              <Button asChild variant="outline" size="sm">
                <Link href="/bpo/clients">Ver clientes <ArrowRight aria-hidden="true" className="size-4" /></Link>
              </Button>
            </div>
            {clientsQuery.data === undefined ? (
              <LoadIssue loading={clientsQuery.isPending || clientsQuery.isFetching} onRetry={() => void clientsQuery.refetch()} />
            ) : clients.length === 0 ? (
              <p className="p-5 text-sm text-muted-foreground">Nenhum cliente cadastrado na sua carteira.</p>
            ) : (
              <ul className="divide-y">
                {clients.slice(0, 5).map(client => (
                  <li key={client.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    <div className="min-w-0 flex-1 basis-32">
                      <p className="break-words text-sm font-semibold">{client.name}</p>
                      <p className="break-words text-xs text-muted-foreground">{client.plan}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium tabular-nums">{currency.format(Number(client.monthlyValue))}</p>
                      <p className="text-xs text-muted-foreground">{clientStatus[client.status] ?? client.status}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <nav aria-labelledby="shortcuts-title">
          <h2 id="shortcuts-title" className="mb-3 text-lg font-semibold">Acesso rápido</h2>
          <ul className="grid gap-3 md:grid-cols-3">
            {shortcuts.map(({ href, label, description, icon: Icon }) => (
              <li key={href}>
                <Link href={href} className={`flex h-full items-center gap-3 rounded-2xl border bg-card p-4 shadow-sm transition-colors hover:bg-muted/50 ${focus}`}>
                  <span className="rounded-xl bg-muted p-2.5"><Icon aria-hidden="true" className="size-5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{label}</span>
                    <span className="block text-xs text-muted-foreground">{description}</span>
                  </span>
                  <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </BpoLayout>
  );
}
