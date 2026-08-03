# EduPulse

# System Architecture Document (SAD)

**Document Version:** 1.0

**Product Name:** EduPulse

**Company:** Abbey Technologies 

**Document Type:** System Architecture Document

**Prepared By:** Emmanuel Abbey

**Date:** August 2026

**Status:** Approved Version 1.0

---

# Table of Contents

1. Introduction

2. Architectural Principles

3. High-Level Architecture

4. System Modules

5. Technology Stack

6. Frontend Architecture

7. Backend Architecture

8. Database Architecture

9. Authentication & Authorization

10. AI Architecture

11. Notification Architecture

12. Deployment Architecture

13. Security Architecture

14. Backup & Disaster Recovery

15. Scalability Strategy

16. Folder Structure

17. Coding Standards

18. Future Architecture

---

# 1. Introduction

The EduPulse System Architecture defines the overall technical structure of the platform.

This document establishes the technologies, architectural patterns, deployment models, module boundaries, and engineering standards that will govern development.

All implementation must conform to this document unless superseded by a future approved revision.

---

# 2. Architectural Principles

EduPulse shall be designed according to the following principles:

* Modular by design
* Cloud-first
* Deployment agnostic
* Secure by default
* API-first
* Mobile-ready
* AI-ready
* Scalable
* Maintainable
* Highly testable

---

# 3. High-Level Architecture

EduPulse follows a **Modular Monolith** architecture.

The platform consists of a single deployable application containing independent functional modules.

This approach provides:

* Simpler deployment
* Easier debugging
* Faster development
* Lower infrastructure costs
* Clear module boundaries
* Future migration path to microservices if required

---

## Logical Architecture

```text
Users
│
├── Administrator
├── Teacher
├── Student
└── Parent
        │
        ▼
Frontend (Next.js)
        │
        ▼
Backend API (NestJS)
        │
        ▼
Business Modules
│
├── Authentication
├── Schools
├── Users
├── Classes
├── Subjects
├── Assessments
├── Question Bank
├── Quiz Engine
├── Mock Exams
├── Analytics
├── Predictions
├── Achievements
├── Notifications
├── Reports
└── Audit Logs
        │
        ▼
PostgreSQL Database
```

---

# 4. System Modules

EduPulse is divided into the following modules:

## Core Modules

Authentication

School Management

User Management

Class Management

Subject Management

Assessment Engine

Question Bank

Quiz Delivery Engine

Mock Examination Management

Analytics Engine

Prediction Engine

Achievement Engine

Reporting

Notification Service

Audit Logging

Administration

Parent Portal

Each module shall own its own business logic while communicating through internal service interfaces.

---

# 5. Technology Stack

## Frontend

Framework:

Next.js

Language:

TypeScript

Styling:

Tailwind CSS

UI Components:

shadcn/ui

Charts:

Recharts

Forms:

React Hook Form

Validation:

Zod

---

## Backend

Framework:

NestJS

Runtime:

Node.js

Language:

TypeScript

API:

REST

Validation:

class-validator

Documentation:

Swagger/OpenAPI

---

## Database

Database Engine:

PostgreSQL

ORM:

Prisma

Migration Tool:

Prisma Migrate

---

## Authentication

Role-Based Access Control (RBAC)

Session Management

Secure password hashing

Email verification

Password reset

Future support:

Single Sign-On (SSO)

---

## Storage

Question images

Reports

Student attachments

Future profile photos

Storage shall use an S3-compatible object storage service.

---

## Email

Provider:

Resend

Supported emails:

Password reset

Quiz notifications

Reports

Parent notifications

System alerts

---

## AI

AI services shall be accessed through a provider abstraction layer.

The platform shall not depend on a single AI provider.

Supported future providers may include OpenAI-compatible APIs and other equivalent services.

---

# 6. Frontend Architecture

Frontend shall follow a component-based architecture.

Major sections include:

Authentication

Administrator Portal

Teacher Portal

Student Portal

Parent Portal

Shared Components

Dashboard Components

Charts

Forms

Tables

Notifications

Layouts

Each section shall reuse shared UI components wherever possible.

---

# 7. Backend Architecture

Backend modules:

Authentication Module

School Module

User Module

Subject Module

Class Module

Assessment Module

Question Module

Quiz Module

Analytics Module

Prediction Module

Achievement Module

Notification Module

Report Module

Audit Module

Each module shall expose services consumed internally by controllers.

Business logic shall never reside inside controllers.

---

# 8. Database Architecture

Primary database:

PostgreSQL

Primary ORM:

Prisma

Database shall be fully normalized where appropriate while supporting efficient analytical queries.

Core entities include:

Schools

Academic Years

Terms

Users

Students

Teachers

Parents

Classes

Subjects

Assessments

Questions

Student Responses

Results

Mock Results

Achievements

Predictions

Notifications

Audit Logs

The detailed schema is defined in the Database Design Document.

---

# 9. Authentication & Authorization

Authentication shall support:

Email login

Username login

Password reset

Email verification

Role-based access

Supported roles:

Super Administrator

School Administrator

Teacher

Student

Parent

Authorization shall use Role-Based Access Control (RBAC).

Every API endpoint shall validate permissions before processing requests.

---

# 10. AI Architecture

AI features are optional platform services.

Future AI capabilities include:

Question generation

PDF question extraction

Solution generation

Student recommendations

Teacher insights

Revision recommendations

Performance prediction

AI interactions shall occur through dedicated services rather than directly from controllers.

---

# 11. Notification Architecture

Notification types include:

Email

In-app notifications

Future:

SMS

Push notifications

Notification events include:

Quiz published

Quiz completed

Results released

Teacher comment added

Mock uploaded

Password reset

System announcements

---

# 12. Deployment Architecture

EduPulse supports three deployment models.

## Cloud

Hosted on cloud infrastructure.

Suitable for:

Most schools

---

## On-Premise

Installed on a school's local server.

Suitable for:

Schools with limited internet reliability.

---

## Hybrid

Local server with cloud synchronization.

Supports:

Local assessment

Cloud reporting

Cloud backup

Future synchronization capabilities.

---

# 13. Security Architecture

Security principles:

Least privilege

Role isolation

Tenant isolation

Encrypted communication

Secure password storage

Audit logging

Input validation

Output sanitization

Protection against common web vulnerabilities.

---

# 14. Backup & Disaster Recovery

Cloud deployment:

Automated scheduled backups.

On-premise deployment:

Administrator-configurable backup schedules.

Future hybrid deployment may synchronize encrypted backups to cloud storage.

---

# 15. Scalability Strategy

EduPulse is designed to support:

Multiple schools

Thousands of students

Thousands of assessments

Large question banks

Growing historical academic records

Scaling strategies include:

Application scaling

Database optimization

Caching

Load balancing

Background job processing

---

# 16. Recommended Repository Structure

```text
EduPulse/
│
├── apps/
│   ├── web/
│   └── api/
│
├── packages/
│   ├── ui/
│   ├── shared/
│   ├── config/
│   └── types/
│
├── prisma/
│
├── docs/
│
├── scripts/
│
├── docker/
│
├── .github/
│
└── README.md
```

This monorepo structure supports shared code between the frontend and backend while keeping modules organized.

---

# 17. Coding Standards

All code shall follow these principles:

* TypeScript only.
* ESLint enforced.
* Prettier formatting.
* Strict typing enabled.
* No business logic in UI components.
* No business logic in controllers.
* Shared types centralized.
* Feature-based module organization.
* Unit tests for business logic.
* Integration tests for APIs.

---

# 18. Future Architecture

Future releases may include:

Dedicated mobile applications

AI microservices

District dashboards

National education analytics

Third-party educational integrations

Offline-first synchronization

Real-time collaboration features

These enhancements shall extend the existing modular architecture without requiring a complete redesign.

---

# End of Document
