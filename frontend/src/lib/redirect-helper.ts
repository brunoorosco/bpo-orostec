export function getRedirectPath(userRole: string | undefined): string {
  const role = userRole?.toUpperCase();
  if (role === "SUPER_ADMIN") return "/bpo/admin";
  if (role === "ADMIN") return "/bpo/clients";
  return "/bpo/dashboard";
}
