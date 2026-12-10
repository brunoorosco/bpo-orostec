ALTER TABLE "reconciliation_transactions" ADD COLUMN "importKey" TEXT,
ADD COLUMN "cashFlowMovementId" TEXT;

CREATE UNIQUE INDEX "reconciliation_transactions_reconciliationId_importKey_key"
ON "reconciliation_transactions"("reconciliationId", "importKey");

CREATE UNIQUE INDEX "reconciliation_transactions_cashFlowMovementId_key"
ON "reconciliation_transactions"("cashFlowMovementId");

ALTER TABLE "reconciliation_transactions" ADD CONSTRAINT "reconciliation_transactions_cashFlowMovementId_fkey"
FOREIGN KEY ("cashFlowMovementId") REFERENCES "cash_flow_movements"("id") ON DELETE SET NULL ON UPDATE CASCADE;
