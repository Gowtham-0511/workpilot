-- Columns already declared in schema.prisma that no earlier migration created.

-- AlterTable
ALTER TABLE "BillingRate" ADD COLUMN     "userId" TEXT,
ALTER COLUMN "projectRoleId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "exitDate" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "BillingRate_userId_idx" ON "BillingRate"("userId");

-- AddForeignKey
ALTER TABLE "BillingRate" ADD CONSTRAINT "BillingRate_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
