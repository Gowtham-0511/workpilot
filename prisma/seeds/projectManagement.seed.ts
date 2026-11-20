import { taskNameKey } from "../../src/lib/tasks/rules";
import { PrismaClient, ProjectStatus, BillingBehavior, LeaveStatus, WorkItemType, ExpenseStatus, InvoiceStatus, ApprovalStatus, TimesheetStatus } from '../../src/generated/prisma';

export async function seedProjectManagement(prisma: PrismaClient) {
  console.log('Seeding project management, leave, sprint, timesheet, and invoice data...');

  // 0. Currencies
  const currencies = [
    { id: 'curr-usd', code: 'USD', name: 'US Dollar', symbol: '$', exchangeRate: '1.0000' },
    { id: 'curr-inr', code: 'INR', name: 'Indian Rupee', symbol: '₹', exchangeRate: '0.0120' },
    { id: 'curr-cad', code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', exchangeRate: '0.7300' },
    { id: 'curr-sgd', code: 'SGD', name: 'Singapore Dollar', symbol: 'S$', exchangeRate: '0.7400' },
    { id: 'curr-aed', code: 'AED', name: 'UAE Dirham', symbol: 'د.إ', exchangeRate: '0.2723' },
  ];

  for (const curr of currencies) {
    await prisma.currency.upsert({
      where: { code: curr.code },
      update: curr,
      create: curr,
    });
  }
  console.log('✓ Currencies seeded');

  // 1. Project Roles
  const projectRoles = [
    { id: 'proj-role-pm', name: 'Project Manager', description: 'Manages project execution, timelines, and team coordination.' },
    { id: 'proj-role-arch', name: 'Solution Architect', description: 'Designs overall technical architecture and systems integration.' },
    { id: 'proj-role-tl', name: 'Technical Lead', description: 'Leads developer team and ensures technical quality.' },
    { id: 'proj-role-dev', name: 'Software Engineer', description: 'Responsible for coding and feature implementation.' },
    { id: 'proj-role-qa', name: 'QA Engineer', description: 'Tests software applications and ensures product quality.' },
    { id: 'proj-role-ba', name: 'Business Analyst', description: 'Bridges the gap between business needs and technical solutions.' },
    { id: 'proj-role-ux', name: 'UI/UX Designer', description: 'Creates intuitive user interfaces and experiences.' },
  ];

  for (const role of projectRoles) {
    await prisma.projectRole.upsert({
      where: { name: role.name },
      update: role,
      create: role,
    });
  }
  console.log('✓ Project Roles seeded');

  // 1b. Billing models (also created by the billing_model_table migration; upserted so the seed is self-sufficient)
  const billingModels = [
    { id: 'billing_model_time_and_material', code: 'TIME_AND_MATERIAL', name: 'Time & Material', description: 'Invoiced from approved billable hours multiplied by the billing rate.', behavior: BillingBehavior.HOURLY, sortOrder: 10 },
    { id: 'billing_model_fixed_price', code: 'FIXED_PRICE', name: 'Fixed Price', description: 'Invoiced against an agreed fixed contract amount or milestones.', behavior: BillingBehavior.FIXED, sortOrder: 20 },
    { id: 'billing_model_internal', code: 'INTERNAL', name: 'Internal', description: 'Internal work that is never invoiced to a client.', behavior: BillingBehavior.NON_BILLABLE, sortOrder: 30 },
  ];

  for (const model of billingModels) {
    await prisma.billingModel.upsert({
      where: { code: model.code },
      update: {},
      create: model,
    });
  }
  console.log('✓ Billing models seeded');

  // 2. Clients
  const clients = [
    {
      id: 'client-acme',
      clientCode: 'ACME',
      name: 'Acme Corporation',
      legalName: 'Acme Global Solutions Inc.',
      countryId: 'country-us',
      currency: 'USD',
      billingModelId: 'billing_model_time_and_material',
      isActive: true,
    },
    {
      id: 'client-reliance',
      clientCode: 'RELIANCE',
      name: 'Reliance Industries',
      legalName: 'Reliance Industries Limited',
      countryId: 'country-in',
      currency: 'INR',
      billingModelId: 'billing_model_fixed_price',
      isActive: true,
    },
    {
      id: 'client-rogers',
      clientCode: 'ROGERS',
      name: 'Rogers Communications',
      legalName: 'Rogers Communications Inc.',
      countryId: 'country-ca',
      currency: 'CAD',
      billingModelId: 'billing_model_time_and_material',
      isActive: true,
    },
    {
      id: 'client-singtel',
      clientCode: 'SINGTEL',
      name: 'Singtel',
      legalName: 'Singapore Telecommunications Limited',
      countryId: 'country-sg',
      currency: 'SGD',
      billingModelId: 'billing_model_time_and_material',
      isActive: true,
    },
    {
      id: 'client-systech',
      clientCode: 'SYSTECH',
      name: 'Systech Solutions Pvt Ltd',
      legalName: 'Systech Solutions Pvt Ltd',
      countryId: 'country-in',
      currency: 'INR',
      billingModelId: 'billing_model_internal',
      isActive: true,
    },
  ];

  for (const client of clients) {
    await prisma.client.upsert({
      where: { clientCode: client.clientCode },
      update: client,
      create: client,
    });
  }
  console.log('✓ Clients seeded');

  // 3. Client Contacts
  const clientContacts = [
    {
      id: 'contact-acme-primary',
      clientId: 'client-acme',
      name: 'John Smith',
      designation: 'Director of IT',
      email: 'john.smith@acme.com',
      phone: '+1-555-0199',
      isPrimary: true,
    },
    {
      id: 'contact-reliance-primary',
      clientId: 'client-reliance',
      name: 'Amit Sharma',
      designation: 'VP Engineering',
      email: 'amit.sharma@reliance.com',
      phone: '+91-9876543210',
      isPrimary: true,
    },
    {
      id: 'contact-rogers-primary',
      clientId: 'client-rogers',
      name: 'Sarah Jenkins',
      designation: 'Product Manager',
      email: 'sarah.j@rogers.ca',
      phone: '+1-416-555-0122',
      isPrimary: true,
    },
  ];

  for (const contact of clientContacts) {
    await prisma.clientContact.upsert({
      where: { id: contact.id },
      update: contact,
      create: contact,
    });
  }
  console.log('✓ Client Contacts seeded');

  // 4. Projects
  const projects = [
    {
      id: 'proj-acme-cloud',
      projectCode: 'ACME-CLOUD',
      name: 'Acme Cloud Migration',
      description: 'Migration of Acme legacy on-prem services to AWS and GCP.',
      clientId: 'client-acme',
      deliveryManagerId: 'user-e-in1090',
      billingModelId: 'billing_model_time_and_material',
      startDate: new Date('2025-02-01'),
      endDate: null,
      status: ProjectStatus.ACTIVE,
      isActive: true,
    },
    {
      id: 'proj-reliance-data',
      projectCode: 'RELIANCE-DATA',
      name: 'Reliance Data Lakehouse',
      description: 'Building a modern data platform and analytics system using Spark and BigQuery.',
      clientId: 'client-reliance',
      deliveryManagerId: 'user-e-in1017',
      billingModelId: 'billing_model_fixed_price',
      startDate: new Date('2025-01-15'),
      endDate: null,
      status: ProjectStatus.ACTIVE,
      isActive: true,
    },
    {
      id: 'proj-rogers-billing',
      projectCode: 'ROGERS-BILLING',
      name: 'Rogers Billing Modernization',
      description: 'Modernizing legacy telecom billing systems.',
      clientId: 'client-rogers',
      deliveryManagerId: 'user-e-in1178',
      billingModelId: 'billing_model_time_and_material',
      startDate: new Date('2025-03-01'),
      endDate: new Date('2025-12-31'),
      status: ProjectStatus.PLANNING,
      isActive: true,
    },
    {
      id: 'proj-systech-bench',
      projectCode: 'BENCH',
      name: 'Bench',
      description: 'Bench support and training.',
      clientId: 'client-systech',
      deliveryManagerId: 'user-e-in1090',
      billingModelId: 'billing_model_internal',
      startDate: new Date('2025-01-01'),
      endDate: null,
      status: ProjectStatus.ACTIVE,
      isActive: true,
    },
  ];

  for (const project of projects) {
    await prisma.project.upsert({
      where: { projectCode: project.projectCode },
      update: project,
      create: project,
    });
  }
  console.log('✓ Projects seeded');

  // 5. Project Activities
  const activities = [
    { id: 'act-acme-dev', projectId: 'proj-acme-cloud', name: 'Software Development', description: 'Core coding & development.' },
    { id: 'act-acme-arch', projectId: 'proj-acme-cloud', name: 'Architecture Design', description: 'Cloud architecture design.' },
    { id: 'act-acme-sync', projectId: 'proj-acme-cloud', name: 'Client Alignment Meeting', description: 'Internal and external sync meetings.' },
    { id: 'act-reliance-dev', projectId: 'proj-reliance-data', name: 'Data Pipeline Development', description: 'Developing Spark jobs.' },
    { id: 'act-reliance-qa', projectId: 'proj-reliance-data', name: 'Testing & QA', description: 'Testing data validation pipelines.' },
    { id: 'act-rogers-ba', projectId: 'proj-rogers-billing', name: 'Requirements Gathering', description: 'Collecting business requirements.' },
    { id: 'act-systech-bench-engagement', projectId: 'proj-systech-bench', name: 'Bench Engagement', description: 'General bench activities.' },
    { id: 'act-systech-bench-poc', projectId: 'proj-systech-bench', name: 'POC', description: 'Proof of concept work.' },
    { id: 'act-systech-bench-self-exploration', projectId: 'proj-systech-bench', name: 'Self exploration', description: 'Self-guided learning and exploration.' },
  ];

  for (const activity of activities) {
    const task = await prisma.task.upsert({ where: { nameKey: taskNameKey(activity.name) }, create: { name: activity.name, nameKey: taskNameKey(activity.name), description: activity.description }, update: {} });
    await prisma.projectActivity.upsert({
      where: { id: activity.id },
      update: { ...activity, taskId: task.id },
      create: { ...activity, taskId: task.id },
    });
  }
  console.log('✓ Project Activities seeded');

  // 6. Billing Rates (referenced to Currency table)
  const billingRates = [
    {
      id: 'rate-acme-pm',
      projectId: 'proj-acme-cloud',
      projectRoleId: 'proj-role-pm',
      currencyId: 'curr-usd',
      hourlyRate: 150.00,
      effectiveFrom: new Date('2025-02-01'),
      effectiveTo: null,
    },
    {
      id: 'rate-acme-arch',
      projectId: 'proj-acme-cloud',
      projectRoleId: 'proj-role-arch',
      currencyId: 'curr-usd',
      hourlyRate: 180.00,
      effectiveFrom: new Date('2025-02-01'),
      effectiveTo: null,
    },
    {
      id: 'rate-acme-dev',
      projectId: 'proj-acme-cloud',
      projectRoleId: 'proj-role-dev',
      currencyId: 'curr-usd',
      hourlyRate: 100.00,
      effectiveFrom: new Date('2025-02-01'),
      effectiveTo: null,
    },
    {
      id: 'rate-reliance-tl',
      projectId: 'proj-reliance-data',
      projectRoleId: 'proj-role-tl',
      currencyId: 'curr-inr',
      hourlyRate: 3500.00,
      effectiveFrom: new Date('2025-01-15'),
      effectiveTo: null,
    },
    {
      id: 'rate-reliance-dev',
      projectId: 'proj-reliance-data',
      projectRoleId: 'proj-role-dev',
      currencyId: 'curr-inr',
      hourlyRate: 2000.00,
      effectiveFrom: new Date('2025-01-15'),
      effectiveTo: null,
    },
  ];

  for (const rate of billingRates) {
    await prisma.billingRate.upsert({
      where: { id: rate.id },
      update: {
        ...rate,
        hourlyRate: rate.hourlyRate.toString(),
      } as any,
      create: {
        ...rate,
        hourlyRate: rate.hourlyRate.toString(),
      } as any,
    });
  }
  console.log('✓ Billing Rates seeded');



  // 8. Leave Types & Leave Requests
  const leaveTypes = [
    { id: 'leave-sick-in', code: 'SICK-IN', name: 'Sick Leave', description: 'Paid sick leave', countryId: 'country-in', isPaid: true, isActive: true },
    { id: 'leave-casual-in', code: 'CASUAL-IN', name: 'Casual Leave', description: 'Paid casual leave', countryId: 'country-in', isPaid: true, isActive: true },
    { id: 'leave-pto-us', code: 'PTO-US', name: 'Paid Time Off', description: 'Standard PTO', countryId: 'country-us', isPaid: true, isActive: true },
  ];

  for (const lt of leaveTypes) {
    await prisma.leaveType.upsert({
      where: { code: lt.code },
      update: lt,
      create: lt,
    });
  }
  console.log('✓ Leave Types seeded');

  const leaveRequests = [
    {
      id: 'leave-req-1',
      employeeId: 'user-e-in1602', // Payal Kothari
      leaveTypeId: 'leave-sick-in',
      fromDate: new Date('2025-05-10'),
      toDate: new Date('2025-05-11'),
      totalDays: '2.00',
      reason: 'Recovering from flu.',
      status: LeaveStatus.APPROVED,
      approvedById: 'user-e-in0170', // Suresh Babu Perumal
    },
  ];

  for (const lr of leaveRequests) {
    await prisma.leaveRequest.upsert({
      where: { id: lr.id },
      update: lr as any,
      create: lr as any,
    });
  }
  console.log('✓ Leave Requests seeded');

  // 9. Sprints & Work Items
  const sprints = [
    { id: 'sprint-1', projectId: 'proj-acme-cloud', name: 'Sprint 1', startDate: new Date('2025-02-01'), endDate: new Date('2025-02-14') },
    { id: 'sprint-2', projectId: 'proj-acme-cloud', name: 'Sprint 2', startDate: new Date('2025-02-15'), endDate: new Date('2025-02-28') },
  ];

  for (const sp of sprints) {
    await prisma.sprint.upsert({
      where: { id: sp.id },
      update: sp,
      create: sp,
    });
  }
  console.log('✓ Sprints seeded');

  const workItems = [
    {
      id: 'work-item-1',
      externalId: 'AWS-101',
      sprintId: 'sprint-1',
      projectId: 'proj-acme-cloud',
      title: 'Configure AWS VPC and Subnets',
      description: 'Setup private and public subnets with NAT gateways.',
      workItemType: WorkItemType.TASK,
      assignedToId: 'user-e-in1090', // Arjunan
      estimatedHours: '16.00',
    },
    {
      id: 'work-item-2',
      externalId: 'AWS-102',
      sprintId: 'sprint-1',
      projectId: 'proj-acme-cloud',
      title: 'Draft Cloud Migration Strategy Document',
      description: 'Detailed roadmap of migration steps.',
      workItemType: WorkItemType.STORY,
      assignedToId: 'user-e-in1090',
      estimatedHours: '24.00',
    },
  ];

  for (const wi of workItems) {
    await prisma.workItem.upsert({
      where: { id: wi.id },
      update: wi as any,
      create: wi as any,
    });
  }
  console.log('✓ Work Items seeded');

  // 10. Expenses
  const expenses = [
    {
      id: 'exp-travel-reliance',
      employeeId: 'user-e-in1602',
      projectId: 'proj-reliance-data',
      expenseDate: new Date('2025-06-15'),
      expenseType: 'Travel',
      amount: '5000.00',
      currencyId: 'curr-inr',
      description: 'Travel to client site for kickoff.',
      status: ExpenseStatus.APPROVED,
    },
  ];

  for (const exp of expenses) {
    await prisma.expense.upsert({
      where: { id: exp.id },
      update: exp as any,
      create: exp as any,
    });
  }
  console.log('✓ Expenses seeded');

  // 11. Timesheets (Headers, Days, Entries) - required for InvoiceItem relations
  const timesheetHeader = {
    id: 'ts-header-1',
    employeeId: 'user-e-in1090', // Arjunan
    weekStart: new Date('2025-02-03'),
    weekEnd: new Date('2025-02-09'),
    expectedHours: '40.00',
    submittedHours: '40.00',
    status: TimesheetStatus.APPROVED,
    submittedAt: new Date('2025-02-09'),
  };

  await prisma.timesheetHeader.upsert({
    where: { id: timesheetHeader.id },
    update: timesheetHeader as any,
    create: timesheetHeader as any,
  });

  const timesheetDay = {
    id: 'ts-day-1',
    timesheetId: 'ts-header-1',
    workDate: new Date('2025-02-03'),
    expectedHours: '8.00',
    loggedHours: '8.00',
    isHoliday: false,
    isLeave: false,
  };

  await prisma.timesheetDay.upsert({
    where: { id: timesheetDay.id },
    update: timesheetDay as any,
    create: timesheetDay as any,
  });

  const timesheetEntry = {
    id: 'ts-entry-1',
    dayId: 'ts-day-1',
    projectId: 'proj-acme-cloud',
    projectActivityId: 'act-acme-dev',
    hours: '8.00',
    description: 'Worked on AWS VPC configuration.',
    approvalStatus: ApprovalStatus.APPROVED,
    workItemId: 'work-item-1',
    workLocationId: 'opt-loc-offshore',
    shiftId: 'opt-shift-day',
    categoryId: 'opt-cat-proj-delivery',
  };

  await prisma.timesheetEntry.upsert({
    where: { id: timesheetEntry.id },
    update: timesheetEntry as any,
    create: timesheetEntry as any,
  });
  console.log('✓ Timesheets seeded');

  // 12. Invoices & Invoice Items
  const invoices = [
    {
      id: 'invoice-acme-1',
      clientId: 'client-acme',
      projectId: 'proj-acme-cloud',
      invoiceNumber: 'INV-2025-001',
      invoiceDate: new Date('2025-03-01'),
      currencyId: 'curr-usd',
      totalAmount: '4500.00',
      status: InvoiceStatus.PAID,
    },
  ];

  for (const inv of invoices) {
    await prisma.invoice.upsert({
      where: { invoiceNumber: inv.invoiceNumber },
      update: inv as any,
      create: inv as any,
    });
  }
  console.log('✓ Invoices seeded');

  const invoiceItems = [
    {
      id: 'invoice-item-1',
      invoiceId: 'invoice-acme-1',
      employeeId: 'user-e-in1090', // Arjunan
      timesheetEntryId: 'ts-entry-1',
      hours: '30.00',
      rate: '150.00',
      amount: '4500.00',
    },
  ];

  for (const item of invoiceItems) {
    await prisma.invoiceItem.upsert({
      where: { id: item.id },
      update: item as any,
      create: item as any,
    });
  }
  console.log('✓ Invoice Items seeded');
}
