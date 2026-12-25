# SVC — Phase 6A.5 — Phase 4: Admin & Owner Portal Audit

## 1. Route Inventory (29 Admin/Owner Routes)
Both `ADMIN` and `OWNER` share the `/admin/*` route tree with strict server-side RBAC enforcement.

| Group | Routes | Primary Components |
|---|---|---|
| **Overview** | `/admin` | `AdminDashboardView.tsx` *(distinct OWNER vs ADMIN hero & governance links)* |
| **People Management** | `/admin/students`, `/admin/students/[id]`, `/admin/teachers`, `/admin/teachers/[id]`, `/admin/parents`, `/admin/parents/[id]` | `AdminStudentsView`, `AdminStudentDetailView`, `AdminTeachersView`, `AdminTeacherDetailView`, `AdminParentsView`, `AdminParentDetailView` |
| **Academic Management** | `/admin/classes`, `/admin/timetable`, `/admin/schedules`, `/admin/assignments`, `/admin/materials`, `/admin/chapters` | `AdminCatalogManager`, `AdminTimetableView`, `AdminSchedulesView`, `AssignmentsView` (Phase 2), `AdminMaterialsView`, `ChaptersView` |
| **Assessments & Reports** | `/admin/attendance`, `/admin/attendance-calendar`, `/admin/exams`, `/admin/questions`, `/admin/tests`, `/admin/analytics` | `AdminAttendanceView`, `AttendanceCalendarView`, `ExamsView`, `QuestionBankView`, `OnlineTestsView`, `AnalyticsView` |
| **Finance & Operations** | `/admin/fees`, `/admin/fee-structures`, `/admin/leaves`, `/admin/documents`, `/admin/id-cards`, `/admin/certificates` | `AdminFeesView`, `AdminFeeStructuresView`, `LeavesView`, `DocumentsView`, `admin/id-cards/page.tsx`, `AdminCertificatesView` |
| **Administration** | `/admin/announcements`, `/notifications`, `/admin/audit`, `/admin/website`, `/admin/settings` | `AdminAnnouncementsView`, `NotificationsView`, `AdminAuditView`, `AdminWebsiteManager`, `AdminSettingsView` |

## 2. Key Issues Identified
- **`AdminDashboardView.tsx`:** Uses plain `PageHeader` instead of `PortalHero`; identical visual experience for `ADMIN` and `OWNER`; **bug:** "View All" under Recent Activity linked to `/admin/settings` instead of `/admin/audit`; lacks fee collection `ProgressRing` and operational quick actions.
- **`AdminAuditView.tsx`:** Desktop-only table hides actor on phones; double-nested `Card > EmptyState`.
- **`AdminCertificatesView.tsx`:** Double-nested `Card > EmptyState`, minimal card hierarchy.
- **`admin/id-cards/page.tsx`:** Plain basic ID card box lacking SVC gold accent bar, avatar initials, structured metadata, and empty state.
- **Global polish included:** All collapsible sidebar sections in `PortalShell.tsx` open by default (user can collapse individually); premium Royal Indigo & Gold scrollbars in `globals.css` (`.svc-scrollbar-dark` / `.svc-scrollbar-light`, removing OS white arrow-button scrollbar).

## 3. Preservation Guarantees
- Zero DB schema changes or migrations.
- Zero API contract, RBAC, finance calculation, payment immutability, receipt atomicity, or audit logging changes.
- Zero new packages; zero `en.ts`/`gu.ts`/`hi.ts` key-parity changes (`699` keys preserved).
- Strictly real database statistics — zero fabricated counts or revenue.
