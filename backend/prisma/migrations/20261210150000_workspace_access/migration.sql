ALTER TABLE "users"
  ADD COLUMN "workspaceOwnerId" TEXT,
  ADD COLUMN "workspaceAdmin" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "allClients" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "clientIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

ALTER TABLE "users" ADD CONSTRAINT "users_workspaceOwnerId_fkey"
  FOREIGN KEY ("workspaceOwnerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "users_workspaceOwnerId_idx" ON "users"("workspaceOwnerId");

UPDATE "users" AS member
SET "workspaceOwnerId" = client."responsibleId", "clientIds" = ARRAY[client."id"]
FROM "clients" AS client
WHERE member."role" = 'USER'
  AND member."clientId" = client."id"
  AND NOT client."isOwnCompany"
  AND client."responsibleId" IS NOT NULL;
