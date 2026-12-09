CREATE TABLE "financial_accounts" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "type" "MovementType" NOT NULL,
    "description" TEXT NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "dueDate" DATE NOT NULL,
    "settledOn" DATE,
    "category" TEXT,
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "financial_accounts_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "cash_flow_movements" ADD COLUMN "financialAccountId" TEXT;

CREATE UNIQUE INDEX "cash_flow_movements_financialAccountId_key" ON "cash_flow_movements"("financialAccountId");
CREATE INDEX "financial_accounts_clientId_settledOn_dueDate_idx" ON "financial_accounts"("clientId", "settledOn", "dueDate");

ALTER TABLE "financial_accounts" ADD CONSTRAINT "financial_accounts_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "cash_flow_movements" ADD CONSTRAINT "cash_flow_movements_financialAccountId_fkey" FOREIGN KEY ("financialAccountId") REFERENCES "financial_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
