# Student Monitoring System — Architecture Reference

> **Stack:** MongoDB Atlas · Express 5 · React 18 (Vite) · Node.js — all TypeScript  
> **Auth:** JWT (access + refresh) · RBAC with 4 roles  
> **Styling:** Plain CSS — no UI libraries

---

## 1. Project Overview

A production-grade academic platform where:

- **Admin** manages the whole institution (users, classes, reports)
- **Teacher** marks attendance, enters grades for their assigned classes
- **Student** views their own academic record
- **Parent** monitors their child's attendance and grades

---

## 2. Full Folder Structure

```
StudentMonitoringSystem/
├── server/                               # Express + Node.js REST API
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.ts                    # MongoDB Atlas connection (mongoose)
│   │   │   └── env.ts                   # Zod-validated environment config
│   │   ├── controllers/
│   │   │   ├── auth.controller.ts       # register / login / refresh / logout
│   │   │   ├── user.controller.ts       # CRUD for user accounts
│   │   │   ├── student.controller.ts
│   │   │   ├── attendance.controller.ts
│   │   │   ├── grade.controller.ts
│   │   │   ├── announcement.controller.ts
│   │   │   └── report.controller.ts
│   │   ├── middleware/
│   │   │   ├── auth.middleware.ts       # Verifies JWT, attaches req.user
│   │   │   ├── rbac.middleware.ts       # Role guard factory
│   │   │   ├── validate.middleware.ts   # Zod request body / query validation
│   │   │   └── error.middleware.ts      # Global error handler (4-arg)
│   │   ├── models/
│   │   │   ├── User.model.ts            # Base identity (all roles)
│   │   │   ├── Student.model.ts         # Student profile + class link
│   │   │   ├── Teacher.model.ts         # Teacher profile + subjects
│   │   │   ├── Parent.model.ts          # Parent → children mapping
│   │   │   ├── Class.model.ts           # Class with students + subjects
│   │   │   ├── Attendance.model.ts      # Daily attendance records
│   │   │   ├── Grade.model.ts           # Assessments / scores
│   │   │   ├── Announcement.model.ts    # Role/class-targeted notices
│   │   │   └── RefreshToken.model.ts    # Hashed tokens with TTL index
│   │   ├── routes/
│   │   │   ├── auth.routes.ts
│   │   │   ├── user.routes.ts
│   │   │   ├── student.routes.ts
│   │   │   ├── attendance.routes.ts
│   │   │   ├── grade.routes.ts
│   │   │   ├── announcement.routes.ts
│   │   │   └── report.routes.ts
│   │   ├── schemas/
│   │   │   ├── auth.schema.ts           # Zod schemas for auth endpoints
│   │   │   └── student.schema.ts        # Zod schemas for student CRUD
│   │   ├── types/
│   │   │   ├── index.ts                 # Shared enums and interfaces
│   │   │   └── express.d.ts             # Augments Express Request with req.user
│   │   ├── utils/
│   │   │   ├── jwt.utils.ts             # Token generate / verify helpers
│   │   │   ├── password.utils.ts        # bcrypt hash / compare
│   │   │   └── response.utils.ts        # Standardised API response shape
│   │   ├── app.ts                       # Express factory (no listen call)
│   │   └── server.ts                    # DB connect → server.listen entry point
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
│
├── client/                               # React 18 + Vite SPA
│   ├── src/
│   │   ├── api/
│   │   │   ├── axios.ts                 # Axios instance + token interceptors
│   │   │   ├── auth.api.ts
│   │   │   ├── student.api.ts
│   │   │   ├── attendance.api.ts
│   │   │   ├── grade.api.ts
│   │   │   └── announcement.api.ts
│   │   ├── components/
│   │   │   ├── common/
│   │   │   │   ├── Navbar.tsx
│   │   │   │   ├── Sidebar.tsx
│   │   │   │   ├── ProtectedRoute.tsx   # Redirects unauthenticated users
│   │   │   │   ├── RoleGuard.tsx        # Hides UI for unauthorised roles
│   │   │   │   ├── LoadingSpinner.tsx
│   │   │   │   ├── ErrorBoundary.tsx
│   │   │   │   └── DataTable.tsx
│   │   │   ├── charts/
│   │   │   │   ├── AttendanceChart.tsx  # Recharts bar/line
│   │   │   │   └── GradeChart.tsx
│   │   │   └── forms/
│   │   │       ├── LoginForm.tsx
│   │   │       ├── StudentForm.tsx
│   │   │       └── AttendanceForm.tsx
│   │   ├── context/
│   │   │   ├── AuthContext.tsx          # Global auth state + token refresh
│   │   │   └── NotificationContext.tsx  # Toast / alert state
│   │   ├── hooks/
│   │   │   ├── useAuth.ts              # Consumes AuthContext
│   │   │   ├── useFetch.ts             # Generic data-fetching hook
│   │   │   └── useRBAC.ts              # hasPermission() helper
│   │   ├── pages/
│   │   │   ├── auth/
│   │   │   │   ├── LoginPage.tsx
│   │   │   │   └── RegisterPage.tsx
│   │   │   ├── admin/
│   │   │   │   ├── AdminDashboard.tsx
│   │   │   │   ├── ManageUsers.tsx
│   │   │   │   ├── ManageClasses.tsx
│   │   │   │   └── Reports.tsx
│   │   │   ├── teacher/
│   │   │   │   ├── TeacherDashboard.tsx
│   │   │   │   ├── AttendanceTracker.tsx
│   │   │   │   └── GradeEntry.tsx
│   │   │   ├── student/
│   │   │   │   ├── StudentDashboard.tsx
│   │   │   │   ├── MyGrades.tsx
│   │   │   │   └── MyAttendance.tsx
│   │   │   └── parent/
│   │   │       ├── ParentDashboard.tsx
│   │   │       └── ChildProgress.tsx
│   │   ├── routes/
│   │   │   └── AppRouter.tsx           # All <Route> definitions + lazy loading
│   │   ├── styles/
│   │   │   ├── globals.css
│   │   │   ├── auth.css
│   │   │   ├── dashboard.css
│   │   │   └── components.css
│   │   ├── types/
│   │   │   └── index.ts
│   │   ├── utils/
│   │   │   ├── date.utils.ts
│   │   │   └── format.utils.ts
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
│
├── .gitignore
└── README.md
```

---

## 3. MongoDB Schema Design

### Design Choice: Hybrid normalisation

Base identity lives in **users**. Each role extends it via a separate profile
collection (`students`, `teachers`, `parents`). This avoids a single fat
collection with four different shapes and keeps queries and indexes clean.

### Collections

#### `users`
| Field | Type | Notes |
|-------|------|-------|
| `_id` | ObjectId | auto |
| `email` | string | unique |
| `passwordHash` | string | bcrypt, never returned |
| `role` | enum | `admin \| teacher \| student \| parent` |
| `firstName` | string | |
| `lastName` | string | |
| `phone` | string? | |
| `isActive` | boolean | default `true` — soft delete flag |
| `createdAt` | Date | Mongoose timestamps |
| `updatedAt` | Date | |

**Indexes:** `{ email: 1 }` unique · `{ role: 1 }` · `{ isActive: 1 }`

#### `students`
| Field | Type | Notes |
|-------|------|-------|
| `_id` | ObjectId | |
| `userId` | ref: users | 1-to-1 |
| `studentId` | string | e.g. `STU-2024-001`, unique |
| `classId` | ref: classes | current class |
| `parentIds` | ref: users[] | linked parents |
| `dateOfBirth` | Date | |
| `enrollmentDate` | Date | |
| `academicYear` | string | `2024-2025` |
| `section` | string | A / B / C |
| `isActive` | boolean | soft delete |

**Indexes:** `{ userId: 1 }` unique · `{ studentId: 1 }` unique · `{ classId: 1 }` · `{ parentIds: 1 }`

#### `teachers`
| Field | Type | Notes |
|-------|------|-------|
| `userId` | ref: users | 1-to-1, unique |
| `employeeId` | string | unique |
| `subjects` | string[] | taught subjects |
| `classIds` | ref: classes[] | assigned classes |
| `qualification` | string | |

#### `parents`
| Field | Type | Notes |
|-------|------|-------|
| `userId` | ref: users | 1-to-1, unique |
| `studentIds` | ref: students[] | children |

#### `classes`
| Field | Type | Notes |
|-------|------|-------|
| `name` | string | `Class 10A` |
| `grade` | number | 1–12 |
| `section` | string | A / B |
| `academicYear` | string | |
| `classTeacherId` | ref: teachers | |
| `subjects` | `{ name, teacherId }[]` | embedded, avoids extra join |
| `studentIds` | ref: students[] | |
| `isActive` | boolean | |

**Indexes:** `{ name: 1, academicYear: 1 }` unique · `{ classTeacherId: 1 }`

**Denormalisation note:** Subject–teacher pairs are embedded in the class
document. The list is small and rarely changes, so the read cost of a join
outweighs the write overhead of an update.

#### `attendance`
| Field | Type | Notes |
|-------|------|-------|
| `studentId` | ref: students | |
| `classId` | ref: classes | |
| `date` | Date | date-only (no time) |
| `status` | enum | `present \| absent \| late \| excused` |
| `subject` | string? | subject-level attendance |
| `markedBy` | ref: users | teacher |
| `notes` | string? | |

**Indexes:** `{ studentId: 1, date: -1 }` compound · `{ classId: 1, date: -1 }` · `{ date: -1 }`

#### `grades`
| Field | Type | Notes |
|-------|------|-------|
| `studentId` | ref: students | |
| `classId` | ref: classes | |
| `subject` | string | |
| `assessmentType` | enum | `quiz \| assignment \| midterm \| final \| project` |
| `title` | string | |
| `score` | number | |
| `maxScore` | number | |
| `percentage` | number | **stored** — avoids compute at query time |
| `academicYear` | string | |
| `term` | enum | `term1 \| term2 \| term3` |
| `gradedBy` | ref: users | |
| `gradedAt` | Date | |

**Indexes:** `{ studentId: 1, term: 1, subject: 1 }` compound · `{ classId: 1, subject: 1 }`

**Denormalisation note:** `percentage` is computed (`score / maxScore * 100`) on
write and stored. Sorting 10,000 grade records by percentage without this field
would require a full collection scan.

#### `announcements`
| Field | Type | Notes |
|-------|------|-------|
| `title` | string | |
| `content` | string | |
| `author` | ref: users | |
| `targetRoles` | enum[] | roles that can see it |
| `targetClassIds` | ref: classes[]? | optional class filter |
| `isActive` | boolean | |
| `publishedAt` | Date | |
| `expiresAt` | Date? | |

**Indexes:** `{ targetRoles: 1, isActive: 1 }` · `{ publishedAt: -1 }`

#### `refreshtokens`
| Field | Type | Notes |
|-------|------|-------|
| `userId` | ref: users | |
| `tokenHash` | string | bcrypt-hashed token value |
| `expiresAt` | Date | **TTL index** — auto-expire |
| `userAgent` | string | device fingerprint |
| `ipAddress` | string | |

**Indexes:** `{ tokenHash: 1 }` unique · `{ userId: 1 }` · `{ expiresAt: 1 }` TTL

---

## 4. REST API Route Table

| Method | Endpoint | Role Guard | Description |
|--------|----------|------------|-------------|
| POST | `/api/auth/register` | Public | Create account |
| POST | `/api/auth/login` | Public | Returns access + refresh token |
| POST | `/api/auth/refresh` | Public | Rotate refresh token |
| POST | `/api/auth/logout` | Auth | Invalidate refresh token |
| GET | `/api/auth/me` | Auth | Current user profile |
| GET | `/api/users` | Admin | List all users (paginated) |
| GET | `/api/users/:id` | Admin \| Self | Get single user |
| PUT | `/api/users/:id` | Admin \| Self | Update user |
| DELETE | `/api/users/:id` | Admin | Soft-delete user |
| PATCH | `/api/users/:id/status` | Admin | Activate / deactivate |
| GET | `/api/students` | Admin, Teacher | List students (filter by class) |
| POST | `/api/students` | Admin | Enrol new student |
| GET | `/api/students/:id` | Admin, Teacher, Self, Parent | Student detail |
| PUT | `/api/students/:id` | Admin | Update student record |
| DELETE | `/api/students/:id` | Admin | Soft-delete student |
| GET | `/api/teachers` | Admin | List teachers |
| POST | `/api/teachers` | Admin | Add teacher |
| GET | `/api/teachers/:id` | Admin, Self | Teacher detail |
| PUT | `/api/teachers/:id` | Admin, Self | Update teacher |
| GET | `/api/classes` | Admin, Teacher | List classes |
| POST | `/api/classes` | Admin | Create class |
| GET | `/api/classes/:id` | Admin, Teacher, Student | Class detail |
| PUT | `/api/classes/:id` | Admin | Update class |
| DELETE | `/api/classes/:id` | Admin | Archive class |
| POST | `/api/classes/:id/students` | Admin | Assign student to class |
| DELETE | `/api/classes/:id/students/:sid` | Admin | Remove student |
| GET | `/api/attendance` | Admin, Teacher | List records (query filters) |
| POST | `/api/attendance` | Teacher | Mark single record |
| POST | `/api/attendance/bulk` | Teacher | Bulk-mark whole class |
| PUT | `/api/attendance/:id` | Teacher | Correct a record |
| GET | `/api/attendance/student/:sid` | Admin, Teacher, Student, Parent | Student history |
| GET | `/api/grades` | Admin, Teacher | List grades (filter by class/subject) |
| POST | `/api/grades` | Teacher | Add grade |
| PUT | `/api/grades/:id` | Teacher | Update grade |
| DELETE | `/api/grades/:id` | Admin, Teacher | Delete grade |
| GET | `/api/grades/student/:sid` | Admin, Teacher, Student, Parent | Student report card |
| GET | `/api/announcements` | Auth (role-filtered) | List active announcements |
| POST | `/api/announcements` | Admin, Teacher | Publish announcement |
| PUT | `/api/announcements/:id` | Admin, Author | Edit announcement |
| DELETE | `/api/announcements/:id` | Admin, Author | Archive announcement |
| GET | `/api/reports/attendance` | Admin | Institution-wide summary |
| GET | `/api/reports/academic` | Admin | Grade distribution report |
| GET | `/api/reports/class/:id` | Admin, Teacher | Per-class report |

---

## 5. Auth Flow

```
REGISTER
  Client ──POST /auth/register──▶ Server
                                   │  hash password (bcrypt, 12 rounds)
                                   │  create User document
                                   └──▶ 201 Created

LOGIN
  Client ──POST /auth/login──▶ Server
                                │  verify password
                                │  generate accessToken  (15 min, JWT, in-memory)
                                │  generate refreshToken (7 days, JWT)
                                │  hash refreshToken → store in refreshtokens
                                └──▶ { accessToken, refreshToken }

AUTHENTICATED REQUEST
  Client ──GET /api/... + Authorization: Bearer <accessToken>──▶ Server
                                │  auth.middleware: verify JWT
                                │  attach req.user = { userId, role, email }
                                │  rbac.middleware: check role
                                └──▶ 200 + data

ACCESS TOKEN EXPIRY
  Client ──POST /auth/refresh + { refreshToken }──▶ Server
                                │  verify refresh JWT signature
                                │  look up hash in refreshtokens
                                │  if found + not expired:
                                │    delete old token (rotation)
                                │    issue new accessToken + refreshToken
                                └──▶ { accessToken, refreshToken }

LOGOUT
  Client ──POST /auth/logout + { refreshToken }──▶ Server
                                │  delete matching token from DB
                                └──▶ 200 OK

TOKEN STORAGE STRATEGY
  accessToken  → memory (React state / AuthContext)  — no XSS risk
  refreshToken → httpOnly cookie OR localStorage    — your choice per threat model
```

---

## 6. RBAC Matrix

| Resource / Action | Admin | Teacher | Student | Parent |
|-------------------|:-----:|:-------:|:-------:|:------:|
| List all users | ✅ | ❌ | ❌ | ❌ |
| View / edit own profile | ✅ | ✅ | ✅ | ✅ |
| Delete any user | ✅ | ❌ | ❌ | ❌ |
| List all students | ✅ | ✅ (own class) | ❌ | ❌ |
| View student detail | ✅ | ✅ (own class) | ✅ (self) | ✅ (child) |
| Enrol / edit student | ✅ | ❌ | ❌ | ❌ |
| Create / manage classes | ✅ | ❌ | ❌ | ❌ |
| View class detail | ✅ | ✅ (assigned) | ✅ (enrolled) | ❌ |
| Mark attendance | ✅ | ✅ | ❌ | ❌ |
| View attendance | ✅ | ✅ | ✅ (self) | ✅ (child) |
| Enter grades | ✅ | ✅ | ❌ | ❌ |
| View grades | ✅ | ✅ | ✅ (self) | ✅ (child) |
| Publish announcements | ✅ | ✅ | ❌ | ❌ |
| View announcements | ✅ | ✅ | ✅ | ✅ |
| View system reports | ✅ | ✅ (own class) | ❌ | ❌ |

**Implementation:** A `requireRole(...roles)` middleware factory checks `req.user.role`
against the allowed list. Resource-ownership checks (e.g. "is this the student's
parent?") happen inside the controller after the initial role check passes.

---

## 7. React Component Tree

```
App
└── AuthContext.Provider
    └── NotificationContext.Provider
        └── <BrowserRouter>
            └── AppRouter
                ├── PublicRoute (redirect to dashboard if already logged in)
                │   ├── /login     → LoginPage
                │   │               └── LoginForm
                │   └── /register  → RegisterPage
                │                   └── RegisterForm
                └── ProtectedRoute (redirect to /login if not authenticated)
                    └── Layout
                        ├── Navbar
                        │   └── UserMenu (avatar, logout)
                        └── Sidebar
                            └── NavLinks (filtered by role)
                        └── <Outlet>
                            │
                            ├── ADMIN ROUTES
                            │   ├── /admin            → AdminDashboard
                            │   │   ├── StatsCards
                            │   │   ├── AttendanceChart
                            │   │   └── RecentActivity
                            │   ├── /admin/users      → ManageUsers
                            │   │   ├── DataTable
                            │   │   └── UserForm (modal)
                            │   ├── /admin/classes    → ManageClasses
                            │   │   ├── DataTable
                            │   │   └── ClassForm (modal)
                            │   └── /admin/reports    → Reports
                            │       ├── AttendanceReport
                            │       └── AcademicReport
                            │
                            ├── TEACHER ROUTES
                            │   ├── /teacher          → TeacherDashboard
                            │   │   └── ClassSummaryCards
                            │   ├── /teacher/attendance → AttendanceTracker
                            │   │   ├── ClassSelector
                            │   │   ├── StudentList
                            │   │   └── AttendanceForm
                            │   └── /teacher/grades   → GradeEntry
                            │       ├── ClassSelector
                            │       └── GradeForm
                            │
                            ├── STUDENT ROUTES
                            │   ├── /student          → StudentDashboard
                            │   │   ├── AttendanceSummaryCard
                            │   │   └── GradeSummaryCard
                            │   ├── /student/grades   → MyGrades
                            │   │   └── GradeChart (Recharts)
                            │   └── /student/attendance → MyAttendance
                            │       └── AttendanceChart (Recharts)
                            │
                            └── PARENT ROUTES
                                ├── /parent           → ParentDashboard
                                │   └── ChildSelector
                                └── /parent/child/:id → ChildProgress
                                    ├── AttendanceChart
                                    └── GradeChart
```

---

## 8. State Management Plan

No Redux. The app's state is naturally scoped — React Context for truly global
state, local `useState` for everything else.

### AuthContext (global — `src/context/AuthContext.tsx`)

```typescript
interface AuthContextValue {
  user: User | null           // decoded JWT payload
  accessToken: string | null  // in-memory, never persisted
  isLoading: boolean          // initial auth check
  login: (email, password) => Promise<void>
  logout: () => Promise<void>
  refreshAccessToken: () => Promise<string | null>
}
```

Stored in Context because nearly every component needs to know who is logged in
and the Axios interceptor needs the token for every API call.

### NotificationContext (global — `src/context/NotificationContext.tsx`)

Simple toast queue. Components call `notify('Saved', 'success')` without prop-drilling.

### Local state (stays in component)

| State | Lives in | Why |
|-------|----------|-----|
| Form field values | Form component | No other component needs it |
| Pagination (page, limit) | DataTable | Purely UI concern |
| Active filters | List page | Triggers a local API call |
| Modal open/close | Parent container | One level of UI state |
| API loading / error | `useFetch` hook | Encapsulated per request |
| Selected class (teacher) | AttendanceTracker | Local workflow state |

### `useFetch` hook

```typescript
function useFetch<T>(fetcher: () => Promise<T>, deps: unknown[]) {
  // returns { data, isLoading, error, refetch }
}
```

Keeps API data local to the component that needs it, avoiding a global store.

---

## 9. Key Design Decisions

### Decision 1 — JWT dual-token strategy (access + refresh)

**What:** Short-lived access token (15 min) stored in memory + long-lived refresh
token (7 days) stored server-side (hashed with bcrypt).

**Why not a single long-lived token?** A stolen long-lived JWT is valid until
expiry with no way to revoke it. With the dual strategy:
- Access token compromise window is 15 min max
- Refresh token is stored hashed — the plaintext is never persisted anywhere
- We can revoke a session instantly by deleting the refresh token from the DB
- Token rotation (new refresh token on every refresh call) detects replay attacks

**Trade-off:** Every refresh requires a DB round-trip. Acceptable since it
happens once per 15 minutes, not on every request.

---

### Decision 2 — Separate profile collections instead of a discriminator pattern

**What:** One `users` collection for identity, plus `students`, `teachers`,
`parents` collections for profile data.

**Why not embed everything in `users`?** A single collection with optional fields
(`studentId`, `classId`, `employeeId`, etc.) creates a sparse schema. Queries
like "find all students in class X" would need a compound filter
`{ role: 'student', classId: X }` on fields that 75% of documents don't have,
killing index efficiency.

**Why not Mongoose discriminators?** Discriminators share the same collection,
which solves the OOP problem but not the query performance problem. Separate
collections allow targeted indexes and TTL strategies per entity type.

**Trade-off:** A login check requires two DB reads (user + profile). Mitigated
by keeping frequently needed profile fields (name, role) on the user document
itself, so most requests only need one read.

---

### Decision 3 — Soft deletes with `isActive` flag everywhere

**What:** No hard deletes. Every `DELETE` endpoint sets `isActive: false`.
A Mongoose pre-find hook auto-applies `{ isActive: true }` to all queries.

**Why?**
1. **Referential integrity:** Attendance and grade documents reference student
   IDs. Hard-deleting a student would orphan those records, breaking historical
   reports.
2. **Audit trail:** Schools are regulated. You need to know a student existed and
   what their record was, even after they leave.
3. **Recoverability:** Accidental deletes are recoverable — a critical feature
   for non-technical admins.

**Trade-off:** Collections grow over time. Mitigated by MongoDB TTL indexes for
time-bounded data (refresh tokens) and periodic archival jobs for stale records.

---

### Bonus — Computed `percentage` field on grades

**What:** When a grade is saved, `percentage = (score / maxScore) * 100` is
calculated and stored alongside the raw score.

**Why?** Sorting or filtering grades by percentage across 10,000+ records would
require `$expr` or an aggregation pipeline every time. Storing it as a plain
field makes it indexable and sortable at no extra query cost.

**Trade-off:** A tiny denormalisation. If `maxScore` is ever corrected, the
`percentage` must be recalculated. A Mongoose pre-save hook handles this
automatically, so the data stays consistent.
