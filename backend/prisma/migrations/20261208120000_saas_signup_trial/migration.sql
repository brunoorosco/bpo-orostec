ALTER TABLE "users" ADD COLUMN "selfRegistered" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "saas_plans" ADD COLUMN "code" TEXT;
CREATE UNIQUE INDEX "saas_plans_code_key" ON "saas_plans"("code");
ALTER TABLE "saas_subscriptions" ADD COLUMN "checkoutPlanId" TEXT;
ALTER TABLE "saas_subscriptions" ADD CONSTRAINT "saas_subscriptions_checkoutPlanId_fkey"
  FOREIGN KEY ("checkoutPlanId") REFERENCES "saas_plans"("id") ON DELETE SET NULL ON UPDATE CASCADE;
