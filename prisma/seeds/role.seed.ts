import { PrismaClient } from '../../src/generated/prisma';

export async function seedRoles(prisma: PrismaClient) {
  const roles = [
    {
      id: 'role-employee',
      name: 'Employee',
      description: 'Standard access for personal records and timesheets.',
    },
    {
      id: 'role-delivery-manager',
      name: 'Delivery Manager',
      description: 'Access to manage departmental team delivery, project metrics, and approvals.',
    },
    {
      id: 'role-tmg',
      name: 'TMG',
      description: 'Talent Management Group access for managing staff allocations.',
    },
    {
      id: 'role-finance',
      name: 'Finance',
      description: 'Financial administration access for payroll, billing, and invoicing.',
    },
    {
      id: 'role-admin',
      name: 'Admin',
      description: 'Full administrative access to application settings and management.',
    },
  ];

  for (const role of roles) {
    await prisma.role.upsert({
      where: { name: role.name },
      update: role,
      create: role,
    });
  }

  console.log('✓ Roles seeded');
}
