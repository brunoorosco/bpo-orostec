import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Check } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { listSaasPlans } from "@/lib/api-client";

const contentWidth = "mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-12";
const sectionTitle = "font-serif text-3xl font-semibold leading-tight tracking-tight sm:text-4xl";
const textLink = "rounded text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export default function PublicPlans({ isAuthenticated, showDetails = false }: { isAuthenticated: boolean; showDetails?: boolean }) {
  const catalog = useQuery({ queryKey: ["saas-plans"], queryFn: listSaasPlans });
  const plans = catalog.data ?? [];

  return (
    <section id="planos" aria-labelledby="plans-title" className="scroll-mt-5 border-y bg-muted/50">
      <div className={`${contentWidth} py-14 sm:py-20`}>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="plans-title" className={sectionTitle}>Planos para sua operação</h2>
            <p className="mt-3 max-w-xl text-muted-foreground">Compare as mensalidades, os recursos e quantos clientes você pode acompanhar em cada plano.</p>
          </div>
          {showDetails && <Link href="/pricing" className={`inline-flex items-center gap-2 ${textLink}`}>Mais detalhes <ArrowRight aria-hidden="true" className="size-4" /></Link>}
        </div>
        {catalog.isPending && <p role="status" className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">Carregando planos…</p>}
        {catalog.isError && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-5">
            <p role="alert" className="text-sm text-muted-foreground">Não foi possível carregar os planos.</p>
            <Button variant="outline" size="sm" onClick={() => void catalog.refetch()}>Tentar novamente</Button>
          </div>
        )}
        {catalog.isSuccess && plans.length === 0 && <p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">Nenhum plano disponível no momento.</p>}
        {plans.length > 0 && (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {plans.map(plan => {
              const featured = plan.code === "premium";
              return (
                <li key={plan.id} className={`flex min-w-0 flex-col rounded-2xl border p-5 sm:p-6 ${featured ? "border-transparent bg-[#34344e] text-white shadow-lg" : "bg-card text-card-foreground"}`}>
                  <h3 className="break-words font-serif text-2xl font-semibold">{plan.name}</h3>
                  {plan.description && <p className={`mt-2 text-sm leading-relaxed ${featured ? "text-slate-200" : "text-muted-foreground"}`}>{plan.description}</p>}
                  <p className="mt-5 flex flex-wrap items-baseline gap-x-1">
                    <span className="text-3xl font-semibold tracking-tight tabular-nums">{currency.format(Number(plan.price))}</span>
                    <span className={featured ? "text-sm text-slate-200" : "text-sm text-muted-foreground"}>/ mês</span>
                  </p>
                  <ul className={`mb-6 mt-4 space-y-3 border-t pt-4 text-sm ${featured ? "border-white/20" : ""}`}>
                    {[plan.maxClients === 0 ? "Clientes ilimitados" : `Até ${plan.maxClients} ${plan.maxClients === 1 ? "cliente" : "clientes"}`, ...plan.features].map((feature, index) => (
                      <li key={`${feature}-${index}`} className="flex items-start gap-2">
                        <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0" /> <span className="break-words">{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <Button asChild variant={featured ? "default" : "outline"} className={`mt-auto ${featured ? "bg-white text-[#34344e] hover:bg-slate-100 focus-visible:ring-white" : ""}`}>
                    <Link href={isAuthenticated ? "/dashboard/subscription" : "/register"}>
                      {isAuthenticated ? "Gerenciar assinatura" : "Iniciar teste grátis"} <ArrowRight aria-hidden="true" />
                    </Link>
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
        {!isAuthenticated && <p className="mt-5 text-sm text-muted-foreground">O teste começa no Basic por 7 dias, sem cobrança automática.</p>}
      </div>
    </section>
  );
}
