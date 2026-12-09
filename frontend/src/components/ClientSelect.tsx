import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

interface ClientSelectProps {
  clients: { id: string; name: string; isOwnCompany?: boolean }[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  id?: string;
  label?: string;
  name?: string;
  required?: boolean;
  includeAll?: boolean;
  placeholder?: string;
  className?: string;
}

const allClients = "__all_clients__";

export default function ClientSelect({
  clients, value, defaultValue, onValueChange, id, label, name, required,
  includeAll, placeholder = "Selecione uma empresa ou cliente", className,
}: ClientSelectProps) {
  return (
    <Select
      value={includeAll && value === "" ? allClients : value}
      defaultValue={defaultValue}
      onValueChange={selected => onValueChange?.(selected === allClients ? "" : selected)}
      name={name}
      required={required}
    >
      <SelectTrigger
        id={id}
        aria-label={label}
        className={cn("w-full min-w-0 max-w-full [&_[data-slot=select-value]]:min-w-0 [&_[data-slot=select-value]]:overflow-hidden", className)}
      >
        <SelectValue placeholder={<span className="truncate">{placeholder}</span>} />
      </SelectTrigger>
      <SelectContent className="w-[var(--radix-select-trigger-width)] min-w-0 max-w-[var(--radix-select-content-available-width)]">
        {includeAll && <SelectItem value={allClients}>Todos os clientes</SelectItem>}
        {clients.map(client => (
          <SelectItem
            key={client.id}
            value={client.id}
            textValue={client.name}
            className="[&>span:last-child]:min-w-0"
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="min-w-0 truncate" title={client.name}>{client.name}</span>
              {client.isOwnCompany && (
                <span className="shrink-0 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-foreground">
                  Minha empresa
                </span>
              )}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
