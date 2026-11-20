-- Replace the hardcoded "BillingModel" enum with a finance-managed "BillingModel" table.
-- Each row maps to a system-owned "BillingBehavior" that invoicing logic depends on.

-- A table creates a composite type of the same name, so move the old enum out of the way first.
ALTER TYPE "BillingModel" RENAME TO "BillingModel_legacy";

-- CreateEnum
CREATE TYPE "BillingBehavior" AS ENUM ('HOURLY', 'FIXED', 'NON_BILLABLE');

-- CreateTable
CREATE TABLE "BillingModel" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "behavior" "BillingBehavior" NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BillingModel_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BillingModel_code_key" ON "BillingModel"("code");
CREATE INDEX "BillingModel_isActive_sortOrder_idx" ON "BillingModel"("isActive", "sortOrder");

-- Seed the three modes that existed as enum values.
INSERT INTO "BillingModel" ("id", "code", "name", "description", "behavior", "sortOrder", "isActive", "updatedAt") VALUES
  ('billing_model_time_and_material', 'TIME_AND_MATERIAL', 'Time & Material', 'Invoiced from approved billable hours multiplied by the billing rate.', 'HOURLY', 10, true, CURRENT_TIMESTAMP),
  ('billing_model_fixed_price', 'FIXED_PRICE', 'Fixed Price', 'Invoiced against an agreed fixed contract amount or milestones.', 'FIXED', 20, true, CURRENT_TIMESTAMP),
  ('billing_model_internal', 'INTERNAL', 'Internal', 'Internal work that is never invoiced to a client.', 'NON_BILLABLE', 30, true, CURRENT_TIMESTAMP);

-- Client: backfill the foreign key from the enum column, then drop the enum column.
ALTER TABLE "Client" ADD COLUMN "billingModelId" TEXT;
UPDATE "Client" AS c SET "billingModelId" = b."id" FROM "BillingModel" AS b WHERE b."code" = c."billingModel"::TEXT;
ALTER TABLE "Client" ALTER COLUMN "billingModelId" SET NOT NULL;
ALTER TABLE "Client" DROP COLUMN "billingModel";
CREATE INDEX "Client_billingModelId_idx" ON "Client"("billingModelId");
ALTER TABLE "Client" ADD CONSTRAINT "Client_billingModelId_fkey" FOREIGN KEY ("billingModelId") REFERENCES "BillingModel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Project: same backfill.
ALTER TABLE "Project" ADD COLUMN "billingModelId" TEXT;
UPDATE "Project" AS p SET "billingModelId" = b."id" FROM "BillingModel" AS b WHERE b."code" = p."billingModel"::TEXT;
ALTER TABLE "Project" ALTER COLUMN "billingModelId" SET NOT NULL;
ALTER TABLE "Project" DROP COLUMN "billingModel";
CREATE INDEX "Project_billingModelId_idx" ON "Project"("billingModelId");
ALTER TABLE "Project" ADD CONSTRAINT "Project_billingModelId_fkey" FOREIGN KEY ("billingModelId") REFERENCES "BillingModel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

DROP TYPE "BillingModel_legacy";
