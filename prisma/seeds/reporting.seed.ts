import { PrismaClient, ReportingType } from '../../src/generated/prisma';

export async function seedReporting(prisma: PrismaClient) {
  const reportingRelationships = [
    {
      id: 'rep-emp-to-mgr',
      employeeId: 'user-e-in1602', // Payal Kothari (EMP: E-IN1602)
      managerId: 'user-e-in0170',  // Suresh Babu Perumal (EMP: E-IN0170)
      reportingType: ReportingType.ORGANIZATION,
      effectiveFrom: new Date('2025-06-01'),
      effectiveTo: null,
    },
  ];

  for (const rel of reportingRelationships) {
    await prisma.employeeReporting.upsert({
      where: { id: rel.id },
      update: rel,
      create: rel,
    });
  }

  console.log('✓ Employee Reporting relationships seeded');
}
