import { PrismaClient } from '../../src/generated/prisma';

export async function seedDesignations(prisma: PrismaClient) {
  const rawNames = [
    'Data Engineering Solutions Lead',
    'Business Analyst',
    'Business Intelligence Analyst',
    'Product Engineer',
    'Information Technology Consultant',
    'Intern',
    'Controller & Director Operations',
    'Associate',
    'Executive - Finance',
    'Lead Product Engineer',
    'Data engineer',
    'Network - Manager',
    'Senior QA Lead',
    'Product Lead QA Engineer',
    'Director - Finance & Operations',
    'Junior Data Scientist',
    'Director - Finance',
    'Vice President - Product Engineering',
    'contractor',
    'Architect',
    'Executive - Human Resource',
    'Senior Executive - Admin & Travel',
    'Asst Manager - TMG',
    'Manager - System Administration',
    'Lead Generation Executive',
    'Vice President - Customer Success',
    'Inside Sales Executive',
    'L&D Coordinator',
    'Process Lead',
    'Technology Specialist',
    'Assistant Manager - Finance & Immigration',
    'Consultant',
    'UX/UI Lead',
    'Manager, Data Engineering Practice',
    'Senior Executive - Finance',
    'Business Intelligence Architect',
    'Assistant Manager - Admin',
    'Senior Manager - HR',
    'Principal Architect',
    'Vice President, Practices',
    'Senior Technical Lead',
    'Software Engineer',
    'Project Manager',
    'Trainee',
    'VP - Data Analytics & AI',
    'Senior Software Engineer',
    'Chief Technology officer',
    'Sr. Business Intelligence Analyst',
    'Vice President, International Sales',
    'Associate Software Engineer',
    'Senior Lead',
    'Principal',
    'Delivery Manager',
    'intern',
    'Senior System Administrator',
    'Account Executive',
    'Digital Marketing Specialist',
    'Product Cloud Engineer',
    'Marketing Lead',
    'Data Visualization Engineer',
    'Business Development Manager',
    'Senior Consultant',
    'Vice President - Data & Analytics (Asia Pacific)',
    'Lead',
    'Marketing Specialist',
    'Associate',
    'Senior Lead - Recruitment',
    'Data Analyst',
    'Assistant Manager - HR',
    'UX Lead',
    'Co-Founder & CEO International',
    'BI Architect',
    'Desktop Support Engineer',
    'Senior Architect',
    'CEO',
    'Director-Sales & Analytics',
    'Sub-Contractor',
    'Desktop Support Trainee',
    'Visualization Engineer',
    'Senior Executive - Recruitment',
    'Team Lead',
    'Sr. Data Architect',
    'Vice President, Enterprise Architect',
    'Jr. Data Scientist',
    'Marketing Assistant',
    'Senior Database administrator',
    'Manager - Finance',
    'Account Manager',
    'Head, Business Analysis & Data Visualization',
    'Inside Sales Lead',
    'Director - Marketing',
    'BI Architect – Visualization',
    'COO',
    'Marketing Lead',
    'AI Senior Consultant',
    'Senior Software Developer',
    'Manager, App Development Practice',
    'Lead Designer',
    'Manager, QA Practice',
    'HR',
    'DevOps Engineer',
    'Product Manager',
    'Regional Manager - Sales & Delivery',
    'Director - Information Systems',
  ];

  // Trim spaces and de-duplicate names
  const uniqueNames = Array.from(new Set(rawNames.map((name) => name.trim())));

  const uniqueCodes = new Map<string, string>();
  const designations = uniqueNames.map((name) => {
    // Generate code from name, replacing special chars with underscores
    let code = name.toUpperCase().replace(/[^A-Z0-9]/g, '_').replace(/_+/g, '_');
    if (code.endsWith('_')) code = code.slice(0, -1);
    if (code.startsWith('_')) code = code.slice(1);

    // If there is a collision, append a suffix
    let finalCode = code;
    let counter = 1;
    while (uniqueCodes.has(finalCode) && uniqueCodes.get(finalCode) !== name) {
      finalCode = `${code}_${counter}`;
      counter++;
    }
    uniqueCodes.set(finalCode, name);

    const id = `desig-${finalCode.toLowerCase().replace(/_/g, '-')}`;

    // Determine organizational level dynamically
    let level = 6; // Default/Staff level
    const upperName = name.toUpperCase();
    if (upperName.includes('CEO') || upperName.includes('CHIEF') || upperName.includes('COO') || upperName.includes('CO-FOUNDER')) {
      level = 1;
    } else if (upperName.includes('VICE PRESIDENT') || upperName.includes('VP')) {
      level = 2;
    } else if (upperName.includes('DIRECTOR') || upperName.includes('HEAD')) {
      level = 3;
    } else if (upperName.includes('MANAGER') || upperName.includes('PRINCIPAL') || upperName.includes('ARCHITECT') || upperName.includes('CONTROLLER') || upperName.includes('LEAD')) {
      level = 4;
    } else if (upperName.includes('SENIOR') || upperName.includes('SR.') || upperName.includes('SPECIALIST')) {
      level = 5;
    } else if (upperName.includes('TRAINEE') || upperName.includes('INTERN') || upperName.includes('CONTRACTOR') || upperName.includes('SUB-CONTRACTOR')) {
      level = 7;
    }

    return {
      id,
      name,
      level,
      description: `${name} role within the organization.`,
    };
  });

  for (const desig of designations) {
    await prisma.designation.upsert({
      where: { id: desig.id },
      update: desig,
      create: desig,
    });
  }

  console.log(`✓ ${designations.length} Designations seeded`);
}
