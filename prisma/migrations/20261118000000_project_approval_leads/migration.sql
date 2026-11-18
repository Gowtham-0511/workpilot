ALTER TABLE "Project" ADD COLUMN "offshoreLeadId" TEXT;
CREATE INDEX "Project_offshoreLeadId_idx" ON "Project"("offshoreLeadId");
ALTER TABLE "Project" ADD CONSTRAINT "Project_offshoreLeadId_fkey" FOREIGN KEY ("offshoreLeadId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Project" ADD COLUMN "onsiteLeadId" TEXT;
CREATE INDEX "Project_onsiteLeadId_idx" ON "Project"("onsiteLeadId");
ALTER TABLE "Project" ADD CONSTRAINT "Project_onsiteLeadId_fkey" FOREIGN KEY ("onsiteLeadId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

