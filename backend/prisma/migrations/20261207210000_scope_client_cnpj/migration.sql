CREATE UNIQUE INDEX "clients_responsibleId_cnpj_key" ON "clients"("responsibleId", "cnpj");
DROP INDEX "clients_cnpj_key";
