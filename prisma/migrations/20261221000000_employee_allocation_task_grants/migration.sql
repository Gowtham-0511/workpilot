-- Tasks granted to one employee on a project allocation, on top of the project's own tasks.
ALTER TABLE "ProjectActivity" ADD COLUMN "isProjectWide" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE "EmployeeAllocationTask" (
    "id" TEXT NOT NULL,
    "employeeAllocationId" TEXT NOT NULL,
    "projectActivityId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployeeAllocationTask_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EmployeeAllocationTask_employeeAllocationId_projectActivityId_key" ON "EmployeeAllocationTask"("employeeAllocationId", "projectActivityId");
CREATE INDEX "EmployeeAllocationTask_employeeAllocationId_idx" ON "EmployeeAllocationTask"("employeeAllocationId");
CREATE INDEX "EmployeeAllocationTask_projectActivityId_idx" ON "EmployeeAllocationTask"("projectActivityId");

ALTER TABLE "EmployeeAllocationTask" ADD CONSTRAINT "EmployeeAllocationTask_employeeAllocationId_fkey" FOREIGN KEY ("employeeAllocationId") REFERENCES "EmployeeAllocation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EmployeeAllocationTask" ADD CONSTRAINT "EmployeeAllocationTask_projectActivityId_fkey" FOREIGN KEY ("projectActivityId") REFERENCES "ProjectActivity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
