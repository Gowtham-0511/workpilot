import 'dotenv/config';
import { PrismaClient } from '../../src/generated/prisma';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function clearTransactionalData() {
  console.log('Starting transactional data cleanup...');

  // 1. Invoices & Expenses
  console.log('- Deleting Invoice Items and Invoices...');
  await prisma.invoiceItem.deleteMany({});
  await prisma.invoice.deleteMany({});

  console.log('- Deleting Expenses...');
  await prisma.expense.deleteMany({});

  // 2. Timesheets
  console.log('- Deleting Timesheet Approvals, Comments, Entries, Days, and Headers...');
  await prisma.timesheetApproval.deleteMany({});
  await prisma.timesheetComment.deleteMany({});
  await prisma.timesheetEntry.deleteMany({});
  await prisma.timesheetDay.deleteMany({});
  await prisma.timesheetHeader.deleteMany({});

  // 3. Leaves
  console.log('- Deleting Leave Requests...');
  await prisma.leaveRequest.deleteMany({});

  // 4. Tasks, Sprints, Resource Requests, Activities, Billing Rates, Project Members, Allocations, Projects
  console.log('- Deleting Resource Requests...');
  await prisma.resourceRequest.deleteMany({});

  console.log('- Deleting Work Items & Sprints...');
  await prisma.workItem.deleteMany({});
  await prisma.sprint.deleteMany({});

  console.log('- Deleting Billing Rates...');
  await prisma.billingRate.deleteMany({});

  console.log('- Deleting Project Activities & Members...');
  await prisma.projectActivity.deleteMany({});
  await prisma.projectMember.deleteMany({});

  console.log('- Deleting Employee Allocations...');
  await prisma.employeeAllocation.deleteMany({});

  console.log('- Deleting Projects...');
  await prisma.project.deleteMany({});

  // 5. Clients
  console.log('- Deleting Client Contacts & Clients...');
  await prisma.clientContact.deleteMany({});
  await prisma.client.deleteMany({});

  // 6. Communications, Attachments, Logs, Delegations
  console.log('- Deleting Notifications, Attachments, Audit Logs, Announcements, and Delegations...');
  await prisma.notification.deleteMany({});
  await prisma.attachment.deleteMany({});
  await prisma.auditLog.deleteMany({});
  await prisma.announcement.deleteMany({});
  await prisma.approvalDelegation.deleteMany({});

  console.log('\n✅ Transactional data successfully cleared!');
  console.log('Preserved tables: User, Role, UserRole, Permission, RolePermission, Department, Designation, Country, CountryPolicy, HolidayCalendar, EmployeeReporting, Master Dropdown Options.');
}

clearTransactionalData()
  .catch((e) => {
    console.error('Error during data cleanup:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
