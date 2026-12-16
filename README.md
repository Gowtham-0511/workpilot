# Chronos (Workpilot)

Enterprise workforce management platform for Systech. It replaces Replicon and the
Microsoft Power Pages solution for weekly timesheets, project allocation, bench
management, leave, expenses, finance and client billing.

- **Production URL:** https://wizard.systechusa.com/chronos
- **Users:** employees in India, USA, Canada, Singapore and UAE
- **Package name:** `workpilot` (the product is branded **Chronos**)

---

## Contents

1. [Features](#features)
2. [Roles and access](#roles-and-access)
3. [Business rules](#business-rules)
4. [Tech stack](#tech-stack)
5. [Project structure](#project-structure)
6. [Getting started](#getting-started)
7. [Environment variables](#environment-variables)
8. [Scripts](#scripts)
9. [Database](#database)
10. [Testing](#testing)
11. [Repositories and deployment](#repositories-and-deployment)
12. [Known issues](#known-issues)
13. [Further documentation](#further-documentation)

---

## Features

| Area | What it covers | Where |
|---|---|---|
| **Employee workspace** | Dashboard, weekly timesheets, leave, expenses, my projects | `/dashboard/employee/*` |
| **Approvals** | Pending timesheets and leave, approval history, delegation to another approver | `/dashboard/approvals/*` |
| **Approval workspace** | Delivery manager view: team approvals, projects, project teams, reports | `/dashboard/approval-workspace/*` |
| **Finance** | Clients, projects, allocations, tasks, billing, billing rates, exchange rates, invoices, revenue, expenses, finance-side timesheet and leave approvals, approval workflows, lookups, project roles, users, reports | `/dashboard/finance/*` |
| **Executive** | Organization, utilization, bench, compliance, projects, resources, revenue, reports | `/dashboard/executive/*` |
| **Administration** | Users, roles, organization (reporting lines), countries, lookups, configuration, audit logs | `/dashboard/admin/*` |
| **AI assist** | Drafts timesheet entry descriptions with Azure OpenAI. Optional: skipped when the Azure OpenAI variables are empty. The server decides projects and hours; AI only writes text and never submits. No AI tables. | `src/lib/ai` |

---

## Roles and access

Access is checked on the server for every page and Server Action
(`src/lib/auth/actionPolicy.ts`). A user signs in with Microsoft Entra ID and must
already exist in the `User` table with an active status; unknown emails are refused.

| Capability | Granted to |
|---|---|
| `employee` | Any active user with at least one active role |
| `approvals` | Roles **Approver**, **Delivery Manager**, **TMG**, or **Admin** |
| `finance` | Roles **Finance**, **Finance Specialist**, or **Admin** |
| `executive` | **Finance**, **Delivery Manager** or **Admin** roles, or a leadership designation (level 1–3, or titles such as Practice Head, VP, Director, CXO) |
| `admin` | Role **Admin** only |

Seeded roles: `Employee`, `Approver`, `TMG`, `Finance`, `Admin`.

Users without the `approvals` capability still see the Approvals area when they
have approval duties: they manage a project, are someone's reporting manager, have
a pending approval request, or hold an active delegation.

---

## Business rules

- **Weekly timesheet:** one per employee per week, Monday to Friday; each day can
  have several entries across several projects.
- **Expected hours** = country working hours − holidays − approved leave, taken from
  the employee's **country policy** (never a fixed 40 hours).
- **Billable** is decided by the activity type, never chosen by the user.
- **Timesheet approval** follows the project's published approval workflow; see
  [docs/approval-workflows.md](docs/approval-workflows.md).
  - Project employee → Delivery Manager
  - Bench employee → TMG
  - Delivery Manager → Vice President
  - Practice Head → Vice President
- **Leave approval** goes to the employee's **current reporting manager** (their
  latest active reporting line) or someone that manager has delegated to. Nobody
  approves their own leave. Employees with no active reporting manager fall back to
  TMG / Admin.
- **Finance** never approves timesheets in the normal flow; it consumes approved
  hours for billing.
- Approval and finance decisions are written to the **audit log**.

---

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router, Server Components, Server Actions, Route Handlers) |
| UI | React 19, TypeScript (strict), Tailwind CSS 4, shadcn/ui (Radix), lucide-react icons |
| Forms and validation | React Hook Form, Zod 4 |
| Database | PostgreSQL 17 via Prisma 7 with the `@prisma/adapter-pg` driver adapter |
| Authentication | Auth.js (NextAuth v5) with Microsoft Entra ID, JWT sessions |
| Microsoft Graph | Profile photo (`User.Read` scope) |
| AI (optional) | Azure OpenAI via the `openai` SDK |
| Tests | Node's built-in test runner with `tsx` |
| Container | Docker (Node 22, multi-stage build) |

Architecture is a **modular monolith**. Business logic lives in services and
repositories under `src/lib/<module>`, never in UI components. Server Actions in
`src/actions` authorize the caller first, then call those services.

---

## Project structure

```
prisma/
  schema.prisma          Data model (≈50 models)
  migrations/            Prisma migrations, applied in order
  seed.ts, seeds/        Reference data: countries, policies, holidays, roles, users…
  scripts/               One-off maintenance scripts (backfills, data fixes)
src/
  app/                   Routes: /login, /dashboard/*, /api/*
  actions/               Server Actions per area (employee, approvals, finance, admin…)
  components/            UI components (shadcn/ui in components/ui)
  hooks/                 React hooks
  lib/                   Business modules: timesheets, leave, projects, workflows,
                         finance, allocations, clients, tasks, users, reports, auth, ai…
  generated/prisma/      Generated Prisma client (not committed)
  auth.ts, auth.config.ts  Auth.js setup
  middleware.ts          Sign-in gate for /dashboard
docs/                    Design notes (approval workflows, deployment)
```

Conventions for contributors (and AI coding assistants) are in
[CLAUDE.md](CLAUDE.md), [AGENTS.md](AGENTS.md), [PRODUCT.md](PRODUCT.md) and
[DESIGN.md](DESIGN.md).

---

## Getting started

### Prerequisites

- Node.js **22** (the version the Docker image uses) and npm
- Docker Desktop, for the local PostgreSQL
- A Microsoft Entra ID app registration with a client secret

### 1. Install

```bash
npm ci
```

### 2. Start PostgreSQL

```bash
docker compose up -d
```

This starts PostgreSQL 17 on **localhost:15432** with database `workpilot`
(credentials are in `docker-compose.yml`, for local use only).

### 3. Configure environment

Create a `.env` file in the project root (never commit it). See
[Environment variables](#environment-variables). Minimum for local work:

```dotenv
DATABASE_URL=postgresql://postgres:postgres@localhost:15432/workpilot
AZURE_AD_CLIENT_ID=...
AZURE_AD_CLIENT_SECRET=...
AZURE_AD_TENANT_ID=...
AUTH_SECRET=...            # random string, 32+ characters
AUTH_URL=http://localhost:3003
```

In the Entra app registration, add the redirect URI
`http://localhost:3003/chronos/api/auth/callback/microsoft-entra-id`.

### 4. Create the database schema and reference data

```bash
npx prisma generate
npx prisma migrate deploy
npx prisma db seed
```

Make sure your own work email exists as an active user (seeded or added via
Administration → Users), otherwise sign-in is refused.

### 5. Run

```bash
npm run dev
```

Open **http://localhost:3003/chronos**. The app is served under the `/chronos`
base path by default; see [Base path](#base-path).

---

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string. Use `sslmode=require` for any hosted database. |
| `AZURE_AD_CLIENT_ID` | yes | Entra ID app (client) ID |
| `AZURE_AD_CLIENT_SECRET` | yes | Entra ID client secret |
| `AZURE_AD_TENANT_ID` | yes | Entra ID tenant ID |
| `AUTH_SECRET` | yes | Auth.js session encryption key |
| `AUTH_URL` | yes (deployed) | Public origin used for sign-in callbacks, e.g. `http://localhost:3003` |
| `APP_BASE_PATH` | no | URL prefix, default `/chronos`; set to empty to serve from root. Build time. |
| `NEXT_PUBLIC_BASE_PATH`, `NEXT_ASSET_PREFIX` | no | Used by the WizarD deployment build (Azure DevOps `main`); see the Dockerfile there |
| `AZURE_OAI_ENDPOINT`, `AZURE_OAI_DEPLOY`, `AZURE_OAI_API_VER` | no | Azure OpenAI for timesheet description drafts; AI features are skipped when empty |
| `TASK_TEST_DATABASE_URL` | tests only | Enables the task integration test against a throwaway database |
| `RUN_WORKFLOW_DATABASE_TESTS` | tests only | Set to `1` to run the approval-workflow integration test |

In Azure, secrets are stored in Key Vault and exposed to the app as settings or
secrets; never put real values in the repository.

### Base path

The app is published at `https://wizard.systechusa.com/chronos`, so Next.js and
Auth.js are configured with the `/chronos` base path (`next.config.ts`,
`src/auth.config.ts`, `src/lib/basePath.ts`). The base path is baked in at **build
time**; changing it requires a rebuild. Hand-built URLs (for example `fetch`) must
use `withBasePath()`.

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server on port 3003 |
| `npm run build` | Production build |
| `npm start` | Serve the production build on port 3003 |
| `npm run lint` | ESLint |
| `npm test` | Unit tests (`src/**/*.test.ts`) |
| `npx tsc --noEmit` | Type check |
| `npm run heal:allocation-managers` | Maintenance: repair reporting managers on allocations |

---

## Database

- **Schema:** `prisma/schema.prisma`. Tables have an `id` (cuid), `createdAt` and
  `updatedAt`, and records are deactivated with `isActive` rather than deleted
  (published approval workflow versions are immutable and have no `isActive`).
- **New migration (development):** `npx prisma migrate dev --name <change>`
- **Apply migrations (any environment):** `npx prisma migrate deploy`. The Docker
  container runs this automatically on start (`RUN_MIGRATIONS=false` turns it off).
- **Regenerate client after schema changes:** `npx prisma generate`
- **Seed reference data:** `npx prisma db seed`
- Avoid raw SQL; use Prisma queries in repository modules.

---

## Testing

```bash
npm test
```

Unit tests sit next to the code they test (`*.test.ts`) and run with Node's test
runner. Database integration tests are skipped unless their variables are set
(see [Environment variables](#environment-variables)).

Before opening a pull request, run `npx tsc --noEmit`, `npm run lint` and `npm test`.

---

## Repositories and deployment

The code lives in two Git repositories:

| Remote | Repository | Used for |
|---|---|---|
| `origin` | GitHub `Gowtham-0511/workpilot` | Development. Feature branches → pull request into **`Production`** |
| `azure` | Azure DevOps `systech-products-team / Systech MarketPlace / chronos` | Deployment. **`main`** builds and deploys |

Release flow:

1. Merge feature PRs into `Production` on GitHub.
2. Push it to Azure DevOps: `git push azure Production:Production`
3. In Azure DevOps, open a PR from `Production` into `main` and complete it.
4. The pipeline on `main` builds the Docker image and deploys it.

The deployment files (`Dockerfile`, `docker-entrypoint.sh`, `.dockerignore`,
`azure-pipelines.yml`, `docs/deployment-app-service.md`) and the WizarD gateway
settings exist on Azure DevOps `main`. They are not on GitHub `Production`; do not
remove them when merging.

The image is built from `node:22-bookworm-slim`, runs as a non-root user on port
**3003**, applies pending migrations on start, and serves the app under `/chronos`
behind the WizarD gateway.

---

## Known issues

- **Slow pages in production.** The production database is hosted in a different
  Azure region from the application cluster, so every query takes a ~200 ms round
  trip. The fix is to move the database to a managed server in the same region as
  the app (Central India), on a private network.
- Two unit tests currently fail on `Production` and are tracked separately: the
  Server Action authorization check for `getActiveDelegations`, and a finance
  pagination default.

---

## Further documentation

- [docs/approval-workflows.md](docs/approval-workflows.md): how project approval
  workflows are published, routed, snapshotted and audited
- `docs/deployment-app-service.md` (Azure DevOps `main`): Azure resources,
  Key Vault secrets and pipeline setup
- [CLAUDE.md](CLAUDE.md): architecture, coding standards and definition of done
- [PRODUCT.md](PRODUCT.md) and [DESIGN.md](DESIGN.md): product purpose and UI design rules
