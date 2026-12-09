import { ArrowDownLeft, ArrowRight, ArrowUpRight, BarChart3, Check, ClipboardCheck, Users, Wallet } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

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

function ProductExample() {
  return (
    <figure className="min-w-0 rounded-[2rem] border bg-muted/70 p-3 sm:p-6 lg:p-8">
      <div className="rounded-2xl border bg-card p-4 shadow-lg shadow-black/5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-4">
          <h2 className="font-semibold">Fluxo de caixa</h2>
          <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium">Exemplo ilustrativo</span>
        </div>
        <div className="py-5">
          <p className="text-sm text-muted-foreground">Saldo do período</p>
          <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">R$ 8.400,00</p>
        </div>
        <dl className="grid grid-cols-2 gap-2 sm:gap-3">
          <div className="min-w-0 rounded-xl bg-muted p-2.5 sm:p-3">
            <dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><ArrowDownLeft aria-hidden="true" className="size-4 shrink-0" /> Entradas</dt>
            <dd className="mt-1 text-sm font-semibold tabular-nums sm:text-base">R$ 24.600,00</dd>
          </div>
          <div className="min-w-0 rounded-xl bg-muted p-2.5 sm:p-3">
            <dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><ArrowUpRight aria-hidden="true" className="size-4 shrink-0" /> Saídas</dt>
            <dd className="mt-1 text-sm font-semibold tabular-nums sm:text-base">R$ 16.200,00</dd>
          </div>
        </dl>
        <div className="mt-5 flex items-center gap-3 border-t pt-4">
          <ClipboardCheck aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
          <p className="text-sm font-medium">Conciliações em aberto</p>
          <span className="ml-auto rounded-lg bg-muted px-2 py-1 text-sm font-semibold tabular-nums">3</span>
        </div>
      </div>
    </figure>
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
            <Link href="/pricing" className={textLink}>Planos</Link>
            <Button asChild variant="outline" size="sm">
              <Link href={isAuthenticated ? "/bpo" : "/login"}>{isAuthenticated ? "Painel" : "Entrar"}</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main id="conteudo" tabIndex={-1}>
        <section aria-labelledby="landing-title" className={`${contentWidth} grid items-center gap-9 py-14 sm:py-20 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:py-24`}>
          <div>
            <p className="mb-4 text-sm font-semibold tracking-wide text-muted-foreground">BPO financeiro</p>
            <h1 id="landing-title" className="max-w-xl font-serif text-[2.65rem] font-semibold leading-[1.06] tracking-tight sm:text-6xl">
              A rotina financeira da sua empresa e dos seus clientes em um só lugar
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
              Acompanhe o caixa, organize conciliações e compartilhe relatórios com uma visão clara do que já foi feito e do que está pendente.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link href={primaryHref}>{primaryLabel}<ArrowRight aria-hidden="true" /></Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <a href="#recursos">Conhecer recursos</a>
              </Button>
            </div>
            {!isAuthenticated && <p className="mt-3 text-sm text-muted-foreground">7 dias de teste, sem cobrança automática.</p>}
          </div>
          <ProductExample />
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

        <section aria-labelledby="start-title" className={`${contentWidth} pb-12 sm:pb-16`}>
          <div className="flex flex-wrap items-center justify-between gap-6 rounded-3xl bg-[#34344e] px-6 py-8 text-white sm:px-10 sm:py-10">
            <div>
              <h2 id="start-title" className={sectionTitle}>Comece pela sua carteira</h2>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-200 sm:text-base">Cadastre seu primeiro cliente e acompanhe as movimentações no painel.</p>
            </div>
            <Button asChild size="lg" className="bg-white text-[#34344e] hover:bg-slate-100 focus-visible:ring-white">
              <Link href={primaryHref}>{primaryLabel}<ArrowRight aria-hidden="true" /></Link>
            </Button>
          </div>
        </section>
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
