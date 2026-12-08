import { useState } from "react";
import { Link } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { api, listSaasPlans, type SaasPlan } from "@/lib/api-client";

interface Subscription {
  plan: SaasPlan;
  status: string;
  trialEndsAt: string | null;
  requiresSubscription: boolean;
}

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export default function SubscriptionPage() {
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();
  const [checkingOut, setCheckingOut] = useState<string | null>(null);
  const catalog = useQuery({ queryKey: ["saas-plans"], queryFn: listSaasPlans });
  const subscription = useQuery({
    queryKey: ["saas-subscription", user?.email],
    queryFn: async () => (await api.get<Subscription | null>("/saas/subscription")).data,
    refetchOnWindowFocus: "always",
  });
  const current = subscription.data;
  const inTrial = current?.status === "TRIALING" && !current.requiresSubscription;
  const paid = current?.status === "ACTIVE" && !current.requiresSubscription;
  const canSubscribe = user?.role === "ADMIN" && !paid && !subscription.isPending && !subscription.isError;

  async function choosePlan(planId: string) {
    setCheckingOut(planId);
    try {
      const { data } = await api.post<{ mercadopagoUrl?: string; confirmed?: boolean }>("/saas/subscribe", { planId });
      if (data.mercadopagoUrl) {
        window.location.assign(data.mercadopagoUrl);
      } else {
        await Promise.all([
          subscription.refetch(),
          queryClient.invalidateQueries({ queryKey: ["session"] }),
        ]);
      }
    } catch {
      // O interceptor apresenta a mensagem da API.
    } finally {
      setCheckingOut(null);
    }
  }

  return (
    <main className="min-h-screen bg-ivory px-4 py-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-serif text-4xl font-bold text-charcoal">Minha assinatura</h1>
            <p className="mt-2 text-charcoal-light">{user?.email}</p>
          </div>
          <div className="flex gap-2">
            {(inTrial || paid || (subscription.isSuccess && !user?.selfRegistered)) &&
              <Button asChild variant="outline"><Link href="/bpo">Voltar ao BPO</Link></Button>}
            <Button variant="outline" onClick={logout}>Sair</Button>
          </div>
        </header>

        {subscription.isPending && <p role="status">Consultando sua assinatura…</p>}
        {subscription.isError && <p role="alert">Não foi possível consultar sua assinatura.</p>}
        {inTrial && current.trialEndsAt && (
          <p className="rounded border border-gold/30 bg-cream p-4">
            Seu teste grátis no Basic termina em {new Date(current.trialEndsAt).toLocaleString("pt-BR")}.
          </p>
        )}
        {paid && <p className="rounded border border-gold/30 bg-cream p-4">Plano {current.plan.name} ativo.</p>}
        {current?.requiresSubscription && (
          <p className="rounded border border-gold/30 bg-cream p-4">Escolha um plano para voltar a usar o BPO.</p>
        )}

        {catalog.isPending && <p role="status">Carregando planos…</p>}
        {catalog.isError && <p role="alert">Não foi possível carregar os planos.</p>}
        <div className="grid gap-5 md:grid-cols-3">
          {catalog.data?.map(plan => (
            <Card key={plan.id} className="border-gold/20">
              <CardHeader>
                <CardTitle className="text-2xl">{plan.name}</CardTitle>
                <p className="text-xl font-semibold">{currency.format(Number(plan.price))}<span className="text-sm font-normal"> / mês</span></p>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="font-medium">{plan.maxClients === 0 ? "Clientes ilimitados" : `Até ${plan.maxClients} clientes`}</p>
                <ul className="list-disc space-y-1 pl-5 text-sm text-charcoal-light">
                  {plan.features.map(feature => <li key={feature}>{feature}</li>)}
                </ul>
                {canSubscribe && (
                  <Button className="w-full" disabled={checkingOut !== null} onClick={() => void choosePlan(plan.id)}>
                    {checkingOut === plan.id ? "Preparando checkout…" : `Contratar ${plan.name}`}
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </main>
  );
}
