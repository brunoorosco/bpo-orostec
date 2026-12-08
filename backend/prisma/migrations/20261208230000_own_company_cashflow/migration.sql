ALTER TABLE "clients" ADD COLUMN "isOwnCompany" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX "clients_responsibleId_cnpj_isOwnCompany_key" ON "clients"("responsibleId", "cnpj", "isOwnCompany");
DROP INDEX "clients_responsibleId_cnpj_key";
