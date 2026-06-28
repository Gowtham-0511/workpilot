# Project Context

Project

AI Workforce Management Platform

Stack

Next.js 16

TypeScript

PostgreSQL

Prisma

Tailwind

ShadCN

Microsoft Entra ID

Azure Blob Storage

Docker

Purpose

Enterprise Timesheet System replacing Replicon and Power Pages.

---

# Architecture

Use Modular Monolith.

Modules

Identity

Organization

Projects

Timesheets

Leave

Finance

Reports

Notifications

Administration

---

# Development Rules

Always use

TypeScript

Prisma

Server Actions

Repository Pattern

Service Layer

React Hook Form

Zod

Never use any.

Never use raw SQL.

Never duplicate logic.

---

# Business Rules

Weekly Timesheet

Multiple Projects

Bench Support

Country Policies

Holiday Calendar

Leave Integration

Project Approvals

TMG Approvals

Client Billing

---

# Database

Use Prisma.

Use cuid() IDs.

Use Decimal for money and hours.

Index all foreign keys.

Use explicit relations.

---

# UI

ShadCN

Tailwind

Responsive

Accessible

Loading states

Error states

Empty states

---

# Authentication

Microsoft Entra ID

RBAC

Permissions

Audit Logging

---

# Workflow

Implement one module at a time.

Review before continuing.

Never generate incomplete code.

Always produce production-ready implementations.