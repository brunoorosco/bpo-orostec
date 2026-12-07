import type { AccessType } from "@/contexts/AccessTypeContext";

export function getRedirectPath(userRole: string | undefined, accessType?: AccessType): string {
  if (userRole?.toUpperCase() === "SUPER_ADMIN") return "/bpo/admin";
  return accessType === "investimentos" ? "/dashboard" : "/bpo/dashboard";
}

/**
 * Obtém o tipo de acesso salvo no localStorage
 */
export function getSavedAccessType(): AccessType | null {
  const saved = localStorage.getItem("hw-access-type");
  if (saved === "bpo" || saved === "investimentos") {
    return saved as AccessType;
  }
  return null;
}
