import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { toast } from "sonner";
import BpoLayout from "@/components/BpoLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { clientsAPI, type CompanyProfile } from "@/lib/api-client";
import { maskCNPJ } from "@/lib/validators";

const emptyProfile: CompanyProfile = { name: "", email: "", phone: "", cnpj: "", address: "" };

export default function MyCompany() {
  const queryClient = useQueryClient();
  const company = useQuery({ queryKey: ["my-company"], queryFn: clientsAPI.myCompany });
  const [draft, setDraft] = useState<CompanyProfile | null>(null);
  const [saving, setSaving] = useState(false);
  const form = draft ?? company.data ?? emptyProfile;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      const profile = await clientsAPI.saveMyCompany(form);
      queryClient.setQueryData(["my-company"], profile);
      await queryClient.invalidateQueries({ queryKey: ["cash-flow-targets"] });
      setDraft(null);
      toast.success("Dados da empresa salvos.");
    } catch {
      // O interceptor apresenta a mensagem da API.
    } finally {
      setSaving(false);
    }
  }

  function change(field: keyof CompanyProfile, value: string) {
    setDraft({ ...form, [field]: value });
  }

  return (
    <BpoLayout>
      <div className="mx-auto max-w-3xl space-y-6">
        <header>
          <h1 className="font-serif text-3xl font-bold text-charcoal">Minha empresa</h1>
          <p className="mt-2 text-charcoal-light">Cadastre os dados da empresa para identificar o seu fluxo de caixa.</p>
        </header>
        {company.isPending && <p role="status">Carregando dados…</p>}
        {company.isError && (
          <div role="alert">
            Não foi possível carregar os dados da empresa.
            <Button variant="link" onClick={() => void company.refetch()}>Tentar novamente</Button>
          </div>
        )}
        {company.isSuccess && (
          <Card className="border-gold/20">
            <CardContent className="pt-6">
              <form onSubmit={save} className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="company-name">Nome da empresa</Label>
                  <Input id="company-name" value={form.name} required minLength={2} maxLength={120}
                    onChange={event => change("name", event.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="company-tax-id">CNPJ (opcional)</Label>
                  <Input id="company-tax-id" value={maskCNPJ(form.cnpj)} inputMode="numeric" maxLength={18}
                    placeholder="00.000.000/0000-00" pattern="[0-9]{2}[.][0-9]{3}[.][0-9]{3}/[0-9]{4}-[0-9]{2}"
                    onChange={event => change("cnpj", maskCNPJ(event.target.value))} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="company-phone">Telefone (opcional)</Label>
                  <Input id="company-phone" type="tel" value={form.phone} maxLength={30}
                    onChange={event => change("phone", event.target.value)} />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="company-email">E-mail (opcional)</Label>
                  <Input id="company-email" type="email" value={form.email}
                    onChange={event => change("email", event.target.value)} />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="company-address">Endereço (opcional)</Label>
                  <Input id="company-address" value={form.address ?? ""} maxLength={250}
                    onChange={event => change("address", event.target.value)} />
                </div>
                <div className="flex flex-wrap gap-3 sm:col-span-2">
                  <Button type="submit" disabled={saving}>{saving ? "Salvando…" : "Salvar dados"}</Button>
                  {company.data && <Button variant="outline" asChild><Link href="/bpo/cashflow">Abrir fluxo de caixa</Link></Button>}
                </div>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </BpoLayout>
  );
}
