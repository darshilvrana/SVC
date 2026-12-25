# SVC — Phase 6A.5 — Phase 3: Teacher Portal Audit

## 1. Route Inventory (13 Teacher Routes)
| Route | Backing Component | Status |
|---|---|---|
| `/teacher` | `TeacherDashboardView.tsx` | Dedicated upgrade in Phase 3 |
| `/teacher/classes` | `TeacherClassesView.tsx` | Dedicated upgrade in Phase 3 |
| `/teacher/students` | `TeacherStudentsView.tsx` | Dedicated upgrade in Phase 3 |
| `/teacher/attendance` | `TeacherAttendanceView.tsx` | Dedicated upgrade in Phase 3 |
| `/teacher/attendance-calendar` | `AttendanceCalendarView.tsx` + `AttendanceTabs.tsx` | Inherits Phase 1 foundation |
| `/teacher/profile` | `TeacherProfileView.tsx` | Dedicated upgrade in Phase 3 |
| `/teacher/assignments` | `AssignmentsView.tsx` | Upgraded in Phase 2 + inherits Phase 1 |
| `/teacher/exams` | `ExamsView.tsx` | Inherits Phase 1 foundation |
| `/teacher/questions` | `QuestionBankView.tsx` | Inherits Phase 1 foundation |
| `/teacher/tests` | `OnlineTestsView.tsx` | Inherits Phase 1 foundation |
| `/teacher/chapters` | `ChaptersView.tsx` | Inherits Phase 1 foundation |
| `/teacher/leaves` | `LeavesView.tsx` | Inherits Phase 1 foundation |
| `/teacher/documents` | `DocumentsView.tsx` | Inherits Phase 1 foundation |

## 2. Key Issues Identified
- **`TeacherDashboardView.tsx`:** Plain `PageHeader` instead of `PortalHero` (`accent="teacher"`); ignores already-provided `metrics.todayPresent` & `metrics.todayAbsent`; lacks quick-action links to teaching workflows.
- **`TeacherClassesView.tsx`:** Nested `Card > EmptyState`, minimal card hierarchy, `40px` action buttons (below `44px` target).
- **`TeacherStudentsView.tsx`:** Desktop table only (`hidden sm/md` hides course/batch completely on phones instead of rendering clean mobile cards).
- **`TeacherAttendanceView.tsx`:** Nested `Card > EmptyState`, `40px` Present/Absent toggles, no live session summary (`Present` / `Absent` / `Total`), no quick Mark-All-Present toggle, no visual row tinting.
- **`TeacherProfileView.tsx`:** Plain text-only profile card without avatar, icon metadata, or carded assignments.

## 3. Preservation Guarantees
- Zero DB schema changes or migrations.
- Zero API contract, RBAC, assignment-scoping, or grading logic changes.
- Zero new packages; zero `en.ts`/`gu.ts`/`hi.ts` key-parity changes (`699` keys preserved).
- All metrics use strictly real authorized backend data.
