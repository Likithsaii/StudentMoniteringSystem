# Student Monitoring System — Interview Guide

This is a study guide for talking about this project in an interview. Part 1 explains the project from the top down. Parts 2 to 9 are likely interview questions with answers grounded in what this codebase actually does. Every file path mentioned exists in the repository.

How to use it: read Part 1 until you can draw the architecture diagram from memory, then practise answering the questions out loud. When you answer, name the file, the mechanism and the trade-off. That is what separates "I used X" from "I chose X because".

---

## Contents

1. [The project in depth](#part-1--the-project-in-depth)
2. [Tech stack questions](#part-2--tech-stack-questions)
3. [Architecture questions](#part-3--architecture-questions)
4. [Security questions](#part-4--security-questions)
5. [Database questions](#part-5--database-questions)
6. [Frontend and React questions](#part-6--frontend-and-react-questions)
7. [Testing and quality questions](#part-7--testing-and-quality-questions)
8. [Behavioural and project questions](#part-8--behavioural-and-project-questions)
9. [Scaling and "what would you change" questions](#part-9--scaling-and-what-would-you-change-questions)
10. [Cheat sheet: numbers and names to remember](#part-10--cheat-sheet)

---

# Part 1 — The project in depth

## 1.1 The pitch

**30 seconds:**
> "It's a student monitoring system for schools, built with the MERN stack in TypeScript. Teachers take attendance and enter grades, and the system flags students who drop below 75% attendance or a 40% average. There are four roles (admin, teacher, student and parent), and each sees a different dashboard over the same data. The interesting parts are the role-based access control, which works at two levels, and the JWT setup with a short-lived access token and an httpOnly refresh cookie."

**2 minutes (add these):**
> "The backend is Express 5 with Mongoose on MongoDB Atlas. It's layered as routes, controllers, services and models. Every request body is validated with Zod at the edge, and one error handler maps every failure to the right status code. The frontend is React 18 with Vite and plain CSS. It has an Axios interceptor that silently refreshes an expired token and retries the request, a typed `useFetch` hook that cancels stale requests, and one config file that drives both the router's role guards and the sidebar, so they can't disagree. I also wrote a deterministic seed script so the demo always shows the same at-risk students."

**Add this if they ask about the UI:**
> "The same data is presented three ways, because the people using it are different. Staff get a compact, structured workspace. Students get a playful dashboard with progress rings and badges. Parents get very large text, plain-language sentences and a three-link menu. It's one codebase: after login the app sets a `data-experience` attribute from the role, and role-specific CSS overrides the design tokens. I also added a light and dark theme, toasts with Undo, and checked accessibility with an automated axe scan and contrast calculations."

## 1.2 The problem it solves

Schools often track attendance on paper or in spreadsheets, and grades in a separate system. Problems are noticed late: a parent finds out about poor attendance at the end of term. This app puts attendance and grades in one place and turns them into early warnings:

- A teacher marks a whole class register in one screen.
- Grades are entered per course and exam, and the letter grade is computed consistently.
- The system flags at-risk students automatically: under 75% attendance, or an average under 40%.
- Parents see their own children's data, and only theirs.

## 1.3 Features by role

| Role | Pages | Key actions |
|------|-------|-------------|
| Admin | Dashboard, Students, Classes, Attendance, Grades, Reports, Approvals | Approve or reject sign-ups, assign teachers to classes, add courses to any class, enrol students (creates the login and the profile together), manage courses, school-wide charts (attendance by class, grade distribution), generate alerts, export CSV reports |
| Teacher | Dashboard, Students, Classes, Attendance, Grades, Reports | Add courses to the classes they are assigned to, take or correct attendance for their courses, enter grades, see a 30-day attendance trend, see "pending grades", export reports for their own courses |
| Student | Dashboard, Alerts, Report card | A friendly greeting, progress rings for attendance and average grade, badges earned from their own numbers, marks by subject, every exam result, attendance by course, alerts, a printable report card |
| Parent | Home, Alerts, My account (plus Student detail and Report card from the home page) | Pick a child with large buttons, read attendance, marks and alerts as plain sentences with a word status, see grades and attendance per course, open the full record and report card, mark alerts read, enlarge the text with the A+ button |

## 1.4 Architecture at a glance

```
 Browser (React SPA, Vite)                         Express 5 API (Node)                     MongoDB Atlas
┌───────────────────────────┐   HTTPS + JSON   ┌──────────────────────────────────┐      ┌─────────────────┐
│ Pages  (Dashboard, ...)   │                  │ helmet → cors → morgan → json    │      │ users           │
│   │                       │  Authorization:  │ → cookieParser                   │      │ students        │
│ useFetch / components     │  Bearer <access> │                                  │      │ courses         │
│   │                       │ ───────────────▶ │ /api/v1/<resource> router        │      │ attendances     │
│ api/axios.ts              │                  │   verifyToken → requireRole      │      │ grades          │
│   request: add token      │  refreshToken    │   → validate(Zod) → controller   │ ───▶ │ alerts          │
│   response: 401 → refresh │  httpOnly cookie │   → service (access scope,       │      │                 │
│   → retry once            │ ◀─────────────── │      stats, rules) → model       │      │ indexes +       │
│ AuthContext (user state)  │  { success,      │                                  │      │ aggregations    │
│ ProtectedRoute (guards)   │    data, ... }   │ errorHandler (AppError → status) │      └─────────────────┘
└───────────────────────────┘                  └──────────────────────────────────┘
```

## 1.5 Backend design

### Layers and their jobs

| Layer | Folder | Job | Example |
|-------|--------|-----|---------|
| Entry | `server.ts` | Validate env, connect to the DB, then listen; graceful shutdown on SIGINT/SIGTERM | Server never accepts requests before the DB is connected |
| App | `app.ts` | Global middleware, mount routers under `/api/v1`, 404, error handler | `app.use('/api/v1/students', studentRoutes)` |
| Routes | `routes/` | URL → middleware chain. **Role guards live here** so access rules are visible in one place | `router.post('/', requireRole('admin'), validate(enrollStudentSchema), createStudent)` |
| Middleware | `middleware/` | Cross-cutting: authentication, authorisation, validation, errors | `verifyToken`, `requireRole`, `validate`, `errorHandler` |
| Controllers | `controllers/` | Parse query/params, call services and models, shape the response. Each wraps its body in `try/catch` and forwards to `next(err)` | `listStudents` |
| Services | `services/` | Business rules used by more than one controller | `studentScope()`, `attendanceByStudent()`, `generateAlerts()` |
| Models | `models/` | Mongoose schema, indexes, hooks, **and** the Zod schemas for requests about that entity | `Grade.ts` computes `gradeLetter` in a hook |

Why services? The rule "which students may this teacher see" is needed by the student list, the student detail page, attendance history, grades, alerts, the dashboard and reports. Putting it in `services/accessScope.ts` means it is written once and fixed once.

### Request lifecycle (enrolling a student)

1. `POST /api/v1/students` with a Bearer token.
2. `helmet` sets security headers, `cors` checks the origin, `express.json` parses up to 100 kB.
3. `verifyToken` checks the JWT signature, algorithm and payload shape, then sets `req.user`.
4. `requireRole('admin')` returns 403 for anyone else.
5. `validate(enrollStudentSchema)` runs Zod. Bad input returns 422 with field messages. Good input **replaces** `req.body` with the parsed, trimmed, typed data.
6. The `createStudent` controller checks the parent account exists and the email is free, creates the `User` (a pre-save hook hashes the password), then creates the `Student`. If the second step fails (say, a duplicate roll number), it deletes the user it just created, so no orphan login is left behind.
7. Any thrown error goes to `errorHandler`, which maps it: `AppError` → its own status, Zod → 422, Mongoose validation → 422, bad ObjectId → 400, duplicate key (`11000`) → 409, JWT errors → 401, anything else → 500 with the message hidden in production.

### Response envelope

Every response has the same shape, so the client handles them uniformly:

```json
{ "success": true,  "data": { ... }, "pagination": { "total": 42, "page": 1, "limit": 10, "pages": 5 } }
{ "success": false, "error": "Email is already registered", "code": "EMAIL_TAKEN" }
```

`code` is machine-readable. For example, the client could tell `TOKEN_EXPIRED` from `TOKEN_INVALID`.

### Authentication flow

```
LOGIN       POST /auth/login {email, password}
            → bcrypt.compare  → sign access token (15 min, JWT_SECRET)
                              → sign refresh token (7 days, JWT_REFRESH_SECRET)
            ← body: { user, accessToken }
            ← Set-Cookie: refreshToken=...; HttpOnly; SameSite=Lax; Path=/api/v1/auth; Secure (production)

REQUEST     GET /students  Authorization: Bearer <access>
            verifyToken → requireRole → handler

EXPIRED     ← 401 TOKEN_EXPIRED
            client interceptor → POST /auth/refresh (browser sends the cookie automatically)
            server: verify refresh JWT → re-read the user (still active? role changed?) → new access token
            client: store the token, retry the original request once

PAGE LOAD   AuthContext calls GET /auth/me. If the access token is gone or expired,
            the same refresh-and-retry path restores the session from the cookie.

LOGOUT      POST /auth/logout → server clears the cookie; client removes the access token
```

Decisions worth explaining:

- **Two secrets.** A refresh token can't be used as an access token, and the reverse. This is tested: the refresh endpoint rejects an access token.
- **The algorithm is pinned to HS256** in `jwt.verify`, which blocks `alg: none` and algorithm-confusion attacks. The decoded payload is also checked at runtime (`isAuthPayload`) instead of being trusted as a cast.
- **The cookie is scoped** to `Path=/api/v1/auth`, so the browser only sends it to the auth endpoints and not on every API call.
- **Refresh re-reads the user.** Deactivating an account or changing a role takes effect within one access-token lifetime (15 minutes), even though tokens are stateless.
- **Same error message for a wrong email and a wrong password** ("Invalid email or password"), so the API doesn't reveal which emails are registered.
- **Login and register are rate-limited** to 20 requests per 15 minutes per IP.
- **Sign-up needs admin approval.** Anyone can request a student, teacher or parent account, but it is created with `status: 'pending'` and gets **no token**. Login returns 403 `ACCOUNT_PENDING` (checked only after the password, so the status isn't revealed to someone guessing). Admin is never requestable, since a self-service path to admin rights would defeat RBAC. An admin approves from the Approvals page: approving a student also creates their profile (the school assigns the roll number), approving a parent can link their children. Approval is a conditional update on `status: 'pending'`, so two admins can't both act on the same request, and a rejected person may re-apply with the same email. Accounts created before this feature have no status field, so "approved" is queried as "not pending and not rejected" instead of a migration.

### Authorisation: two layers

**Layer 1, route guards (coarse):** `requireRole('admin', 'teacher')` on the route. It answers "can this role ever call this endpoint?" and returns **403**.

**Layer 2, data scoping (fine):** `services/accessScope.ts` → `studentScope(user)` returns a Mongo filter:

| Role | Filter |
|------|--------|
| admin | `{}` (everyone) |
| teacher | `{ $or: [{class, section}, ...] }` for each class/section the teacher is assigned to (by an admin) or teaches a course in |
| student | `{ userId: <me> }` |
| parent | `{ parentId: <me> }` |

That filter is combined with `$and` into every student query: lists, detail, attendance, grades, alerts, dashboards and reports. A teacher asking for a student outside their classes gets **404, not 403**. Returning 403 would confirm the ID exists, which leaks information. This is called preventing **IDOR** (insecure direct object reference).

Courses use a similar helper, `loadCourseForUser()`. Admin can load any course. A teacher can load only their own (403 otherwise, because course IDs are visible in the UI anyway). Students and parents can't load courses at all.

### Data model

```
User ─1:1─ Student (userId)            User(role=parent) ─1:N─ Student (parentId)
User(role=teacher) ─1:N─ Course (teacherId)
Student ─N:M─ Course  (implicit: same class + section)
Attendance: (Student, Course, date) → status, markedBy
Grade:      (Student, Course, examType) → marks / maxMarks → gradeLetter, gradedBy
Alert:      Student → type, message, isRead, triggeredBy
```

| Collection | Important fields | Indexes (and the query they serve) |
|------------|------------------|-------------------------------------|
| users | name, email, password (`select:false`), role, isActive | `email` unique (login); `{role, isActive}` (admin user lists) |
| students | userId, rollNumber, class, section, parentId, isActive | `userId` unique; `rollNumber` unique; `{class, section, isActive}` (class roster); `{parentId, isActive}` (parent's children) |
| courses | name, code, teacherId, class, section | `code` unique; `{teacherId, class}` (teacher's courses); `{class, section}` (courses for a class) |
| attendances | studentId, courseId, date, status, markedBy, remarks | **`{studentId, courseId, date}` unique** (one record per day, also the student-course history); `{courseId, date}` (class register); `{studentId, date}` (attendance %) |
| grades | studentId, courseId, examType, marks, maxMarks, gradeLetter, gradedBy | `{studentId, courseId, examType}` (report card); `{courseId, examType}` (gradebook); `{studentId, createdAt}` (recent grades) |
| alerts | studentId, type, message, isRead, triggeredBy | `{studentId, isRead, createdAt}` (unread first, newest); `{type, createdAt}` |

Compound indexes follow the **ESR rule**: Equality fields first, then Sort, then Range. For example, `{studentId: 1, isRead: 1, createdAt: -1}` serves "this student's unread alerts, newest first" straight from the index.

### Key flows and the rules behind them

**Bulk attendance (`POST /attendance`)**
- One request carries `{courseId, date, records: [{studentId, status, remarks?}]}`, up to 200 students.
- Zod rejects duplicate students in the payload. The server rejects students not enrolled in the course (422) and teachers who don't teach it (403).
- The date is truncated to **UTC midnight**, so "5 March" is one stored value whatever the time zone.
- It writes with `bulkWrite` + `updateOne` + `upsert: true` keyed on the unique `(studentId, courseId, date)`. Re-submitting the same day **updates** instead of duplicating, so the operation is **idempotent**. The response says how many were created and how many updated.

**Grades (`POST /grades`)**
- `gradedBy` always comes from the token, never the body, so you can't credit a grade to someone else.
- `gradeLetter` is computed by the model in a `pre('validate')` hook (A ≥ 90, B ≥ 80, C ≥ 70, D ≥ 60, otherwise F), so it can never disagree with the marks. The hook also rejects `marks > maxMarks`.
- The UI submits one request per student with `Promise.allSettled`. Rows that save are locked; rows that fail stay editable with the server's reason. Pressing Submit again retries only the failures.

**Alerts (`POST /alerts/generate`)**
- For every visible student (or one course's roster), it aggregates attendance % and average grade.
- It flags **attendance < 75%** (only with at least 5 records, so one absence on day one doesn't fire an alert) and **average < 40%**.
- It skips students who already have an **unread** alert of the same type, so running it twice creates nothing new. Once the alert is read, a later run can raise it again.

**Dashboards (`GET /dashboard`)**
- One endpoint returns a different payload per role, told apart by a `role` field (a **discriminated union** on both server and client).
- Admin: totals; attendance % by class, grouped by course first and then joined with `$lookup` so the join runs on a few courses, not every attendance row; grade distribution with all five letters always present so the chart legend stays stable.
- Teacher: courses, "marked today" (all courses or "2 of 3"), pending grades (students with no grade yet in each course), 30-day trend.

**Reports (`GET /reports/:type`)**
- Attendance summary, grade summary and student performance, filtered by class, section, course and date range. Teachers are limited to their own courses. Results are capped at 2,000 rows.
- The client builds the CSV itself (no library), from the same column definitions used for the on-screen preview, so the export always matches the screen.

### Validation and errors

- **Zod at the edge** for bodies (`validate` middleware) and query strings (parsed in each controller). Query strings are always text, so numbers use `z.coerce.number()`, booleans use an explicit `"true"/"false"` enum (because `Boolean("false")` is `true`), and dates use `z.coerce.date()` with a check that `from <= to`.
- **Mongoose validation** is the second line, inside the database layer.
- **`AppError(message, status, code)`** is for expected failures. Anything that isn't an `AppError` is treated as a bug and returned as a generic 500 in production, so stack traces and internals never reach the client.
- **Search input is regex-escaped** before going into `$regex`, so a user typing `.*` or `(a+)+` can't change the query or cause catastrophic backtracking (ReDoS).

### Configuration and start-up

`config/env.ts` validates every variable with Zod on start-up and exits with a readable list of problems. It also catches values that are **present but wrong**: a URI that still contains `<db_password>`, identical access and refresh secrets, or template secrets in production. `config/db.ts` retries the connection with exponential backoff (2, 4, 8, 16 seconds) but fails immediately on bad credentials, since retrying can't fix a wrong password.

## 1.6 Frontend design

### Structure

| Piece | File | Why it exists |
|-------|------|---------------|
| Route table | `App.tsx` | Public `/login`, then a `ProtectedRoute` wrapping `Layout` (navbar + sidebar), then a nested `ProtectedRoute allowedRoles` per page; `*` → 404 |
| Access config | `config/access.ts` | One map of page → roles used by **both** the router and the sidebar, so a link only appears when its page is reachable |
| Route guard | `components/ProtectedRoute.tsx` | While the session check runs: a loader (prevents a flash of the login page). No user: redirect to `/login` with the original location in state. Wrong role: the 403 page |
| Session | `context/AuthContext.tsx` | `user`, `loading`, `login()`, `logout()`. On mount it calls `GET /auth/me` to restore the session |
| HTTP | `api/axios.ts` | Adds the token; on 401 refreshes **once** and retries; **single-flight**, so five simultaneous 401s share one refresh call; never retries the auth endpoints themselves |
| Data hook | `hooks/useFetch.ts` | `useFetch<T>(url)` → `{data, pagination, loading, error, refetch}`; `null` URL skips; cancels in-flight requests with `AbortController` so an old slow response can't overwrite a newer one |
| Debounce | `hooks/useDebounce.ts` | Search waits 300 ms after typing stops, so there is one request instead of one per keystroke |
| Role look | `hooks/useExperience.ts`, `styles/experience-*.css` | Sets `data-experience` (staff, student or parent) on `<html>` from the role; role CSS overrides the design tokens. On `<html>` rather than the shell so modals in a portal get the same look |
| Theme | `hooks/useTheme.ts`, `index.html` | Light or dark via `data-theme`; saved in `localStorage`; defaults to the OS setting; a small inline script applies it before first paint so dark mode never flashes light |
| Text size | `hooks/useTextSize.ts` | Parent-only A+ button: normal, large, extra large (18, 20 and 22px root size) |
| Feedback | `context/ToastContext.tsx`, `components/ui/EmptyState.tsx`, `components/ui/WelcomeHint.tsx` | Toasts (with an optional Undo), empty states that say what to do next, and a one-time tip per role |
| Student extras | `utils/achievements.ts`, `components/dashboard/ProgressRing.tsx` | Badges and encouragement worked out on the client from numbers the dashboard already has; an SVG progress ring |
| Types | `types/index.ts` | Mirrors the server models and every response shape, including the dashboard and report discriminated unions |

### State management choice

No Redux. **Global state is only the session** (who is logged in), so it lives in Context. Everything else is **server state** (lists, stats) owned by the page that shows it and fetched with `useFetch`. Form inputs are local `useState`. With this little global state, a store would add boilerplate with no benefit. If the app grew to share cached server data across pages, the next step would be TanStack Query (React Query), not Redux.

### UI components (all hand-written, plain CSS)

- **Table:** generic `Table<T>` with typed columns, `render` functions, pagination, clickable rows that also work with Enter/Space, and skeleton rows while loading.
- **Modal:** rendered through a portal, `role="dialog"` with `aria-modal`. It traps Tab inside, closes on Escape or a backdrop click, locks page scroll, and returns focus to the opener.
- **Tabs:** follow the WAI-ARIA pattern: arrow keys, Home and End, roving `tabIndex`. Only the active panel is rendered, so a tab's data loads the first time it is opened.
- **SegmentedControl:** the present/late/absent toggle, built from real radio inputs, so keyboard and screen reader support comes from the browser.
- **Skeletons:** shaped like the real content (stat cards, chart, table rows) so the page doesn't jump when data arrives; respects `prefers-reduced-motion`.
- **Styling (base):** design tokens as CSS variables in `globals.css`; three breakpoints: desktop (1025px and up), tablet (641–1024px), and mobile (640px and below, where the sidebar becomes a scrollable strip).

### Three looks, one codebase

| | Staff (admin, teacher) | Student | Parent |
|---|---|---|---|
| Goal | Many features, so density and structure | Friendly and rewarding | Very simple and easy to reach |
| Type and size | System font, 15px root | Nunito (self-hosted with `@fontsource`), larger headings | 18px root, 20 or 22px with A+ |
| Shape | Tight radii (3 to 8px), flat shadows | Big radii (10 to 24px), "sticker" shadows, pill buttons | Medium radii, large touch targets (at least 2.75rem) |
| Navigation | Sidebar grouped as Overview, Academics, Monitoring, Administration, Account | Sidebar with emoji; a bottom tab bar on phones | Three links: Home, Alerts, My account |
| Data | Dense zebra tables; secondary columns hidden below 900px | Rings, badges, colour per subject | Plain sentences, word status, tables shown as cards |

How it works: `useExperience` sets `data-experience` on `<html>`, and each stylesheet starts with `:root[data-experience='student'] { ... }` to override tokens. Page logic is shared, so there is no forked code. The student palette is only applied in light mode (`:not([data-theme='dark'])`), so dark mode keeps its own palette. Parent tables become cards with CSS only: every cell carries `data-label`, shown with `td::before`.

### Feedback and recovery

- **Toasts** (`ToastContext`) replace page banners for success messages. The region is `aria-live="polite"`; errors use `role="alert"`. Success closes after 5 seconds, errors after 9, and a toast with an action after 10. A toast list rather than a single message means the same message twice still appears twice.
- **Undo:** deleting a grade offers Undo, which posts the same values again (it gets a new entry date). Deactivating a student offers Undo, which reactivates them. A failed undo shows an error toast.
- **Empty states** (`EmptyState`) show an icon, what is missing and what to do next, for example "Ask an administrator to assign you to a class on the Classes page".
- **Welcome hints** show once per role and are remembered in `localStorage`.
- **No false zeros:** a course with no attendance records yet shows "No records yet", not a red 0%.

### Accessibility choices

Status is always a word, a symbol and a colour (parents' "Good", "Could be better", "Needs attention"). Attendance calendar days carry a mark (tick, exclamation, cross) as well as a colour. Icons and emoji are `aria-hidden`; link names come from text. There is a visible focus ring (stronger for parents), a skip link, and `prefers-reduced-motion` switches animation off. Palette contrast was calculated against WCAG AA (4.5:1 for normal text).

### CSV export (no library)

`utils/csv.ts`:
- RFC 4180 quoting: fields with a comma, quote or newline are wrapped in quotes, and inner quotes are doubled.
- CRLF line endings.
- **CSV-injection guard:** a text cell starting with `=`, `+`, `-` or `@` gets a leading apostrophe, so Excel doesn't run it as a formula. Numbers are left alone, so `-5` stays a number.
- A UTF-8 **BOM**, so Excel shows names with accents correctly.
- Download via `Blob` + `URL.createObjectURL`, with the URL revoked afterwards.

## 1.7 Design decisions and trade-offs

| Decision | Alternative | Why this one | Cost |
|----------|-------------|--------------|------|
| Implicit enrolment (same class + section) | An `enrolments` collection | Matches how schools work (a class takes all its subjects), no extra writes, one definition in `enrolledFilter()` | Can't model electives or a student in a different section for one subject |
| Access token (15 min) + refresh cookie (7 days) | One long-lived token | A stolen access token expires quickly; the refresh token is in an httpOnly cookie that JavaScript can't read | More moving parts: the interceptor and refresh endpoint |
| Stateless refresh tokens | Store a token ID per session | No DB write per login, simpler | Can't revoke a single session before it expires |
| Soft delete students (`isActive=false`) | Hard delete | Attendance and grades keep their history; reversible; their login stops working | Every query must filter on `isActive` |
| Hard delete courses only when unused (409 otherwise) | Always soft delete | Courses created by mistake can be removed; courses with history can't | Slight inconsistency with students |
| Server computes `gradeLetter` and `gradedBy` | Trust the client | One source of truth; can't be forged | None really |
| One `/dashboard` endpoint per role | Many small endpoints | One round trip per page; the server decides what each role sees | A bigger response type |
| Zod schema next to each Mongoose model | Separate DTO folder | The request rules and the stored shape are reviewed together | Two schemas per entity to keep in sync |
| Context + local state | Redux | Only the session is truly global | Would need a cache library if data sharing grew |
| One app with a role attribute that swaps tokens | Three separate front ends, or role-specific components everywhere | One set of pages and logic to test and maintain; the look is only CSS | The CSS has three override layers to keep in step |
| Student badges computed on the client | A badges collection and endpoint | They are a pure function of numbers the dashboard already returns, so no new data to store or keep consistent | Thresholds (95, 85, 90, 75) live in the client; they are not a school-wide configurable rule |
| Undo by posting the record again | Soft-deleting grades | No schema change; Undo is just another valid request | The restored grade has a new entry date |
| Toasts for success, banners for page-level errors | Banners for everything | The message appears where the user is looking, and is announced to screen readers | Needs a provider and a small amount of timing logic |
| Self-hosted font (`@fontsource/nunito`) | Google Fonts link | No third-party request, no flash, works offline | A few extra kB in the bundle |
| Plain CSS | Tailwind or a component library | It was a requirement; also shows layout and accessibility skills | More CSS to write |

## 1.8 Bugs found and fixed (good interview stories)

1. **Attendance register flashed defaults.** When a teacher picked a course, the register showed everyone as "present" for one render before the saved statuses loaded. A quick Submit could have **overwritten real saved attendance**. A UI test caught it because it passed alone but failed in the full suite, a timing difference. The fix: the draft remembers which `course|date` it was built for, and the register only renders when that key matches the current selection.
2. **`useFetch` showed stale data for one render.** When the URL changed, the old data was still there with `loading: false` until the effect ran. The fix: the state records which URL it belongs to (`forUrl`), and `loading` is true whenever that doesn't match the current URL.
3. **A test hang that looked like an app bug.** A UI test froze and ran out of memory. Profiling with `node --prof` showed the time was spent in Node's `assert` building a diff of a DOM element. A failed `assert.equal(element, null)` tries to pretty-print the whole jsdom object graph. The fix was in the test, not the app (`assert.ok(element === null)`). The lesson: measure before guessing.
4. **Two error messages for one problem.** A missing `MONGODB_URI` printed both "is required" and "must start with mongodb://". The fix: `.pipe()` so the format is only checked once a value exists.
5. **A red "0%" for a brand-new student.** The dashboard deliberately lists every course in a student's class, even with no attendance yet (otherwise a course would silently disappear). A new student then saw "0%" in red, and parents saw "Needs attention". I found it with a data-flow test that enrols a student and checks every dashboard; the expectation of an empty list failed. The fix is in the views: when `total` is 0 they show "No records yet", and two tests lock it in.
6. **Two contrast failures found by calculating, not by eye.** I computed contrast ratios for the palette. White text on the pink end of the student navbar gradient was 2.68:1, and white text on the dark-mode primary button was 4.47:1. I darkened both until they passed 4.5:1 (5.3:1 and 5.0:1).
7. **A tooling mistake.** One of my bulk-edit scripts flattened a single-item array in PowerShell and replaced every `<` and `{` in a component, and the project had no git history to restore from. I rebuilt the file from its earlier contents, and the type-check, tests and build confirmed it. The lessons: put the project under version control first, make edits with exact-match replacements that fail loudly, and let type-checks and tests prove the result.

## 1.9 Known limitations (say these before they're asked)

- Refresh tokens can't be revoked one at a time; a password change or reset ends all of a user's sessions (token version).
- The access token is in `localStorage` (readable by XSS). It could live in memory only, with the refresh cookie restoring it after a reload.
- Enrolling a student isn't a database transaction; the code undoes the user by hand if the profile fails.
- One `isRead` flag per alert, shared by the parent and the student.
- Grades are saved one request per student, so a batch can partly succeed.
- Tests run locally only: there is a committed Vitest suite (54 API, 42 UI) but no CI pipeline and no end-to-end browser tests. The data-flow test drives the API directly rather than the screens.
- The accessibility scan (axe in jsdom) cannot measure colour contrast; the palette was checked by calculation. I have not done a screen-reader or real-device pass.
- The undo for a deleted grade creates a new record, so it has a new entry date.
- Student badge thresholds are my own choices, not a configurable school rule.
- Offset pagination (`skip`) slows down on very deep pages.

---

# Part 2 — Tech stack questions

### Q: Why the MERN stack?
**A:** One language (TypeScript) across the database queries, API and UI means shared mental models and types. MongoDB's document model fits this data: a student record, a grade or an alert is naturally one document. Express is minimal and explicit about middleware order, which matters for security (auth before validation before the handler). React has the largest ecosystem for the UI. The trade-off is that MongoDB doesn't enforce relationships, so integrity rules live in code (for example, refusing to delete a course that has grades) and in unique indexes.

### Q: Why TypeScript on both ends?
**A:** Mistakes like a wrong field name or a missing `null` check fail at build time instead of in production. `strict` mode is on. Two places where it paid off: the dashboard response is a **discriminated union** on `role`, so after `if (data.role === 'teacher')` the compiler knows `data.attendanceTrend` exists; and `Record<Role, string>` maps break the build if a new role is added without a label. One limit to know: types disappear at runtime, which is why external input (requests, env vars, JWT payloads) is checked with Zod or type guards rather than trusted.

### Q: What changed in Express 5, and did you use it?
**A:** The big one is that **rejected promises from async handlers are forwarded to the error middleware automatically**; in Express 4 an unhandled async error could crash or hang the request. Express 5 also updated path matching and removed some deprecated APIs. I still wrapped controllers in `try/catch` with `next(err)`, because it was a project requirement and it makes the control flow explicit. A practical difference I hit: with no request body, `req.body` is `undefined` in Express 5, so the validation middleware uses `req.body ?? {}`.

### Q: What does middleware order matter for?
**A:** Order is the security model. In `app.ts`: `helmet` (headers) first, then `cors`, then logging, then the body parser with a 100 kB limit (so huge payloads are rejected before any work), then `cookieParser`, then the routers, then the 404 handler, and the **error handler last**. Express recognises an error handler by its four parameters. Inside each route: `verifyToken` → `requireRole` → `validate` → controller, so an unauthenticated request never reaches validation or the database.

### Q: Why Mongoose instead of the native MongoDB driver?
**A:** Schemas, validation, hooks and indexes declared in one place, plus `populate` for references. Hooks did real work here: hashing the password on save and computing the grade letter. Where Mongoose gets in the way I drop down a level: the seed inserts with `Model.collection.insertMany` after validating each document, because Mongoose's automatic timestamps would otherwise overwrite the back-dated `createdAt` values.

### Q: Why Zod?
**A:** One schema gives both a **runtime check and a static type** (`z.infer<typeof schema>`), so the validated `req.body` and the TypeScript type can't drift apart. It also **transforms** while validating: trimming strings, lowercasing emails, uppercasing course codes, coercing query strings into numbers and dates. I used it for three kinds of external input: request bodies, query strings and environment variables.

### Q: Why bcrypt, and why 12 rounds?
**A:** bcrypt is deliberately slow and salted, so leaked hashes are expensive to crack and identical passwords get different hashes. The cost factor 12 means 2^12 iterations, roughly 200–300 ms per hash on a laptop: unnoticeable at login, very expensive at billions of guesses. I also cap passwords at 72 characters, because bcrypt silently ignores bytes past 72; rejecting longer input is better than silently truncating it. I used `bcryptjs` (pure JavaScript) to avoid native build issues; the native `bcrypt` package is faster.

### Q: Why JWT instead of server-side sessions?
**A:** Access tokens can be verified without a database lookup, which keeps the API stateless and easy to scale horizontally. The downside of JWTs is revocation: a valid token works until it expires. I limited that by making access tokens short (15 minutes) and putting the long-lived refresh token in an httpOnly cookie. Server sessions with a session store (Redis) would be a perfectly good alternative; I'd pick them if instant revocation mattered more than statelessness.

### Q: Why React 18 with Vite rather than Create React App or Next.js?
**A:** CRA is deprecated. Vite serves source files as native ES modules in development, so start-up is about two seconds and hot reload is near-instant, and it builds with Rollup for production. Next.js would add server rendering, which this app doesn't need: everything is behind a login, so SEO is irrelevant, and it's a dashboard that fetches data after load anyway.

### Q: React Router: how do the guards work?
**A:** I use **layout routes**. `<Route element={<ProtectedRoute />}>` wraps everything private and renders `<Outlet />` only for a logged-in user; inside it, another `ProtectedRoute allowedRoles={...}` wraps each restricted page. The guard checks three states in order: still loading (show a loader so a logged-in user isn't bounced to login on refresh), no user (redirect to `/login`, remembering where they were), wrong role (the 403 page). The roles come from `config/access.ts`, which the sidebar also reads.

### Q: Why Axios instead of fetch?
**A:** Mainly **interceptors**, which are the cleanest place for "add the token to every request" and "on 401, refresh and retry". It also gives JSON handling, timeouts and request cancellation through `AbortController`. With `fetch` I'd write a wrapper doing the same things.

### Q: Why Recharts?
**A:** It's declarative React components (`<BarChart>`, `<Line>`) built on SVG, so charts are composed like the rest of the UI. `ResponsiveContainer` resizes them with their parent; that's why each chart sits in a card with a fixed height. Recharts needs real colour values, not CSS variables, so chart colours are kept in `utils/ui.ts`.

### Q: Plain CSS: how did you keep it maintainable?
**A:** Design tokens as CSS variables (colours, spacing, radius, shadows) in `globals.css`; one stylesheet per area (layout, ui, dashboard, pages, login); BEM-style class names (`stat-card__value`, `stat-card--warning`); mobile-first-friendly media queries at three breakpoints; and accessibility rules such as visible `:focus-visible` outlines, a skip link and `prefers-reduced-motion`.

### Q: Why self-host the font with `@fontsource` instead of linking Google Fonts?
**A:** `@fontsource/nunito` ships the font files inside the build, so there is no third-party request, no layout shift from a late font, and it works offline. I import only the four weights I use (400, 600, 700, 800), and only the student theme sets Nunito as its font family, so the other roles pay no visual cost.

### Q: Plain CSS, three audiences: how did you avoid three stylesheets that drift apart?
**A:** Everything is built on design tokens. A role never restyles individual components; it overrides tokens (`--radius-md`, `--font-sans`, colours) plus a small set of layout rules. Components use the tokens, so changing a colour in one place changes every page for that role. Dark mode is a second token set with its own override, so the two layers do not fight. I kept the specificity predictable with attribute selectors (`:root[data-experience='student']`).

---

# Part 3 — Architecture questions

### Q: Walk me through the backend structure.
**A:** Routes, controllers, services, models, plus middleware and config. Routes declare the URL and the middleware chain, including the role guard, so access rules are visible in one file per resource. Controllers handle HTTP concerns: parse the input, call the logic, format the response. Services hold rules that several controllers share: access scoping, statistics, alert generation, dashboards, reports. Models hold the schema, indexes and hooks. The benefit is that "who may see which student" is written once in `accessScope.ts` and reused by nine endpoints.

### Q: How does RBAC work end to end?
**A:** Three places:
1. **Route guard:** `requireRole(...)` returns 403 if the role can never use the endpoint.
2. **Data scope:** `studentScope(user)` builds a Mongo filter that's added to every student query, so a teacher only ever sees students in classes they teach, and a parent only their children. Out-of-scope records return 404 so IDs can't be probed.
3. **UI:** `config/access.ts` hides links and shows a 403 page. This is **only a convenience**: the server enforces everything, because the client can be bypassed with curl.

I verified the first layer by calling all 29 protected routes with no token, a bad token and each of the four roles: 174 checks, every disallowed combination returned 403 and every unauthenticated one 401.

### Q: Why not put all the access logic in middleware?
**A:** Middleware only knows the URL and the token. "Is this student in one of this teacher's classes?" needs a database lookup that depends on the record being requested, so it belongs in the data layer. Doing it as a **query filter** rather than "load, then check" also means the database never returns rows the user shouldn't see, and lists, counts and pagination stay correct automatically.

### Q: How is enrolment modelled, and what are the trade-offs?
**A:** Implicitly: a student is enrolled in a course when they share its class and section. It's defined in one function, `enrolledFilter(course)`, used by the roster, attendance, grades, alerts and reports. It avoids a join table and keeps rosters always correct when a student changes section. It can't represent electives. If that were needed, I'd add an `enrolments` collection with a unique `{studentId, courseId}` index and change only `enrolledFilter` and `studentScope`, because everything else goes through them.

### Q: How does a new teacher get students, and a new student get courses?
**A:** Through classes. A class is a class plus section, such as 10-B. An admin assigns a teacher to a class (a `ClassAssignment` document with a unique `{teacherId, class, section}` index), either on the Classes page or while approving the teacher's sign-up. From then on `studentScope` includes that class, so the teacher sees its students even before teaching anything there. An assigned teacher can add courses to that class; the server forces `teacherId` to themselves and returns 403 `NOT_ASSIGNED` for any other class. An admin can add a course to any class with any teacher. Students need no step at all: enrolment is "same class and section", so a new student is in every course of their class the moment their profile exists, and a new course includes the whole class immediately. The trade-off is no electives; the enrolment rule lives in one function, so switching to per-student enrolment would be a contained change.
### Q: Why is bulk attendance an upsert?
**A:** Teachers correct registers. With plain inserts, a second submission would either duplicate rows or fail on the unique index. With `bulkWrite` + `upsert` on the unique `(studentId, courseId, date)` key, submitting the same day twice gives the same result: it's **idempotent**. That also makes retries after a network error safe. The response reports created vs updated so the UI can say "3 new, 27 updated".

### Q: How do you handle errors consistently?
**A:** Expected failures throw `AppError(message, status, code)`. Everything else is caught by one `errorHandler` that maps known library errors to HTTP statuses (Zod and Mongoose validation → 422, bad ObjectId → 400, duplicate key → 409, JWT → 401, malformed JSON → 400, body too large → 413) and turns unknown errors into a 500 whose message is hidden in production. Controllers never format errors themselves, so responses are always the same shape.

### Q: How does the token refresh work on the client without the user noticing?
**A:** The Axios response interceptor catches a 401, calls `POST /auth/refresh` (the browser sends the httpOnly cookie), stores the new access token and **retries the original request once** (a `_retried` flag prevents loops). If several requests fail at once, they all await **one** shared refresh promise instead of firing five refreshes. The refresh call uses a separate Axios instance without the interceptor, so a failing refresh can't recurse. If refresh fails, the token is cleared and `AuthContext` is told to log the user out.

### Q: Why one dashboard endpoint instead of several?
**A:** Each dashboard needs four or five numbers plus chart data. Separate endpoints would mean several round trips and several loading states per page. One endpoint does all the aggregation in parallel (`Promise.all`) on the server and returns a role-tagged payload. It also keeps the decision about what each role may see on the server.

### Q: How would you add a new role, say "principal"?
**A:** Add it to `ROLES` on both sides. TypeScript then flags every `Record<Role, ...>` map that needs a label or colour, and the `switch` statements over roles (in `studentScope`, the dashboard controller) fail to compile until handled. Then add it to the route guards and `config/access.ts`. The exhaustive types turn "did I miss a place?" into compiler errors.

### Q: Why validate environment variables?
**A:** A missing or malformed secret should stop the server at start-up with a readable message, not fail on the first login hours later. `env.ts` also catches values that are present but wrong: the URI still containing `<db_password>`, identical access and refresh secrets, and template secrets in production.

---

# Part 4 — Security questions

### Q: Where do you store the tokens, and why?
**A:** The **refresh token is in an httpOnly cookie**: JavaScript can't read it, so an XSS bug can't steal the long-lived credential. It's `SameSite=Lax`, `Secure` in production, and scoped to `/api/v1/auth`. The **access token is in `localStorage`**, which was the project spec. It's short-lived, but an XSS bug could read it. The stronger option is to keep it in memory only and get a new one from the refresh cookie after each page load; my `AuthContext` already restores sessions that way, so the change would be small.

### Q: What about CSRF, given you use a cookie?
**A:** The cookie is only used by `/auth/refresh`, which returns a new access token in the response body. A cross-site attacker can trigger that request, but **can't read the response** (CORS blocks it), so they gain nothing. All data-changing endpoints need the `Authorization` header, which browsers never attach automatically, so they aren't CSRF-able. `SameSite=Lax` adds another layer. If refresh started rotating cookies or the cookie were used for other endpoints, I'd add a CSRF token or check the `Origin` header.

### Q: How do you prevent users from accessing other users' data?
**A:** Server-side scoping on every query (Part 3), returning 404 for out-of-scope IDs, and never trusting identity fields from the client: `markedBy`, `gradedBy` and `triggeredBy` always come from the verified token, and `gradeLetter` is computed by the server. A test sent a `gradedBy` and `gradeLetter: 'A'` in the body; the server ignored both.

### Q: What protects against injection?
**A:**
- **NoSQL injection:** Zod validates types before anything reaches a query, so `{"email": {"$ne": null}}` fails as "expected string". IDs are validated as 24-character hex ObjectIds.
- **Regex injection / ReDoS:** search text is escaped (`utils/regex.ts`) before use in `$regex`.
- **CSV injection:** exported text starting with `=`, `+`, `-` or `@` is neutralised.
- **XSS:** React escapes everything rendered as text; there's no `dangerouslySetInnerHTML`. `helmet` adds security headers.

### Q: What other hardening is in place?
**A:** `helmet` headers; CORS restricted to `CLIENT_URL` with credentials; a 100 kB body limit; rate limiting on login and register (20 per 15 minutes per IP); bcrypt with cost 12; the JWT algorithm pinned to HS256 and the payload shape checked at runtime; separate access and refresh secrets; production errors hide internals; passwords are `select: false` and stripped in `toJSON`, so they can't leak through a forgotten `.select()`; and the same message for a wrong email and a wrong password.

### Q: How do password changes and resets work, and how do they end other sessions?
**A:** Change password needs the current password. A wrong one returns 400, not 401, because a 401 would make the client think its session expired and try to refresh. Forgot password always returns the same message whether or not the email exists, so it can't be used to discover accounts. It creates 32 random bytes, stores only their SHA-256 hash with a 30-minute expiry, and emails the raw token in a link (printed to the console in development). Reset looks up the hash, sets the new password and deletes the token, so a link works once. To end other sessions, each user has a `tokenVersion` that every password change increases. Tokens carry the version they were issued with, and refresh refuses any mismatch. I first compared the token's issue time with `passwordChangedAt`, but JWT times are whole seconds, so a session started less than a second before a reset survived it. A test caught that; a version counter is exact.

### Q: Why can't a teacher mark an alert as read?
**A:** An alert has one `isRead` flag, and it means "the family has seen this". If staff could set it, a parent would never see an alert a teacher had already looked at. Staff get a read-only list, plus "Run at-risk check" and "New alert". A per-viewer read state would need a separate collection.

### Q: A teacher leaves the school. What happens to their access?
**A:** An admin deactivates the account. Login is refused immediately. An existing session keeps working until the access token expires (at most 15 minutes), because the refresh endpoint re-reads the user and refuses inactive accounts. For instant cut-off I'd add a token version on the user, or a session collection checked at refresh.

---

# Part 5 — Database questions

### Q: Why MongoDB for this data? Isn't it relational?
**A:** It is fairly relational, and a SQL database would work well; I'd be comfortable defending either. MongoDB suited it because most reads are "one student's documents" or "one course's documents", which map to single-collection queries with compound indexes, and the aggregation pipeline handles the statistics. What I gave up is enforced foreign keys and easy multi-document transactions, so integrity lives in code: unique indexes, refusing to delete a course with records, and the manual rollback when enrolling a student.

### Q: Explain one of your indexes.
**A:** `attendances: {studentId: 1, courseId: 1, date: -1}, unique`. It does three jobs: it **enforces** one record per student, course and day (database-level integrity, not just application logic); it's the **upsert key** for bulk marking; and it serves "this student's history in this course, newest first" directly. Field order follows equality-then-sort, and because `studentId` comes first, the same index also helps queries that filter by student only.

### Q: How do you calculate attendance percentage?
**A:** An aggregation: `$match` the student's records (and course/date range if given), then `$group` by `studentId` with `$sum: 1` for the total and `$sum: {$cond: [...]}` per status. The percentage is `(present + late) / total`. Late counts as attended, and that rule is defined once in `statsService.ts`. One gotcha: aggregation pipelines **don't cast** strings to ObjectIds the way `find()` does, so the match must use real `ObjectId`s or it silently matches nothing.

### Q: Why store `gradeLetter` when you could compute it?
**A:** It's a small, deliberate denormalisation. The grade distribution chart groups by letter, and storing it makes that a simple `$group`. Consistency is guaranteed because the letter is only ever written by the model's `pre('validate')` hook from `marks` and `maxMarks`; the client can't set it.

### Q: How do you paginate, and what are the limits?
**A:** Offset pagination: `skip((page - 1) * limit).limit(limit)` plus a `countDocuments` run in parallel, with `limit` capped at 100 (366 for the calendar, which loads a month across courses). Results are sorted on indexed fields, with a unique field last so order is stable. Offset pagination gets slower on deep pages because the database still walks the skipped documents. For large lists I'd switch to **cursor (keyset) pagination**: "give me 20 after `rollNumber > X`".

### Q: Soft delete vs hard delete?
**A:** Students are soft-deleted (`isActive: false`, and their login is deactivated too) because attendance and grades reference them; hard-deleting would orphan years of records. Lists hide inactive students by default; only admins can request them with `?isActive=false`. Courses are hard-deleted but only while unused; otherwise the API returns 409 `COURSE_IN_USE`.

### Q: What would you do about the student + user creation not being atomic?
**A:** Use a MongoDB **transaction** (`session.withTransaction`); Atlas clusters are replica sets, so transactions are available. I currently create the user, then the student, and delete the user if the student fails, which a test confirmed leaves no orphan. The gap is a crash between the two steps, which a transaction closes.

---

# Part 6 — Frontend and React questions

### Q: Explain your `useFetch` hook.
**A:** `useFetch<T>(url, deps)` returns `{data, pagination, loading, error, refetch}`. Details that matter:
- **Cancellation:** each effect run creates an `AbortController` and aborts it in the cleanup, so if the URL changes mid-request, the old response is discarded. That's the classic race in which a slow page-1 response overwrites a fast page-2 response.
- **No stale flash:** the state remembers which URL it belongs to, and `loading` is true whenever that differs from the current URL, so components never show old data as if it were current.
- **`null` URL:** skips the request, for example when a page needs an ID that isn't chosen yet.
- **Keeps previous data while refetching**, so pages dim instead of flashing empty.

### Q: Why Context for auth and not for everything?
**A:** Every component that consumes a Context re-renders when its value changes, so it's best for data that's truly global and rarely changes, like the logged-in user. I `useMemo` the context value so consumers don't re-render on unrelated parent renders. Lists and stats are page-specific server state; putting them in Context would couple pages together and cause needless re-renders.

### Q: What's the difference between `useEffect` and `useLayoutEffect`, and where did it matter?
**A:** `useEffect` runs after the browser paints; `useLayoutEffect` runs before paint, synchronously. I used `useEffect` throughout. The subtle bug I fixed (the attendance register flashing defaults) came from an effect running **after** the first paint: for one render the register showed defaults. Instead of reaching for `useLayoutEffect`, I fixed the data model: the draft records which selection it belongs to, and the UI only renders a matching draft. That's correct regardless of timing.

### Q: How did you handle forms?
**A:** Controlled inputs with local state; validation functions in `utils/validation.ts` that mirror the server's Zod rules (fast feedback, but the server stays the authority); errors shown when leaving a field and on submit; focus moved to the first invalid field; `aria-invalid` and `aria-describedby` link each error to its input. Server errors (like a duplicate roll number) are shown in a banner and the form stays open with the user's input intact.

### Q: What accessibility work did you do?
**A:** Semantic HTML (tables with captions and `scope` headers, `dl` for profile details); every input has a label; a modal with a focus trap, Escape to close and focus returned to the opener; tabs following the WAI-ARIA keyboard pattern; the attendance toggle built from real radio inputs; clickable table rows that also respond to Enter and Space; `role="alert"` for errors and `role="status"` for loading and success messages; a skip-to-content link; visible focus outlines; and reduced motion respected for skeletons and every animation. Later I added: status shown as a word plus a symbol plus a colour, calendar marks that do not rely on colour, `aria-live` toasts, hidden decorative icons, a stronger focus ring and larger targets for parents, and contrast ratios calculated against WCAG AA. An axe scan runs in the test suite on every role's layout and on the student and parent dashboards.

### Q: How do you avoid too many requests while typing in search?
**A:** `useDebounce(value, 300)` returns the value only after it hasn't changed for 300 ms; the debounced value is part of the fetch URL. A test typed "a", "as", "asha" quickly and confirmed exactly one request was sent. Changing a filter also resets to page 1, so you never land on an empty page 3.

### Q: How is the client protected if someone edits the JavaScript?
**A:** It isn't, and it doesn't need to be. Route guards and hidden buttons are UX only. Every rule is enforced by the API, so a user who unhides the "Add student" button still gets 403 from the server.

### Q: How did you build three different UIs without three apps?
**A:** After login, `useExperience` sets `data-experience="staff|student|parent"` on `<html>`. Role stylesheets override the design tokens and a few layout rules, and a few components branch on role where the content itself differs (the student dashboard, the parent's summary cards, the sidebar's emoji or plain labels). Pages, hooks and API calls are shared. I put the attribute on `<html>` rather than the app shell because modals render in a portal outside the shell and would otherwise lose the theme.

### Q: How did you implement dark mode without a flash of the wrong theme?
**A:** The theme lives in a `data-theme` attribute that CSS reads. A tiny inline script in `index.html` reads `localStorage` (falling back to `prefers-color-scheme`) and sets the attribute before React loads, so the first paint is already right. `useTheme` then keeps the attribute and storage in sync when the user toggles.

### Q: How do the parent view's tables turn into cards?
**A:** Only in CSS. The shared `Table` component puts `data-label="<column header>"` on every cell. For parents, `display: block` removes the table layout, the header row is visually hidden but kept for screen readers, and `td::before { content: attr(data-label) }` prints the label beside each value. No second component, and it works at every screen width.

### Q: How do your toasts stay accessible, and how does Undo work?
**A:** The toast region is always mounted with `aria-live="polite"`, which is what makes screen readers announce new messages; errors use `role="alert"`. Each toast has a labelled close button and a timeout that is longer when it carries an action. Undo is a callback passed with the message. For a deleted grade it posts the same values again, and it handles failure with an error toast.

### Q: Where do the student badges come from?
**A:** `utils/achievements.ts` is a pure function of the stats the dashboard already receives (attendance 95 or more earns "Attendance star", 85 or more "Regular learner", an average of 90 or more "Top scorer", 75 or more "Great marks", and "All clear" when there is data and no unread alerts). Because it is pure, it is unit-tested without a browser. I would move the thresholds to configuration if a school wanted different ones.

---

# Part 7 — Testing and quality questions

### Q: How did you test this?
**A:** With a committed Vitest suite in both projects, plus larger temporary scripts I used during development. The committed suite is 54 API tests (Supertest against a throwaway Atlas database that is created and dropped per test file, and refuses to touch any other database) and 42 UI tests (Testing Library in jsdom with the API mocked, plus an axe accessibility scan of every role's layout). It covers sign-in, sign-up and approval, password change ending old sessions, role guards, data scope for parents, students and teachers, grades, dashboards, the three role looks, toasts with Undo, and student badges. A data-flow test follows entered data to every dashboard (below). During development I also ran these larger checks:
- **API integration** against a real (in-memory) MongoDB: 89 checks over every endpoint, scoping rules, bulk attendance idempotency, statistics and alert generation.
- **Role guards:** all 29 protected routes × (no token, bad token, 4 roles) = 174 checks.
- **UI tests** with jsdom and Testing Library, through the real `App` and router: login redirects for 7 pages, all 24 role/page combinations, search debouncing, filters, the add-student form payload, the attendance register, grade entry with partial failures, alerts, reports and CSV contents.
- **Pure logic:** calendar grids, grade bands, CSV escaping, seed data invariants.
- Type checks and production builds on both ends.

### Q: What would a proper test setup look like?
**A:** I have the first half: Vitest and Supertest for the API, Testing Library and axe for components. What's missing is CI that runs both suites, the type checks and the build on every pull request, and a few Playwright end-to-end tests for the critical paths (login, take attendance, enter grades).

### Q: Tell me about a bug your tests caught.
**A:** The attendance register flash (Part 1.8). The test "pre-fills what is already saved" passed when run alone but failed in the full suite. Instead of dismissing it as flaky, I treated it as a timing bug, which it was: the register could be submitted with defaults before the saved values loaded. A newer example: the data-flow test enrolled a student and expected an empty attendance list, but the server returned a row with zero counts, which would have shown a red 0% to a new student. I fixed the views, not the test.

### Q: How did you test that data entered by one role shows up correctly for the others?
**A:** `server/tests/dataflow.test.ts` (24 steps, run in order) enters data through the real API and checks the exact numbers on each dashboard. It enrols a student as admin; the teacher takes six days of attendance (3 present, 1 late, 2 absent) and the student, the parent, the detail view and the admin and teacher dashboards all show 66.7%, with the class figure at 83.3% over 12 sessions. It enters grades of 40% and 30%, checks the 35% average and the at-risk lists, then edits, deletes and re-enters a grade and checks the average at each step (65, 90, 65, 35). It generates alerts and checks the two messages contain the real numbers, that running the check again adds nothing, and that marking one read changes the student's and parent's counts. It deactivates and reactivates the student, and it signs up and approves a student, a parent and a teacher. Each test file runs against a database created for it and dropped afterwards.

### Q: What does your accessibility testing cover, and what does it miss?
**A:** It covers structure, names, roles and ARIA, using axe-core inside Vitest on each role's layout and the student and parent dashboards. It does not cover colour contrast (jsdom has no layout engine), so I calculated contrast ratios for the palette separately, and it does not cover real assistive technology. A screen-reader pass and a Lighthouse run in a browser are still to do.

### Q: How do you make demo data reliable?
**A:** The seed uses a **seeded random number generator** (mulberry32), so every run produces identical data, and the generation is pure functions in `seed/seedData.ts`, tested without a database: 30 school days, weekdays only, no duplicate records, two alerts per student, and the two "at-risk" students really below the thresholds (about 60% attendance and about 28.5% average). Every generated document is validated against the real Mongoose schemas before it's written. The seed refuses to touch a non-empty database unless `--reset` is passed, and never runs in production.

---

# Part 8 — Behavioural and project questions

Use the **STAR** shape: Situation, Task, Action, Result. Keep each to about a minute.

### Q: What was the hardest part?
**A (example):** "Making access control consistent. *Situation:* nine endpoints needed the same 'who may see this student' rule. *Task:* make it impossible for one endpoint to forget it. *Action:* I put it in one service that returns a Mongo filter, combined into every query, and returned 404 for out-of-scope IDs. *Result:* lists, counts and pagination are all automatically correct, and a 174-case test confirmed the guards."

### Q: Tell me about a trade-off you made.
**A:** Implicit enrolment by class and section. It's simpler and always consistent, but can't model electives. I isolated it in one function so switching to an enrolments collection is a contained change.

### Q: Tell me about debugging something difficult.
**A:** The test that hung and ran out of memory (Part 1.8). I first suspected an infinite render loop in my modal. Rather than guess, I traced the API calls (the last one was the form submit, and nothing after), then profiled with `node --prof`. The profile showed almost all the time inside Node's `assert` building a diff of a DOM element. A failed equality check was trying to print the entire jsdom object graph. The app was fine; the fix was in the test. The lesson: measure first.

### Q: What would you do differently?
**A:** Start with CI and the committed test suite from day one, keep the access token in memory, use a transaction for enrolment, and model enrolment explicitly if electives were on the horizon.

### Q: How did you decide what not to build?
**A:** I followed the spec and kept extras small and justified: for example `GET /students/me` (a student needs their own ID), and a link from the parent dashboard to the detail page (parents had no other way to reach it). Bigger extras, like an admin screen for creating teachers, I listed as next steps rather than building.

### Q: How did you design for such different users?
**A:** I started from what each person is trying to do. Staff do many tasks a day, so I optimised for density and a grouped menu (Hick's law: five groups rather than ten flat links). Students are young, so I used colour, progress rings and badges to make their own numbers feel like progress. Parents want an answer, not a table, so I wrote the numbers as sentences, gave every status a word as well as a colour, kept the menu to three links, made the targets large (Fitts's law), and added a text-size button. The three looks share the same data and code, so none of them can show a different number.

### Q: Which UX principles did you apply?
**A:** I can name where each one shows up. *Clarity and simplicity:* plain labels, three-card parent summary. *Consistency:* shared tokens and components. *Feedback:* skeleton loaders, toasts, disabled states. *Error prevention:* confirm dialogs and soft deletion. *Error recovery:* retry buttons, reactivation, Undo. *User control:* cancel, log out, theme and text size. *Information hierarchy:* summary first, detail below, unread alerts first. *Accessibility:* word plus symbol plus colour, focus rings, skip link, reduced motion. *Von Restorff:* unread alerts and the active nav item stand out. *Doherty threshold:* skeletons and a debounced search keep it feeling immediate. What I did not do is user research, and I say so.

### Q: Tell me about a mistake you made and what you learned.
**A:** A bulk-edit script of mine silently rewrote a component (it replaced every `<` and `{`) because PowerShell flattened a one-item list. Type-checking caught it at once, but the project had no git history to restore from, so I rebuilt the file from earlier output. Afterwards I made edits with exact-match replacements that fail loudly, and I would put a project under version control on day one.

---

# Part 9 — Scaling and "what would you change" questions

### Q: How would this scale to 100 schools?
**A:**
- **Multi-tenancy:** add `schoolId` to every collection, put it first in every compound index, and add it to the access scope filter. That's one function to change.
- **API:** it's stateless (JWT), so run several instances behind a load balancer. Move the rate limiter's counters to Redis, so the limit is shared across instances.
- **Database:** the indexes already cover the hot queries; move to cursor pagination; consider pre-computed daily attendance summaries if dashboards get slow.
- **Jobs:** run alert generation on a schedule (a queue such as BullMQ) instead of on demand.
- **Caching:** cache dashboard responses for a minute or two; they don't need to be real-time.

### Q: How would you add notifications (email or push when an alert is raised)?
**A:** Emit an event when `generateAlerts` creates alerts, and have a worker send emails through a provider. Keep it out of the request path so a slow email provider can't slow down the API, and retry failures from the queue.

### Q: How would you deploy it?
**A:** The client is static files (Vite build) on a CDN such as Netlify, Vercel or S3 + CloudFront. The API runs as a Node service (Render, Railway, a container on ECS or Cloud Run) with env vars from the platform's secret store. Atlas with an IP allow-list or private networking. If the client and API are on different sites, the refresh cookie needs `SameSite=None; Secure`, or both should go under one domain (e.g. `app.school.com` and `api.school.com`).

### Q: What would you change about authentication for production?
**A:** Store a session ID in each refresh token and rotate it on every refresh, with reuse detection (if an old token comes back, revoke the whole session family); keep the access token in memory only; add account lockout or a CAPTCHA after repeated failures; add password reset; and add an admin screen to create staff accounts.

### Q: How would you monitor it?
**A:** Structured JSON logs instead of `morgan` text, a request ID on every log line, error tracking (Sentry), uptime checks on `/health`, and Atlas performance alerts for slow queries.

---

# Part 10 — Cheat sheet

| Thing | Value | Where |
|-------|-------|-------|
| Roles | admin, teacher, student, parent | `server/src/types/index.ts` |
| Access token lifetime | 15 minutes | `JWT_EXPIRES_IN` |
| Refresh token lifetime | 7 days, httpOnly cookie, path `/api/v1/auth` | `JWT_REFRESH_EXPIRES_IN`, `utils/cookies.ts` |
| JWT algorithm | HS256, pinned on verify | `utils/jwt.ts` |
| bcrypt cost | 12 (max password 72 characters) | `models/User.ts` |
| Login/register rate limit | 20 per 15 minutes per IP | `routes/authRoutes.ts` |
| Body size limit | 100 kB | `app.ts` |
| Attendance threshold | below 75% (needs 5+ records) | `services/statsService.ts`, `alertService.ts` |
| Grade threshold | average below 40% | `services/statsService.ts` |
| Grade bands | A ≥ 90, B ≥ 80, C ≥ 70, D ≥ 60, else F | `models/Grade.ts` |
| Attendance % rule | (present + late) / total | `services/statsService.ts` |
| Page size cap | 100 (366 for attendance history) | `utils/query.ts` |
| Report row cap | 2,000 | `services/reportService.ts` |
| Bulk attendance cap | 200 students per request | `models/Attendance.ts` |
| DB retry | 5 attempts, backoff 2, 4, 8, 16 s; no retry on bad credentials | `config/db.ts` |
| Search debounce | 300 ms | `hooks/useDebounce.ts` |
| Breakpoints | mobile ≤ 640px, tablet 641–1024px, desktop ≥ 1025px | `styles/layout.css` |
| Tests | 54 API tests (Vitest + Supertest, throwaway Atlas DB per file) and 42 UI tests (Vitest + Testing Library + axe-core) | `server/tests/`, `client/src/__tests__/` |
| Roles to looks | admin, teacher: staff (15px); student: playful (Nunito); parent: simple (18px, A+ gives 20 or 22px) | `styles/experience-*.css` |
| Browser keys | `sms-theme`, `sms-text-size`, `sms-hint-dismissed-<role>` | `localStorage` |
| Toast timing | success 5 s, info 6 s, error 9 s, with an action 10 s | `context/ToastContext.tsx` |
| Hidden columns | Secondary table columns hidden at 900px and below (not for parents) | `styles/feedback.css` |
| Badge thresholds | Attendance 95 and 85; average 90 and 75; All clear needs data and 0 unread | `utils/achievements.ts` |
| Parent status words | Attendance: Good at 75 or more. Marks: Good at 60 or more, Could be better at 40 or more, else Needs attention | `components/dashboard/ParentView.tsx` |
| Contrast fixes | Student navbar gradient end 2.68 to 5.3:1; dark-mode button 4.47 to 5.0:1 | `styles/experience-student.css`, `globals.css` |
| Seed data | 10 users, 5 students, 3 courses, 3 class assignments, 240 attendance, 16 grades, 10 alerts; password `Demo@1234` | `server/src/seed/` |

**Status codes you'll be asked about:** 400 malformed input or bad ID · 401 not authenticated / token invalid or expired · 403 authenticated but role not allowed · 404 not found **or out of your scope** · 409 duplicate or conflict (email taken, course in use) · 413 body too large · 422 validation failed · 429 rate limited · 500 unexpected (details hidden in production).
