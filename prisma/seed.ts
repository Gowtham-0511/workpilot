import 'dotenv/config';
import { PrismaClient } from '../src/generated/prisma';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { seedCountries } from './seeds/country.seed';
import { seedCountryPolicies } from './seeds/countryPolicy.seed';
import { seedHolidays } from './seeds/holiday.seed';
import { seedDepartments } from './seeds/department.seed';
import { seedDesignations } from './seeds/designation.seed';
import { seedRoles } from './seeds/role.seed';
import { seedUsers } from './seeds/user.seed';
import { seedReporting } from './seeds/reporting.seed';
import { seedProjectManagement } from './seeds/projectManagement.seed';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Clearing database...');
  await prisma.announcement.deleteMany({});
  await prisma.attachment.deleteMany({});
  await prisma.dashboardWidget.deleteMany({});
  await prisma.systemSetting.deleteMany({});
  await prisma.auditLog.deleteMany({});
  await prisma.notification.deleteMany({});
  await prisma.approvalWorkflow.deleteMany({});
  await prisma.rolePermission.deleteMany({});
  await prisma.permission.deleteMany({});

  await prisma.invoiceItem.deleteMany({});
  await prisma.invoice.deleteMany({});
  await prisma.expense.deleteMany({});
  await prisma.billingRate.deleteMany({}); // references Currency
  await prisma.currency.deleteMany({});
  await prisma.timesheetComment.deleteMany({});
  await prisma.timesheetApproval.deleteMany({});
  await prisma.timesheetEntry.deleteMany({});
  await prisma.shiftOption.deleteMany({});
  await prisma.locationOption.deleteMany({});
  await prisma.categoryOption.deleteMany({});
  await prisma.timesheetDay.deleteMany({});
  await prisma.timesheetHeader.deleteMany({});
  await prisma.workItem.deleteMany({});
  await prisma.sprint.deleteMany({});
  await prisma.leaveRequest.deleteMany({});
  await prisma.leaveType.deleteMany({});

  await prisma.employeeAllocation.deleteMany({});
  await prisma.projectActivity.deleteMany({});
  await prisma.projectMember.deleteMany({});
  await prisma.project.deleteMany({});
  await prisma.clientContact.deleteMany({});
  await prisma.client.deleteMany({});
  await prisma.projectRole.deleteMany({});
  
  await prisma.employeeReporting.deleteMany({});
  await prisma.userRole.deleteMany({});
  await prisma.user.deleteMany({});
  await prisma.role.deleteMany({});
  await prisma.designation.deleteMany({});
  await prisma.department.deleteMany({});
  await prisma.holidayCalendar.deleteMany({});
  await prisma.countryPolicy.deleteMany({});
  await prisma.country.deleteMany({});

  console.log('Starting database seeding...');

  // 1. Countries
  await seedCountries(prisma);

  // 2. Country Policies & Holidays (depends on Countries)
  await seedCountryPolicies(prisma);
  await seedHolidays(prisma);

  // 3. Departments, Designations, and Roles
  await seedDepartments(prisma);
  await seedDesignations(prisma);
  await seedRoles(prisma);

  // 4. Users (depends on Countries, Departments, Designations, Roles)
  await seedUsers(prisma);

  // 5. Reporting Relationships (depends on Users)
  await seedReporting(prisma);

  console.log('Seeding timesheet options...');
  await prisma.shiftOption.createMany({
    data: [
      { id: "opt-shift-day", code: "DAY", name: "Day" },
      { id: "opt-shift-noon", code: "NOON", name: "Noon" },
      { id: "opt-shift-night", code: "NIGHT", name: "Night" },
    ],
  });

  await prisma.locationOption.createMany({
    data: [
      { id: "opt-loc-offshore", code: "OFFSHORE", name: "Offshore" },
      { id: "opt-loc-onsite", code: "ONSITE", name: "Onsite" },
    ],
  });

  await prisma.categoryOption.createMany({
    data: [
      { id: "opt-cat-bench", code: "BENCH", name: "Bench" },
      { id: "opt-cat-bootcamp", code: "BOOTCAMP", name: "Bootcamp" },
      { id: "opt-cat-management", code: "MANAGEMENT", name: "Management" },
      { id: "opt-cat-ojt", code: "OJT", name: "OJT" },
      { id: "opt-cat-ondemand", code: "ONDEMAND", name: "Ondemand" },
      { id: "opt-cat-primary-support", code: "PRIMARY_SUPPORT", name: "Primary Support" },
      { id: "opt-cat-proj-delivery", code: "PROJECT_DELIVERY", name: "Project Delivery" },
    ],
  });
  console.log('✓ Timesheet options seeded');

  // 6. Project Management Data
  await seedProjectManagement(prisma);

  // 7. Seed Approval Workflows
  console.log('Seeding approval workflows...');
  const workflowData = [
    {
      countryId: null,
      employeeStatus: 'PROJECT' as any,
      approvalLevel: 'DELIVERY_MANAGER' as any,
      approverRoleId: 'role-delivery-manager',
      sequence: 1,
    },
    {
      countryId: null,
      employeeStatus: 'BENCH' as any,
      approvalLevel: 'TMG' as any,
      approverRoleId: 'role-tmg',
      sequence: 1,
    },
    {
      countryId: null,
      employeeStatus: 'PROJECT' as any,
      approvalLevel: 'VP' as any,
      approverRoleId: 'role-admin', // Mapping VP role to admin for demo simplicity or admin permissions
      sequence: 2,
    }
  ];

  for (const wf of workflowData) {
    await prisma.approvalWorkflow.create({
      data: wf
    });
  }
  console.log('✓ Approval workflows seeded');


  console.log('Database seeding completed successfully! 🎉');
}

main()
  .catch((e) => {
    console.error('Error during database seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
