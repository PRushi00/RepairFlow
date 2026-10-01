# RepairFlow

> **Production-grade, secure, internal repair-management web application for home-appliance repair businesses.**

RepairFlow is purpose-built for local appliance repair shops (4–6 internal staff and field technicians) transitioning from ad-hoc phone calls, WhatsApp messages, and paper notebooks to a centralized, reliable system of record.

---

## 🛠️ Technology Stack

- **Frontend & App Architecture:** Next.js (App Router), React, TypeScript
- **Styling:** Tailwind CSS, Lucide Icons
- **Backend & APIs:** Next.js Server Components, Server-side API Route Handlers
- **Database:** PostgreSQL (with full relational integrity, foreign keys, and indexes)
- **ORM:** Prisma
- **Validation:** Zod (strict client and server schema validation)
- **Authentication & Security:** HTTP-only JWT sessions (`jose`), bcrypt password hashing (`bcryptjs`), comprehensive server-side RBAC & IDOR guards
- **Testing:** Vitest (Unit, Integration, Security, Edge-cases) + Autonomous E2E Runner

---

## 📋 Key Features

1. **Authentication & Server-Enforced RBAC:**
   - Role-based permissions for **OWNER**, **STAFF**, and **TECHNICIAN**.
   - Client-side role spoofing is impossible; all checks re-query authoritative database state.
   - Field technicians can only view and update jobs specifically assigned to them.
2. **Customer Management:**
   - Add, search, paginate, view, and edit customer records.
   - Comprehensive customer profile showing active jobs and full historical repair records.
3. **Repair Job Management:**
   - Create, edit, and assign repair jobs with human-friendly job numbers (`RF-1001`).
   - Filter jobs by Status, Technician assignment, Appliance type, or search term.
4. **Authoritative Status State Machine:**
   - Enforces valid transitions: `PENDING` → `SCHEDULED` → `IN_PROGRESS` ⇄ `WAITING_FOR_PARTS` → `COMPLETED` / `CANCELLED`.
   - Technicians can only execute field-valid transitions; unauthorized jumps are rejected with `400 Bad Request`.
5. **Visit History (Immutable System of Record):**
   - Distinct separation between **Current Job Status** and **Historical Visits**.
   - Chronological logging of diagnosis, work performed, components replaced, operational notes, and outcomes.
   - All historical visit records remain permanently accessible after a job is completed or cancelled.
6. **Operational Dashboard:**
   - Real-time aggregated metrics computed directly from database queries (Open, Pending, Scheduled, In Progress, Waiting for Parts, Completed).
   - Live technician workload distribution and urgent jobs requiring attention.
7. **Production-Ready UX:**
   - Responsive design for mobile field technicians and office desktops.
   - Accessible forms, loading indicators, skeleton states, confirm dialogs, and clear empty states.

---

## 🚀 Getting Started

### Prerequisites

- Node.js (v18.17+ or v20+)
- PostgreSQL (v14+ recommended)

### 1. Clone & Install Dependencies

```bash
git clone <repo-url>
cd Repairflow
npm install
```

### 2. Configure Environment Variables

Copy the `.env.example` file to `.env`:

```bash
cp .env.example .env
```

Ensure the variables are set correctly:

```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/repairflow?schema=public"
AUTH_SECRET="replace-with-a-secure-random-32-character-secret-in-production"
NODE_ENV="development"
PORT="3000"
```

### 3. Initialize Database Schema

Push the Prisma schema to create all tables, relations, and indexes:

```bash
npx prisma db push
```

### 4. Seed Database with Realistic Demo Data

Populate the database with 5 users, 12 customers, 15 repair jobs, and chronological visit histories:

```bash
npm run seed
```

#### Demo User Credentials

| Name | Email | Password | Role | Permissions |
| :--- | :--- | :--- | :--- | :--- |
| **Rajesh Kumar** | `owner@repairflow.local` | `RepairFlow2026!` | `OWNER` | Full operational & administrative access |
| **Sunita Patel** | `staff@repairflow.local` | `RepairFlow2026!` | `STAFF` | Customer/Job management, technician dispatching |
| **Ravi Kumar** | `ravi@repairflow.local` | `RepairFlow2026!` | `TECHNICIAN` | Field repairs, visit recording for assigned jobs |
| **Anita Sharma** | `anita@repairflow.local` | `RepairFlow2026!` | `TECHNICIAN` | Field repairs, visit recording for assigned jobs |
| **Vikram Singh** | `vikram@repairflow.local` | `RepairFlow2026!` | `TECHNICIAN` | Field repairs, visit recording for assigned jobs |

*(A convenient one-click demo login selector is available directly on the `/login` page for fast testing).*

---

## 💻 Running the Application

### Development Mode

```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build & Run

```bash
npm run build
npm start
```

---

## 🧪 Testing Suite

RepairFlow contains automated tests covering unit logic, integration behavior, security guarantees, edge cases, and critical user journeys.

### Run All Automated Tests

```bash
npm test
```

### Run End-to-End User Journey Verification

Ensures all 9 critical user journeys and IDOR attack simulations pass against a running server:

```bash
node scripts/run-e2e.mjs
```

### Test Coverage Highlights

- **Unit Tests:** Status state machine transitions, role-based transition filtering, Zod schema validation.
- **Integration Tests:** Atomic sequence job creation, customer history retrieval, technician reassignment, visit recording.
- **Security Tests:** IDOR prevention, client role manipulation rejection, unauthorized status transition rejection.
- **Edge-Cases:** Zero/many jobs per customer, zero/many visits, duplicate submission protection, pagination boundaries.

---

## 📁 Project Structure

```text
Repairflow/
├── prisma/
│   └── schema.prisma          # Authoritative PostgreSQL schema & indexes
├── scripts/
│   ├── seed.mjs               # Realistic development seed script
│   └── run-e2e.mjs            # Autonomous E2E journey & security verification
├── src/
│   ├── app/                   # Next.js App Router pages and REST API routes
│   │   ├── api/               # 13 REST API route handlers
│   │   ├── customers/         # Customer listing, detail, creation, editing
│   │   ├── jobs/              # Job listing, detail, creation, editing, visits
│   │   ├── technicians/       # Technician workload overview
│   │   ├── dashboard/         # Aggregated operational metrics
│   │   ├── login/             # Authentication & demo account switcher
│   │   └── profile/           # Active user profile
│   ├── components/            # Reusable UI components (Navbar, StatusBadge, Modals)
│   ├── lib/                   # Database client, auth utilities, validation, status machine
│   ├── services/              # Business logic services (Customer, Job, Visit, Dashboard)
│   └── types/                 # Shared TypeScript domain models & API types
├── tests/                     # Vitest test suites (unit, integration, security, edge cases)
├── .env.example               # Environment variables template
├── ARCHITECTURE.md            # Architectural deep-dive & state machine specification
└── SECURITY.md                # Threat model & security controls review
```

---

## 🚢 Deployment Overview

1. **Database:** Provision a managed PostgreSQL instance (e.g. AWS RDS, Supabase, Neon, Railway).
2. **Environment:** Set `DATABASE_URL` and generate a strong 64-character `AUTH_SECRET`.
3. **Database Migration:** Run `npx prisma migrate deploy` in your CI/CD deployment pipeline.
4. **App Hosting:** Deploy to Vercel, Node.js container (Docker), or any modern containerized platform.

---

## 📄 License

Internal proprietary software for RepairFlow operations.
