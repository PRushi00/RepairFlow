# RepairFlow — Security Architecture & Threat Model

This document outlines the security controls, threat mitigations, and authoritative verification practices implemented across the RepairFlow application.

---

## 1. Threat Model & Mitigations

| Threat Vector | Potential Vulnerability | RepairFlow Mitigation | Status |
| :--- | :--- | :--- | :--- |
| **Insecure Direct Object Reference (IDOR)** | Field technician accesses or records visits for repair jobs assigned to other technicians. | `assertCanAccessJob(user, jobId)` executes server-side before any read or write. Technicians querying unassigned jobs receive `403 Forbidden`. | **VERIFIED** |
| **Privilege Escalation** | Technician supplies `role: "OWNER"` in payload or manipulates client-side token to access technician management or reassign staff. | Roles are verified server-side on every request by extracting the authenticated user session from signed JWT cookies and cross-checking the database. Client payloads cannot override session claims. | **VERIFIED** |
| **SQL Injection** | Malicious characters injected into customer searches or job filters. | Prisma ORM uses parameterized queries exclusively. Raw string concatenation is prohibited. | **VERIFIED** |
| **State Tampering** | Client attempts invalid job transitions (e.g., jumping from `PENDING` directly to `COMPLETED`). | Strict server-side state machine (`validateTransition`) rejects unauthorized jumps with `400 Bad Request`. | **VERIFIED** |
| **Session Hijacking & XSS** | Theft of authentication credentials via client-side script execution. | Auth tokens are stored in `httpOnly`, `sameSite: "lax"`, `secure` (in production) cookies. Password hashes utilize `bcryptjs` with salt rounds. | **VERIFIED** |
| **Data Deletion / Historical Record Loss** | Accidental cascade deletion destroying historical repair and audit records. | Foreign keys on `Customer` and `RepairJob` utilize `onDelete: Restrict`. Deleting records with active dependencies is blocked by PostgreSQL constraints. | **VERIFIED** |
| **Secret Exposure** | Leaking database connection strings or JWT signing keys in source code or client bundles. | All secrets are loaded through `process.env`. `.env` is ignored by Git, and `.env.example` provides sanitized placeholders. | **VERIFIED** |

---

## 2. Server-Authoritative Architecture

In RepairFlow, the frontend is treated as strictly untrusted:

1. **User Identity & Role:**
   - Client requests cannot specify or manipulate `technicianId` or `role`.
   - The server resolves identity directly from the cryptographically verified JWT payload.
2. **Access Control Checks:**
   ```typescript
   // src/lib/auth.ts
   export async function assertCanAccessJob(user: SessionUser, jobId: string) {
     if (user.role === 'OWNER' || user.role === 'STAFF') {
       return; // Staff can access all jobs
     }
     const job = await prisma.repairJob.findUnique({
       where: { id: jobId },
       select: { technicianId: true },
     });
     if (!job || job.technicianId !== user.id) {
       throw new AppError('FORBIDDEN', 'You are not authorized to access this repair job', 403);
     }
   }
   ```
3. **Visit Author Attribution:**
   - When a technician posts a visit record to `/api/jobs/:id/visits`, the `technicianId` assigned to the visit is **always** `user.id` from the verified session, completely preventing spoofed visit authoring.

---

## 3. Input Validation & Defense-in-Depth

All incoming requests are parsed through strict Zod schemas (`src/lib/validation.ts`):
- String trimming, length limits, and format enforcement.
- Phone numbers validated against standard international/national telephone patterns.
- Enums strictly checked (`Role`, `JobStatus`, `ApplianceType`).
- Unrecognized or extraneous fields are stripped or rejected.

---

## 4. Automated Security Verification

The test suite runs dedicated security tests (`tests/security/authorization.test.ts` and `scripts/run-e2e.mjs`):
- `IDOR Protection`: Unassigned technician attempting to access `/api/jobs/:id` receives `403 Forbidden`.
- `Role Escalation`: Technician attempting to reassign a technician or access `/api/technicians` receives `403 Forbidden`.
- `Unauthenticated Access`: Requests without valid session cookies receive `401 Unauthorized`.
- `Invalid State Jumps`: Direct transition attempts from `COMPLETED` or unauthorized jump states receive `400 Bad Request`.
