# Project approval workflows

Finance users manage workflows at **Finance → Approval Workflows** (`/dashboard/finance/workflows`). Create a workflow or start from a template, edit the country rules, check the employee-country preview, then select **Publish workflow**. Every workflow needs an **All other countries** fallback; each country can appear only once and must be active when published.

The supplied templates are Country-based project approvals, Project Manager approval, and Either manager approval. The country-based template sends India team member entries to either the Project Manager or Delivery Manager, and all other countries to the Project Manager. Country comes from the employee’s employment country, not the project or work location.

## Publishing and assignment

**Edit / new version** publishes a new immutable rules version. It does not modify previous versions or routes already submitted. Concurrent edits require reloading before publishing. Reactivate an inactive workflow before publishing another version.

Select the project’s default workflow in the project form or in **Finance → Allocations → By Project**, using **Project default approval workflow**. In By Project, **Allocation approval workflow** can override that default for an employee allocation, including when adding an allocation. Leaving it unset inherits the project default. The allocation preview shows the employee’s country rule and manager safeguards.

At submission, an active allocation covering the entry’s work date takes precedence over the project default. If overlapping active allocations specify different workflow overrides, submission is blocked until Finance resolves them. Clearing a project default restores existing manager rules unless an allocation supplies an override.

Existing projects keep their existing manager approval rules until a workflow is explicitly selected. Publishing or seeding templates does not assign them to projects or allocations. New project forms preselect Country-based project approvals when that workflow is available; review the selection before saving.

## Routing and safeguards

Team member rules support Project Manager only, Delivery Manager only, either manager, or both managers.

| Rule | Completion |
| --- | --- |
| Project Manager only / Delivery Manager only | `ANY`: the designated manager approves. |
| Either manager | `ANY`: one eligible manager approves; remaining pending requests close. |
| Both managers | `ALL`: every distinct designated manager must approve; the entry stays pending after the first approval. |

Repeated approval by the same manager cannot satisfy an outstanding request. In `ALL`, rejection or return does not require both managers to act. If the same person holds both project roles, their ID is deduplicated.

Country rules do not replace fixed manager safeguards: a Project Manager’s entries go to their reporting manager; a Delivery Manager’s entries go to the Project Manager, falling back to their reporting manager when no distinct Project Manager is available. A person holding both roles follows the Project Manager safeguard. Self-approval is blocked. Submission fails if a required manager is missing, inactive, or terminated.

## Submission snapshots and audit

Each submission snapshots the route separately for every entry: resolved approver IDs, `ANY`/`ALL` mode, employee country, workflow name, version number, and immutable version reference. Existing manager rules are also snapshotted, with version `0` and no workflow-version reference.

Later changes to country, managers, workflow assignment, or published rules do not reroute pending submissions. Original assigned approvers retain access to their pending requests. Resubmission resolves the current assignments, country, managers, and latest published version again; it replaces the entry’s route and deactivates earlier active requests before creating new pending requests. Previous workflow versions and approval records remain available for history.

Publishing, project/allocation assignment, activation, deactivation, and timesheet approval actions write audit records. Deactivation is blocked while an active project or active allocation references the workflow. Reassign those references first. Inactive or unpublished workflows cannot be selected; a submission encountering an inactive workflow is blocked.

## Setup and verification

Apply the Prisma migration before using workflows. With `DATABASE_URL` configured and an active Admin or Finance user present, publish any missing templates:

```powershell
node --import tsx prisma/seedApprovalWorkflows.ts
```

The seed skips template names that already exist. It does not replace their rules or assign defaults.

Run the opt-in PostgreSQL integration test against a prepared test database:

```powershell
$env:RUN_WORKFLOW_DATABASE_TESTS = "1"
node --import tsx --test src/lib/timesheets/approvalWorkflows.integration.test.ts
Remove-Item Env:RUN_WORKFLOW_DATABASE_TESTS
```

The test requires five active eligible users, India (`IN`) and Canada (`CA`) countries, an existing project, and an existing timesheet entry for reference data. It verifies country routing, version and manager snapshots, pending access after reassignment, allocation overrides, `ALL` completion, and duplicate prevention. Its fixture changes roll back in one transaction.

## UI continuity

This operational surface uses the existing application shell, Geist typography, semantic light/dark colors, shared buttons, bordered surfaces, labeled controls, focus rings, and explicit loading, error, empty, and pending states. It introduces no global tokens or visual identity. `PRODUCT.md` remains the product authority; the existing scoped `DESIGN.md` remains unchanged.
