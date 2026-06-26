import { PrismaClient } from '../../src/generated/prisma';

export async function seedHolidays(prisma: PrismaClient) {
  const holidays = [
    {
      id: 'holiday-in-rep',
      countryId: 'country-in',
      holidayName: 'Republic Day',
      holidayDate: new Date('2026-01-26'),
      isOptional: false,
    },
    {
      id: 'holiday-in-ind',
      countryId: 'country-in',
      holidayName: 'Independence Day',
      holidayDate: new Date('2026-08-15'),
      isOptional: false,
    },
    {
      id: 'holiday-us-newyear',
      countryId: 'country-us',
      holidayName: "New Year's Day",
      holidayDate: new Date('2026-01-01'),
      isOptional: false,
    },
    {
      id: 'holiday-us-ind',
      countryId: 'country-us',
      holidayName: 'Independence Day',
      holidayDate: new Date('2026-07-04'),
      isOptional: false,
    },
    {
      id: 'holiday-ca-canada-day',
      countryId: 'country-ca',
      holidayName: 'Canada Day',
      holidayDate: new Date('2026-07-01'),
      isOptional: false,
    },
    {
      id: 'holiday-sg-national-day',
      countryId: 'country-sg',
      holidayName: 'National Day',
      holidayDate: new Date('2026-08-09'),
      isOptional: false,
    },
    {
      id: 'holiday-ae-national-day',
      countryId: 'country-ae',
      holidayName: 'National Day',
      holidayDate: new Date('2026-12-02'),
      isOptional: false,
    },
  ];

  for (const holiday of holidays) {
    await prisma.holidayCalendar.upsert({
      where: { id: holiday.id },
      update: holiday,
      create: holiday,
    });
  }

  console.log('✓ Holidays seeded');
}
