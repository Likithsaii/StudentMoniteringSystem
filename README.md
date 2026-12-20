# Student Monitoring System

A full-stack web application that lets a school track **attendance, grades and early-warning alerts** for its students. Four roles see four different views of the same data:

| Role | What they can do |
|------|------------------|
| **Admin** | Approve or reject sign-up requests, enrol students (creates their login), manage courses, see school-wide dashboards and reports, raise alerts |
| **Teacher** | Take attendance, enter and correct grades, add courses to their classes, see trends, raise alerts and run the at-risk check, export reports, print report cards |
| **Student** | See their own attendance, grades per subject and alerts, and print their report card |
| **Parent** | See the same for each of their children, mark alerts as read, and print report cards |

Everything is TypeScript end to end: an Express 5 REST API on MongoDB Atlas, and a React 18 single-page app styled with plain CSS (no UI library).

For a full walkthrough of how it works and why it was built this way, see **[INTERVIEW_GUIDE.md](./INTERVIEW_GUIDE.md)**. For how to demo it in an interview (script, flows, what to highlight), see **[PRESENTATION_GUIDE.md](./PRESENTATION_GUIDE.md)**.

---

## Tech stack

Versions are the ones installed in this repository.

| Layer | Technology | Version | Used for |
|-------|-----------|---------|----------|
| Runtime | Node.js | 24.18.0 (18+ works) | Server runtime and tooling |
| API | Express | 5.3.0 | HTTP server, routing, middleware |
| Database | MongoDB Atlas + Mongoose | Mongoose 9.13.4 | Data storage, schemas, indexes, aggregations |
| Validation | Zod | 4.6.7 | Request body/query validation, env validation |
| Auth | jsonwebtoken / bcryptjs | 9.0.3 / 3.0.3 | Access and refresh tokens, password hashing |
| Security | helmet / cors / express-rate-limit / cookie-parser | 9.0.0 / 2.8.6 / 8.7.6 / 1.4.7 | Security headers, CORS, login rate limiting, refresh cookie |
| Logging / config | morgan / dotenv | 1.12.1 / 18.0.10 | Request logs, `.env` loading |
| Server TS | TypeScript / tsx | 7.0.2 / 4.23.15 | Type checking, running TS directly in dev |
| UI | React / React DOM | 18.3.1 | Components and rendering |
| Routing | React Router | 7.18.7 | Client-side routes and role guards |
| HTTP client | Axios | 1.22.0 | API calls, token refresh interceptor |
| Charts | Recharts | 3.11.3 | Dashboard charts |
| Build | Vite / @vitejs/plugin-react | 5.4.21 / 4.7.0 | Dev server and production build |
| Client TS | TypeScript | 5.6.3 | Type checking |
| Styling | Plain CSS | — | Design tokens in CSS variables, no UI framework |

---

## Setup

### 1. Prerequisites

- **Node.js 18 or newer** (`node -v`)
- A **MongoDB Atlas** cluster (the free M0 tier is enough)

### 2. Clone and install

```bash
git clone <your-repo-url> StudentMonitoringSystem
cd StudentMonitoringSystem

cd server && npm install
cd ../client && npm install
cd ..
```

### 3. Configure the server (`server/.env`)

```bash
cp server/.env.example server/.env
```

Then edit `server/.env`:

| Variable | What to put |
|----------|-------------|
| `MONGODB_URI` | Your Atlas connection string, e.g. `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/student_monitoring?retryWrites=true&w=majority`. Replace the `<db_password>` placeholder Atlas gives you with the real password, URL-encoding any special characters (`@` becomes `%40`). Include a database name (`/student_monitoring`), otherwise Atlas uses `test`. |
| `JWT_SECRET` | A random string of at least 32 characters |
| `JWT_REFRESH_SECRET` | A **different** random string of at least 32 characters |
| `JWT_EXPIRES_IN` | Access token lifetime, default `15m` |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token lifetime, default `7d` |
| `CLIENT_URL` | The URL of the React app, default `http://localhost:5173`. Must match exactly or CORS and the refresh cookie will fail. |
| `PORT` | API port, default `5000` |
| `NODE_ENV` | `development`, `test` or `production` |

Generate secrets with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

In **Atlas → Network Access**, allow your current IP address, or the connection will time out even with the right password.

The server validates all of this on start-up and exits with a clear message if anything is missing, malformed or still a placeholder.

### 4. Configure the client (optional)

```bash
cp client/.env.example client/.env.local
```

`VITE_API_URL` defaults to `http://localhost:5000/api/v1`, so you only need this file if the API runs elsewhere.

### 5. Seed demo data

```bash
cd server
npm run seed
```

This creates 10 users, 5 students, 3 courses, 3 teacher class assignments, 240 attendance records (the last 30 school days), 16 grades and 10 alerts, and prints every login and ID.

- It only seeds an **empty** database. If users already exist it changes nothing and tells you so.
- `npm run seed -- --reset` **deletes all** users, students, courses, attendance, grades and alerts first.
- It refuses to run when `NODE_ENV=production`.

### 6. Run

In two terminals:

```bash
cd server && npm run dev     # API on http://localhost:5000  (health check: /health)
cd client && npm run dev     # App on http://localhost:5173
```

Or from the repository root: `npm run dev:server` and `npm run dev:client`.

Open <http://localhost:5173> and sign in with one of the accounts below.

### Signing up and approval

1. On the login page, choose **Create an account**, pick a role (Student, Teacher or Parent) and fill in the form. Students also give their class, section and date of birth.
2. The account is created as **pending**. Signing in shows "Your account is waiting for administrator approval".
3. An admin opens **Approvals** in the sidebar (the dashboard also shows a "Pending approvals" count) and approves or rejects the request.
   - **Student:** the admin checks the class details and assigns a roll number; this creates the student profile.
   - **Parent:** the admin can link the parent to their children.
   - **Teacher:** the admin can tick the classes the teacher is assigned to (or do it later on the Classes page).
4. Once approved, the person signs in normally. A rejected person sees a rejection message and may apply again with the same email.

Admin accounts cannot be requested through sign-up.

### Everyday corrections

- **Grades:** on Grades, choose "View submitted"; each grade has Edit (the letter is recalculated) and Delete.
- **Students (admin):** on a student's page, Edit changes name, roll number, class, section, date of birth, address and parent (or removes the parent link). Deactivate hides them and blocks their login; Reactivate undoes it. On Students, "Show deactivated only" lists them.
- **Courses (admin):** on Classes, each course has Edit (rename, change code, move class, reassign the teacher) and Delete (refused while it has attendance or grades).
- **Alerts (staff):** the Alerts page lists alerts for your students. "Run at-risk check" flags anyone below 75% attendance or a 40% average, and "New alert" raises one by hand, for example about behaviour. Also available on a student's Alerts tab.
- **Passwords:** Account, then Change password. "Forgot password?" on the login page emails a reset link. Without SMTP settings, the link is printed in the server console (development only).
- **Report card:** "Report card" on a student's page (parents: also on the dashboard; students: in the sidebar). Use **Print / Save as PDF**, and pick a date range to report on one term.

### Classes, teachers and courses

A **class** is a class plus section, for example 10-B. Open **Classes** in the sidebar (admin and teacher).

- **Students are enrolled automatically.** A student is in every course of their class and section, so a new student is enrolled as soon as they are approved or enrolled, and a new course includes the whole class straight away.
- **Admins assign teachers to classes** ("Assign teacher" on a class card, or in the header for a brand-new class). An assigned teacher sees that class's students and can add courses to it. Admins can also assign classes while approving a teacher's sign-up.
- **Adding courses:** an admin can add a course to any class and chooses its teacher. A teacher can add courses only to classes they are assigned to, and they teach those courses themselves.
- Removing a teacher from a class stops them adding courses there; courses they already teach stay theirs.

### Production build

```bash
cd server && npm run build && npm start   # compiles to server/dist
cd client && npm run build                # static files in client/dist
```

---

## Look and feel

One codebase, three looks. After login the app sets `data-experience` on `<html>` from the user's role, and role-specific CSS overrides the design tokens.

| Role | Look |
|---|---|
| Admin, teacher | Classic and compact: grouped sidebar, dense zebra tables, small radii |
| Student | Playful: Nunito font (self-hosted via `@fontsource`), colourful tiles, progress rings, badges worked out on the client, emoji nav, bottom tab bar on phones |
| Parent | Very simple: large text with an A+ size button, three-link nav, plain-language summaries, status as word + symbol + colour, tables shown as cards |

Every role has a light/dark toggle (saved in `localStorage`, defaults to the OS setting). The printable report card stays black and white.

Feedback: success and error messages appear as toasts. Deleting a grade or deactivating a student offers **Undo**. Empty lists say what to do next, and each role sees a one-time tip on its dashboard. Wide staff tables hide secondary columns below 900px.

## Running the tests

```bash
cd server && npm test   # 30 API tests (Vitest + Supertest)
cd client && npm test   # 40 UI tests (Vitest + Testing Library + axe-core)
```

- **Server:** The tests use your Atlas cluster but never the real database. Each test file creates a throwaway database named `student_monitoring_vitest_<id>`, refuses to run against any other name, and drops it afterwards. They need `server/.env`. Covered: sign-in, sign-up and approval, password change ending old sessions, role guards, data scope (parent, student, teacher), grades, dashboards.
- **Client:** The tests run in jsdom with the API mocked. Covered: the three role looks, text size and theme toggles, toasts and Undo, welcome hints, empty states, student badges, the parent summary, and an axe accessibility scan of every layout. jsdom has no layout, so colour contrast is not tested.

## Seeded test accounts

Every account uses the password **`Demo@1234`**.

| Role | Name | Email | Notes |
|------|------|-------|-------|
| Admin | Asha Menon | `admin@school.demo` | Sees everything |
| Teacher | Vikram Iyer | `vikram.iyer@school.demo` | Teaches Mathematics (10-A) and English (9-B) |
| Teacher | Neha Kapoor | `neha.kapoor@school.demo` | Teaches Science (10-A) |
| Parent | Rajesh Sharma | `rajesh.sharma@parent.demo` | Parent of Aarav and Diya |
| Parent | Sunita Verma | `sunita.verma@parent.demo` | Parent of Kabir, Ananya and Rohan |
| Student | Aarav Sharma | `aarav.sharma@student.demo` | 10-A, strong student |
| Student | Diya Sharma | `diya.sharma@student.demo` | 10-A, **low attendance** (about 60%) |
| Student | Kabir Verma | `kabir.verma@student.demo` | 10-A, average |
| Student | Ananya Verma | `ananya.verma@student.demo` | 9-B, **low grades** (about 28%) |
| Student | Rohan Verma | `rohan.verma@student.demo` | 9-B, average |

The random data is generated from a fixed seed, so every run produces the same numbers. Diya and Ananya trigger the dashboard warnings and the "at risk" flag in reports.

---

## API

Base URL: `http://localhost:5000/api/v1`. Authenticated routes need `Authorization: Bearer <accessToken>`. Responses use one envelope: `{ success: true, data, pagination? }` or `{ success: false, error, code }`.

| Method | Path | Auth | Roles | Description |
|--------|------|------|-------|-------------|
| GET | `/health` (no `/api/v1` prefix) | No | Public | Liveness check |
| POST | `/auth/register` | No | Public | Request an account as student, teacher or parent (students also send class, section, date of birth). Creates a **pending** account: no token, cannot sign in until approved |
| POST | `/auth/login` | No | Public | Returns access token and sets refresh cookie |
| POST | `/auth/refresh` | Refresh cookie | Any | New access token from the httpOnly refresh cookie |
| POST | `/auth/logout` | No | Public | Clears the refresh cookie |
| GET | `/auth/me` | Yes | Any | Current user |
| POST | `/auth/change-password` | Yes | Any | `{ currentPassword, newPassword }`. Signs out other sessions; this one gets a new token and cookie |
| POST | `/auth/forgot-password` | No | Public | `{ email }`. Always answers the same; emails a one-time link valid 30 minutes (printed to the console in development without SMTP) |
| POST | `/auth/reset-password` | No | Public | `{ token, password }`. Single use; ends every existing session |
| GET | `/dashboard` | Yes | Any | Role-specific dashboard data (`?studentId=` lets a parent pick a child) |
| GET | `/students` | Yes | Admin, Teacher | List with pagination, `search`, `class`, `section` |
| GET | `/students/filters` | Yes | Admin, Teacher | Class and section values for filter dropdowns |
| GET | `/students/me` | Yes | Student | The logged-in student's profile |
| GET | `/students/me/report-card` | Yes | Student | The signed-in student's report card (`from`, `to` optional) |
| GET | `/students/:id/report-card` | Yes | Admin, Teacher, Parent, Student | Report card: per-subject attendance, grades and averages, overall summary, recent alerts. Same scope rules as the student record |
| GET | `/students/:id` | Yes | Admin, Teacher, Parent, Student | One student (teachers: their classes; parents: their children; students: themselves) |
| POST | `/students` | Yes | Admin | Enrol a student: creates the login and the profile |
| PUT | `/students/:id` | Yes | Admin | Update a student |
| DELETE | `/students/:id` | Yes | Admin | Soft delete: deactivates the student and their login |
| GET | `/courses` | Yes | Admin, Teacher | List (teachers see only their own) |
| GET | `/courses/:id` | Yes | Admin, Teacher | One course (teachers: their own) |
| GET | `/courses/:id/students` | Yes | Admin, Teacher | Students enrolled in the course |
| POST | `/courses` | Yes | Admin, Teacher | Add a course to a class. Admin: any class, must pick `teacherId`. Teacher: only classes they are assigned to, and they teach it |
| GET | `/classes` | Yes | Admin, Teacher | Every class (class + section) with student count, courses and assigned teachers. Teachers see only their own classes; `canAddCourse` says where they may add courses |
| POST | `/classes/assignments` | Yes | Admin | Assign a teacher to a class: `{ teacherId, class, section }` |
| DELETE | `/classes/assignments/:id` | Yes | Admin | Remove a teacher from a class (their existing courses are kept) |
| PUT | `/courses/:id` | Yes | Admin | Update a course |
| DELETE | `/courses/:id` | Yes | Admin | Delete, only while no attendance or grades reference it |
| POST | `/attendance` | Yes | Teacher, Admin | Mark a whole register for one course and day (re-sending updates it) |
| GET | `/attendance/student/:studentId` | Yes | Admin, Teacher, Student, Parent | A student's history with `from`/`to`, plus summary |
| GET | `/attendance/course/:courseId?date=` | Yes | Admin, Teacher | What was already recorded for a course on a day |
| GET | `/attendance/course/:courseId/stats` | Yes | Admin, Teacher | Attendance percentage per enrolled student |
| POST | `/grades` | Yes | Teacher, Admin | Enter one grade (letter is computed by the server) |
| PUT | `/grades/:id` | Yes | Teacher, Admin | Correct a grade (`examType`, `marks`, `maxMarks`, `remarks`); the letter is recomputed. Teachers only in their courses |
| DELETE | `/grades/:id` | Yes | Teacher, Admin | Delete a grade. Teachers only in their courses |
| GET | `/grades/student/:studentId` | Yes | Admin, Teacher, Student, Parent | A student's grades plus average |
| GET | `/grades/course/:courseId` | Yes | Admin, Teacher | All grades for a course |
| GET | `/alerts` | Yes | Student, Parent, Admin, Teacher | Alerts for the students the user may see; filter by `isRead`, `type` |
| POST | `/alerts` | Yes | Admin, Teacher | Raise an alert by hand (`studentId`, `type`, `message`), e.g. about behaviour. Teachers only for their students |
| PUT | `/alerts/:id/read` | Yes | Student, Parent | Mark an alert as read (staff cannot: the read flag is what the family sees) |
| POST | `/alerts/generate` | Yes | Admin, Teacher | Flag students below 75% attendance or 40% average grade |
| GET | `/users` | Yes | Admin | Account directory; `?status=pending` is the approvals queue, `?status=rejected` the rejected list (default: approved accounts only) |
| PATCH | `/users/:id/approve` | Yes | Admin | Approve a pending sign-up. Student: body is the profile (`rollNumber`, `class`, `section`, `dateOfBirth`, optional `parentId`, `address`) and the profile is created. Parent: optional `studentIds` to link. Teacher: empty body |
| PATCH | `/users/:id/reject` | Yes | Admin | Reject a pending sign-up (the person may sign up again with the same email) |
| GET | `/reports/:type` | Yes | Admin, Teacher | `attendance`, `grades` or `performance`, filtered by `class`, `section`, `courseId`, `from`, `to` |

A missing or invalid token returns **401**. A valid token with the wrong role returns **403**. A record that exists but is outside the user's scope (another teacher's student, another parent's child) returns **404**, so IDs cannot be probed.

---

## Folder structure

```
StudentMonitoringSystem/
├── README.md
├── INTERVIEW_GUIDE.md            How it works, design decisions, interview Q&A
├── ARCHITECTURE.md               Original design sketch (superseded by the code and INTERVIEW_GUIDE.md)
├── package.json                  Root convenience scripts (dev:server, dev:client, build:*)
├── server/
│   ├── .env.example
│   ├── package.json              dev, build, start, seed
│   ├── tsconfig.json
│   └── src/
│       ├── server.ts             Entry point: validate env, connect DB, listen, graceful shutdown
│       ├── app.ts                Express app: security middleware, routers, 404, error handler
│       ├── seed.ts               Demo data loader (npm run seed)
│       ├── config/
│       │   ├── env.ts            Zod-validated environment, placeholder detection
│       │   └── db.ts             MongoDB connection with retry and backoff
│       ├── models/               Mongoose schema + Zod request schemas per entity
│       │   ├── User.ts  Student.ts  Course.ts  Attendance.ts  Grade.ts  Alert.ts
│       ├── routes/               One router per resource; role guards live here
│       │   ├── authRoutes.ts  studentRoutes.ts  courseRoutes.ts  attendanceRoutes.ts
│       │   ├── gradeRoutes.ts  alertRoutes.ts  dashboardRoutes.ts  reportRoutes.ts  userRoutes.ts
│       ├── controllers/          Parse input, call services/models, shape the response
│       │   ├── authController.ts  studentController.ts  courseController.ts  ...
│       ├── services/             Business rules shared by controllers
│       │   ├── accessScope.ts    Who may see which students and courses
│       │   ├── statsService.ts   Attendance and grade aggregations, thresholds
│       │   ├── alertService.ts   Alert generation
│       │   ├── dashboardService.ts
│       │   └── reportService.ts
│       ├── middleware/
│       │   ├── auth.ts           verifyToken, requireRole, refreshToken
│       │   ├── validate.ts       Zod body validation
│       │   └── errorHandler.ts   Maps every error type to a status code
│       ├── seed/seedData.ts      Deterministic demo data (pure functions)
│       ├── types/                Role type, JWT payload, Express Request augmentation
│       └── utils/                AppError, JWT, cookies, pagination, regex escaping, ...
└── client/
    ├── .env.example
    ├── index.html
    ├── package.json              dev, build, lint, preview
    ├── vite.config.ts
    └── src/
        ├── main.tsx              React entry
        ├── App.tsx               Routes and role guards
        ├── api/axios.ts          Axios instance, auth header, refresh-and-retry on 401
        ├── context/AuthContext.tsx   Session state, login, logout, restore on load
        ├── config/access.ts      Which roles may open which page (router + sidebar)
        ├── hooks/                useAuth, useFetch, useDebounce
        ├── types/index.ts        Mirrors the server models and responses
        ├── utils/                CSV export, calendar, grades, formatting, validation, ...
        ├── components/
        │   ├── ProtectedRoute.tsx    Login redirect and 403 page
        │   ├── layout/           Layout, Navbar, Sidebar
        │   ├── ui/               Table, Modal, Tabs, Badge, Loader, Skeleton, FormField, SegmentedControl
        │   ├── dashboard/        Admin, Teacher, Student and Parent views, charts, stat cards
        │   ├── students/         Profile card, attendance/grades/alerts tabs, calendar, add-student form
        │   └── grades/           Grade entry and history
        ├── pages/                Login, Dashboard, Students, StudentDetail, Attendance, Grades,
        │                         Alerts, Reports, NotFound (404), Forbidden (403)
        └── styles/               globals, layout, ui, dashboard, pages, login
```

`server/legacy/` and `client/legacy/` hold the first scaffold, kept only for reference. Neither build includes them, and both can be deleted.

---

## Known limitations

These are deliberate scope choices for an academic project, each with the change that would address it:

- **Refresh tokens are stateless.** One session cannot be revoked on its own. Changing or resetting a password does end all of a user's sessions (a token version is checked at every refresh), and deactivating a user takes effect at their next refresh. Per-session revocation would need a stored session ID per refresh token.
- **The access token is stored in `localStorage`**, which any XSS bug could read. Keeping it in memory only, and relying on the refresh cookie after a reload, would close that gap.
- **No database transactions.** Enrolling a student creates two documents; if the second fails, the first is deleted by hand. A replica-set transaction would make it atomic.
- **One read flag per alert.** When a parent marks an alert read, it is read for the student too.
- **Grades are saved one request per student,** so a batch can partly succeed (the UI shows which rows failed).
- **No email is sent without SMTP settings.** Password reset links are then only printed to the server console, in development.
- **No electives.** A student is in every course of their class and section; per-student enrolment would need an enrolments collection.
- **Tests run locally only.** There is a committed Vitest suite for both projects (see *Running the tests*), but no CI pipeline yet, and no browser end-to-end tests.
