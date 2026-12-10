export interface User {
  selfRegistered?: boolean;
  canEditPortfolio?: boolean;
  canCreatePortfolioClients?: boolean;
  name: string;
  email: string;
  role: "client" | "admin" | "ADMIN" | "USER" | "SUPER_ADMIN" | "super_admin"; // Aceita tanto frontend quanto backend roles
  phone?: string;
  cpfCnpj?: string;
}

export interface Plan {
  name: string;
  price: string;
  period: string;
  description: string;
  icon: React.ReactElement;
  features: string[];
  highlighted: boolean;
  badge: string | null;
  originalPrice?: string;
}
