# Presenting the Student Monitoring System

How to demo this project in an interview so it lands well: what to prepare, what to say first, which flows to show and in what order, what to point out in each, how each part is built, and what every role can do.

This guide covers the **presentation**. For likely interview questions and full answers, use [INTERVIEW_GUIDE.md](./INTERVIEW_GUIDE.md). For setup and the API reference, use [README.md](./README.md).

---

## Contents

1. [The golden rules](#1-the-golden-rules)
2. [Prepare before the interview](#2-prepare-before-the-interview)
3. [Open with the pitch](#3-open-with-the-pitch)
4. [The demo script](#4-the-demo-script-1215-minutes)
5. [Shorter and longer versions](#5-shorter-and-longer-versions)
6. [What each role can do](#6-what-each-role-can-do)
7. [Every feature and how it is built](#7-every-feature-and-how-it-is-built)
8. [The highlights that impress](#8-the-highlights-that-impress)
9. [The code walkthrough](#9-the-code-walkthrough)
10. [Talking about limits honestly](#10-talking-about-limits-honestly)
11. [If something goes wrong during the demo](#11-if-something-goes-wrong-during-the-demo)
12. [One-page cheat sheet](#12-one-page-cheat-sheet)

---

## 1. The golden rules

1. **Tell a story, not a feature list.** Follow one problem from start to finish: a student starts slipping, the teacher records it, the system flags it, and the parent sees it and prints a report. Every click should move that story forward.
2. **Show, then explain.** Click first, then say in one sentence how it works underneath. "This register can be submitted twice safely, because the server upserts on a unique key."
3. **Prove the security instead of claiming it.** Open a page you are not allowed to see, and show the 403. Show the httpOnly cookie in DevTools. Interviewers remember proof.
4. **Name the trade-off.** For every design choice, say what you gave up. That is what separates a senior answer from a junior one.
5. **Stop and invite questions.** After each section, pause: "Do you want me to go deeper into how that works?" Let the interviewer steer you toward what they care about.
6. **Be honest about limits.** Say what isn't done before they find it, and say how you would do it (section 10).

---

## 2. Prepare before the interview

### The day before

- [ ] **Fresh demo data.** In `server/`, run `npm run seed -- --reset`.
  - This **deletes everything** in the `student_monitoring` database (users, students, courses, attendance, grades, alerts, class assignments) and reseeds it. Only do it if you don't need the data you entered by hand.
  - It also creates the teacher class assignments: Vikram for 10-A and 9-B, Neha for 10-A.
  - If you don't want to reset, assign those classes yourself on the **Classes** page before the demo, or do it live as part of Flow 3.
- [ ] **Start both servers** and check that they work:
  - `cd server && npm run dev` should print `MongoDB connected` and `Server listening on http://localhost:5000`.
  - `cd client && npm run dev` should serve <http://localhost:5173>.
- [ ] **Atlas network access** allows the network you'll be on (Atlas → Network Access). A new Wi-Fi network means a new IP address.
- [ ] **Do a full dry run** of section 4 once, out loud, with a timer.

### Browser setup (important)

Each browser keeps **one** login: the access token is in `localStorage` and the refresh cookie is per browser. Two tabs in the same browser share one session. To show several roles side by side, use **separate browser windows that don't share storage**:

| Window | Signed in as | Why |
|--------|--------------|-----|
| Chrome (normal) | Admin: `admin@school.demo` | Approvals, classes, school-wide view |
| Chrome Incognito | Teacher: `vikram.iyer@school.demo` | Attendance, grades, alerts |
| Edge or Firefox | Parent: `rajesh.sharma@parent.demo` | Child's dashboard, report card |
| A second Incognito/private window later | The new sign-up | Approval flow |

Every seeded password is **`Demo@1234`**.

Also open:
- The **server terminal**, visible in a corner. Password reset links appear there.
- **DevTools → Application → Cookies** in one window, ready to show the refresh cookie.
- The **code editor**, with the files from section 9 already open in tabs.

### The demo characters

The demo data is the same on every run. Learn these names:

| Person | Role | Why they're useful in the demo |
|--------|------|--------------------------------|
| Asha Menon | Admin | Sees everything |
| Vikram Iyer | Teacher | Teaches Mathematics 10-A and English 9-B |
| Neha Kapoor | Teacher | Teaches Science 10-A; use her to prove a teacher can't touch another teacher's course |
| Rajesh Sharma | Parent | Father of **Aarav** (strong) and **Diya** (low attendance, about 60%) |
| Sunita Verma | Parent | Mother of Kabir, **Ananya** (low grades, about 28%) and Rohan |
| Diya Sharma | Student, 10-A | Gets flagged for attendance |
| Ananya Verma | Student, 9-B | Gets flagged for grades |

---

## 3. Open with the pitch

Say this before touching the keyboard. Practise until it takes about 60 seconds.

> "This is a student monitoring system for schools, built with the MERN stack in TypeScript end to end. The problem it solves is that schools usually notice a struggling student too late: attendance is on paper, grades are in another system, and parents find out at the end of term.
>
> Here, teachers take attendance and enter grades in one place, the system flags any student below 75% attendance or a 40% average, and parents see their own child's data straight away, including a printable report card.
>
> There are four roles (admin, teacher, student and parent), and the part I'm proudest of is the access control. Every request is checked twice: once for the role, and once for *which records* you may see. So a teacher only ever sees students in classes they teach, and a parent only their own children. I'll show you that, and then a couple of the engineering decisions behind it."

Then show the architecture in one sentence, pointing at the diagram in INTERVIEW_GUIDE.md section 1.4 if you can share your screen:

> "React and Vite on the front, an Express 5 REST API in the middle with routes, controllers and services, and MongoDB Atlas behind it, with Zod validating everything that comes in."

---

## 4. The demo script (12–15 minutes)

Each flow lists **what to click**, **what to say**, and **what's under the hood**. If time is short, flows 1, 4, 6, 7 and 8 carry the story.

### Flow 1: Admin overview (1 minute)

**Click:** sign in as the admin → Dashboard.

**Say:** "The admin sees the whole school: students, teachers, courses, unread alerts and pending sign-ups, plus attendance by class and the grade distribution."

**Point at:** the five stat cards, the bar chart (attendance % per class) and the pie chart (A–F).

**Under the hood:** "This is one endpoint, `GET /dashboard`, that returns a different payload per role. The server runs the aggregations in parallel. The attendance chart groups by course *first* and only then joins course details, so the join touches a few courses, not every attendance row."

---

### Flow 2: Sign-up and admin approval (2 minutes)

**Click:**
1. In a fresh private window, go to the login page → **Create an account**. Choose **Student**, enter a name and email, password `Passw0rd1`, class `10`, section `A`, and a date of birth → **Request account**. The "Request submitted" screen appears.
2. Try to sign in with that account. The message says *"Your account is waiting for administrator approval."*
3. As the admin, open **Approvals** (the dashboard count went up). Click **Approve**. The class details the student typed are pre-filled; enter a roll number, optionally pick a parent → **Approve**.
4. Back in the private window, sign in. It works, and the student has a dashboard.

**Say:** "Anyone can request an account, but it can't be used until an admin approves it, and you can never request the admin role. Approving a student also creates their student profile, because the school assigns the roll number."

**Under the hood:**
- The account is stored with `status: 'pending'`, and sign-up returns **no token**.
- Login checks the status only *after* the password, so a stranger can't use the login form to find pending accounts.
- Approval is a **conditional update** (`status: 'pending'` in the filter), so two admins can't both act on the same request.
- A rejected person can apply again with the same email.

---

### Flow 3: Classes, teachers and courses (1.5 minutes)

**Click:**
1. As the admin, open **Classes**. Each card shows a class's students, assigned teachers and courses.
2. If needed, **Assign teacher** (Vikram → 10-A).
3. As Vikram, open **Classes** → **Add course** → pick 10-A → name `Statistics`, code `STA-10A` → **Add course**.
4. Mention that Vikram can't add a course to a class he isn't assigned to. The server returns 403 `NOT_ASSIGNED`, and the dropdown only offers his own classes.

**Say:** "Admins assign teachers to classes. A teacher can then add courses to those classes and automatically teaches them. Students never need to be enrolled one by one: a student is in every course of their class and section, so the new course already has the whole class in it."

**Under the hood:**
- Enrolment is defined in exactly one function, `enrolledFilter()`, and every feature uses it.
- The trade-off: no electives. "If electives were needed, I'd add an enrolments collection and change only that function and the access scope."

---

### Flow 4: Taking attendance (1.5 minutes)

**Click:** as Vikram → **Attendance** → Mathematics (10-A) → today. Mark Diya **Absent** and one student **Late** (the counts update live) → **Submit attendance**. Change one status and submit again: the banner says *"Attendance for this date was already recorded"*, and the result shows "0 new, N updated". Scroll down to the statistics table: Diya is in red, below 75%.

**Say:** "One request saves the whole register. Submitting the same day again updates it instead of duplicating it."

**Under the hood:**
- `bulkWrite` with upserts on a **unique index** `(studentId, courseId, date)`. That makes the operation **idempotent**, so a retry after a network error is safe.
- Dates are stored as UTC midnight, so "5 March" is one value in every time zone.
- **A bug I found and fixed here:** the register briefly showed everyone as "present" before the saved values loaded, so a quick click could have overwritten real attendance. Now the draft remembers which course and date it belongs to, and only renders when that matches.

---

### Flow 5: Grades, and correcting a mistake (1.5 minutes)

**Click:** **Grades** → Mathematics → Quiz → type marks for a few students. The letter appears as you type. Type one value over the maximum and press Submit: that row is highlighted and nothing is sent. Fix it → **Submit grades**. Switch to **View submitted** → **Edit** on a grade, change `8` to `80`. The preview shows *"New grade: B (was F)"* → Save.

**Say:** "Teachers enter a class's marks in one go, and mistakes can be corrected. The letter grade is always computed by the server, never sent by the browser."

**Under the hood:**
- The letter is set in a Mongoose `pre('validate')` hook from marks ÷ maxMarks.
- Edit **loads and saves** the document instead of `findByIdAndUpdate`, because update queries skip that hook.
- The grading teacher always comes from the token. A teacher can only edit grades in courses they teach.
- Saving uses one request per student with `Promise.allSettled`: saved rows lock, and failed rows keep their marks and show the reason.

---

### Flow 6: The early-warning alerts (1.5 minutes)

**Click:** as Vikram → **Alerts** → **Run at-risk check**. The banner reports how many students were checked and how many alerts were created. Then **New alert** → pick a student → type **Behaviour** → write a message → **Raise alert**.

**Say:** "This is the core of the product: it turns attendance and grades into early warnings. The check flags anyone under 75% attendance or a 40% average, and teachers can also raise an alert by hand, for example about behaviour."

**Under the hood:**
- The check aggregates every visible student's attendance and grades in a few queries, not one per student.
- It ignores students with fewer than 5 sessions, so a single absence on day one doesn't fire.
- It skips students who already have an **unread** alert of the same type, so running it twice creates nothing new.
- **Staff can't mark alerts read.** That flag means "the family has seen this"; if a teacher could set it, the parent would never see the alert.

---

### Flow 7: The parent's view and the report card (2 minutes)

**Click:** as Rajesh (parent) → Dashboard → switch between **Aarav** and **Diya** with the child selector. Diya's attendance card is amber, and her alerts are listed unread first. Go to **Alerts** and click an alert to mark it read. Then **Printable report card →**.
- Show the A4 sheet: student details, the summary row, each subject with its teacher, attendance (present/late/absent) and each assessment, values below the minimum in **bold red**, recent alerts and signature lines.
- Pick a date range to show one term → **Print / Save as PDF**. The print preview shows a clean page without the app's menus.

**Say:** "Parents see only their own children. The report card is a print-ready page; the browser saves it as a PDF, so there's no PDF library and nothing to install."

**Under the hood:**
- One endpoint builds the whole card.
- It includes courses from before a section change, so no history is hidden.
- `@media print` CSS hides the toolbar and sets A4 margins, and `break-inside: avoid` keeps table rows from splitting across pages.
- The red is also bold, so it still shows in black-and-white print.

---

### Flow 8: Proving the security (2 minutes) — *don't skip this one*

Do these quickly, one after another:

1. **Role guard:** as Vikram, type `/approvals` in the address bar. The 403 page appears. "The page is hidden from the sidebar, but more importantly the API refuses it. Hiding a button isn't security."
2. **Data scope:** as Rajesh, open a student URL that belongs to Sunita's family (copy Ananya's link from the admin window). The result is "Student not found". "That's a 404, not a 403. A 403 would confirm the record exists, so you could probe IDs. This is called preventing IDOR."
3. **Another teacher's course:** as Neha, try to open Vikram's Mathematics course statistics (or say it): 403 "You do not teach this course".
4. **The cookie:** open DevTools → Application → Cookies. `refreshToken` is **HttpOnly**, scoped to `/api/v1/auth`, `SameSite=Lax`. "JavaScript can't read the long-lived credential, so an XSS bug can't steal it. The access token expires after 15 minutes."
5. **Sign-out everywhere (optional):** sign in as the same teacher in two windows. In one, go to **Account → Change password**. The other window keeps working until its 15-minute access token expires. To show the sign-out straight away, in that window open DevTools → Application → Local Storage, delete `accessToken`, and reload: the refresh is refused and it lands on the login page. "Every password change increases a token version on the user, and refresh refuses older versions. The short access token is the trade-off: it isn't checked against the database on every request."

---

### Flow 9: Reports and CSV export (1 minute, optional)

**Click:** as the admin → **Reports** → **Student Performance**. Diya and Ananya are marked "At risk". Filter by class → **Export CSV** → open the file in Excel.

**Under the hood:** "The CSV is generated in the browser from the same column definitions as the table, so the export always matches the screen. It follows the CSV standard, adds a byte-order mark so Excel reads accented names, and blocks **CSV injection**: a cell starting with `=`, `+`, `-` or `@` could run as a formula in Excel, so it's escaped."

---

### Flow 10: Forgot password (30 seconds, optional)

**Click:** log out → **Forgot password?** → enter `rajesh.sharma@parent.demo`. The neutral message appears. Show the reset link printed in the **server terminal** → open it → set a new password → sign in.

**Say:** "The response is the same for any email, so it can't be used to discover accounts. Only a SHA-256 hash of the token is stored, the link works once and expires after 30 minutes, and in production it would be emailed through SMTP."

---

### Flow 11: Three looks, one codebase (1.5 minutes, optional)
**Click:** sign in as `aarav.sharma@student.demo` (colourful tiles, badges, emoji nav) â†’ log out â†’ `sunita.verma@parent.demo` (big text, three-link nav, plain sentences; press **A+**; open **See full profile** to show tables as cards) â†’ log out â†’ `vikram.iyer@school.demo` (compact grouped sidebar, dense tables). Toggle dark mode on any of them.
**Say:** "Different people use this for different reasons, so the same data is presented three ways. Students get something friendly and rewarding, parents get plain words and large targets, and staff get a dense, structured workspace."
**Under the hood:**
- After login `data-experience` is set on `<html>` from the role, and role CSS overrides the design tokens. There is no duplicated page logic.
- Parent tables become cards with a `data-label` on every cell, in CSS only.
- Student badges are computed on the client from numbers the dashboard already has.
- Status is always a word plus a symbol plus a colour, and I checked the palette's contrast against WCAG AA.

**Bonus:** delete a grade (Grades â†’ View submitted) and press **Undo** in the toast. It recreates the grade with the same values.
---
### Close (30 seconds)

> "So that's the full loop: data captured once, turned into warnings, and visible to exactly the right people. If I had more time, the next three things I'd do are run the test suite in CI, deploy it with a public link, and run the at-risk check automatically after every save, emailing the parent. Which part would you like me to go deeper on?"

---

## 5. Shorter and longer versions

| Time available | Do this |
|----------------|---------|
| **3 minutes** | Pitch (60 s) → Flow 4 attendance → Flow 6 run the check → Flow 7 parent and report card → one security proof (the 403 page) |
| **5–7 minutes** | Pitch → Flows 1, 4, 6, 7, 8 |
| **10 minutes** | Pitch → Flows 1, 2, 4, 5, 6, 7, 8 |
| **15+ minutes** | Everything, plus 3–5 minutes of code walkthrough (section 9) |
| **"Just show me the code"** | Skip the demo and go straight to section 9: `accessScope.ts`, `axios.ts` and `attendanceController.ts` tell most of the story |

---

## 6. What each role can do

### Summary

| Capability | Admin | Teacher | Student | Parent |
|------------|:-----:|:-------:|:-------:|:------:|
| Sign up (pending until approved) | — (no self sign-up) | ✅ | ✅ | ✅ |
| Approve / reject sign-ups | ✅ | | | |
| Enrol a student directly (creates the login) | ✅ | | | |
| Edit / deactivate / reactivate students | ✅ | | | |
| See students | All | Their classes only | Themselves | Their children |
| Assign teachers to classes | ✅ | | | |
| Add courses | Any class, any teacher | Only classes they're assigned to | | |
| Edit / delete courses | ✅ | | | |
| Take and correct attendance | ✅ | Their courses | | |
| Enter, edit, delete grades | ✅ | Their courses | | |
| Run the at-risk check | ✅ (everyone) | ✅ (their students) | | |
| Raise an alert by hand (incl. behaviour) | ✅ | ✅ (their students) | | |
| See alerts | All | Their students | Own | Children's |
| Mark an alert as read | | | ✅ | ✅ |
| Dashboard | School-wide | Their courses | Own stats | Per child |
| Reports + CSV export | ✅ | Their courses | | |
| Report card (print / PDF) | Any student | Their students | Own | Children's |
| Change password / forgot password | ✅ | ✅ | ✅ | ✅ |

### Admin

- **Dashboard:**
  - Cards: total students, teachers, courses, unread alerts, pending approvals.
  - Charts: attendance % by class, grade distribution.
- **Approvals:** the queue of pending sign-ups, oldest first, with what each person entered.
  - Approve a student by confirming class and section, assigning a roll number and optionally a parent.
  - Approve a parent and optionally tick their children.
  - Approve a teacher and optionally tick their classes.
  - Reject, with a confirmation step; a Rejected list is kept.
- **Students:** search by name or roll number, filter by class and section, paginate, and show deactivated students. **Add student** creates the login and the profile in one step.
- **Student page:**
  - The profile, then Attendance (stats, monthly calendar, records), Grades (by course, with averages) and Alerts tabs.
  - **Edit**, **Deactivate / Reactivate**, **Report card**.
- **Classes:** every class with its students, teachers and courses.
  - **Assign teacher**, remove a teacher.
  - **Add course** to any class, including a brand-new class.
  - Edit or delete any course.
- **Attendance and Grades:** the same tools as teachers, for any course.
- **Alerts:** all alerts, **Run at-risk check** for the whole school, **New alert**.
- **Reports:** Attendance Summary, Grade Summary and Student Performance, filtered by class, section, course and dates, with **CSV export**.
- **Account:** change password.

### Teacher

- **Dashboard:** my courses, whether today's attendance is marked ("2 of 3 courses"), pending grades, and a 30-day attendance trend.
- **Students:** only students in classes they're assigned to or teach.
- **Classes:** their classes; **Add course** only where they're assigned.
- **Attendance:**
  - Pick a course and date, mark present, late or absent per student (or **Mark all present**), and submit.
  - A day that was already taken loads its saved statuses, and the button changes to "Update attendance".
  - A per-student percentage table is shown below.
- **Grades:**
  - Enter marks for the whole class, with a live letter preview and partial-failure handling.
  - **View submitted** lists existing grades, with **Edit** and **Delete**.
- **Alerts:** their students' alerts, **Run at-risk check**, **New alert**.
- **Reports:** limited to their own courses, with CSV export.
- **Student page and report card:** for their students.

### Student

- **Dashboard:** attendance %, average grade, unread alerts, and average grade per subject (chart).
- **Alerts:** their alerts; click one to mark it read; filter by unread or type.
- **Report card:** in the sidebar, printable, with a date range.

### Parent

- **Dashboard:** a child selector, then the child's attendance %, average, alerts (unread first), and links to the full record and report card.
- **Student page:** the child's attendance calendar, grades by course and alerts.
- **Alerts:** all their children's alerts, labelled with the child's name; click to mark read.
- **Report card:** for each child.

---

## 7. Every feature and how it is built

Use this when asked "how did you build X?". Each row names the mechanism and the file.

### Authentication and accounts

| Feature | How it works | Where |
|---------|--------------|-------|
| Login | bcrypt (cost 12) compare. Returns a 15-minute access token in the body and sets a 7-day refresh token as an httpOnly cookie. The same error for a wrong email or a wrong password | `authController.ts` |
| Silent refresh | An Axios interceptor catches a 401, calls `/auth/refresh` once (single-flight, so 5 failing requests share 1 refresh) and retries the original request | `client/src/api/axios.ts` |
| Restore on reload | `AuthContext` calls `/auth/me`; if the token has expired, the interceptor refreshes it from the cookie | `AuthContext.tsx` |
| Sign-up and approval | `status: pending` with no token. Admin approve or reject is a conditional update. Approving a student creates the profile, a parent links children, a teacher gets classes | `authController.ts`, `userController.ts` |
| Change password | Needs the current password (400, not 401, if wrong); increases `tokenVersion`; this session gets new tokens | `authController.ts` |
| Forgot / reset | 32 random bytes, only the SHA-256 hash stored, 30-minute expiry, single use, the same reply for any email. The link is emailed with nodemailer, or printed in development | `authController.ts`, `utils/mailer.ts` |
| Ending other sessions | Each user's `tokenVersion` goes into every token; refresh refuses a mismatch | `utils/jwt.ts`, `authController.ts` |
| JWT hardening | Algorithm pinned to HS256, the payload shape checked at runtime, separate access and refresh secrets | `utils/jwt.ts` |
| Rate limiting | 20 attempts per 15 minutes on login, sign-up and the password endpoints | `routes/authRoutes.ts` |

### Access control

| Feature | How it works | Where |
|---------|--------------|-------|
| Role guards | `requireRole('admin', 'teacher')` on each route returns 403 | `middleware/auth.ts`, `routes/*` |
| Data scope | `studentScope(user)` returns a Mongo filter (teacher: assigned and taught classes; parent: their children; student: self), combined into every query. Out of scope returns 404 | `services/accessScope.ts` |
| Course ownership | `loadCourseForUser()`: admin any course, a teacher only their own (403) | `services/accessScope.ts` |
| UI guards | One file maps pages to roles; both the router and the sidebar read it; the wrong role shows the 403 page; logged out redirects to login and back | `config/access.ts`, `ProtectedRoute.tsx` |

### School data

| Feature | How it works | Where |
|---------|--------------|-------|
| Enrolment | Implicit: same class and section. One function, `enrolledFilter()` | `services/accessScope.ts` |
| Class assignments | A `ClassAssignment` collection with a unique `(teacherId, class, section)` index | `models/ClassAssignment.ts` |
| Bulk attendance | `bulkWrite` upserts on a unique `(student, course, date)` index, so it's idempotent; dates are UTC days | `attendanceController.ts` |
| Grades | The letter is computed in a `pre('validate')` hook; edits load and save so the hook runs | `models/Grade.ts`, `gradeController.ts` |
| Soft delete | Students get `isActive: false` and their login is disabled too; history stays; reactivation restores both | `studentController.ts` |
| Course delete | Refused with 409 while attendance or grades exist | `courseController.ts` |
| At-risk check | Aggregations per student; under 75% (with 5+ sessions) or under 40%; skips students with an existing unread alert of the same type | `services/alertService.ts` |
| Dashboards | One endpoint, a payload per role (a discriminated union on `role`), queries run in parallel | `services/dashboardService.ts` |
| Reports | Three report types with filters, teacher scope and a 2,000-row cap | `services/reportService.ts` |
| Report card | One endpoint collects profile, per-course attendance and grades, overall totals and recent alerts; it includes old courses after a section change | `services/reportCardService.ts` |
| Demo data | A seeded random generator (the same data every run), validated against the real schemas, refuses production, needs `--reset` for a non-empty database | `seed.ts`, `seed/seedData.ts` |

### Frontend engineering

| Feature | How it works | Where |
|---------|--------------|-------|
| Data fetching | `useFetch<T>(url)`: cancels stale requests with `AbortController` and never shows the previous URL's data as current | `hooks/useFetch.ts` |
| Search | Waits 300 ms after typing stops, so one request per search, not one per keystroke | `hooks/useDebounce.ts` |
| Loading states | Skeletons shaped like the real content; respects reduced-motion settings | `components/ui/Skeleton.tsx` |
| Accessible components | Modal (focus trap, Escape to close, focus returned), Tabs (arrow keys), toggles built from real radio buttons, labelled errors | `components/ui/*` |
| CSV export | Standard quoting, a byte-order mark for Excel, a formula-injection guard | `utils/csv.ts` |
| Printing | A4 page CSS, toolbar hidden in print, rows kept whole | `styles/report-card.css` |
| Responsive layout | Desktop, tablet (641–1024px) and mobile (640px and below, where the sidebar becomes a scrollable strip) | `styles/layout.css` |
| Styling | Plain CSS with design tokens in CSS variables; no UI library | `styles/*` |
| Role-based look | After login `data-experience` (staff, student or parent) is set on `<html>` and role CSS overrides the tokens. Staff: compact, grouped sidebar. Student: playful, Nunito font via `@fontsource`, progress rings, badges worked out on the client. Parent: large text with an A+ button, three-link nav, plain sentences, tables shown as cards | `styles/experience-*.css`, `hooks/useExperience.ts`, `utils/achievements.ts` |
| Light/dark theme | Toggle saved in `localStorage`, defaults to the OS setting, applied before first paint to avoid a flash | `hooks/useTheme.ts`, `index.html` |
| Feedback | Toasts with `aria-live` and an optional Undo (grade delete, student deactivate); empty states that say what to do next | `context/ToastContext.tsx`, `components/ui/EmptyState.tsx` |
| Accessibility | Skip link, focus rings, status shown as word + symbol + colour, calendar marks, reduced-motion support, contrast checked against WCAG AA | `styles/*`, `components/ui/*` |

### Robustness

| Feature | How it works | Where |
|---------|--------------|-------|
| Validation | Zod on every body and query (it trims, coerces and types the data); Mongoose as a second layer | `models/*`, `middleware/validate.ts` |
| Errors | One handler maps each error type to a status: 400, 401, 403, 404, 409, 413, 422, 429 or 500. Internals are hidden in production | `middleware/errorHandler.ts` |
| Configuration | Env validated at start-up; catches placeholder values; refuses template secrets in production | `config/env.ts` |
| Database start-up | 5 retries with backoff (2, 4, 8, 16 s); stops immediately on wrong credentials | `config/db.ts` |
| Injection | Search text is regex-escaped, and IDs are validated as ObjectIds | `utils/regex.ts`, `utils/zod.ts` |

---

## 8. The highlights that impress

If you only get to say five technical things, say these. Each one is a short story with a reason behind it.

1. **Two-layer access control.** "Route guards answer *can this role use this endpoint*; a data-scope filter answers *which records*. The filter is built into the query, so lists, counts and pagination are automatically correct, and out-of-scope IDs return 404 to prevent probing."
2. **Silent, single-flight token refresh.** "Short access token, httpOnly refresh cookie, and one shared refresh when several requests expire at once. The refresh call uses a separate Axios instance so it can't loop."
3. **Idempotent bulk attendance.** "Upserts on a unique index. Submitting twice or retrying after a dropped connection gives the same result."
4. **The server owns derived and identity fields.** "The grade letter, `gradedBy`, `markedBy` and `triggeredBy` are never taken from the browser."
5. **Ending sessions after a password change.** "I first compared token timestamps, but JWT times are whole seconds, so a session started just before a reset survived it. A test caught that, and I switched to an exact version counter." *This shows you test your own work and learn from it.*

Other strong points, if they come up:
- The attendance register race condition (Flow 4) and how it was found.
- CSV injection protection.
- Forgot-password that doesn't reveal which emails exist.
- An accessible modal and tabs without a component library.
- Deterministic seed data, so the demo is the same every time.

---

## 9. The code walkthrough

If they ask to see code, open these in this order. Spend about 30 to 60 seconds on each and say what problem it solves before scrolling.

| # | File | What to point at | One-line story |
|---|------|------------------|----------------|
| 1 | `server/src/app.ts` | Middleware order, `/api/v1/*` routers, error handler last | "Security headers, CORS, size limit, then routes, then one error handler" |
| 2 | `server/src/routes/gradeRoutes.ts` | `verifyToken` → `requireRole` → `validate(schema)` → controller | "Every route reads like its access rule" |
| 3 | `server/src/services/accessScope.ts` | `studentScope()` switch per role, `findAccessibleStudent()` returning 404 | "The one place that decides who sees which student" |
| 4 | `server/src/controllers/attendanceController.ts` | `bulkWrite` with `upsert: true` | "Idempotent register saving" |
| 5 | `server/src/models/Grade.ts` | `pre('validate')` computing `gradeLetter`, rejecting marks above the maximum | "Derived data owned by the model" |
| 6 | `server/src/middleware/errorHandler.ts` | Mapping of error types to status codes | "Consistent errors, no leaked internals" |
| 7 | `client/src/api/axios.ts` | Request interceptor, `refreshInFlight`, `_retried` flag | "Silent refresh, once, shared" |
| 8 | `client/src/hooks/useFetch.ts` | `AbortController`, `forUrl` | "No stale responses, no stale flashes" |
| 9 | `client/src/config/access.ts` + `ProtectedRoute.tsx` | Page → roles map; the three guard states | "One source of truth for the UI's rules" |
| 10 | `client/src/utils/csv.ts` | `FORMULA_START`, quoting, BOM | "A real-world security detail most people miss" |

---

## 10. Talking about limits honestly

Interviewers respect "here's what I'd do next" far more than pretending something is finished. Say these calmly and pair each with its fix:

| Limit | What to say |
|-------|-------------|
| No CI or end-to-end tests | "There's a committed Vitest suite: 30 API tests with Supertest against a throwaway Atlas database, and 40 UI tests with Testing Library and an axe accessibility scan. What's missing is CI to run them on every push, and a few Playwright end-to-end tests." |
| Access token in `localStorage` | "It's short-lived and the long-lived token is httpOnly, but an XSS bug could read it. I'd keep it in memory only; the reload path already works from the cookie." |
| Sessions can't be revoked one at a time | "A password change ends all of them through the token version. Revoking a single device would need a stored session ID per refresh token." |
| No electives | "Enrolment is by class and section. It's isolated in one function, so an enrolments collection would be a contained change." |
| One read flag per alert | "The flag means 'the family has seen it', which is why staff can't set it. Per-person read state would need its own collection." |
| Enrolment without a transaction | "Creating the login and the profile is undone by hand if the second step fails. Atlas supports transactions, and I'd use one." |
| Email needs SMTP | "Reset links are printed to the console in development; production just needs SMTP settings." |
| Not deployed | "It's deployable as-is: static client on a CDN, API on Render or Cloud Run. Cross-site hosting needs `SameSite=None; Secure` on the cookie, or both under one domain." |

---

## 11. If something goes wrong during the demo

Stay calm, narrate, and keep moving. Recovering well is itself impressive.

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| The server stops with "MONGODB_URI…" | `.env` changed | Check `server/.env`; the message says exactly which variable |
| "MongoDB connection failed… retrying" | Network not allowed in Atlas | Atlas → Network Access → add the current IP, then restart |
| The login works but you're bounced back | Signed in as another role in the same browser | Use a separate browser or private window per role |
| "Too many attempts, try again later" | The rate limiter (20 per 15 minutes per IP) | Wait, or restart the server (the limiter is kept in memory) — and mention it's a feature |
| Teacher sees "You have no courses yet" | No class assignment or course | Admin → Classes → Assign teacher, then add a course |
| The at-risk check creates 0 alerts | Those students already have unread alerts of that type | Say it's intended ("no duplicates"), or mark one read as the parent and run it again |
| Charts are empty | Fresh database without the seed | `npm run seed -- --reset` (deletes current data) |
| No reset email | SMTP not configured | The link is in the server terminal |

---

## 12. One-page cheat sheet

**Pitch:** MERN plus TypeScript; attendance and grades turned into early warnings; four roles; two-layer access control; a printable report card.

**Demo order:** Admin dashboard → Sign-up and approval → Classes and courses → Attendance (idempotent) → Grades (edit, letter recomputed) → Run at-risk check and a behaviour alert → Parent dashboard and report card → Security proofs → (Reports CSV, Forgot password).

**Accounts** (password `Demo@1234`):
- Admin: `admin@school.demo`
- Teachers: `vikram.iyer@school.demo` (Maths 10-A, English 9-B), `neha.kapoor@school.demo` (Science 10-A)
- Parents: `rajesh.sharma@parent.demo` (Aarav, **Diya** — low attendance), `sunita.verma@parent.demo` (Kabir, **Ananya** — low grades, Rohan)

**Numbers:**
- Access token 15 minutes; refresh 7 days (httpOnly, path `/api/v1/auth`).
- bcrypt cost 12.
- Rate limit 20 per 15 minutes.
- Alert thresholds: under 75% attendance (with 5+ sessions), under a 40% average.
- Grade bands: A ≥ 90, B ≥ 80, C ≥ 70, D ≥ 60, otherwise F.
- Reset link valid 30 minutes, single use.

**Status codes:**
- 401: not signed in.
- 403: wrong role, or not your course or class.
- 404: not found **or not yours**.
- 409: duplicate or conflict.
- 422: invalid input.
- 429: rate limited.

**Five talking points:** two-layer access control · single-flight silent refresh · idempotent bulk attendance · the server owns derived and identity fields · the token-version fix found by testing.

**Close:** "Next I'd add a committed test suite with CI, a live deployment, and an automatic at-risk check with parent email."
