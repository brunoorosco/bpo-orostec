import ClientSelect from "@/components/ClientSelect";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Plus } from "lucide-react";
import { useSearch } from "wouter";
import { toast } from "sonner";
import BpoLayout from "@/components/BpoLayout";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { clientsAPI } from "@/lib/api-client";
import { balanceTextColor } from "@/lib/finance-colors";
import {
  addDays, currency, dueRanges, financialAccountsAPI, formatAccountDate, isInDueRange, todayInBrazil,
  useFinancialAccounts, type FinancialAccount, type FinancialAccountInput,
} from "@/lib/financial-accounts";

type Editor = { kind: "create" | "edit" | "settle" | "reverse"; account?: FinancialAccount };
const field = "mt-1.5 block h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const statuses = [
  { value: "open", label: "Em aberto" }, ...dueRanges,
  { value: "settled", label: "Baixadas" }, { value: "all", label: "Todas" },
];

export default function FinancialAccounts() {
  const { user } = useAuth();
  const canEdit = user?.canEditPortfolio ?? (user?.role === "ADMIN" || user?.role === "SUPER_ADMIN");
  const search = useSearch();
  const requestedStatus = new URLSearchParams(search).get("status");
  const [statusFilter, setStatus] = useState<string>();
  const status = statusFilter ?? (statuses.some(item => item.value === requestedStatus) ? requestedStatus! : "open");
  const [clientId, setClientId] = useState("");
  const [type, setType] = useState<"all" | FinancialAccountInput["type"]>("all");
  const [editor, setEditor] = useState<Editor | null>(null);

  const today = todayInBrazil();
  const end = addDays(today, 29);
  const queryClient = useQueryClient();
  const accounts = useFinancialAccounts(user?.email);
  const clients = useQuery({
    queryKey: ["financial-account-clients", user?.email],
    queryFn: () => clientsAPI.list({ includeOwnCompany: true }),
  });
  const mutation = useMutation({
    mutationFn: ({ editor, form }: { editor: Editor; form: FormData }) => {
      const account = editor.account;
      if (account && (editor.kind === "settle" || editor.kind === "reverse")) {
        return financialAccountsAPI.settle(account, editor.kind === "reverse" ? null : String(form.get("settledOn")));
      }
      const input: FinancialAccountInput = {
        type: form.get("type") === "SAIDA" ? "SAIDA" : "ENTRADA",
        description: String(form.get("description")),
        amount: String(form.get("amount")),
        dueDate: String(form.get("dueDate")),
        category: String(form.get("category")).trim() || null,
      };
      return account ? financialAccountsAPI.update(account, input)
        : financialAccountsAPI.create({ ...input, clientId: String(form.get("clientId")) });
    },
    onSuccess: async (_, { editor }) => {
      if (editor.kind === "settle" || editor.kind === "reverse") {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["cash-flow-movements"] }),
          queryClient.invalidateQueries({ queryKey: ["cash-flow-report"] }),
        ]);
      }
      await queryClient.invalidateQueries({ queryKey: ["financial-accounts"] });
      setEditor(null);
      toast.success({ create: "Conta cadastrada", edit: "Conta atualizada", settle: "Baixa registrada", reverse: "Baixa estornada" }[editor.kind]);
    },
    onError: () => void accounts.refetch(),
  });

  const scoped = (accounts.data ?? []).filter(account => !clientId || account.clientId === clientId);
  const visible = scoped.filter(account => (type === "all" || account.type === type) && isInDueRange(account, status, today));
  const forecast = scoped.reduce((totals, account) => {
    const due = account.dueDate.slice(0, 10);
    if (!account.settledOn && due >= today && due <= end) {
      totals[account.type] += Math.round(Number(account.amount) * 100);
    }
    return totals;
  }, { ENTRADA: 0, SAIDA: 0 });

  const editedAccount = editor?.account;
  const title = editor && {
    create: "Nova conta", edit: "Editar conta", settle: "Registrar baixa", reverse: "Estornar baixa",
  }[editor.kind];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editor && !mutation.isPending) mutation.mutate({ editor, form: new FormData(event.currentTarget) });
  }

  return (
    <BpoLayout>
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl font-bold sm:text-4xl">Contas a pagar e receber</h1>
            <p className="mt-2 text-sm text-muted-foreground">Controle os vencimentos da carteira e registre os valores pagos ou recebidos.</p>
          </div>
          {canEdit && <Button onClick={() => setEditor({ kind: "create" })} disabled={!clients.data?.length}><Plus aria-hidden="true" /> Nova conta</Button>}
        </header>

        <section aria-labelledby="forecast-title" className="rounded-2xl border bg-card p-5">
          <h2 id="forecast-title" className="flex items-center gap-2 font-semibold"><CalendarDays className="size-4" aria-hidden="true" /> Previsto para 30 dias</h2>
          <p className="mt-1 text-sm text-muted-foreground">{formatAccountDate(today)} a {formatAccountDate(end)} · Contas em aberto com vencimento no período</p>
          <dl className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              { label: "A receber", cents: forecast.ENTRADA, color: "text-finance-inflow" },
              { label: "A pagar", cents: forecast.SAIDA, color: "text-finance-outflow" },
              { label: "Resultado previsto", cents: forecast.ENTRADA - forecast.SAIDA, color: balanceTextColor(forecast.ENTRADA - forecast.SAIDA) },
            ].map(({ label, cents, color }) => (
              <div key={label} className="rounded-lg bg-background p-3">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className={`break-words text-lg font-semibold tabular-nums ${color}`}>{accounts.data ? currency.format(cents / 100) : "—"}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="account-list-title" className="overflow-hidden rounded-2xl border bg-card">
          <div className="space-y-4 border-b p-5">
            <h2 id="account-list-title" className="font-semibold">Agenda de contas</h2>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de conta">
              {([{ value: "all", label: "Todas" }, { value: "SAIDA", label: "A pagar" }, { value: "ENTRADA", label: "A receber" }] as const).map(item => (
                <Button key={item.value} type="button" size="sm" variant={type === item.value ? "default" : "outline"} aria-pressed={type === item.value} onClick={() => setType(item.value)}>{item.label}</Button>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="min-w-0 space-y-1.5">
                <label htmlFor="account-client-filter" className="text-sm font-medium">Cliente</label>
                <ClientSelect id="account-client-filter" clients={clients.data ?? []} value={clientId} onValueChange={setClientId} includeAll />
              </div>
              <label className="text-sm font-medium">Situação
                <select aria-label="Situação" className={field} value={status} onChange={event => setStatus(event.target.value)}>
                  {statuses.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
              </label>
            </div>
          </div>
          {clients.isError && <div className="p-5"><p role="alert">Não foi possível carregar os clientes.</p><Button variant="outline" size="sm" onClick={() => void clients.refetch()}>Tentar carregar clientes</Button></div>}
          {accounts.isPending ? <p role="status" className="p-5 text-sm">Carregando contas…</p> : accounts.isError ? (
            <div className="space-y-2 p-5">
              <p role="alert" className="text-sm">Não foi possível carregar as contas.</p>
              <Button variant="outline" size="sm" onClick={() => void accounts.refetch()}>Tentar novamente</Button>
            </div>
          ) : visible.length === 0 ? (
            <p className="p-5 text-sm text-muted-foreground">{clients.data?.length === 0 && canEdit ? "Cadastre uma empresa ou cliente para começar." : "Nenhuma conta para os filtros selecionados."}</p>
          ) : (
            <ul className="divide-y">
              {visible.map(account => (
                <li key={account.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="break-words text-sm font-semibold">{account.description}</p>
                    <p className="break-words text-xs text-muted-foreground">{account.client.name} · {account.type === "ENTRADA" ? "A receber" : "A pagar"}{account.category && ` · ${account.category}`}</p>
                  </div>
                  <div className="min-w-0 basis-36">
                    <p className={`font-semibold tabular-nums ${account.type === "ENTRADA" ? "text-finance-inflow" : "text-finance-outflow"}`}>{currency.format(Number(account.amount))}</p>
                    <p className="text-xs text-muted-foreground">
                      {account.settledOn ? `Baixada em ${formatAccountDate(account.settledOn)}`
                        : `${account.dueDate.slice(0, 10) < today ? "Vencida em" : "Vence em"} ${formatAccountDate(account.dueDate)}`}
                    </p>
                  </div>
                  {canEdit && (
                    <div className="flex flex-wrap gap-2">
                      {!account.settledOn && <Button variant="ghost" size="sm" onClick={() => setEditor({ kind: "edit", account })}>Editar</Button>}
                      <Button variant="outline" size="sm" onClick={() => setEditor({ kind: account.settledOn ? "reverse" : "settle", account })}>{account.settledOn ? "Estornar" : "Dar baixa"}</Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <Dialog open={!!editor} onOpenChange={open => {
          if (!open && !mutation.isPending) {
            setEditor(null);
            mutation.reset();
          }
        }}>
          {editor && (
            <DialogContent className="max-h-[85dvh] grid-cols-1 overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{title}</DialogTitle>
                <DialogDescription className="break-words">{editedAccount?.description ?? "Preencha os dados da conta e o vencimento."}</DialogDescription>
              </DialogHeader>
              <form className="min-w-0 space-y-4" onSubmit={submit}>
                {(editor.kind === "edit" || editor.kind === "create") && (
                  <>
                    {editor.kind === "create" && (
                      <div className="min-w-0 space-y-1.5">
                        <label htmlFor="account-client" className="text-sm font-medium">Cliente</label>
                        <ClientSelect id="account-client" name="clientId" clients={clients.data ?? []}
                          defaultValue={clientId} placeholder="Selecione o cliente" required />
                      </div>
                    )}
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-sm font-medium">Tipo
                        <select aria-label="Tipo" name="type" className={field} defaultValue={editedAccount?.type ?? (type === "ENTRADA" ? "ENTRADA" : "SAIDA")}>
                          <option value="SAIDA">A pagar</option>
                          <option value="ENTRADA">A receber</option>
                        </select>
                      </label>
                      <label className="text-sm font-medium">Valor (R$)
                        <Input className="mt-1.5" name="amount" type="number" step="0.01" min="0.01" max="9999999999999.99" defaultValue={editedAccount?.amount} required />
                      </label>
                    </div>
                    <label className="block text-sm font-medium">Descrição
                      <Input className="mt-1.5" name="description" required maxLength={255} defaultValue={editedAccount?.description} />
                    </label>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-sm font-medium">Vencimento
                        <Input className="mt-1.5" name="dueDate" type="date" defaultValue={editedAccount?.dueDate.slice(0, 10) ?? today} required />
                      </label>
                      <label className="text-sm font-medium">Categoria (opcional)
                        <Input className="mt-1.5" name="category" maxLength={100} defaultValue={editedAccount?.category ?? ""} />
                      </label>
                    </div>
                  </>
                )}
                {editor.kind === "settle" && <label className="block text-sm font-medium">Data do pagamento ou recebimento
                  <Input name="settledOn" type="date" max={today} defaultValue={today} className="mt-1.5" required />
                </label>}
                {editor.kind === "reverse" && <p className="text-sm text-muted-foreground">A movimentação gerada pela baixa será removida do caixa e a conta voltará a ficar em aberto.</p>}
                {mutation.isError && <p role="alert" className="text-sm text-destructive">Não foi possível salvar. Confira os dados ou reabra a conta para atualizar a versão.</p>}
                <DialogFooter>
                  <Button type="button" variant="outline" disabled={mutation.isPending} onClick={() => { setEditor(null); mutation.reset(); }}>Cancelar</Button>
                  <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Salvando…" : title}</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          )}
        </Dialog>
      </div>
    </BpoLayout>
  );
}
