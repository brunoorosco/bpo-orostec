import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, BarChart3, Check, ClipboardCheck, Users, Wallet } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { listSaasPlans } from "@/lib/api-client";

const features = [
  { icon: Users, title: "Carteira de clientes", description: "Reúna cadastros, planos e mensalidades em um só lugar para consultar a carteira sem procurar em várias planilhas." },
  { icon: ClipboardCheck, title: "Conciliação bancária", description: "Confira as movimentações, registre divergências e acompanhe o status e o prazo de cada conciliação." },
  { icon: Wallet, title: "Fluxo de caixa", description: "Registre entradas e saídas e acompanhe o saldo por período, tanto da sua empresa quanto dos clientes atendidos." },
  { icon: BarChart3, title: "Relatórios financeiros", description: "Veja a evolução do caixa e exporte demonstrativos em PDF para compartilhar os resultados." },
];

const routine = [
  { title: "Saiba o que precisa de atenção", description: "Veja as conciliações em aberto e organize o trabalho pelos prazos mais próximos." },
  { title: "Confira os lançamentos", description: "Compare as movimentações com o extrato e registre o que precisa ser ajustado." },
  { title: "Acompanhe o resultado", description: "Consulte o saldo e use os relatórios para explicar as entradas e saídas do período." },
];

const contentWidth = "mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-12";
const sectionTitle = "font-serif text-3xl font-semibold leading-tight tracking-tight sm:text-4xl";
const textLink = "rounded text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

const examples = {
  Outubro: { income: 21400, expenses: 15800, pending: 4, weeks: [[40, 28], [65, 50], [54, 44], [75, 56]] },
  Novembro: { income: 24600, expenses: 16200, pending: 3, weeks: [[48, 40], [63, 46], [76, 51], [92, 57]] },
};

function ProductExample() {
  const [period, setPeriod] = useState<keyof typeof examples>("Novembro");
  const { income, expenses, weeks, pending } = examples[period];

  return (
    <figure className="min-w-0 rounded-[2rem] border border-white/15 bg-white/10 p-2.5 sm:p-5">
      <div className="rounded-2xl bg-card p-4 text-card-foreground shadow-xl shadow-black/15 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
          <h2 className="flex items-center gap-2 font-semibold">
            <Wallet aria-hidden="true" className="size-4" /> Fluxo de caixa
          </h2>
          <span className="text-xs text-muted-foreground">Dados ilustrativos</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
          <div>
            <p className="text-xs text-muted-foreground">Saldo do período</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{currency.format(income - expenses)}</p>
          </div>
          <div role="group" aria-label="Mês do exemplo" className="flex rounded-lg bg-muted p-1">
            {(Object.keys(examples) as (keyof typeof examples)[]).map(name => (
              <Button key={name} type="button" variant="ghost" size="sm" aria-pressed={period === name}
                className={period === name ? "h-7 bg-card px-2 shadow-sm" : "h-7 px-2"}
                onClick={() => setPeriod(name)}>{name}</Button>
            ))}
          </div>
        </div>
        <div aria-hidden="true" className="mt-5 grid h-24 grid-cols-4 gap-3 border-b bg-[repeating-linear-gradient(to_top,transparent_0,transparent_23px,rgb(var(--border))_23px,rgb(var(--border))_24px)] px-3 sm:h-28 sm:gap-5">
          {weeks.map(([incoming, outgoing], index) => (
            <div key={index} className="flex min-w-0 items-end justify-center gap-1.5">
              <div className="w-full max-w-8 rounded-t-md bg-chart-1 motion-safe:transition-[height] motion-safe:duration-500" style={{ height: `${incoming}%` }} />
              <div className="w-full max-w-8 rounded-t-md bg-chart-2 motion-safe:transition-[height] motion-safe:duration-500" style={{ height: `${outgoing}%` }} />
            </div>
          ))}
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-2 sm:gap-3" aria-live="polite">
          <div className="min-w-0 rounded-xl bg-muted p-2.5">
            <dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><ArrowDownLeft aria-hidden="true" className="size-4 shrink-0" /> Entradas</dt>
            <dd className="mt-0.5 text-sm font-semibold tabular-nums">{currency.format(income)}</dd>
          </div>
          <div className="min-w-0 rounded-xl bg-muted p-2.5">
            <dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><ArrowUpRight aria-hidden="true" className="size-4 shrink-0" /> Saídas</dt>
            <dd className="mt-0.5 text-sm font-semibold tabular-nums">{currency.format(expenses)}</dd>
          </div>
        </dl>
        <div className="mt-4 flex items-center gap-2 border-t pt-3">
          <ClipboardCheck aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <p className="text-sm font-medium">Conciliações em aberto</p>
          <span className="ml-auto rounded-lg bg-muted px-2 py-1 text-xs font-semibold tabular-nums">{pending}</span>
        </div>
      </div>
    </figure>
  );
}

function LandingPlans({ isAuthenticated }: { isAuthenticated: boolean }) {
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
          <Link href="/pricing" className={`inline-flex items-center gap-2 ${textLink}`}>Mais detalhes <ArrowRight aria-hidden="true" className="size-4" /></Link>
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

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  const primaryHref = isAuthenticated ? "/bpo" : "/register";
  const primaryLabel = isAuthenticated ? "Acessar painel" : "Experimentar grátis";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-20 focus:rounded-lg focus:bg-background focus:p-3 focus:ring-2 focus:ring-ring">
        Ir para o conteúdo
      </a>
      <header className="border-b">
        <div className={`${contentWidth} flex min-h-16 flex-wrap items-center justify-between gap-x-5 gap-y-2 py-3`}>
          <Link href="/" className="rounded font-serif text-xl font-semibold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-2xl">Orostec Capital</Link>
          <nav aria-label="Navegação principal" className="flex flex-wrap items-center gap-3 sm:gap-6">
            <a href="#recursos" className={`hidden sm:inline ${textLink}`}>Recursos</a>
            <a href="#rotina" className={`hidden md:inline ${textLink}`}>No dia a dia</a>
            <a href="#planos" className={textLink}>Planos</a>
            <Button asChild variant="outline" size="sm">
              <Link href={isAuthenticated ? "/bpo" : "/login"}>{isAuthenticated ? "Painel" : "Entrar"}</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main id="conteudo" tabIndex={-1}>
        <section aria-labelledby="landing-title" className="bg-[#34344e] bg-[radial-gradient(ellipse_at_top_right,#607584_0%,transparent_58%)] text-white">
          <div className={`${contentWidth} grid items-center gap-9 py-14 sm:py-20 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:py-24`}>
            <div>
              <p className="mb-4 text-sm font-semibold tracking-wide text-[#c7e0e4]">BPO financeiro</p>
              <h1 id="landing-title" className="max-w-xl font-serif text-[2.65rem] font-semibold leading-[1.06] tracking-tight sm:text-6xl">
                Mais clareza para a rotina financeira
              </h1>
              <p className="mt-5 max-w-lg text-base leading-relaxed text-slate-200 sm:text-lg">
                Organize o caixa da sua empresa e dos seus clientes. Acompanhe conciliações, veja o que precisa de atenção e compartilhe os resultados em um só lugar.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Button asChild size="lg" className="bg-white text-[#34344e] hover:bg-slate-100 focus-visible:ring-white">
                  <Link href={primaryHref}>{primaryLabel}<ArrowRight aria-hidden="true" /></Link>
                </Button>
                <Button asChild variant="outline" size="lg" className="border-white/40 bg-transparent text-white hover:bg-white/15 hover:text-white focus-visible:ring-white">
                  <a href="#planos">Ver planos</a>
                </Button>
              </div>
              {!isAuthenticated && <p className="mt-3 text-sm text-slate-200">7 dias de teste, sem cobrança automática.</p>}
            </div>
            <ProductExample />
          </div>
        </section>

        <section id="recursos" aria-labelledby="resources-title" className="border-y bg-muted/35">
          <div className={`${contentWidth} py-12 sm:py-16`}>
            <h2 id="resources-title" className={sectionTitle}>O que é BPO financeiro?</h2>
            <p className="mt-3 max-w-3xl leading-relaxed text-muted-foreground">
              BPO financeiro é a terceirização de rotinas como conferir extratos, acompanhar o caixa e preparar relatórios. A Orostec Capital oferece as ferramentas para equipes que executam essas tarefas para outras empresas.
            </p>
            <ul className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {features.map(({ icon: Icon, title, description }) => (
                <li key={title} className="rounded-2xl border bg-card p-5">
                  <span className="inline-flex rounded-xl bg-muted p-2.5"><Icon aria-hidden="true" className="size-5" /></span>
                  <h3 className="mt-4 font-semibold">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="rotina" aria-labelledby="routine-title" className={`${contentWidth} grid gap-7 py-12 sm:py-16 lg:grid-cols-2 lg:gap-14`}>
          <div>
            <h2 id="routine-title" className={sectionTitle}>Como facilita o dia a dia</h2>
            <p className="mt-3 max-w-md leading-relaxed text-muted-foreground">Uma rotina que vai da conferência das movimentações à apresentação dos resultados ao cliente.</p>
          </div>
          <ul className="divide-y rounded-2xl border bg-card">
            {routine.map(({ title, description }) => (
              <li key={title} className="flex items-start gap-3 p-4 sm:p-5">
                <span className="rounded-full bg-muted p-1.5"><Check aria-hidden="true" className="size-4" /></span>
                <div>
                  <h3 className="text-sm font-semibold">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <LandingPlans isAuthenticated={isAuthenticated} />
      </main>

      <footer className="border-t">
        <div className={`${contentWidth} flex flex-col gap-4 py-7 sm:flex-row sm:items-center sm:justify-between`}>
          <p className="font-serif text-lg font-semibold">Orostec Capital</p>
          <address className="flex flex-wrap gap-x-5 gap-y-2 not-italic">
            <a href="https://wa.me/5511981142921" className={textLink}>WhatsApp · (11) 98114-2921</a>
            <a href="mailto:contato@hwcapital.com.br" className={textLink}>contato@hwcapital.com.br</a>
          </address>
        </div>
      </footer>
    </div>
  );
}
