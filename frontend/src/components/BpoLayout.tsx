import { CalendarDays } from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  Building2,
  LogOut,
  Users,
  FileText,
  DollarSign,
  BarChart3,
  Menu,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  UserCog,
  Shield,
  Receipt,
} from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import Breadcrumbs from "./Breadcrumbs";
import ThemeToggle from "./ThemeToggle";

const bpoMenuItems = [
  { icon: LayoutDashboard, label: "Início", path: "/bpo/dashboard" },
  { icon: Users, label: "Clientes", path: "/bpo/clients" },
  {
    icon: BarChart3,
    label: "Conciliação Bancária",
    path: "/bpo/reconciliation",
  },
  { icon: CalendarDays, label: "Contas a pagar e receber", path: "/bpo/contas" },
  { icon: DollarSign, label: "Fluxo de Caixa", path: "/bpo/cashflow" },
  { icon: FileText, label: "Relatórios", path: "/bpo/reports" },
];

const usersMenuItem = { icon: UserCog, label: "Usuários dos clientes", path: "/bpo/users" };

const platformMenuItems = [
  { icon: Shield, label: "Visão geral", path: "/bpo/admin" },
  { icon: UserCog, label: "Administradores", path: "/bpo/admin/users" },
  { icon: Users, label: "Assinantes", path: "/bpo/admin/assinantes" },
  { icon: CreditCard, label: "Planos da plataforma", path: "/bpo/admin/plans" },
  { icon: Receipt, label: "Pagamentos", path: "/bpo/admin/payments" },
  { icon: CreditCard, label: "Planos BPO", path: "/bpo/plans" },
];

function NavLink({
  href,
  active,
  collapsed,
  icon: Icon,
  label,
  onClick,
}: {
  href: string;
  active: boolean;
  collapsed?: boolean;
  icon: any;
  label: string;
  onClick?: () => void;
}) {
  const link = (
    <Link href={href} aria-label={collapsed ? label : undefined} aria-current={active ? "page" : undefined}>
      <motion.div
        whileHover={{ x: collapsed ? 0 : 4 }}
        onClick={onClick}
        className={`
          flex items-center gap-3 px-4 py-3 rounded-sm cursor-pointer transition-all duration-300
          ${active ? "bg-gold text-emerald-dark font-semibold shadow-lg" : "text-cream hover:bg-emerald-light hover:text-gold"}
          ${collapsed ? "justify-center" : ""}
        `}
      >
        <Icon className="w-5 h-5 shrink-0" />
        {!collapsed && <span className="font-medium">{label}</span>}
      </motion.div>
    </Link>
  );

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{link}</TooltipTrigger>
        <TooltipContent side="right" className="bg-emerald-dark text-gold border-gold/30">
          <p>{label}</p>
        </TooltipContent>
      </Tooltip>
    );
  }

  return link;
}

interface BpoLayoutProps {
  children: React.ReactNode;
}

export default function BpoLayout({ children }: BpoLayoutProps) {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const isAdmin = user?.role === "ADMIN";
  const roleLabel = isSuperAdmin ? "Super-admin" : isAdmin ? "Administrador do espaço" : user?.canEditPortfolio ? "Administrador operacional" : "Acesso de consulta";
  const workspaceMenuItems = [
    ...bpoMenuItems,
    ...(isAdmin || isSuperAdmin ? [{ icon: Building2, label: "Minha empresa", path: "/bpo/minha-empresa" }] : []),
    ...(isAdmin || isSuperAdmin ? [usersMenuItem] : []),
    ...(user?.selfRegistered ? [{ icon: CreditCard, label: "Minha assinatura", path: "/dashboard/subscription" }] : []),
  ];
  const homePath = isSuperAdmin ? "/bpo/admin" : "/bpo/dashboard";

  function renderNavigation(collapsed = false, onNavigate?: () => void) {
    return (
      <>
        {isSuperAdmin && (
          <div className="space-y-1 pb-3 mb-3 border-b border-gold/20">
            {!collapsed && (
              <p className="px-4 py-2 text-xs font-semibold uppercase tracking-wider text-gold">
                Administração da plataforma
              </p>
            )}
            {platformMenuItems.map(item => (
              <NavLink key={item.path} href={item.path} active={location === item.path}
                collapsed={collapsed} icon={item.icon} label={item.label} onClick={onNavigate} />
            ))}
          </div>
        )}
        {!collapsed && isSuperAdmin && (
          <p className="px-4 py-2 text-xs font-semibold uppercase tracking-wider text-gold">
            Operação BPO
          </p>
        )}
        {workspaceMenuItems.map(item => (
          <NavLink key={item.path} href={item.path} active={location === item.path}
            collapsed={collapsed} icon={item.icon} label={item.label} onClick={onNavigate} />
        ))}
      </>
    );
  }

  const sidebarWidth = sidebarCollapsed ? "w-20" : "w-72";

  return (
    <div className="min-h-screen bg-ivory">
      {/* Desktop Sidebar */}
      <TooltipProvider delayDuration={0}>
        <aside
          className={`hidden lg:flex ${sidebarWidth} h-screen bg-emerald-dark border-r-2 border-gold/30 flex-col fixed left-0 top-0 overflow-y-auto overflow-x-hidden z-50 transition-all duration-300`}
        >
          {/* Logo and Toggle */}
          <div className="p-6 border-b-2 border-gold/30 relative">
            <Link href={homePath}>
              <div
                className={`font-bold text-gold-light cursor-pointer transition-all ${
                  sidebarCollapsed ? "text-xl text-center" : "text-3xl"
                }`}
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                {sidebarCollapsed ? "BdO" : "Orostec Capital"}
              </div>
            </Link>
            {!sidebarCollapsed && (
              <p className="text-cream text-sm mt-1">BPO Financeiro</p>
            )}
            {user && !sidebarCollapsed && (
              <div className="mt-4 pt-4 border-t border-gold/20">
                <p className="text-gold text-sm font-semibold truncate">
                  {user.name}
                </p>
                <p className="text-cream/70 text-xs truncate">{roleLabel}</p>
              </div>
            )}

            {/* Toggle Button */}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="absolute -right-3 top-6 w-6 h-6 rounded-full bg-gold text-emerald-dark hover:bg-gold-light shadow-lg"
            >
              {sidebarCollapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </Button>
          </div>

          <nav className="flex-1 p-4 space-y-2" aria-label="Navegação BPO">
            {renderNavigation(sidebarCollapsed)}
          </nav>

          {/* Theme Toggle and Logout */}
          <div className="p-4 border-t-2 border-gold/30 space-y-2">
            <div className={sidebarCollapsed ? "flex justify-center" : ""}>
              <ThemeToggle />
            </div>
            <div>
              {sidebarCollapsed ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={logout}
                      className="w-full flex items-center justify-center px-4 py-3 rounded-sm text-cream hover:bg-red-900/30 hover:text-red-400 transition-all duration-300"
                    >
                      <LogOut className="w-5 h-5" />
                    </motion.button>
                  </TooltipTrigger>
                  <TooltipContent side="right" className="bg-emerald-dark text-red-400 border-red-400/30">
                    <p>Sair</p>
                  </TooltipContent>
                </Tooltip>
              ) : (
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={logout}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-sm text-cream hover:bg-red-900/30 hover:text-red-400 transition-all duration-300"
                >
                  <LogOut className="w-5 h-5" />
                  <span className="font-medium">Sair</span>
                </motion.button>
              )}
            </div>
          </div>
        </aside>
      </TooltipProvider>

      {/* Mobile Header */}
      <header className="lg:hidden fixed top-0 left-0 right-0 z-40 bg-emerald-dark border-b-2 border-gold/30 px-4 py-3">
        <div className="flex items-center justify-between">
          <Link href={homePath}>
            <div
              className="text-2xl font-bold text-gold-light cursor-pointer"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              Orostec Capital
            </div>
          </Link>

          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Abrir navegação"
                className="text-gold hover:bg-emerald-light hover:text-gold"
              >
                <Menu className="w-6 h-6" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="w-80 bg-emerald-dark border-gold/30 p-0"
            >
              <div className="flex flex-col h-full">
                <SheetHeader className="p-6 border-b-2 border-gold/30 text-left">
                  <SheetTitle
                    className="text-3xl font-bold text-gold-light"
                    style={{ fontFamily: "'Playfair Display', serif" }}
                  >
                    Orostec Capital
                  </SheetTitle>
                  <p className="text-cream text-sm">BPO Financeiro</p>
                  {user && (
                    <div className="mt-4 pt-4 border-t border-gold/20">
                      <p className="text-gold text-sm font-semibold truncate">
                        {user.name}
                      </p>
                      <p className="text-cream/70 text-xs truncate">
                        {roleLabel}
                      </p>
                    </div>
                  )}
                </SheetHeader>

                <nav className="flex-1 p-4 space-y-2 overflow-y-auto" aria-label="Navegação BPO">
                  {renderNavigation(false, () => setMobileMenuOpen(false))}
                </nav>

                <div className="p-4 border-t-2 border-gold/30">
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-3 px-4 py-3 rounded-sm text-cream hover:bg-red-900/30 hover:text-red-400 transition-all duration-300"
                  >
                    <LogOut className="w-5 h-5" />
                    <span className="font-medium">Sair</span>
                  </button>
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`transition-all duration-300 pt-16 lg:pt-0 ${sidebarCollapsed ? "lg:ml-20" : "lg:ml-72"}`}
      >
        <div className="p-4 md:p-8">
          <Breadcrumbs />
          {children}
        </div>
      </main>
    </div>
  );
}
