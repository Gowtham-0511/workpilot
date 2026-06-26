import { PrismaClient } from '../../src/generated/prisma';

export async function seedDepartments(prisma: PrismaClient) {
  const departmentsData: { name: string; description: string }[] = [
    {
      name: 'Intern',
      description: 'Temporary positions for students or recent graduates to gain work experience.',
    },
    {
      name: 'Data Visualization',
      description: 'Transforming data into visual representations like charts, graphs, and maps.',
    },
    {
      name: 'Products - Product Engineering',
      description: 'Designing, developing, and maintaining core software products.',
    },
    {
      name: 'Resource Management Group',
      description: 'Managing staff allocations, resource planning, and staffing requirements.',
    },
    {
      name: 'Sub-contractor',
      description: 'External contractors and freelancers engaged for specific projects.',
    },
    {
      name: 'Practices - Practices',
      description: 'Establishing and enforcing standardized execution practices and methodologies.',
    },
    {
      name: 'Sub-Contractor',
      description: 'External contractors and freelancers engaged for specific projects (cased version).',
    },
    {
      name: 'Management',
      description: 'Corporate leadership, strategic decision-making, and organizational governance.',
    },
    {
      name: 'Customer Oriented - Marketing & Lead Generation',
      description: 'Acquiring prospective customer interest and nurturing leads.',
    },
    {
      name: 'Networking',
      description: 'Infrastructure maintenance, hardware setup, and network systems engineering.',
    },
    {
      name: 'Support - Operations',
      description: 'Handling daily operations, workspace management, and administrative services.',
    },
    {
      name: 'Practices - Data Engineering',
      description: 'Developing data pipelines, ETL processes, and database structures.',
    },
    {
      name: 'Products - Gen AI',
      description: 'Building and integrating Generative AI products and LLM applications.',
    },
    {
      name: 'Support - MIS',
      description: 'Managing Management Information Systems, data aggregation, and business reporting.',
    },
    {
      name: 'Business Intelligence Group',
      description: 'Analyzing historical business performance and generating insights.',
    },
    {
      name: 'Marketing',
      description: 'Brand development, advertising campaigns, and public relations.',
    },
    {
      name: 'Practices - Support-CSO',
      description: 'Advising and executing support strategies for the Chief Strategy Officer.',
    },
    {
      name: 'Practices',
      description: 'General organizational practices and standard operating procedures.',
    },
    {
      name: 'Customer oriented - Migration Engineering',
      description: 'Helping clients migrate legacy systems and workloads to new platforms.',
    },
    {
      name: 'Customer Oriented - Sales',
      description: 'Customer acquisition, negotiations, and closing business deals.',
    },
    {
      name: 'Sales',
      description: 'Selling company services and products to prospective clients.',
    },
    {
      name: 'Sales & Delivery',
      description: 'Managing client sales alongside software project delivery.',
    },
    {
      name: 'Support - HR',
      description: 'Supporting HR operations, employee relations, and benefits administration.',
    },
    {
      name: 'Enterprise Architecture',
      description: 'Designing corporate IT landscape, standards, and technology blueprints.',
    },
    {
      name: 'Customer Oriented - Enterprise Architecture',
      description: 'Client-facing technology consulting and IT landscape design.',
    },
    {
      name: 'Practices - L&D',
      description: 'Learning and Development, employee upskilling, and training programs.',
    },
    {
      name: 'Data Engineering',
      description: 'Structuring data pipelines, ETL flows, and data warehouse maintenance.',
    },
    {
      name: 'Customer Oriented - Business Domain',
      description: 'Domain-specific business consulting and client strategy.',
    },
    {
      name: 'Practices - App Development',
      description: 'Application development services and client engineering.',
    },
    {
      name: 'Finance',
      description: 'Corporate accounting, budgeting, and taxation.',
    },
    {
      name: 'Support - Finance',
      description: 'Supporting financial transaction processing and expense management.',
    },
    {
      name: 'HR',
      description: 'Human Resources department managing recruitment, onboarding, and employee relations.',
    },
    {
      name: 'Contractor',
      description: 'Temporary contract workforce management.',
    },
    {
      name: 'Practices - AI/ML',
      description: 'Artificial Intelligence and Machine Learning implementation and research.',
    },
    {
      name: 'Practices - Business Analytics',
      description: 'Statistical analysis and data-driven business modeling.',
    },
    {
      name: 'Customer oriented - Marketing & Lead Generation',
      description: 'Customer acquisition and branding strategy (cased version).',
    },
    {
      name: 'Visualization',
      description: 'Reporting dashboards, interactive charts, and BI reporting.',
    },
    {
      name: 'MicroStrategy Developer',
      description: 'BI reporting, schema development, and document design in MicroStrategy.',
    },
    {
      name: 'Customer Oriented - PMO & Delivery',
      description: 'Project Management Office ensuring client projects are delivered on time.',
    },
    {
      name: 'Practices - Data Visualization',
      description: 'Specialized BI dashboarding, charting standards, and visual design.',
    },
  ];

  // De-duplicate items based on name (case-sensitive)
  const uniqueData: { name: string; description: string }[] = [];
  const seenNames = new Set<string>();
  for (const item of departmentsData) {
    if (!seenNames.has(item.name)) {
      seenNames.add(item.name);
      uniqueData.push(item);
    }
  }

  const uniqueCodes = new Map<string, string>();
  const departments = uniqueData.map((item) => {
    let code = item.name.toUpperCase().replace(/[^A-Z0-9]/g, '_').replace(/_+/g, '_');
    if (code.endsWith('_')) code = code.slice(0, -1);
    if (code.startsWith('_')) code = code.slice(1);

    let finalCode = code;
    let counter = 1;
    while (uniqueCodes.has(finalCode) && uniqueCodes.get(finalCode) !== item.name) {
      finalCode = `${code}_${counter}`;
      counter++;
    }
    uniqueCodes.set(finalCode, item.name);

    const id = `dept-${finalCode.toLowerCase().replace(/_/g, '-')}`;

    return {
      id,
      code: finalCode,
      name: item.name,
      description: item.description,
      isActive: true,
    };
  });

  for (const dept of departments) {
    await prisma.department.upsert({
      where: { code: dept.code },
      update: dept,
      create: dept,
    });
  }

  console.log(`✓ ${departments.length} Departments seeded (with descriptions)`);
}
