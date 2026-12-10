import StatementImport from "./StatementImport";
import TransactionMatch, { type CashMovementMatch } from "./TransactionMatch";
import { formatAccountDate } from "@/lib/financial-accounts";
import { useAuth } from "@/hooks/useAuth";
import { useState } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AlertTriangle, Check, Clock, ArrowLeft, Building2, Search } from "lucide-react";
import { toast } from "sonner";
import BpoLayout from "@/components/BpoLayout";
import { api } from "@/lib/api-client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

interface ClientRef {
  id: string;
  name: string;
}

interface Reconciliation {
  id: string;
  clientId: string;
  client: ClientRef;
  bank: string;
  account: string | null;
  period: string;
  startBalance: number;
  endBalance: number | null;
  bankBalance: number | null;
  systemBalance: number | null;
  difference: number | null;
  status: string;
  responsible: string | null;
  startDate: string;
  dueDate: string | null;
  completedAt: string | null;
  observations: string | null;
}

interface ReconciliationTransaction {
  id: string;
  reconciliationId: string;
  date: string;
  description: string;
  type: "CREDIT" | "DEBIT";
  amount: number;
  category: string | null;
  document: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  observation: string | null;
  importKey: string | null;
  cashFlowMovement: CashMovementMatch | null;
}

interface ReconciliationDetailData extends Reconciliation {
  transactions: ReconciliationTransaction[];
  divergences: { id: string; description: string; status: string }[];
}

export default function ReconciliationDetail() {
  const { user } = useAuth();
  const canEdit = user?.canEditPortfolio ?? (user?.role === "ADMIN" || user?.role === "SUPER_ADMIN");
  const [loc, navigate] = useLocation();
  const id = loc.split("/").filter(Boolean).pop() || null;
  const queryClient = useQueryClient();
  const [descriptionFilter, setDescriptionFilter] = useState("");
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    status: "PENDING",
    responsible: "",
    observations: "",
    endBalance: "",
    bankBalance: "",
    systemBalance: "",
    dueDate: "",
  });

  const { data: reconciliation, isLoading } = useQuery<ReconciliationDetailData>({
    queryKey: ["reconciliations", user?.email, id],
    queryFn: async () => (await api.get(`/reconciliations/${id}`)).data,
    enabled: !!id,
  });

  const updateMutation = useMutation({
    mutationFn: async (data: Partial<Reconciliation> & { endBalance?: number | null }) =>
      (await api.put<Reconciliation>(`/reconciliations/${id}`, data)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["reconciliations"] });
      toast.success("Conciliação atualizada!");
      setIsEditDialogOpen(false);
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Erro ao atualizar"),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-gold border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!reconciliation) {
    return (
      <div className="text-center py-16">
        <p className="text-charcoal">Conciliação não encontrada</p>
        <Button variant="outline" className="mt-4 border-gold/30" onClick={() => navigate("/bpo/reconciliation")}>
          Voltar
        </Button>
      </div>
    );
  }

  const transactions = reconciliation.transactions || [];
  const filtered = transactions.filter((t) => {
    if (!descriptionFilter) return true;
    const term = descriptionFilter.toLowerCase();
    return (
      t.description.toLowerCase().includes(term) ||
      new Date(t.date).toLocaleDateString("pt-BR").includes(descriptionFilter) ||
      t.category?.toLowerCase().includes(term)
    );
  });

  const statusConfig: Record<string, { label: string; className: string; icon: typeof Clock }> = {
    PENDING: { label: "Pendente", className: "bg-amber-100 text-amber-800 border-amber-300", icon: Clock },
    IN_PROGRESS: { label: "Em Andamento", className: "bg-blue-100 text-blue-800 border-blue-300", icon: Search },
    COMPLETED: { label: "Concluída", className: "bg-emerald-100 text-emerald-800 border-emerald-300", icon: Check },
    DELAYED: { label: "Atrasada", className: "bg-red-100 text-red-800 border-red-300", icon: AlertTriangle },
  };
  const status = statusConfig[reconciliation.status] || statusConfig.PENDING;
  const StatusIcon = status.icon;

  const fmt = (n: number | null | undefined) =>
    Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  const openEdit = () => {
    setEditForm({
      status: reconciliation.status,
      responsible: reconciliation.responsible || "",
      observations: reconciliation.observations || "",
      endBalance: reconciliation.endBalance != null ? String(reconciliation.endBalance) : "",
      bankBalance: reconciliation.bankBalance != null ? String(reconciliation.bankBalance) : "",
      systemBalance: reconciliation.systemBalance != null ? String(reconciliation.systemBalance) : "",
      dueDate: reconciliation.dueDate ? reconciliation.dueDate.split("T")[0] : "",
    });
    setIsEditDialogOpen(true);
  };

  const handleUpdate = () => {
    updateMutation.mutate({
      status: editForm.status as any,
      responsible: editForm.responsible || null,
      observations: editForm.observations || null,
      endBalance: editForm.endBalance ? parseFloat(editForm.endBalance) : null,
      bankBalance: editForm.bankBalance ? parseFloat(editForm.bankBalance) : null,
      systemBalance: editForm.systemBalance ? parseFloat(editForm.systemBalance) : null,
      dueDate: editForm.dueDate || null,
    });
  };

  return (
    <BpoLayout>
      <div className="max-w-7xl mx-auto">
        <Button variant="ghost" size="sm" className="mb-4 text-charcoal-light hover:text-charcoal" onClick={() => navigate("/bpo/reconciliation")}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Voltar para Conciliações
        </Button>

        <div className="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-charcoal mb-1" style={{ fontFamily: "'Playfair Display', serif" }}>
              Conciliação {reconciliation.period}
            </h1>
            <div className="flex items-center gap-4 text-sm text-charcoal-light">
              <span className="flex items-center gap-1">
                <Building2 className="w-4 h-4" />
                {reconciliation.client?.name}
              </span>
              {reconciliation.responsible && (
                <span className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  {reconciliation.responsible}
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge className={`text-sm px-3 py-1 border ${status.className}`}>
              <StatusIcon className="w-4 h-4 mr-1" />
              {status.label}
            </Badge>
            {canEdit && (<Button variant="outline" size="sm" className="border-gold/30 hover:bg-gold/10" onClick={openEdit}>
              Editar
            </Button>)}
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-8">
          <Card className="luxury-card bg-ivory border-gold/20">
            <CardHeader className="pb-2">
              <p className="text-sm text-charcoal-light">Saldo Inicial</p>
              <p className="text-2xl font-bold text-charcoal">{fmt(reconciliation.startBalance)}</p>
            </CardHeader>
          </Card>
          <Card className="luxury-card bg-ivory border-gold/20">
            <CardHeader className="pb-2">
              <p className="text-sm text-charcoal-light">Saldo Final</p>
              <p className={`text-2xl font-bold ${reconciliation.endBalance ? "text-charcoal" : "text-charcoal-light italic"}`}>
                {reconciliation.endBalance != null ? fmt(reconciliation.endBalance) : "—"}
              </p>
            </CardHeader>
          </Card>
          <Card className="luxury-card bg-ivory border-gold/20">
            <CardHeader className="pb-2">
              <p className="text-sm text-charcoal-light">Saldo Banco</p>
              <p className={`text-2xl font-bold ${reconciliation.bankBalance ? "text-charcoal" : "text-charcoal-light italic"}`}>
                {reconciliation.bankBalance != null ? fmt(reconciliation.bankBalance) : "—"}
              </p>
            </CardHeader>
          </Card>
          <Card className="luxury-card bg-ivory border-gold/20">
            <CardHeader className="pb-2">
              <p className="text-sm text-charcoal-light">Saldo Sistema</p>
              <p className={`text-2xl font-bold ${reconciliation.systemBalance ? "text-charcoal" : "text-charcoal-light italic"}`}>
                {reconciliation.systemBalance != null ? fmt(reconciliation.systemBalance) : "—"}
              </p>
            </CardHeader>
          </Card>
          <Card className="luxury-card bg-ivory border-gold/20">
            <CardHeader className="pb-2">
              <p className="text-sm text-charcoal-light">Diferença</p>
              <p className={`text-2xl font-bold ${
                reconciliation.difference != null ? (Number(reconciliation.difference) >= 0 ? "text-emerald-600" : "text-red-600") : "text-charcoal-light italic"
              }`}>
                {reconciliation.difference != null ? fmt(reconciliation.difference) : "—"}
              </p>
            </CardHeader>
          </Card>
        </div>

        {reconciliation.observations && (
          <Card className="luxury-card bg-ivory border-gold/20 mb-8">
            <CardHeader>
              <CardTitle className="text-lg font-bold text-charcoal" style={{ fontFamily: "'Playfair Display', serif" }}>
                Observações
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0 text-charcoal-light">{reconciliation.observations}</CardContent>
          </Card>
        )}

        <section aria-labelledby="divergences-title" className="mb-8 rounded-lg border bg-card p-5">
          <h2 id="divergences-title" className="font-semibold">Divergências</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {reconciliation.transactions.filter(t => t.importKey && !t.cashFlowMovement).length} transação(ões) importada(s) sem vínculo.
          </p>
          {!!reconciliation.divergences?.length && (
            <ul className="mt-3 divide-y">
              {reconciliation.divergences.map(item => (
                <li key={item.id} className="break-words py-2 text-sm">{item.description} · {item.status}</li>
              ))}
            </ul>
          )}
        </section>

        <Card className="luxury-card bg-ivory border-gold/20">
          <CardHeader>
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <CardTitle className="text-xl font-bold text-charcoal" style={{ fontFamily: "'Playfair Display', serif" }}>
                Transações
                <span className="ml-2 text-sm font-normal text-charcoal-light">({filtered.length})</span>
              </CardTitle>
              {canEdit && reconciliation.status !== "COMPLETED" && <StatementImport reconciliationId={reconciliation.id} />}
              <div className="relative w-full md:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-charcoal-light" />
                <Input
                  value={descriptionFilter}
                  onChange={(e) => setDescriptionFilter(e.target.value)}
                  placeholder="Filtrar transações..."
                  className="pl-9 bg-cream border-gold/20"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            {filtered.length === 0 ? (
              <p className="text-center py-8 text-charcoal-light italic">Nenhuma transação encontrada</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-cream border-gold/10">
                    <TableHead>Data</TableHead>
                    <TableHead>Descrição</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Categoria</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                    <TableHead>Status</TableHead>
                    {canEdit && reconciliation.status !== "COMPLETED" && <TableHead>Vínculo</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((t) => (
                    <TableRow key={t.id} className="border-gold/10 hover:bg-cream/50">
                      <TableCell>{t.importKey ? formatAccountDate(t.date) : new Date(t.date).toLocaleDateString("pt-BR")}</TableCell>
                      <TableCell>{t.description}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={t.type === "CREDIT" ? "border-emerald-300 text-emerald-700" : "border-red-300 text-red-700"}>
                          {t.type === "CREDIT" ? "Crédito" : "Débito"}
                        </Badge>
                      </TableCell>
                      <TableCell>{t.category || "—"}</TableCell>
                      <TableCell className={`text-right font-semibold ${t.type === "CREDIT" ? "text-emerald-700" : "text-red-600"}`}>
                        {fmt(t.amount)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={
                          (t.cashFlowMovement || (!t.importKey && t.status === "APPROVED")) ? "border-emerald-300 text-emerald-700" :
                          t.status === "REJECTED" ? "border-red-300 text-red-700" : "border-amber-300 text-amber-700"
                        }>{t.cashFlowMovement ? "Conciliada" : t.importKey ? "Pendente" : t.status}</Badge>
                      </TableCell>
                      {canEdit && reconciliation.status !== "COMPLETED" && (
                        <TableCell>
                          <TransactionMatch endpoint={`/reconciliations/${reconciliation.id}/transactions/${t.id}`} movement={t.cashFlowMovement} />
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className="sm:max-w-[600px] bg-ivory border-gold/30">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold text-charcoal" style={{ fontFamily: "'Playfair Display', serif" }}>
                Editar Conciliação
              </DialogTitle>
              <DialogDescription className="text-charcoal-light">Atualize os detalhes da conciliação</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label className="text-charcoal font-semibold" htmlFor="status">Status</Label>
                <select
                  id="status"
                  className="w-full rounded-sm border border-gold/20 bg-cream px-3 py-2 text-sm"
                  value={editForm.status}
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                >
                  <option value="PENDING">Pendente</option>
                  <option value="IN_PROGRESS">Em Andamento</option>
                  <option value="COMPLETED">Concluída</option>
                  <option value="DELAYED">Atrasada</option>
                </select>
              </div>
              <div className="grid gap-2">
                <Label className="text-charcoal font-semibold" htmlFor="responsible">Responsável</Label>
                <Input id="responsible" value={editForm.responsible} onChange={(e) => setEditForm({ ...editForm, responsible: e.target.value })} className="bg-cream border-gold/20" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label className="text-charcoal font-semibold" htmlFor="endBalance">Saldo Final</Label>
                  <Input id="endBalance" value={editForm.endBalance} onChange={(e) => setEditForm({ ...editForm, endBalance: e.target.value })} className="bg-cream border-gold/20" />
                </div>
                <div className="grid gap-2">
                  <Label className="text-charcoal font-semibold" htmlFor="bankBalance">Saldo Banco</Label>
                  <Input id="bankBalance" value={editForm.bankBalance} onChange={(e) => setEditForm({ ...editForm, bankBalance: e.target.value })} className="bg-cream border-gold/20" />
                </div>
                <div className="grid gap-2">
                  <Label className="text-charcoal font-semibold" htmlFor="systemBalance">Saldo Sistema</Label>
                  <Input id="systemBalance" value={editForm.systemBalance} onChange={(e) => setEditForm({ ...editForm, systemBalance: e.target.value })} className="bg-cream border-gold/20" />
                </div>
                <div className="grid gap-2">
                  <Label className="text-charcoal font-semibold" htmlFor="dueDate">Data Limite</Label>
                  <Input id="dueDate" type="date" value={editForm.dueDate} onChange={(e) => setEditForm({ ...editForm, dueDate: e.target.value })} className="bg-cream border-gold/20" />
                </div>
              </div>
              <div className="grid gap-2">
                <Label className="text-charcoal font-semibold" htmlFor="observations">Observações</Label>
                <Textarea id="observations" value={editForm.observations} onChange={(e) => setEditForm({ ...editForm, observations: e.target.value })} className="bg-cream border-gold/20 min-h-[80px]" />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>Cancelar</Button>
              <Button onClick={handleUpdate} className="bg-gold hover:bg-gold-light text-emerald-dark" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? "Salvando..." : "Salvar"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </BpoLayout>
  );
}