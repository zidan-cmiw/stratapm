# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Pinned by the source report "Laporan_Proyek_StrataPM_Minggu1" and confirmed by the user: monorepo with `frontend/` (React 19 SPA + TypeScript + Vite + Tailwind CSS) and `backend/` (Laravel REST API + Sanctum bearer tokens). The report specifies Laravel 11; the installed framework is Laravel 12 because Laravel 11 is end-of-life and blocked by Composer's security-advisory policy. The public API contract, folder split, and service-layer names are unchanged. Database: PostgreSQL 16 (report spec), provisioned locally as a portable server; migrations and seeders stay on the report's 8-table schema.

## Users

Three RBAC groups inside PT Nusantara Digital Solutions (software house / IT consulting, ~25 engineers, 6–10 parallel projects):

- **Executive / Admin** (e.g. VP Operations) — watches portfolio health, cost rates, department capacity, compliance and audit.
- **Project Manager** — owns projects, milestones, budgets, resource allocation, the task board, and timesheet approval.
- **Team Member (engineer)** — works tasks in a sprint, logs daily hours, watches own approval status and weekly load.

## Product Purpose

StrataPM is an enterprise project, resource-allocation and timesheet platform. It exists because the company manages projects, staffing and hours in scattered spreadsheets and chat, which produces three failures: invisible cross-project over-allocation (burnout, late modules), budget overrun discovered too late, and timesheets with no approval chain or audit trail. Success: a PM can see and prevent over-allocation before it happens, executives see burn rate from approved hours in real time, and every critical mutation leaves a permanent audit record.

## Positioning

The capacity guard is the mechanism, not a report: every allocation action is validated against the engineer's weekly capacity across all projects at the moment of writing, and an over-allocation returns the exact excess plus same-department engineers who still have room. Combined with burn rate computed only from approved timesheets (never submitted/draft) and an append-only audit log written in the same database transaction as the decision it records.

## Operating Context

Local demo and campus presentation (desktop browser, 1280×720 up to 1440×900+), offline-capable with no CDN dependency. Two-person team, 3 execution weeks + 1 presentation week. Artefacts expected by the assignment: monorepo with docs/, mockups reference, seeded realistic dataset for PT Nusantara Digital Solutions, Postman-style API verification, and a live end-to-end demo script.

## Capabilities and Constraints

- 20 functional requirements (FR-01…FR-20), 8 NFRs, 26 `/api/v1` endpoints, 6 high-fidelity screens.
- Roles: `executive`, `pm`, `member`; token auth via Sanctum bearer tokens; `hourly_rate` never exposed to `member`.
- Timesheet lifecycle: draft → submitted → approved / rejected; rejection requires a note of at least 10 characters; `cost_snapshot` is locked at approval; approval + audit log run in one DB transaction.
- Capacity guard: utilisation = allocated hours in week / `weekly_capacity_hours` (default 40), bands `<70%` under-utilised, `70–100%` optimal, `>100%` over-allocated with alert.
- Burn rate: hours and cost burn computed from approved timesheets only; health = Over Budget, At Risk, On Track per report formulas.
- Kanban: 4 columns todo / in_progress / in_review / done; 26 endpoints documented in the report (the WBS text says 22 — the endpoint table is authoritative).
- Out of scope: SSO/2FA, invoicing, AI scheduling optimisation, real-time chat, large attachments, Gantt dependency automation, email/Slack notifications, native mobile apps.
- UI language: Bahasa Indonesia for labels, messages and empty states; technical product terms (Burn Rate, Capacity Guard, Timesheet, Milestone, Kanban) stay in English.

## Brand Commitments

Product name StrataPM; case study organisation PT Nusantara Digital Solutions. Design direction pinned by the report: "Enterprise Clarity" (Linear / Stripe Dashboard / Harvest), deep slate `#0F172A` navigation, `#F8FAFC` canvas, white surfaces, `#E2E8F0` borders, royal indigo `#4F46E5` accent, semantic emerald/amber/rose for optimal/at-risk/critical, tabular numerals for hours and rupiah, desktop-dense information layout.

## Evidence on Hand

`Laporan_Proyek_StrataPM_Minggu1.docx` (planning report: WBS, schedule, SRS, UML, ERD, API spec, backlog, risk register, 20 test cases, demo script). Demo accounts and the seeded organisation come from the report and must stay consistent with it: `hendra.vp@nusantaradigital.id` (executive), `sarah.pm@nusantaradigital.id` (pm), engineers including Raffael Vincent and Zidane. Department, project (`PRJ-014` Core Banking Portal Revamp), milestone and task codes (`CB-108`) referenced in the report are used as seed material. No real client data, no testimonials, no commercial claims exist — the report labels its IDR figures as a commercial simulation.

## Product Principles

1. Prevent, don't report: allocation is validated at write time, not in a monthly spreadsheet.
2. Approved hours are the only truth for money and progress; anything else is queue state.
3. Every decision leaves a trace that cannot be edited away.
4. The dense screen must still be readable at a glance — state is carried by colour, number and position, consistently.
5. The demo must survive a campus network: everything runs from the local stack.

## Accessibility & Inclusion

Keyboard-operable forms and dialogs, visible focus rings, colour never the sole carrier of state (label + value always accompany semantic colour), body text contrast at least 4.5:1 on the slate shell and the light canvas.
