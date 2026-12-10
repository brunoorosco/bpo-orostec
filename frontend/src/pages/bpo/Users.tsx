import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Plus, Edit, Trash2, Search, Mail, UserCog } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import BpoLayout from "@/components/BpoLayout";
import { validateEmail } from "@/lib/validators";
import { useAuth } from "@/hooks/useAuth";
import { Checkbox } from "@/components/ui/checkbox";
import { api, clientsAPI } from "@/lib/api-client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

interface User {
  id: string;
  name: string;
  email: string;
  role: "SUPER_ADMIN" | "ADMIN" | "USER";
  active: boolean;
  workspaceAdmin: boolean;
  allClients: boolean;
  clientIds: string[];
  createdAt: string;
  updatedAt: string;
}

interface UserFormData {
  name: string;
  email: string;
  role: "SUPER_ADMIN" | "ADMIN" | "USER";
  password: string;
  workspaceAdmin: boolean;
  allClients: boolean;
  clientIds: string[];
  active: boolean;
}

const emptyFormData: UserFormData = {
  name: "", email: "", role: "USER", password: "", active: true,
  workspaceAdmin: false, allClients: false, clientIds: [],
};

function PortfolioAccessFields({ form, update, clients }: {
  form: UserFormData;
  update: (changes: Partial<UserFormData>) => void;
  clients: { id: string; name: string }[];
}) {
  return (
    <fieldset className="min-w-0 space-y-4 rounded-lg border p-3">
      <legend className="px-1 text-sm font-semibold">Permissões da carteira</legend>
      <div className="space-y-1">
        <Label htmlFor="workspace-role">Perfil na carteira</Label>
        <Select value={form.workspaceAdmin ? "admin" : "viewer"} onValueChange={value => update({ workspaceAdmin: value === "admin" })}>
          <SelectTrigger id="workspace-role" className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="viewer">Consulta</SelectItem>
            <SelectItem value="admin">Administrador operacional</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="flex items-center gap-2">
        <Checkbox id="all-clients" checked={form.allClients} onCheckedChange={checked => update({ allClients: checked === true })} />
        <Label htmlFor="all-clients">Carteira inteira, incluindo futuros clientes</Label>
      </div>
      {!form.allClients && (
        <fieldset className="min-w-0 space-y-2">
          <legend className="text-sm font-medium">Clientes selecionados</legend>
          {clients.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum cliente disponível para selecionar.</p> : (
            <div className="max-h-40 space-y-2 overflow-y-auto">
              {clients.map(client => (
                <div key={client.id} className="flex items-start gap-2 py-1">
                  <Checkbox id={`access-${client.id}`} checked={form.clientIds.includes(client.id)}
                    onCheckedChange={checked => update({ clientIds: checked === true
                      ? [...form.clientIds, client.id] : form.clientIds.filter(id => id !== client.id) })} />
                  <Label htmlFor={`access-${client.id}`} className="min-w-0 break-words">{client.name}</Label>
                </div>
              ))}
            </div>
          )}
        </fieldset>
      )}
    </fieldset>
  );
}

export default function Users({ platform = false }: { platform?: boolean }) {
  const queryClient = useQueryClient();
  const { user: actor } = useAuth();
  const endpoint = platform ? "/users/platform" : "/users";
  const { data: clients = [] } = useQuery({
    queryKey: ["access-clients", actor?.email],
    queryFn: () => clientsAPI.list(),
    enabled: !platform,
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [formData, setFormData] = useState<UserFormData>(emptyFormData);

  const { data: users = [], isLoading } = useQuery<User[]>({
    queryKey: ["users", actor?.email, endpoint],
    queryFn: async () => (await api.get<User[]>(endpoint)).data,
  });

  const createMutation = useMutation({
    mutationFn: async (data: UserFormData) => (await api.post<User>(endpoint, data)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      toast.success("Usuário criado com sucesso!");
      setIsCreateDialogOpen(false);
      setFormData(emptyFormData);
    },
    onError: (error: any) => toast.error(error?.response?.data?.message || "Erro ao criar usuário"),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<UserFormData> }) =>
      (await api.put<User>(`${endpoint}/${id}`, data)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      toast.success("Usuário atualizado com sucesso!");
      setIsEditDialogOpen(false);
      setSelectedUser(null);
      setFormData(emptyFormData);
    },
    onError: (error: any) => toast.error(error?.response?.data?.message || "Erro ao atualizar usuário"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`${endpoint}/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      toast.success("Usuário excluído com sucesso!");
      setIsDeleteDialogOpen(false);
      setSelectedUser(null);
    },
    onError: (error: any) => toast.error(error?.response?.data?.message || "Erro ao excluir usuário"),
  });

  const openEditDialog = (user: User) => {
    setSelectedUser(user);
    setFormData({
      name: user.name, email: user.email, role: user.role, password: "", active: user.active,
      workspaceAdmin: user.workspaceAdmin, allClients: user.allClients,
      clientIds: (user.clientIds ?? []).filter(id => clients.some(client => client.id === id)),
    });
    setIsEditDialogOpen(true);
  };

  const openDeleteDialog = (user: User) => {
    setSelectedUser(user);
    setIsDeleteDialogOpen(true);
  };

  const handleCreate = () => {
    if (!formData.name || !formData.email) {
      toast.error("Preencha todos os campos obrigatórios");
      return;
    }
    if (!validateEmail(formData.email)) {
      toast.error("Email inválido");
      return;
    }
    if (formData.password.length < 6) {
      toast.error("A senha deve ter pelo menos 6 caracteres");
      return;
    }
    createMutation.mutate(formData);
  };

  const handleUpdate = () => {
    if (!selectedUser) return;
    const payload: Partial<UserFormData> = {
      name: formData.name,
      email: formData.email,
      role: formData.role,
      active: formData.active,
      workspaceAdmin: formData.workspaceAdmin,
      allClients: formData.allClients,
      clientIds: formData.clientIds,
    };
    if (formData.password) payload.password = formData.password;
    updateMutation.mutate({ id: selectedUser.id, data: payload });
  };

  const handleDelete = () => {
    if (!selectedUser) return;
    deleteMutation.mutate(selectedUser.id);
  };

  const clientNames = new Map(clients.map(client => [client.id, client.name]));
  const filteredUsers = users.filter(
    (user) =>
      user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <BpoLayout>
      <div className="max-w-7xl mx-auto">
        <div className="mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-charcoal mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>
              {platform ? "Administradores da plataforma" : "Usuários dos clientes"}
            </h1>
            <p className="text-charcoal-light">{platform ? "Gerencie os acessos da plataforma" : "Libere ou revogue o acesso dos usuários dos seus clientes"}</p>
          </div>
          <Button onClick={() => {
            setFormData({ ...emptyFormData, role: platform ? "ADMIN" : "USER" });
            setIsCreateDialogOpen(true);
          }} className="bg-gold hover:bg-gold-light text-emerald-dark font-semibold">
            <Plus className="w-4 h-4 mr-2" />
            Novo Usuário
          </Button>
        </div>

        <Card className="luxury-card bg-ivory border-gold/20 mb-6">
          <CardContent className="pt-6">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-charcoal-light w-5 h-5" />
              <Input
                type="text"
                placeholder="Buscar por nome ou email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 bg-cream border-gold/20 focus:border-gold"
              />
            </div>
          </CardContent>
        </Card>

        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-8 h-8 border-4 border-gold border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {filteredUsers.map((user) => (
              <Card key={user.id} className="luxury-card bg-ivory border-gold/20 hover:shadow-lg transition-shadow">
                <CardContent className="pt-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 bg-emerald text-gold rounded-sm flex items-center justify-center shrink-0">
                        <UserCog className="w-6 h-6" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                          <h3 className="text-lg font-bold text-charcoal">{user.name}</h3>
                          <Badge className={user.role === "SUPER_ADMIN" ? "bg-red-600 text-white" : user.role === "ADMIN" ? "bg-gold text-emerald-dark" : "bg-emerald/10 text-emerald border-emerald/20"}>
                            {user.role === "SUPER_ADMIN" ? "Super Admin" : user.role === "ADMIN" ? "Admin" : "Usuário"}
                          </Badge>
                          <Badge className={user.active ? "bg-emerald/10 text-emerald border-emerald/20" : "bg-gray-100 text-gray-600 border-gray-200"}>
                            {user.active ? "Ativo" : "Inativo"}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-1 text-sm text-charcoal-light">
                          <Mail className="w-4 h-4" />
                          <span className="truncate">{user.email}</span>
                        </div>
                        {!platform && (
                          <p className="mt-1 break-words text-xs text-muted-foreground">
                            {user.workspaceAdmin ? "Administrador operacional" : "Consulta"} · {user.allClients
                              ? "Carteira inteira"
                              : (user.clientIds ?? []).map(id => clientNames.get(id)).filter(Boolean).join(", ") || "Sem clientes selecionados"}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="border-gold/30 hover:bg-gold/10" onClick={() => openEditDialog(user)}>
                        <Edit className="w-4 h-4 mr-2" />
                        Editar
                      </Button>
                      <Button variant="outline" size="sm" className="border-red-300 text-red-600 hover:bg-red-50" onClick={() => openDeleteDialog(user)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {!isLoading && filteredUsers.length === 0 && (
          <Card className="luxury-card bg-ivory border-gold/20">
            <CardContent className="pt-12 pb-12 text-center">
              <UserCog className="w-16 h-16 text-charcoal-light mx-auto mb-4 opacity-50" />
              <p className="text-lg text-charcoal-light">Nenhum usuário encontrado</p>
              <p className="text-sm text-charcoal-light mt-2">Tente ajustar sua busca</p>
            </CardContent>
          </Card>
        )}

        {/* Create Dialog */}
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogContent className="max-h-[85dvh] grid-cols-1 overflow-y-auto sm:max-w-[600px] bg-ivory border-gold/30">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold text-charcoal" style={{ fontFamily: "'Playfair Display', serif" }}>
                Criar Novo Usuário
              </DialogTitle>
              <DialogDescription className="text-charcoal-light">Adicione um novo usuário à plataforma</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="name" className="text-charcoal font-semibold">Nome Completo *</Label>
                <Input id="name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="Ex: Maria Silva" className="bg-cream border-gold/20" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="email" className="text-charcoal font-semibold">Email *</Label>
                <Input id="email" type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} placeholder="usuario@hwcapital.com.br" className="bg-cream border-gold/20" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="password" className="text-charcoal font-semibold">Senha *</Label>
                <Input id="password" type="password" value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })} placeholder="&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;" className="bg-cream border-gold/20" />
              </div>
              {platform && (
              <div className="grid gap-2">
                <Label htmlFor="role" className="text-charcoal font-semibold">Perfil *</Label>
                <Select value={formData.role} onValueChange={(value) => setFormData({ ...formData, role: value as UserFormData["role"] })}>
                  <SelectTrigger className="bg-cream border-gold/20">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ADMIN">Administrador</SelectItem>
                    <SelectItem value="SUPER_ADMIN">Super Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              )}
              {!platform && <PortfolioAccessFields form={formData} clients={clients}
                update={changes => setFormData(current => ({ ...current, ...changes }))} />}
              <div className="flex items-center gap-2">
                <Checkbox id="active" checked={formData.active} onCheckedChange={(active) => setFormData({ ...formData, active: active === true })} />
                <Label htmlFor="active">Acesso liberado</Label>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setIsCreateDialogOpen(false); setFormData(emptyFormData); }} disabled={createMutation.isPending}>
                Cancelar
              </Button>
              <Button onClick={handleCreate} className="bg-gold hover:bg-gold-light text-emerald-dark" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Criando..." : "Criar Usuário"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Dialog */}
        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className="max-h-[85dvh] grid-cols-1 overflow-y-auto sm:max-w-[600px] bg-ivory border-gold/30">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold text-charcoal" style={{ fontFamily: "'Playfair Display', serif" }}>
                Editar Usuário
              </DialogTitle>
              <DialogDescription className="text-charcoal-light">Atualize as informações do usuário</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="edit-name" className="text-charcoal font-semibold">Nome Completo *</Label>
                <Input id="edit-name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="bg-cream border-gold/20" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-email" className="text-charcoal font-semibold">Email *</Label>
                <Input id="edit-email" type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} className="bg-cream border-gold/20" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-password" className="text-charcoal font-semibold">Nova Senha (deixe em branco para manter)</Label>
                <Input id="edit-password" type="password" value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })} placeholder="&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;" className="bg-cream border-gold/20" />
              </div>
              {platform && (
              <div className="grid gap-2">
                <Label htmlFor="edit-role" className="text-charcoal font-semibold">Perfil *</Label>
                <Select value={formData.role} onValueChange={(value) => setFormData({ ...formData, role: value as UserFormData["role"] })}>
                  <SelectTrigger className="bg-cream border-gold/20">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ADMIN">Administrador</SelectItem>
                    <SelectItem value="SUPER_ADMIN">Super Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              )}
              {!platform && <PortfolioAccessFields form={formData} clients={clients}
                update={changes => setFormData(current => ({ ...current, ...changes }))} />}
              <div className="flex items-center gap-2">
                <Checkbox id="edit-active" checked={formData.active} onCheckedChange={(active) => setFormData({ ...formData, active: active === true })} />
                <Label htmlFor="edit-active">Acesso liberado</Label>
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
                Tem certeza que deseja excluir o usuário <strong className="text-charcoal">{selectedUser?.name}</strong>?
                <br /><br />
                Esta ação não pode ser desfeita.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="border-gold/30" disabled={deleteMutation.isPending}>
                Cancelar
              </AlertDialogCancel>
              <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700 text-white" disabled={deleteMutation.isPending}>
                {deleteMutation.isPending ? "Excluindo..." : "Excluir Usuário"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </BpoLayout>
  );
}