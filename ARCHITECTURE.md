# RepairFlow — Architecture & Design Specification

This document details the architectural design, domain models, data flows, and state machine of the **RepairFlow** web application.

---

## 1. System Architecture Overview

RepairFlow is engineered as a monolithic, server-authoritative web application using Next.js (App Router), TypeScript, Prisma ORM, and PostgreSQL.

```
┌─────────────────────────────────────────────────────────────┐
│                       Client Browser                        │
│   (React Server Components + Client Forms & Interactivity)  │
└──────────────────────────────┬──────────────────────────────┘
                               │ HTTPS / JSON / Cookies
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                 Next.js Application Server                  │
│                                                             │
│  ┌────────────────────────┐    ┌─────────────────────────┐  │
│  │     Route Handlers     │    │     Auth & RBAC         │  │
│  │   /api/jobs, visits... │───▶│  (Jose JWT, Role Guard) │  │
│  └───────────┬────────────┘    └─────────────────────────┘  │
│              │                                              │
│              ▼                                              │
│  ┌───────────────────────────────────────────────────────┐  │
│  │                    Service Layer                      │  │
│  │  - CustomerService     - JobService                   │  │
│  │  - VisitService        - DashboardService             │  │
│  │  - StatusStateMachine  - Zod Validation               │  │
│  └───────────────────────────┬───────────────────────────┘  │
│                              │                              │
│                              ▼                              │
│  ┌───────────────────────────────────────────────────────┐  │
│  │                      Prisma ORM                       │  │
│  │              (Type-safe Query Generator)              │  │
│  └───────────────────────────┬───────────────────────────┘  │
└──────────────────────────────┼──────────────────────────────┘
                               │ TCP / 5432
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                     PostgreSQL Database                     │
│  - Users, Customers, RepairJobs, Visits                     │
│  - Foreign Keys, Constraints, Strategic Indexes             │
│  - Atomic Sequences (`job_number_seq`)                      │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. Core Domain Model & Relational Schema

### Entity Relationship Model

```
 ┌──────────────┐
 │     User     │
 │ (Staff/Tech) │
 └──────┬───────┘
        │ 1
        │ has many assigned
        │ N
 ┌──────▼───────┐          1:N           ┌──────────────┐
 │  RepairJob   │◀───────────────────────┤   Customer   │
 └──────┬───────┘                        └──────────────┘
        │ 1
        │ has many historical visits
        │ N
 ┌──────▼───────┐
 │    Visit     │
 └──────────────┘
```

### Relational Schema Design

1. **`User` Table**:
   - `id`: CUID Primary Key
   - `email`: Unique identifier
   - `passwordHash`: Salted bcrypt hash
   - `name`: Display name
   - `role`: Enum (`OWNER`, `STAFF`, `TECHNICIAN`)
   - `isActive`: Boolean flag for active duty

2. **`Customer` Table**:
   - `id`: CUID Primary Key
   - `name`: Full customer name (Indexed)
   - `phone`: Primary contact number (Indexed)
   - `address`: Physical repair location
   - `notes`: Optional operational notes
   - `createdAt`, `updatedAt`: Timestamps

3. **`RepairJob` Table**:
   - `id`: CUID Primary Key
   - `jobNumber`: Unique sequential identifier (e.g. `RF-1001`, Indexed) generated via atomic PostgreSQL sequence
   - `customerId`: Foreign Key referencing `Customer(id)` (OnDelete: Restrict)
   - `technicianId`: Foreign Key referencing `User(id)` (OnDelete: SetNull)
   - `applianceType`: Normalized appliance category (e.g., Washing Machine, Refrigerator)
   - `problemDescription`: Customer-reported defect
   - `preferredVisitDate`: Optional scheduled date/time
   - `status`: Enum (`PENDING`, `SCHEDULED`, `IN_PROGRESS`, `WAITING_FOR_PARTS`, `COMPLETED`, `CANCELLED`)
   - Indexes on: `status`, `technicianId`, `customerId`, `createdAt`

4. **`Visit` Table (Historical System of Record)**:
   - `id`: CUID Primary Key
   - `repairJobId`: Foreign Key referencing `RepairJob(id)` (OnDelete: Restrict)
   - `technicianId`: Foreign Key referencing `User(id)` (OnDelete: Restrict)
   - `visitedAt`: Actual date/time of field execution
   - `diagnosis`: Technical root-cause assessment
   - `workPerformed`: Physical labor / repairs conducted
   - `componentsReplaced`: Replacement part names / serial numbers
   - `notes`: Field observations
   - `outcome`: Summary of visit result (e.g. "Parts ordered", "Repair completed")
   - Indexes on: `repairJobId`, `technicianId`, `visitedAt`

---

## 3. Authoritative Status State Machine

RepairFlow implements a deterministic state transition machine governed by business rules and role authorization.

### State Transition Diagram

```
       ┌──────────┐
       │ PENDING  │
       └────┬─────┘
            │ assign / schedule
            ▼
      ┌───────────┐         cancel
      │ SCHEDULED ├─────────────────────────┐
      └─────┬─────┘                         │
            │ start work                    │
            ▼                               │
      ┌───────────┐    need parts   ┌───────▼───────────┐
      │IN_PROGRESS│ ───────────────▶│ WAITING_FOR_PARTS │
      └─────┬─────┘ ◀───────────────┴───────────────────┘
            │           parts arrive
            │ finish
            ▼
      ┌───────────┐
      │ COMPLETED │ (Terminal State)
      └───────────┘

      ┌───────────┐
      │ CANCELLED │ (Terminal State)
      └───────────┘
```

### Transition Matrix & Allowed Jumps

| From State | Allowed Target States | Permitted Roles | Notes |
| :--- | :--- | :--- | :--- |
| `PENDING` | `SCHEDULED`, `CANCELLED` | `OWNER`, `STAFF` | Requires assignment or cancellation |
| `SCHEDULED` | `IN_PROGRESS`, `PENDING`, `CANCELLED` | `OWNER`, `STAFF`, `TECHNICIAN` (for In Progress) | Technician starts work on-site |
| `IN_PROGRESS` | `WAITING_FOR_PARTS`, `COMPLETED`, `CANCELLED` | `OWNER`, `STAFF`, `TECHNICIAN` | Normal repair flow |
| `WAITING_FOR_PARTS` | `IN_PROGRESS`, `CANCELLED` | `OWNER`, `STAFF`, `TECHNICIAN` | Re-resumes progress once parts arrive |
| `COMPLETED` | *None* | *None* | Finalized historical state |
| `CANCELLED` | *None* | *None* | Finalized terminal state |

*Any unauthorized or illogical transition (e.g. `COMPLETED` → `IN_PROGRESS`) is rejected server-side with a typed `INVALID_STATE_TRANSITION` error.*

---

## 4. Current Status vs. Historical Visits (Critical Distinction)

A core requirement of RepairFlow is preserving historical integrity:

- **Current Status** answers: *"What state is the repair job in right now?"* (Mutable state field).
- **Visit History** answers: *"What actually happened during each technician visit?"* (Append-only immutable audit trail).

When a visit is recorded:
1. A new immutable `Visit` record is inserted with the technician's actual findings.
2. The `RepairJob`'s status is optionally updated according to state-machine rules.
3. Completing or cancelling a job never alters or deletes past visits.
4. If a job undergoes 3 visits before completion, all 3 visits remain visible chronologically with their associated diagnosis, work performed, components replaced, and outcomes.

---

## 5. Security & Authorization Architecture

1. **Authentication:**
   - JWT tokens signed with SHA-256 HMAC via `jose`.
   - Stored in `httpOnly`, `sameSite=lax`, `secure` (in production) cookies.
2. **Server-Side Authorization & RBAC:**
   - `assertAuthenticated(request)` verifies session validity.
   - `assertRole(user, allowedRoles)` validates operational permissions.
   - `assertCanAccessJob(user, jobId)` enforces that technicians can only access jobs assigned to their user ID (preventing IDOR attacks).
3. **Database Relational Safety:**
   - Relational deletion protections (`OnDelete: Restrict`) prevent cascade deletion of historical financial/operational records.
4. **Input Sanitization:**
   - All inputs are strictly parsed through Zod schemas before hitting business logic.
