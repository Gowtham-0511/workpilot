# AI Workforce Management Platform

## Project Overview

This repository contains the source code for an enterprise AI Workforce Management Platform.

The application replaces Replicon and the existing Microsoft Power Pages solution.

This is an enterprise application used by employees located in:

- India
- USA
- Canada
- Singapore
- UAE

The application manages:

- Weekly Timesheets
- Multi Project Allocation
- Bench Management
- Project Management
- Leave
- Holidays
- Expenses
- Finance
- Client Billing
- Reporting
- AI (Future Phase)

---

# Technology Stack

Frontend

- Next.js 16
- React 19
- TypeScript
- Tailwind CSS
- ShadCN UI
- React Hook Form
- Zod

Backend

- Next.js Route Handlers
- Server Actions

Database

- PostgreSQL
- Prisma ORM

Authentication

- Microsoft Entra ID
- Auth.js

Storage

- Azure Blob Storage

Cache

- Redis

Deployment

- Docker
- GitHub Actions
- Azure App Service

---

# Architecture

The project follows Modular Monolith Architecture.

Modules

- Identity
- Organization
- Projects
- Timesheets
- Leave
- Finance
- Notifications
- Reports
- Administration
- AI (Future)

Each module must remain isolated.

Never place business logic inside UI components.

---

# Folder Structure

app/

components/

features/

lib/

repositories/

services/

actions/

hooks/

types/

validators/

prisma/

docs/

---

# Database

Use Prisma.

Never write raw SQL unless absolutely necessary.

Primary Keys

String @id @default(cuid())

All tables contain

createdAt

updatedAt

isActive

Relationships must always include explicit relation names where necessary.

Use indexes on foreign keys.

---

# Business Rules

Employees submit one weekly timesheet.

A weekly timesheet contains:

Monday

Tuesday

Wednesday

Thursday

Friday

Each day may contain multiple entries.

Employees may belong to multiple projects.

Employees may be Bench.

Bench employees report to TMG.

Project employees report to Delivery Managers.

Delivery Managers report to Vice Presidents.

Practice Heads report to Vice Presidents.

TMG reports to HR.

---

# Weekly Validation

Expected Hours

=

Country Working Hours

-

Holiday

-

Approved Leave

Do NOT hardcode 40 hours.

Always calculate using Country Policy.

---

# Billable Rules

Never allow users to manually select Billable.

Billable is determined from Activity Type.

Examples

Development

Billable

Testing

Billable

Client Meeting

Billable

Training

Non Billable

Leave

Non Billable

Holiday

Non Billable

Internal Meeting

Non Billable

---

# Approval Workflow

Project Employee

↓

Delivery Manager

Bench Employee

↓

TMG

Delivery Manager

↓

Vice President

Practice Head

↓

Vice President

Finance never approves Timesheets.

Finance only consumes approved hours.

---

# Coding Standards

Always use

TypeScript

Strict Mode

Never use "any"

Always validate using Zod

Use React Hook Form

Use Server Actions

Use Repository Pattern

Use Service Layer

Never duplicate business logic.

Never place SQL in UI.

Keep components small.

Maximum component size

300 lines

Maximum function size

75 lines

---

# UI Guidelines

Use

ShadCN UI

Tailwind CSS

Responsive Design

Desktop First

Support Dark Mode

Accessibility

Keyboard Navigation

Loading States

Empty States

Error States

---

# Naming Standards

PascalCase

Components

camelCase

Variables

PascalCase

Prisma Models

camelCase

Database fields

No abbreviations.

---

# API Standards

REST APIs

Proper HTTP Status Codes

Validation using Zod

Consistent Error Response

Pagination

Filtering

Sorting

---

# Security

RBAC

Role Permissions

Microsoft Entra ID

Audit Logs

Never trust client-side validation.

---

# AI

Do not implement AI yet.

Prepare architecture only.

Never create AI tables.

Future AI

Timesheet Suggestions

Approval Assistant

Invoice Summary

Project Recommendations

---

# Development Workflow

Always implement one module at a time.

Order

Authentication

Foundation

Projects

Timesheets

Leave

Finance

Reports

Notifications

Administration

AI

Never implement multiple modules simultaneously.

Wait for review after every module.

---

# Definition of Done

Every feature must include

TypeScript

Validation

Unit Tests

Loading State

Error Handling

Responsive UI

RBAC

Audit Logging

No lint errors

No TypeScript errors

No Prisma validation errors

---

# Important

Think like a Principal Software Architect.

Favor maintainability over shortcuts.

Generate production-ready code only.

Never generate demo or toy implementations.