import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Plus, Edit, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import BpoLayout from "@/components/BpoLayout";
import { maskCurrency, unmaskCurrency } from "@/lib/validators";
import { api } from "@/lib/api-client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

interface Plan {
  id: string;
  name: string;
  price: number | string;
  description: string | null;
  features: string[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

interface PlanFormData {
  name: string;
  price: string;
  description: string;
  features: string;
  active: boolean;
}

const emptyFormData: PlanFormData = { name: "", price: "", description: "", features: "", active: true };

export default function Plans() {
  const queryClient = useQueryClient();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [formData, setFormData] = useState<PlanFormData>(emptyFormData);

  const { data: plans = [], isLoading, isError, refetch } = useQuery<Plan[]>({
    queryKey: ["plans"],
    queryFn: async () => (await api.get<Plan[]>("/plans")).data,
  });

  const createMutation = useMutation({
    mutationFn: async (data: { name: string; price: number; description?: string; features: string[]; active: boolean }) =>
      (await api.post<Plan>("/plans", data)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["plans"] });
      toast.success("Plano criado com sucesso!");
      setIsCreateDialogOpen(false);
      setFormData(emptyFormData);
    },
    onError: (error: any) => toast.error(error?.response?.data?.message || "Erro ao criar plano"),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: { name: string; price: number; description?: string; features: string[]; active: boolean } }) =>
      (await api.put<Plan>(`/plans/${id}`, data)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["plans"] });
      toast.success("Plano atualizado com sucesso!");
      setIsEditDialogOpen(false);
      setSelectedPlan(null);
      setFormData(emptyFormData);
    },
    onError: (error: any) => toast.error(error?.response?.data?.message || "Erro ao atualizar plano"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/plans/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["plans"] });
      toast.success("Plano excluído com sucesso!");
      setIsDeleteDialogOpen(false);
      setSelectedPlan(null);
    },
    onError: (error: any) => toast.error(error?.response?.data?.message || "Erro ao excluir plano"),
  });

  const openEditDialog = (plan: Plan) => {
    setSelectedPlan(plan);
    setFormData({
      name: plan.name,
      price: maskCurrency(String(Math.round(Number(plan.price) * 100))),
      description: plan.description || "",
      features: (plan.features || []).join("\n"),
      active: plan.active,
    });
    setIsEditDialogOpen(true);
  };

  const openDeleteDialog = (plan: Plan) => {
    setSelectedPlan(plan);
    setIsDeleteDialogOpen(true);
  };

  const handleCreate = () => {
    if (!formData.name) {
      toast.error("Nome do plano é obrigatório");
      return;
    }
    const price = Number(unmaskCurrency(formData.price)) / 100;
    if (!price || price <= 0) {
      toast.error("Preço inválido");
      return;
    }
    createMutation.mutate({
      name: formData.name,
      price,
      description: formData.description.trim(),
      features: formData.features.split("\n").filter((f) => f.trim()),
      active: formData.active,
    });
  };

  const handleUpdate = () => {
    if (!selectedPlan) return;
    if (!formData.name) {
      toast.error("Nome do plano é obrigatório");
      return;
    }
    const price = Number(unmaskCurrency(formData.price)) / 100;
    if (!price || price <= 0) {
      toast.error("Preço inválido");
      return;
    }
    updateMutation.mutate({
      id: selectedPlan.id,
      data: {
        name: formData.name,
        price,
        description: formData.description.trim(),
        features: formData.features.split("\n").filter((f) => f.trim()),
        active: formData.active,
      },
    });
  };

  const handleDelete = () => {
    if (!selectedPlan) return;
    deleteMutation.mutate(selectedPlan.id);
  };

  const formatPrice = (value: string | number) =>
    Number(value).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  return (
    <BpoLayout>
      <div className="max-w-7xl mx-auto">
        <div className="mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-charcoal mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>
              Gestão de Planos
            </h1>
            <p className="text-charcoal-light">Configure e gerencie os planos de BPO Financeiro</p>
          </div>
          <Button onClick={() => setIsCreateDialogOpen(true)} className="bg-gold hover:bg-gold-light text-emerald-dark font-semibold">
            <Plus className="w-4 h-4 mr-2" />
            Novo Plano
          </Button>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-8 h-8 border-4 border-gold border-t-transparent rounded-full animate-spin" />
          </div>
        ) : isError ? (
          <p role="alert">Não foi possível carregar os planos. <Button variant="link" onClick={() => void refetch()}>Tentar novamente</Button></p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {plans.map((plan) => (
              <Card key={plan.id} className="luxury-card bg-ivory border-gold/20 hover:shadow-lg transition-shadow">
                <CardHeader className="bg-emerald text-cream">
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-2xl font-bold" style={{ fontFamily: "'Playfair Display', serif" }}>
                        {plan.name}
                      </CardTitle>
                      <p className="text-gold text-3xl font-bold mt-2">{formatPrice(plan.price)}</p>
                      <p className="text-cream/80 text-sm mt-1">por mês</p>
                    </div>
                    <Badge className={plan.active ? "bg-gold text-emerald-dark" : "bg-gray-500 text-white"}>
                      {plan.active ? "Ativo" : "Inativo"}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="pt-6">
                  <p className="text-charcoal-light mb-4">{plan.description}</p>
                  <div className="space-y-2 mb-6">
                    <p className="text-sm font-semibold text-charcoal">Recursos inclusos:</p>
                    {plan.features && plan.features.length > 0 ? (
                      <ul className="space-y-1">
                        {plan.features.map((feature, index) => (
                          <li key={index} className="text-sm text-charcoal-light flex items-start gap-2">
                            <span className="text-gold mt-1">✓</span>
                            <span>{feature}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-charcoal-light italic">Nenhum recurso cadastrado</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" className="flex-1 border-gold/30 hover:bg-gold/10" onClick={() => openEditDialog(plan)}>
                      <Edit className="w-4 h-4 mr-2" />
                      Editar
                    </Button>
                    <Button variant="outline" size="sm" className="border-red-300 text-red-600 hover:bg-red-50" onClick={() => openDeleteDialog(plan)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {!isLoading && !isError && plans.length === 0 && (
          <Card className="luxury-card bg-ivory border-gold/20">
            <CardContent className="pt-12 pb-12 text-center">
              <p className="text-lg text-charcoal-light">Nenhum plano cadastrado</p>
              <p className="text-sm text-charcoal-light mt-2">Clique em "Novo Plano" para começar</p>
            </CardContent>
          </Card>
        )}

        {/* Create Plan Dialog */}
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogContent className="sm:max-w-[600px] bg-ivory border-gold/30">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold text-charcoal" style={{ fontFamily: "'Playfair Display', serif" }}>
                Criar Novo Plano
              </DialogTitle>
              <DialogDescription className="text-charcoal-light">Defina os detalhes do novo plano de BPO Financeiro</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="name" className="text-charcoal font-semibold">Nome do Plano *</Label>
                <Input id="name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="Ex: Premium" className="bg-cream border-gold/20" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="price" className="text-charcoal font-semibold">Preço Mensal *</Label>
                <Input id="price" value={formData.price} onChange={(e) => setFormData({ ...formData, price: maskCurrency(e.target.value) })} placeholder="R$ 2.500,00" className="bg-cream border-gold/20" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="description" className="text-charcoal font-semibold">Descrição</Label>
                <Textarea id="description" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} placeholder="Descreva o plano..." className="bg-cream border-gold/20 min-h-[80px]" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="features" className="text-charcoal font-semibold">Recursos (um por linha)</Label>
                <Textarea id="features" value={formData.features} onChange={(e) => setFormData({ ...formData, features: e.target.value })} placeholder={"Conciliação bancária\nRelatório DRE mensal\nSuporte por email"} className="bg-cream border-gold/20 min-h-[120px]" />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setIsCreateDialogOpen(false); setFormData(emptyFormData); }} disabled={createMutation.isPending}>
                Cancelar
              </Button>
              <Button onClick={handleCreate} className="bg-gold hover:bg-gold-light text-emerald-dark" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Criando..." : "Criar Plano"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Plan Dialog */}
        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className="sm:max-w-[600px] bg-ivory border-gold/30">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold text-charcoal" style={{ fontFamily: "'Playfair Display', serif" }}>
                Editar Plano
              </DialogTitle>
              <DialogDescription className="text-charcoal-light">Atualize as informações do plano</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="edit-name" className="text-charcoal font-semibold">Nome do Plano *</Label>
                <Input id="edit-name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="bg-cream border-gold/20" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-price" className="text-charcoal font-semibold">Preço Mensal *</Label>
                <Input id="edit-price" value={formData.price} onChange={(e) => setFormData({ ...formData, price: maskCurrency(e.target.value) })} className="bg-cream border-gold/20" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-description" className="text-charcoal font-semibold">Descrição</Label>
                <Textarea id="edit-description" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="bg-cream border-gold/20 min-h-[80px]" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-features" className="text-charcoal font-semibold">Recursos (um por linha)</Label>
                <Textarea id="edit-features" value={formData.features} onChange={(e) => setFormData({ ...formData, features: e.target.value })} className="bg-cream border-gold/20 min-h-[120px]" />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setIsEditDialogOpen(false); setFormData(emptyFormData); }} disabled={updateMutation.isPending}>
                Cancelar
              </Button>
              <Button onClick={handleUpdate} className="bg-gold hover:bg-gold-light text-emerald-dark" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? "Salvando..." : "Salvar Alterações"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
          <AlertDialogContent className="bg-ivory border-gold/30">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-2xl font-bold text-charcoal" style={{ fontFamily: "'Playfair Display', serif" }}>
                Confirmar Exclusão
              </AlertDialogTitle>
              <AlertDialogDescription className="text-charcoal-light">
                Tem certeza que deseja excluir o plano <strong className="text-charcoal">{selectedPlan?.name}</strong>?
                <br /><br />
                Esta ação não pode ser desfeita e pode afetar clientes que estão usando este plano.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="border-gold/30" disabled={deleteMutation.isPending}>
                Cancelar
              </AlertDialogCancel>
              <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700 text-white" disabled={deleteMutation.isPending}>
                {deleteMutation.isPending ? "Excluindo..." : "Excluir Plano"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </BpoLayout>
  );
}