import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../prisma";
import { createSubmissionApprovals, actOnTimesheetInTransaction } from "./approvalService";
import { loadApprovalLabels } from "./approvalPreview";
import { readApprovalCandidates } from "./approvalRepository";
import { routeSchema, workflowTemplates } from "../workflows/rules";
const rollback = new Error("fixture rollback");
async function main() {
 try { await prisma.$transaction(async tx => {
  const users=await tx.user.findMany({where:{isActive:true,status:{notIn:["INACTIVE","TERMINATED"]}},take:5,select:{id:true}});
  assert.equal(users.length,5); const [employee,pm,dm,reporter,other]=users.map(user=>user.id);
  const india=await tx.country.findUniqueOrThrow({where:{code:"IN"}});
  const canada=await tx.country.findUniqueOrThrow({where:{code:"CA"}});
  await tx.user.update({where:{id:employee},data:{countryId:india.id}});
  const base=await tx.project.findFirstOrThrow(); const seed=await tx.timesheetEntry.findFirstOrThrow();
  const name=`WORKFLOW_VERIFY_${Date.now()}`;
  const workflow=await tx.projectApprovalWorkflow.create({data:{name,description:"Temporary verification",versions:{create:{version:1,rules:workflowTemplates[0].rules}}},include:{versions:true}});
  const project=await tx.project.create({data:{projectCode:name,name,clientId:base.clientId,billingModelId:base.billingModelId,startDate:new Date(),status:"ACTIVE",projectManagerId:pm,deliveryManagerId:dm,approvalWorkflowId:workflow.id}});
  const activity=await tx.projectActivity.create({data:{projectId:project.id,name:"Verification"}});
  await tx.employeeReporting.updateMany({where:{employeeId:employee,isActive:true},data:{isActive:false}});
  await tx.employeeReporting.create({data:{employeeId:employee,managerId:reporter,reportingType:"ORGANIZATION",effectiveFrom:new Date()}});
  let sequence=0;
  async function headerFor() {
   const date=new Date(Date.UTC(2097,0,1+7*sequence++));
   return tx.timesheetHeader.create({data:{employeeId:employee,weekStart:date,weekEnd:new Date(date.getTime()+6*86400000),expectedHours:8,submittedHours:8,status:"SUBMITTED",days:{create:{workDate:date,expectedHours:8,loggedHours:8,entries:{create:{projectId:project.id,projectActivityId:activity.id,hours:8,description:"Temporary test",approvalStatus:"PENDING",workLocationId:seed.workLocationId,shiftId:seed.shiftId,categoryId:seed.categoryId}}}}},include:{days:{include:{entries:true}}}});
  }
  const managerNames = await tx.user.findMany({where:{id:{in:[pm,dm]}},select:{id:true,displayName:true}});
  const pmName = managerNames.find(user=>user.id===pm)!.displayName;
  const dmName = managerNames.find(user=>user.id===dm)!.displayName;
  assert.equal((await loadApprovalLabels(employee,[project.id],[new Date("2097-01-01")],tx)).get(project.id), `${pmName} OR ${dmName}`);
  const indian=await headerFor();await createSubmissionApprovals(tx,indian.id);const indianEntry=indian.days[0].entries[0];
  let saved=await tx.timesheetEntry.findUniqueOrThrow({where:{id:indianEntry.id}});
  assert.deepEqual(routeSchema.parse(saved.approvalRoute).approverIds,[pm,dm]);assert.equal(saved.approvalWorkflowVersionId,workflow.versions[0].id);
  await tx.approvalWorkflowVersion.create({data:{workflowId:workflow.id,version:2,rules:workflowTemplates[1].rules}});
  await tx.project.update({where:{id:project.id},data:{projectManagerId:reporter,deliveryManagerId:other}});
  assert.ok((await readApprovalCandidates([pm],tx)).some(header=>header.id===indian.id));
  await actOnTimesheetInTransaction(tx,indian.id,pm,"APPROVE");
  assert.equal((await tx.timesheetHeader.findUniqueOrThrow({where:{id:indian.id}})).status,"APPROVED");
  await tx.project.update({where:{id:project.id},data:{projectManagerId:pm,deliveryManagerId:dm}});
  await tx.user.update({where:{id:employee},data:{countryId:canada.id}});
  const nonIndian=await headerFor();await createSubmissionApprovals(tx,nonIndian.id);
  saved=await tx.timesheetEntry.findUniqueOrThrow({where:{id:nonIndian.days[0].entries[0].id}});
  assert.deepEqual(routeSchema.parse(saved.approvalRoute).approverIds,[pm]);assert.equal(routeSchema.parse(saved.approvalRoute).version,2);
  await assert.rejects(actOnTimesheetInTransaction(tx,nonIndian.id,dm,"APPROVE"));
  const both=await tx.projectApprovalWorkflow.create({data:{name:`${name}_BOTH`,description:"Override",versions:{create:{version:1,rules:[{countryCode:"*",approver:"BOTH_MANAGERS"}]}}}});
  await tx.employeeAllocation.create({data:{employeeId:employee,projectId:project.id,reportingManagerId:dm,allocationPercentage:100,allocationStatus:"PROJECT",startDate:new Date("2090-01-01"),approvalWorkflowId:both.id}});
  assert.equal((await loadApprovalLabels(employee,[project.id],[new Date("2097-01-01")],tx)).get(project.id), `${pmName} AND ${dmName}`);
  const override=await headerFor();await createSubmissionApprovals(tx,override.id);
  saved=await tx.timesheetEntry.findUniqueOrThrow({where:{id:override.days[0].entries[0].id}});assert.equal(routeSchema.parse(saved.approvalRoute).mode,"ALL");
  await actOnTimesheetInTransaction(tx,override.id,pm,"APPROVE");
  assert.equal((await tx.timesheetEntry.findUniqueOrThrow({where:{id:saved.id}})).approvalStatus,"PENDING");
  await assert.rejects(actOnTimesheetInTransaction(tx,override.id,pm,"APPROVE"));
  await actOnTimesheetInTransaction(tx,override.id,dm,"APPROVE");
  assert.equal((await tx.timesheetHeader.findUniqueOrThrow({where:{id:override.id}})).status,"APPROVED");
  await tx.approvalWorkflowVersion.create({ data: {
   workflowId: both.id,
   version: 2,
   rules: [{ countryCode: "*", approver: "SEQUENTIAL", levels: [`user:${other}`, "REPORTING_MANAGER", "PROJECT_MANAGER"] }],
  } });
  const ordered = await headerFor();
  await createSubmissionApprovals(tx, ordered.id);
  const orderedEntry = ordered.days[0].entries[0].id;
  const pending = () => tx.timesheetApproval.findMany({
   where: { timesheetEntryId: orderedEntry, isActive: true, status: "PENDING" },
   select: { approverId: true },
  });
  assert.deepEqual(await pending(), [{ approverId: other }]);
  await assert.rejects(actOnTimesheetInTransaction(tx, ordered.id, pm, "APPROVE"));
  await actOnTimesheetInTransaction(tx, ordered.id, other, "APPROVE");
  assert.deepEqual(await pending(), [{ approverId: reporter }]);
  await actOnTimesheetInTransaction(tx, ordered.id, reporter, "APPROVE");
  assert.deepEqual(await pending(), [{ approverId: pm }]);
  await actOnTimesheetInTransaction(tx, ordered.id, pm, "APPROVE");
  assert.equal((await tx.timesheetHeader.findUniqueOrThrow({ where: { id: ordered.id } })).status, "APPROVED");
  await tx.project.update({ where: { id: project.id }, data: { offshoreLeadId: other } });
  await tx.approvalWorkflowVersion.create({ data: {
   workflowId: both.id,
   version: 3,
   rules: [{ countryCode: "*", approver: "PARALLEL", levels: ["OFFSHORE_LEAD", "DELIVERY_MANAGER", "REPORTING_MANAGER"] }],
  } });
  const parallel = await headerFor();
  await createSubmissionApprovals(tx, parallel.id);
  const parallelEntry = parallel.days[0].entries[0].id;
  const pendingParallel = await tx.timesheetApproval.findMany({
   where: { timesheetEntryId: parallelEntry, isActive: true, status: "PENDING" },
   select: { approverId: true },
  });
  assert.deepEqual(new Set(pendingParallel.map(request => request.approverId)), new Set([other, dm, reporter]));
  await actOnTimesheetInTransaction(tx, parallel.id, dm, "APPROVE");
  await actOnTimesheetInTransaction(tx, parallel.id, reporter, "APPROVE");
  assert.equal((await tx.timesheetHeader.findUniqueOrThrow({ where: { id: parallel.id } })).status, "PARTIALLY_APPROVED");
  await actOnTimesheetInTransaction(tx, parallel.id, other, "APPROVE");
  assert.equal((await tx.timesheetHeader.findUniqueOrThrow({ where: { id: parallel.id } })).status, "APPROVED");
  console.log("PASS: India vs other-country routing, immutable version and manager snapshots, pending visibility after reassignment, allocation override, both-manager completion and duplicate prevention. All verification changes rolled back.");
  throw rollback;
 },{timeout:60000}); } catch(error) { if(error!==rollback) throw error; }
 await prisma.$disconnect();
}
test("workflow routing, snapshots, allocation overrides and both-manager approval in PostgreSQL", { skip: process.env.RUN_WORKFLOW_DATABASE_TESTS !== "1" }, async () => { try { await main(); } finally { await prisma.$disconnect(); } });
