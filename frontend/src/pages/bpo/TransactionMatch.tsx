import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api-client";
import { currency, formatAccountDate } from "@/lib/financial-accounts";

export interface CashMovementMatch {
  id: string;
  description: string;
  date: string;
  amount: string | number;
}

export default function TransactionMatch({ endpoint, movement }: { endpoint: string; movement: CashMovementMatch | null }) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const suggestions = useQuery({
    queryKey: ["reconciliation-suggestions", user?.email, endpoint],
    queryFn: async ({ signal }) => (await api.get<CashMovementMatch[]>(`${endpoint}/suggestions`, { signal })).data,
    enabled: open && !movement,
    staleTime: 0,
  });
  const link = useMutation({
    mutationFn: (movementId: string | null) => api.put(`${endpoint}/link`, { movementId }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["reconciliations"] });
      setOpen(false);
    },
    onError: () => {
      if (!movement) void suggestions.refetch();
    },
  });

  return (
    <Dialog open={open} onOpenChange={next => {
      if (link.isPending) return;
      link.reset();
      setOpen(next);
    }}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">{movement ? "Ver vínculo" : "Ver sugestões"}</Button>
      </DialogTrigger>
      {open && (
        <DialogContent className="max-h-[85dvh] grid-cols-1 overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{movement ? "Movimentação vinculada" : "Vincular ao Fluxo de Caixa"}</DialogTitle>
            <DialogDescription>{movement ? "Confira a movimentação vinculada à transação do extrato."
              : "Sugestões de mesmo valor e tipo, em até três dias da data do extrato."}</DialogDescription>
          </DialogHeader>
          {link.isError && <p role="alert" className="text-sm text-destructive">Não foi possível atualizar o vínculo. Tente novamente.</p>}
          {!movement && suggestions.isPending && <p role="status" className="text-sm">Buscando movimentações…</p>}
          {!movement && suggestions.isError && (
            <div className="flex flex-wrap items-center gap-2">
              <p role="alert" className="text-sm">Não foi possível carregar as sugestões.</p>
              <Button size="sm" variant="outline" onClick={() => void suggestions.refetch()}>Tentar novamente</Button>
            </div>
          )}
          {!movement && suggestions.data?.length === 0 && <p className="text-sm">Nenhuma sugestão para esta transação. Ela permanece pendente.</p>}
          <ul className="min-w-0 divide-y rounded-lg">
            {(movement ? [movement] : suggestions.data ?? []).map(item => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0 flex-1 basis-40">
                  <p className="break-words text-sm font-semibold">{item.description}</p>
                  <p className="text-xs text-muted-foreground">{formatAccountDate(item.date)} · {currency.format(Number(item.amount))}</p>
                </div>
                <Button size="sm" variant={movement ? "outline" : "default"} disabled={link.isPending}
                  onClick={() => link.mutate(movement ? null : item.id)}>
                  {movement ? "Desvincular" : "Confirmar vínculo"}
                </Button>
              </li>
            ))}
          </ul>
        </DialogContent>
      )}
    </Dialog>
  );
}
