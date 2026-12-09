import { ArrowRight, CalendarDays, ChevronDown, CreditCard, Users } from "lucide-react";
import { Link } from "wouter";
import PublicPlans from "@/components/PublicPlans";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

const container = "mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-12";
const trialHighlights = [
  { icon: CalendarDays, label: "7 dias de teste no Basic" },
  { icon: Users, label: "Até 5 clientes durante o teste" },
  { icon: CreditCard, label: "Sem cobrança automática" },
];

const questions = [
  {
    title: "Como começo o teste grátis?",
    description: "Crie uma conta para acessar o plano Basic por 7 dias. Durante esse período, você pode cadastrar até 5 clientes e experimentar o fluxo de trabalho do BPO.",
  },
  {
    title: "O que acontece quando o teste termina?",
    description: "Para continuar usando o BPO após o teste, escolha um dos planos na área Minha assinatura. A assinatura só começa quando você conclui a contratação.",
  },
  {
    title: "Onde acompanho minha assinatura?",
    description: "Entre na sua conta e abra Minha assinatura para consultar seu plano, verificar a situação da assinatura e acessar as opções de contratação.",
  },
];

export default function PricingPage() {
  const { isAuthenticated } = useAuth();
  const accountHref = isAuthenticated ? "/dashboard/subscription" : "/register";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-20 focus:rounded-lg focus:bg-background focus:p-3 focus:ring-2 focus:ring-ring">
        Ir para o conteúdo
      </a>
      <header className="border-b">
        <div className={`${container} flex min-h-16 flex-wrap items-center justify-between gap-3 py-3`}>
          <Link href="/" className="rounded font-serif text-xl font-semibold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-2xl">Orostec Capital</Link>
          <nav aria-label="Navegação principal">
            <Button asChild size="sm" variant="outline">
              <Link href={isAuthenticated ? "/bpo" : "/login"}>{isAuthenticated ? "Painel" : "Entrar"}</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main id="conteudo" tabIndex={-1}>
        <section aria-labelledby="pricing-title" className="bg-[#34344e] bg-[radial-gradient(ellipse_at_top_right,#607584_0%,transparent_62%)] text-white">
          <div className={`${container} grid items-center gap-8 py-12 sm:py-16 lg:grid-cols-[1fr_auto] lg:gap-14`}>
            <div>
              <h1 id="pricing-title" className="max-w-2xl font-serif text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">Planos de BPO financeiro</h1>
              <p className="mt-4 max-w-lg leading-relaxed text-slate-200 sm:text-lg">Compare os planos pelo tamanho da sua carteira e pelos recursos que você precisa na rotina financeira.</p>
              <Button asChild size="lg" className="mt-6 bg-white text-[#34344e] hover:bg-slate-100 focus-visible:ring-white">
                <Link href={accountHref}>
                  {isAuthenticated ? "Minha assinatura" : "Experimentar grátis"}
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </div>
            {!isAuthenticated && (
              <ul className="divide-y divide-white/15 rounded-2xl border border-white/20 bg-white/10 px-4 sm:px-6">
                {trialHighlights.map(({ icon: Icon, label }) => (
                  <li key={label} className="flex items-center gap-3 py-4 text-sm font-medium">
                    <Icon aria-hidden="true" className="size-5 shrink-0 text-[#c7e0e4]" /> {label}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <PublicPlans isAuthenticated={isAuthenticated} />

        <section aria-labelledby="faq-title" className={`${container} grid gap-6 py-12 sm:py-16 lg:grid-cols-[1fr_1.5fr]`}>
          <h2 id="faq-title" className="font-serif text-3xl font-semibold tracking-tight sm:text-4xl">Perguntas frequentes</h2>
          <div className="divide-y overflow-hidden rounded-2xl border bg-card">
            {questions.map(({ title, description }) => (
              <details key={title} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                  {title}
                  <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground group-open:rotate-180" />
                </summary>
                <p className="px-5 pb-4 text-sm leading-relaxed text-muted-foreground">{description}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className={`${container} flex flex-wrap items-center justify-between gap-3 py-6`}>
          <Link href="/" className="rounded font-serif text-lg font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Orostec Capital</Link>
          <address className="flex flex-wrap gap-x-5 gap-y-2 not-italic">
            <a href="https://wa.me/5511940714391" className="rounded text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Tirar dúvidas sobre planos pelo WhatsApp</a>
            <a href="mailto:orostec@gmail.com" className="rounded text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">orostec@gmail.com</a>
          </address>
        </div>
      </footer>
    </div>
  );
}
