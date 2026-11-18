-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "approvalWorkflowId" TEXT;

-- AlterTable
ALTER TABLE "EmployeeAllocation" ADD COLUMN     "approvalWorkflowId" TEXT;

-- AlterTable
ALTER TABLE "TimesheetEntry" ADD COLUMN     "approvalRoute" JSONB,
ADD COLUMN     "approvalWorkflowVersionId" TEXT;

-- CreateTable
CREATE TABLE "ProjectApprovalWorkflow" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectApprovalWorkflow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApprovalWorkflowVersion" (
    "id" TEXT NOT NULL,
    "workflowId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "rules" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApprovalWorkflowVersion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProjectApprovalWorkflow_name_key" ON "ProjectApprovalWorkflow"("name");

-- CreateIndex
CREATE INDEX "ApprovalWorkflowVersion_workflowId_idx" ON "ApprovalWorkflowVersion"("workflowId");

-- CreateIndex
CREATE UNIQUE INDEX "ApprovalWorkflowVersion_workflowId_version_key" ON "ApprovalWorkflowVersion"("workflowId", "version");

-- CreateIndex
CREATE INDEX "Project_approvalWorkflowId_idx" ON "Project"("approvalWorkflowId");

-- CreateIndex
CREATE INDEX "EmployeeAllocation_approvalWorkflowId_idx" ON "EmployeeAllocation"("approvalWorkflowId");

-- CreateIndex
CREATE INDEX "TimesheetEntry_approvalWorkflowVersionId_idx" ON "TimesheetEntry"("approvalWorkflowVersionId");

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_approvalWorkflowId_fkey" FOREIGN KEY ("approvalWorkflowId") REFERENCES "ProjectApprovalWorkflow"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeAllocation" ADD CONSTRAINT "EmployeeAllocation_approvalWorkflowId_fkey" FOREIGN KEY ("approvalWorkflowId") REFERENCES "ProjectApprovalWorkflow"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimesheetEntry" ADD CONSTRAINT "TimesheetEntry_approvalWorkflowVersionId_fkey" FOREIGN KEY ("approvalWorkflowVersionId") REFERENCES "ApprovalWorkflowVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApprovalWorkflowVersion" ADD CONSTRAINT "ApprovalWorkflowVersion_workflowId_fkey" FOREIGN KEY ("workflowId") REFERENCES "ProjectApprovalWorkflow"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
