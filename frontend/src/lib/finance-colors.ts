export function balanceTextColor(balance: number) {
  if (balance > 0) return "text-finance-inflow";
  if (balance < 0) return "text-finance-outflow";
  return "text-foreground";
}
