import { PrismaClient } from '../../src/generated/prisma';

export async function seedCountries(prisma: PrismaClient) {
  const countries = [
    {
      id: 'country-in',
      code: 'IN',
      name: 'India',
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      dateFormat: 'DD/MM/YYYY',
      timeFormat: '24H',
      isActive: true,
    },
    {
      id: 'country-us',
      code: 'US',
      name: 'United States',
      currency: 'USD',
      timezone: 'America/New_York',
      dateFormat: 'MM/DD/YYYY',
      timeFormat: '12H',
      isActive: true,
    },
    {
      id: 'country-ca',
      code: 'CA',
      name: 'Canada',
      currency: 'CAD',
      timezone: 'America/Toronto',
      dateFormat: 'YYYY-MM-DD',
      timeFormat: '12H',
      isActive: true,
    },
    {
      id: 'country-sg',
      code: 'SG',
      name: 'Singapore',
      currency: 'SGD',
      timezone: 'Asia/Singapore',
      dateFormat: 'DD/MM/YYYY',
      timeFormat: '24H',
      isActive: true,
    },
    {
      id: 'country-ae',
      code: 'AE',
      name: 'United Arab Emirates',
      currency: 'AED',
      timezone: 'Asia/Dubai',
      dateFormat: 'DD/MM/YYYY',
      timeFormat: '24H',
      isActive: true,
    },
  ];

  for (const country of countries) {
    await prisma.country.upsert({
      where: { code: country.code },
      update: country,
      create: country,
    });
  }

  console.log('✓ Countries seeded');
}
