import { balanceTextColor } from "@/lib/finance-colors";
import { useState } from "react";
import { useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Download, RefreshCw } from "lucide-react";
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import BpoLayout from "@/components/BpoLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api, clientsAPI, type CashFlowSummary } from "@/lib/api-client";

interface CashFlowReport {
  summary: CashFlowSummary;
  granularity: "day" | "month";
  series: (CashFlowSummary & { period: string })[];
}

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const compact = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
const monthLabel = new Intl.DateTimeFormat("pt-BR", { month: "short", year: "2-digit", timeZone: "UTC" });
const selectorMonthLabel = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
const time = new Intl.DateTimeFormat("pt-BR", { timeStyle: "medium" });

function monthOptions() {
  const now = new Date();
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(Date.UTC(now.getFullYear(), now.getMonth() - index, 1));
    return { value: date.toISOString().slice(0, 7), label: selectorMonthLabel.format(date) };
  });
}

function periodLabel(value: string) {
  return value.length === 10
    ? `${value.slice(8, 10)}/${value.slice(5, 7)}`
    : monthLabel.format(new Date(`${value}-01`));
}

export default function Reports() {
  const search = useSearch();
  const [selectedClient, setSelectedClient] = useState("");
  const months = monthOptions();
  const [selectedMonth, setSelectedMonth] = useState(months[0].value);
  const [downloading, setDownloading] = useState(false);

  const clients = useQuery({ queryKey: ["cash-flow-targets"], queryFn: () => clientsAPI.list({ includeOwnCompany: true }), refetchOnWindowFocus: true });
  const available = clients.data ?? [];
  const hasClients = available.some(client => !client.isOwnCompany);
  const requestedClient = selectedClient || new URLSearchParams(search).get("clientId");
  const clientId = !clients.isError && available.some(client => client.id === requestedClient)
    ? requestedClient ?? ""
    : !clients.isError && available.length === 1 ? available[0].id : "";
  const [year, month] = selectedMonth.split("-").map(Number);
  const range = selectedMonth === "all" ? {} : {
    startDate: `${selectedMonth}-01`,
    endDate: new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10),
  };
  const params = { clientId, ...range };

  const report = useQuery({
    queryKey: ["cash-flow-report", params],
    queryFn: async ({ signal }) => (await api.get<CashFlowReport>("/reports/cashflow/data", { params, signal })).data,
    enabled: !!clientId,
    staleTime: 0,
    refetchInterval: 5000,
    refetchOnWindowFocus: "always",
    retry: false,
  });
  const data = report.isError ? undefined : report.data;

  async function downloadReport() {
    setDownloading(true);
    try {
      const response = await api.get<Blob>("/reports/cashflow", { params, responseType: "blob" });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = "fluxo-de-caixa.pdf";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast.error("Não foi possível baixar o PDF.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <BpoLayout>
      <div className="max-w-7xl mx-auto space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-charcoal font-serif">Relatórios financeiros</h1>
            <p className="mt-2 text-charcoal-light">Demonstrativo de fluxo de caixa</p>
          </div>
          <Button onClick={downloadReport} disabled={!clientId || downloading}>
            <Download className="mr-2 size-4" />
            {downloading ? "Gerando PDF…" : "Baixar PDF"}
          </Button>
        </header>

        {clients.isPending && <p role="status">Carregando clientes…</p>}
        {clients.isError && <p role="alert">Não foi possível carregar os clientes. <Button variant="link" onClick={() => void clients.refetch()}>Tentar novamente</Button></p>}
        {!clients.isPending && !clients.isError && available.length === 0 && <p>Nenhum cliente disponível para este acesso.</p>}
        {!clients.isError && available.length > 0 && (
          <div className="flex flex-wrap gap-4">
            {hasClients && <div className="w-full sm:w-72 space-y-2">
              <Label htmlFor="report-client">Empresa ou cliente</Label>
              <Select value={clientId} onValueChange={setSelectedClient}>
                <SelectTrigger id="report-client"><SelectValue placeholder="Selecione uma empresa ou cliente" /></SelectTrigger>
                <SelectContent>
                  {available.map(client => <SelectItem key={client.id} value={client.id}>{client.isOwnCompany ? "Minha empresa" : client.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>}
            <div className="w-full sm:w-56 space-y-2">
              <Label htmlFor="report-period">Período</Label>
              <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                <SelectTrigger id="report-period"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {months.map(option => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
                  <SelectItem value="all">Histórico completo</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        )}

        {clientId && (
          <Card className="bg-ivory border-gold/20">
            <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
              <div>
                <CardTitle className="font-serif text-2xl">Fluxo de caixa ao vivo</CardTitle>
                <p className="mt-2 text-sm text-charcoal-light">
                  {data ? `Última atualização às ${time.format(report.dataUpdatedAt)} · a cada 5 segundos` : "Atualização automática a cada 5 segundos"}
                </p>
              </div>
              <Button variant="outline" onClick={() => void report.refetch()} disabled={report.isFetching}>
                <RefreshCw className={`mr-2 size-4 ${report.isFetching ? "animate-spin" : ""}`} /> Atualizar
              </Button>
            </CardHeader>
            <CardContent>
              {report.isPending && <p role="status">Carregando movimentações…</p>}
              {report.isError && <p role="alert">Não foi possível atualizar este relatório. Tente novamente.</p>}
              {data && (
                <>
                  <dl className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
                    {[
                      ["Entradas", currency.format(data.summary.entradas), "text-finance-inflow"],
                      ["Saídas", currency.format(data.summary.saidas), "text-finance-outflow"],
                      ["Saldo do período", currency.format(data.summary.saldo), balanceTextColor(data.summary.saldo)],
                      ["Movimentações", data.summary.totalMovimentos, "text-foreground"],
                    ].map(([label, value, color]) => (
                      <div key={label} className="min-w-0 rounded border border-gold/20 bg-cream p-3">
                        <dt className="text-sm text-charcoal-light">{label}</dt>
                        <dd className={`break-words text-lg font-semibold tabular-nums ${color}`}>{value}</dd>
                      </div>
                    ))}
                  </dl>
                  {data.series.length === 0 ? <p>Nenhuma movimentação no período selecionado.</p> : (
                    <>
                      <div className="h-80 w-full min-w-0">
                        <ResponsiveContainer>
                          <ComposedChart data={data.series} accessibilityLayer margin={{ top: 8, right: 10, bottom: 6, left: 0 }}>
                            <CartesianGrid stroke="rgb(var(--border))" vertical={false} strokeDasharray="3 3" />
                            <XAxis dataKey="period" tickFormatter={periodLabel} minTickGap={16} tick={{ fontSize: 12, fill: "rgb(var(--foreground))" }} />
                            <YAxis tickFormatter={value => compact.format(value)} width={54} tick={{ fontSize: 12, fill: "rgb(var(--foreground))" }} />
                            <Tooltip contentStyle={{ backgroundColor: "rgb(var(--popover))", borderColor: "rgb(var(--border))" }} itemStyle={{ color: "rgb(var(--popover-foreground))" }} labelFormatter={periodLabel} formatter={value => currency.format(Number(value))} />
                            <Legend />
                            <Bar dataKey="entradas" name="Entradas" fill="rgb(var(--finance-inflow-bar))" isAnimationActive={false} />
                            <Bar dataKey="saidas" name="Saídas" fill="rgb(var(--finance-outflow-bar))" isAnimationActive={false} />
                            <Line dataKey="saldo" name="Saldo" stroke="rgb(var(--muted-foreground))" strokeDasharray="5 3" strokeWidth={2}
                              dot={({ cx, cy, payload }: { cx: number; cy: number; payload: { period: string; saldo: number } }) => (
                                <circle key={payload.period} cx={cx} cy={cy} r={4} stroke="rgb(var(--card))" strokeWidth={1.5}
                                  fill={payload.saldo > 0 ? "rgb(var(--finance-inflow))" : payload.saldo < 0 ? "rgb(var(--finance-outflow))" : "rgb(var(--muted-foreground))"} />
                              )} isAnimationActive={false} />
                          </ComposedChart>
                        </ResponsiveContainer>
                      </div>
                      <details className="mt-6">
                        <summary className="cursor-pointer text-sm font-medium">Ver valores por {data.granularity === "day" ? "dia" : "mês"}</summary>
                        <div className="mt-3 overflow-x-auto">
                          <table className="w-full text-left text-sm tabular-nums">
                            <thead><tr>{["Período", "Entradas", "Saídas", "Saldo"].map(label => <th key={label} scope="col" className="p-2">{label}</th>)}</tr></thead>
                            <tbody>
                              {data.series.map(row => (
                                <tr key={row.period} className="border-t">
                                  <th scope="row" className="whitespace-nowrap p-2 font-medium">{periodLabel(row.period)}</th>
                                  <td className="whitespace-nowrap p-2 text-finance-inflow">{currency.format(row.entradas)}</td>
                                  <td className="whitespace-nowrap p-2 text-finance-outflow">{currency.format(row.saidas)}</td>
                                  <td className={`whitespace-nowrap p-2 ${balanceTextColor(row.saldo)}`}>{currency.format(row.saldo)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </details>
                    </>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </BpoLayout>
  );
}
