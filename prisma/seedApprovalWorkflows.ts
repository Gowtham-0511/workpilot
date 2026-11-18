import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { workflowTemplates } from "../src/lib/workflows/rules";
import { publishWorkflow } from "../src/lib/workflows/service";
async function main() {
 const actor = await prisma.user.findFirstOrThrow({ where: { isActive: true, userRoles: { some: { role: { name: { in: ["Admin", "Finance", "admin", "finance"] } } } } } });
 for (const template of workflowTemplates) {
  if (!await prisma.projectApprovalWorkflow.findUnique({where:{name:template.name}})) await publishWorkflow({...template,expectedVersion:0},actor.id);
 }
 console.log("Three workflow templates are published and available to Finance.");
 await prisma.$disconnect();
}
main().catch(error=>{console.error(error);process.exitCode=1;});
