import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Link, Route, Switch, Redirect } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { AccessTypeProvider } from "./contexts/AccessTypeContext";
import LandingPage from "./pages/LandingPage";
import PricingPage from "./pages/PricingPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import { getRedirectPath } from "@/lib/redirect-helper";
import { useAuth, VerifiedUserContext } from "@/hooks/useAuth";
import { authAPI } from "@/lib/api-client";
import { isAxiosError } from "axios";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { lazy, Suspense, useState } from "react";

// Admin pages
// Admin pages comentadas - não são mais usadas
// import AdminDashboard from "./pages/admin/AdminDashboard";
// import Clients from "./pages/admin/Clients";
// import AdminPlans from "./pages/admin/Plans";
// import Subscriptions from "./pages/admin/Subscriptions";

// Client pages
import Dashboard from "./pages/client/Dashboard";
import SubscriptionPage from "./pages/client/SubscriptionPage";
import Documents from "./pages/client/Documents";
import Payments from "./pages/client/Payments";
import ProfilePage from "./pages/client/ProfilePage";
import InvestmentsPage from "./pages/client/InvestmentsPage";
import PortfolioPage from "./pages/client/PortfolioPage";

// BPO pages
import BpoDashboard from "./pages/bpo/BpoDashboard";
import MyCompany from "./pages/bpo/MyCompany";
import BpoClients from "./pages/bpo/BpoClients";
import Reconciliation from "./pages/bpo/Reconciliation";
import ReconciliationDetail from "./pages/bpo/ReconciliationDetail";
import CashFlow from "./pages/bpo/CashFlow";
import FinancialAccounts from "./pages/bpo/FinancialAccounts";
import BpoPlans from "./pages/bpo/Plans";
import BpoUsers from "./pages/bpo/Users";

// Admin pages (SaaS)
import AdminDashboard from "./pages/bpo/admin/AdminDashboard";
import Assinantes from "./pages/bpo/admin/Assinantes";
import SaasPlans from "./pages/bpo/admin/SaasPlans";
import AdminPayments from "./pages/bpo/admin/AdminPayments";

const Reports = lazy(() => import("./pages/bpo/Reports"));

function ProtectedRoute({
  component: Component,
  adminOnly = false,
  superAdminOnly = false,
  allowExpiredSubscription = false,
}: {
  component: React.ComponentType;
  adminOnly?: boolean;
  superAdminOnly?: boolean;
  allowExpiredSubscription?: boolean;
}) {
  const token = localStorage.getItem("hw-token");
  const session = useQuery({
    queryKey: ["session", token],
    queryFn: async () => {
      const user = await authAPI.me();
      localStorage.setItem("hw-user", JSON.stringify(user));
      return user;
    },
    enabled: !!token,
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: true,
    refetchInterval: query => query.state.data?.selfRegistered ? 30000 : false,
  });

  if (!token) return <Redirect to="/login" />;
  if (session.isError) {
    if (isAxiosError(session.error) && session.error.response?.status === 401) {
      localStorage.removeItem("hw-token");
      localStorage.removeItem("hw-user");
      return <Redirect to="/login" />;
    }
    return (
      <div className="min-h-screen grid place-content-center gap-4 text-center">
        <p>Não foi possível verificar seu acesso.</p>
        <button className="underline" onClick={() => void session.refetch()}>Tentar novamente</button>
      </div>
    );
  }
  if (!session.data) {
    return <p className="min-h-screen grid place-items-center">Verificando acesso…</p>;
  }

  if (session.data.requiresSubscription && session.data.role === "USER") {
    return <p role="alert" className="min-h-screen grid place-items-center px-6 text-center">A assinatura da sua carteira está inativa. Entre em contato com o responsável.</p>;
  }
  if (session.data.requiresSubscription && !allowExpiredSubscription) {
    return <Redirect to="/dashboard/subscription" />;
  }

  const role = session.data.role;
  if ((superAdminOnly && role !== "SUPER_ADMIN") ||
      (adminOnly && role !== "SUPER_ADMIN" && role !== "ADMIN")) {
    return (
      <div className="min-h-screen grid place-content-center gap-4 px-6 text-center">
        <h1 className="text-xl font-semibold">Sua conta não tem acesso a esta área</h1>
        <p>Perfil atual: {role === "ADMIN" ? "Administrador do espaço" : "Usuário"}</p>
        <Link href="/bpo/dashboard" className="underline">Voltar ao painel do BPO</Link>
      </div>
    );
  }

  return (
    <VerifiedUserContext.Provider value={session.data}>
      <Component />
    </VerifiedUserContext.Provider>
  );
}

function BpoHome() {
  const { user } = useAuth();
  return <Redirect to={getRedirectPath(user?.role)} />;
}

function PlatformUsers() {
  return <BpoUsers platform />;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={LandingPage} />
      <Route path="/pricing" component={PricingPage} />
      <Route path="/login" component={LoginPage} />
      <Route path="/register" component={RegisterPage} />
      {/* Client routes */}
      <Route path="/dashboard">
        {() => <ProtectedRoute component={Dashboard} />}
      </Route>
      <Route path="/dashboard/subscription">
        {() => <ProtectedRoute component={SubscriptionPage} allowExpiredSubscription />}
      </Route>
      <Route path="/documents">
        {() => <ProtectedRoute component={Documents} />}
      </Route>
      <Route path="/payments">
        {() => <ProtectedRoute component={Payments} />}
      </Route>
      <Route path="/profile">
        {() => <ProtectedRoute component={ProfilePage} />}
      </Route>
      <Route path="/dashboard/investments">
        {() => <ProtectedRoute component={InvestmentsPage} />}
      </Route>
      <Route path="/dashboard/portfolio">
        {() => <ProtectedRoute component={PortfolioPage} />}
      </Route>

      {/* BPO routes */}
      <Route path="/bpo">
        {() => <ProtectedRoute component={BpoHome} />}
      </Route>
      <Route path="/bpo/dashboard">
        {() => <ProtectedRoute component={BpoDashboard} />}
      </Route>
      <Route path="/bpo/minha-empresa">
        {() => <ProtectedRoute component={MyCompany} adminOnly />}
      </Route>
      <Route path="/bpo/clients">
        {() => <ProtectedRoute component={BpoClients} />}
      </Route>
      <Route path="/bpo/reconciliation">
        {() => <ProtectedRoute component={Reconciliation} />}
      </Route>
      <Route path="/bpo/reconciliation/:id">
        {() => <ProtectedRoute component={ReconciliationDetail} />}
      </Route>
      <Route path="/bpo/contas">
        {() => <ProtectedRoute component={FinancialAccounts} />}
      </Route>
      <Route path="/bpo/cashflow">
        {() => <ProtectedRoute component={CashFlow} />}
      </Route>
      <Route path="/bpo/reports">
        {() => (
          <Suspense fallback={<p className="min-h-screen grid place-items-center">Carregando relatórios…</p>}>
            <ProtectedRoute component={Reports} />
          </Suspense>
        )}
      </Route>
      <Route path="/bpo/plans">
        {() => <ProtectedRoute component={BpoPlans} superAdminOnly />}
      </Route>
      <Route path="/bpo/admin/users">
        {() => <ProtectedRoute component={PlatformUsers} superAdminOnly />}
      </Route>
      <Route path="/bpo/users">
        {() => <ProtectedRoute component={BpoUsers} adminOnly />}
      </Route>

      {/* BPO Admin routes (SaaS administration) */}
      <Route path="/bpo/admin">
        {() => <ProtectedRoute component={AdminDashboard} superAdminOnly />}
      </Route>
      <Route path="/bpo/admin/assinantes">
        {() => <ProtectedRoute component={Assinantes} superAdminOnly />}
      </Route>
      <Route path="/bpo/admin/plans">
        {() => <ProtectedRoute component={SaasPlans} superAdminOnly />}
      </Route>
      <Route path="/bpo/admin/payments">
        {() => <ProtectedRoute component={AdminPayments} superAdminOnly />}
      </Route>

      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 1000 * 60 * 5, // 5 minutes
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider defaultTheme="light" switchable={true}>
          <AccessTypeProvider>
            <TooltipProvider>
              <Toaster />
              <Router />
            </TooltipProvider>
          </AccessTypeProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
