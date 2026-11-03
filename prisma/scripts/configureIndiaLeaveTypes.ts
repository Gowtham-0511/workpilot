import "dotenv/config";
import { prisma } from "../../src/lib/prisma";

// User-requested catalogue: LOP is unpaid; all other listed types are paid.
async function main() {
  const country = await prisma.country.findUniqueOrThrow({ where: { id: "country-in" } });
  const definitions = [
    { code: "BEREAVEMENT-IN", name: "Bereavement Leave", isPaid: true },
    { code: "CASUAL-IN", name: "Casual Leave (CL)", isPaid: true },
    { code: "COMP-OFF-IN", name: "COMP-OFF", isPaid: true },
    { code: "EARNED-IN", name: "Earned Leave (EL)", isPaid: true },
    { code: "LOP-IN", name: "LOP", isPaid: false },
    { code: "MATERNITY-IN", name: "Maternity Leave (ML)", isPaid: true },
    { code: "SICK-IN", name: "Sick Leave (SL)", isPaid: true },
    { code: "VACATION-IN", name: "Vacation", isPaid: true },
  ];
  await prisma.$transaction(async (tx) => {
    for (const definition of definitions) {
      const existing = await tx.leaveType.findUnique({ where: { code: definition.code } });
      if (existing && existing.countryId !== country.id) throw new Error(`Leave code ${definition.code} belongs to another country.`);
      await tx.leaveType.upsert({ where: { code: definition.code }, create: { ...definition, countryId: country.id }, update: { name: definition.name, isPaid: definition.isPaid, isActive: true } });
    }
  });
  console.log(`Configured ${definitions.length} leave types for ${country.name}. LOP unpaid; others paid.`);
}

main().finally(() => prisma.$disconnect());
