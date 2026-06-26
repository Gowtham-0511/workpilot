import { PrismaClient, WeekStartDay } from '../../src/generated/prisma';

export async function seedCountryPolicies(prisma: PrismaClient) {
  const policies = [
    {
      id: 'policy-in',
      countryId: 'country-in',
      workingDays: 5,
      workingHoursPerDay: 9.0,
      weeklyHours: 45.0,
      weekStart: WeekStartDay.MONDAY,
      allowOvertime: false,
      weekendDays: 'SATURDAY,SUNDAY',
    },
    {
      id: 'policy-us',
      countryId: 'country-us',
      workingDays: 5,
      workingHoursPerDay: 8.0,
      weeklyHours: 40.0,
      weekStart: WeekStartDay.MONDAY,
      allowOvertime: true,
      weekendDays: 'SATURDAY,SUNDAY',
    },
    {
      id: 'policy-ca',
      countryId: 'country-ca',
      workingDays: 5,
      workingHoursPerDay: 8.0,
      weeklyHours: 40.0,
      weekStart: WeekStartDay.MONDAY,
      allowOvertime: true,
      weekendDays: 'SATURDAY,SUNDAY',
    },
    {
      id: 'policy-sg',
      countryId: 'country-sg',
      workingDays: 5,
      workingHoursPerDay: 8.0,
      weeklyHours: 44.0,
      weekStart: WeekStartDay.MONDAY,
      allowOvertime: true,
      weekendDays: 'SATURDAY,SUNDAY',
    },
    {
      id: 'policy-ae',
      countryId: 'country-ae',
      workingDays: 5,
      workingHoursPerDay: 8.0,
      weeklyHours: 40.0,
      weekStart: WeekStartDay.MONDAY,
      allowOvertime: true,
      weekendDays: 'SATURDAY,SUNDAY',
    },
  ];

  for (const policy of policies) {
    await prisma.countryPolicy.upsert({
      where: { countryId: policy.countryId },
      update: policy,
      create: policy,
    });
  }

  console.log('✓ Country Policies seeded');
}
