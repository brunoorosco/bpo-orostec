import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api-client";
import { currency, formatAccountDate } from "@/lib/financial-accounts";

interface StatementInput {
  format: "ofx" | "csv";
  content: string;
}

interface PreviewRow {
  date: string;
  description: string;
  amount: string;
  type: "CREDIT" | "DEBIT";
  importKey: string;
  duplicate: boolean;
}

export default function StatementImport({ reconciliationId }: { reconciliationId: string }) {
  const [open, setOpen] = useState(false);
  const [statement, setStatement] = useState<StatementInput>();
  const queryClient = useQueryClient();
  const endpoint = `/reconciliations/${reconciliationId}/statement`;
  const preview = useMutation({
    mutationFn: async (file: File) => {
      const format = file.name.toLowerCase().split(".").pop();
      if (format !== "ofx" && format !== "csv") throw new Error("Escolha um arquivo OFX ou CSV.");
      if (file.size > 85_000) throw new Error("Use um arquivo de até 85 KB.");
      const buffer = await file.arrayBuffer();
      let content: string;
      try {
        content = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
      } catch {
        content = new TextDecoder("windows-1252").decode(buffer);
      }
      const input: StatementInput = { format, content };
      const { data } = await api.post<PreviewRow[]>(`${endpoint}/preview`, input);
      return { input, rows: data };
    },
    onSuccess: ({ input }) => setStatement(input),
  });
  const importing = useMutation({
    mutationFn: async (input: StatementInput) =>
      (await api.post<{ imported: number; duplicates: number }>(endpoint, input)).data,
    onSuccess: async ({ imported, duplicates }) => {
      await queryClient.invalidateQueries({ queryKey: ["reconciliations"] });
      toast.success(`${imported} importada(s), ${duplicates} duplicada(s) ignorada(s).`);
      setOpen(false);
      setStatement(undefined);
      preview.reset();
    },
  });
  const rows = preview.data?.rows ?? [];
  const duplicates = rows.filter(row => row.duplicate).length;
  const error = preview.error ?? importing.error;
  const busy = preview.isPending || importing.isPending;

  return (
    <Dialog open={open} onOpenChange={next => {
      if (busy) return;
      setOpen(next);
      if (!next) {
        preview.reset();
        importing.reset();
        setStatement(undefined);
      }
    }}>
      <DialogTrigger asChild>
        <Button variant="outline"><Upload aria-hidden="true" /> Importar extrato</Button>
      </DialogTrigger>
      {open && (
        <DialogContent className="max-h-[85dvh] grid-cols-1 overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Importar extrato</DialogTitle>
            <DialogDescription>Use um OFX ou CSV de até 85 KB e confira as transações antes de importar.</DialogDescription>
          </DialogHeader>
          <div className="min-w-0 space-y-3">
            <label className="block text-sm font-medium">
              Arquivo do extrato
              <Input type="file" accept=".ofx,.csv" disabled={busy} className="mt-1"
                onChange={event => {
                  setStatement(undefined);
                  preview.reset();
                  importing.reset();
                  const file = event.target.files?.[0];
                  if (file) preview.mutate(file);
                }} />
            </label>
            <p className="text-xs text-muted-foreground">CSV com colunas Data, Descrição e Valor. Use valor negativo para débitos e positivo para créditos.</p>
            {preview.isPending && <p role="status" className="text-sm">Lendo extrato…</p>}
            {error && <p role="alert" className="text-sm text-destructive">
              {isAxiosError(error) ? error.response?.data?.message ?? "Não foi possível processar o extrato." : error.message}
            </p>}
            {rows.length > 0 && (
              <>
                <p className="text-sm font-medium">{rows.length - duplicates} nova(s) · {duplicates} duplicada(s)</p>
                <ul aria-label="Prévia do extrato" className="max-h-64 divide-y overflow-y-auto rounded-lg border">
                  {rows.map((row, index) => (
                    <li key={`${row.importKey}-${index}`} className="flex flex-wrap items-start justify-between gap-2 px-3 py-2 text-sm">
                      <span className="min-w-0 flex-1 basis-40 break-words">{row.description}<br />
                        <span className="text-xs text-muted-foreground">{formatAccountDate(row.date)}{row.duplicate && " · Duplicada"}</span>
                      </span>
                      <span className={row.type === "CREDIT" ? "text-finance-inflow" : "text-finance-outflow"}>
                        {row.type === "DEBIT" ? "−" : "+"}{currency.format(Number(row.amount))}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={() => {
              setOpen(false);
              setStatement(undefined);
              preview.reset();
              importing.reset();
            }}>Cancelar</Button>
            <Button disabled={!statement || busy || rows.length === duplicates}
              onClick={() => statement && importing.mutate(statement)}>
              {importing.isPending ? "Importando…" : "Confirmar importação"}
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}
