import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FileText, TrendingUp, Building2, Calendar } from "lucide-react";
import BpoLayout from "@/components/BpoLayout";
import { api } from "@/lib/api-client";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";

interface Client {
  id: string;
  name: string;
}

const reportTypes = [
  {
    id: "fluxo",
    name: "Demonstrativo de Fluxo de Caixa",
    icon: TrendingUp,
    description: "Análise detalhada das movimentações financeiras",
    color: "bg-gold/10 text-gold border-gold/20",
    hasBackend: true,
  },
  {
    id: "dre",
    name: "DRE - Demonstrativo de Resultados",
    icon: FileText,
    description: "Demonstrativo completo de receitas, custos e despesas",
    color: "bg-emerald/10 text-emerald border-emerald/20",
    hasBackend: false,
  },
];

export default function Reports() {
  const [selectedClient, setSelectedClient] = useState<string>("");
  const [selectedMonth, setSelectedMonth] = useState<string>("");

  const { data: clients = [], isLoading } = useQuery<Client[]>({
    queryKey: ["clients-for-reports"],
    queryFn: async () => {
      const res = await api.get<Client[]>("/clients");
      return res.data;
    },
  });

  const generateReport = async (type: string) => {
    if (type === "fluxo") {
      if (!selectedClient) {
        toast.error("Selecione um cliente para gerar o relatório");
        return;
      }
      let startDate = "";
      let endDate = "";
      if (selectedMonth && selectedMonth !== "__all__") {
        const [year, month] = selectedMonth.split("-").map(Number);
        const end = new Date(year, month, 0);
        const pad = (n: number) => String(n).padStart(2, "0");
        startDate = `${year}-${pad(month)}-01`;
        endDate = `${end.getFullYear()}-${pad(end.getMonth() + 1)}-${pad(end.getDate())}`;
      }
      const params = new URLSearchParams({ clientId: selectedClient });
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);
      const token = localStorage.getItem("hw-token");
      const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3333/api";
      const url = `${apiUrl}/reports/cashflow?${params.toString()}`;
      try {
        const response = await fetch(url, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) {
          throw new Error(`Erro ${response.status} ao gerar relatório`);
        }
        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);
        window.open(objectUrl, "_blank");
        setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
        toast.success("Relatório gerado com sucesso!");
      } catch (e: any) {
        console.error(e);
        toast.error(e?.message || "Erro ao gerar relatório");
      }
    } else {
      toast.error("Tipo de relatório ainda não disponível");
    }
  };

  const monthOptions: { value: string; label: string }[] = [];
  const now = new Date();
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const formatted = d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    monthOptions.push({ value: key, label: formatted });
  }

  return (
    <BpoLayout>
      <div className="max-w-7xl mx-auto">
        <div className="mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-charcoal mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>
              Relatórios Financeiros
            </h1>
            <p className="text-charcoal-light">Relatórios gerenciais e demonstrativos contábeis</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-4 mb-6">
          <div className="w-full md:w-72">
            <Select value={selectedClient || undefined} onValueChange={setSelectedClient}>
              <SelectTrigger className="bg-cream border-gold/20">
                <Building2 className="w-4 h-4 mr-2 text-charcoal-light" />
                <SelectValue placeholder="Selecione o cliente" />
              </SelectTrigger>
              <SelectContent>
                {clients.map((client) => (
                  <SelectItem key={client.id} value={client.id}>
                    {client.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="w-full md:w-56">
            <Select value={selectedMonth || undefined} onValueChange={setSelectedMonth}>
              <SelectTrigger className="bg-cream border-gold/20">
                <Calendar className="w-4 h-4 mr-2 text-charcoal-light" />
                <SelectValue placeholder="Período" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">Período completo</SelectItem>
                {monthOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-8 h-8 border-4 border-gold border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              {reportTypes.map((report) => {
                const Icon = report.icon;
                return (
                  <Card key={report.id} className="luxury-card bg-ivory border-gold/20 hover:shadow-lg transition-shadow">
                    <CardContent className="pt-6">
                      <div className="flex flex-col items-center text-center gap-3">
                        <div className={`w-16 h-16 rounded-sm flex items-center justify-center ${report.color} border`}>
                          <Icon className="w-8 h-8" />
                        </div>
                        <div>
                          <h3 className="font-bold text-charcoal mb-1">{report.name}</h3>
                          <p className="text-xs text-charcoal-light">{report.description}</p>
                        </div>
                        {report.hasBackend ? (
                          <Button
                            size="sm"
                            className="w-full bg-gold hover:bg-gold-light text-emerald-dark"
                            onClick={() => generateReport(report.id)}
                            disabled={!selectedClient}
                          >
                            Gerar Relatório
                          </Button>
                        ) : (
                          <span className="text-xs text-charcoal-light italic">Em desenvolvimento</span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            <Card className="luxury-card bg-ivory border-gold/20">
              <CardHeader>
                <CardTitle className="text-xl font-bold text-charcoal" style={{ fontFamily: "'Playfair Display', serif" }}>
                  Sobre os Relatórios
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-charcoal-light space-y-3">
                <p>
                  O <strong className="text-charcoal">Demonstrativo de Fluxo de Caixa</strong> é gerado diretamente
                  das movimentações financeiras do cliente e pode ser exportado em PDF a qualquer momento.
                </p>
                <p>
                  Selecione um cliente e um período (ou deixe o período vazio para o histórico completo) e clique em
                  "Gerar Relatório" para baixar o PDF.
                </p>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </BpoLayout>
  );
}