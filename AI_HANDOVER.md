# AI Handover: Team Commitment & Continuity System

## Mission Statement
The **Team Commitment & Continuity System** is an engineering framework embedded into Collynk to solve student team churn and project abandonment. It ensures that students commit transparently before joining, have backup coverage for critical tasks, and depart gracefully through structured handover documentation without toxic penalties or project failure.

---

## 1. Directory Structure of Continuity Modules

```
campusconnect/
├── database_scripts/
│   └── phase6_team_continuity_schema.sql  # Complete PostgreSQL schema & RLS policies
│
├── campus-backend/
│   ├── index.js                           # Express app mounting /api/continuity
│   └── src/routes/
│       └── continuity.routes.js           # Express endpoints for exits, handovers, ownership, docs
│
├── src/
│   ├── types/
│   │   ├── continuity.ts                  # All TypeScript interfaces for continuity system
│   │   └── project.ts                     # Extended TaskStatus, ProjectTask, ProjectMember
│   │
│   ├── services/
│   │   └── continuity.service.ts          # Client service for Supabase & Backend API calls
│   │
│   ├── components/
│   │   └── continuity/
│   │       ├── CommitmentAgreementModal.tsx   # 8-policy agreement review & creator editor
│   │       ├── MemberExitModal.tsx            # Exit request & emergency toggle
│   │       ├── HandoverManagementModal.tsx    # Authoring & leader approval/reassignment
│   │       ├── ContinuityDashboardModal.tsx   # SPOF & blocked task risk dashboard
│   │       ├── ContributionProfileModal.tsx   # Fair, constructive contribution inspector
│   │       ├── GitHubIntegrationModal.tsx     # Repo connect, issues/PRs, access review
│   │       └── TaskDetailModal.tsx            # Full task accountability & backup coverage
│   │
│   └── app/project/[id]/
│       ├── _layout.tsx    # Workspace header with 1-tap Continuity Shield modal trigger
│       ├── index.tsx      # Overview tab with Commitment & Continuity Hub cards
│       ├── tasks.tsx      # Kanban board with SPOF and Blocked filters
│       └── teammates.tsx  # Team roster with continuity status, agreement tags & profiles
```

---

## 2. Core State Machines & Business Logic

### A. Member Continuity Lifecycle
```
[Invited / Applicant]
        ↓
[Agreement Review] → User reviews & accepts Project Commitment Agreement (vX)
        ↓
     [Active] ← Primary state. Assigned tasks, optionally acts as backup for peers
        ↓
  Member initiates exit (or Owner triggers)
        ↓
[Exit Requested] → Can be regular (with notice) or Emergency (immediate transition)
        ↓
[Handover Pending] → Departing member completes Handover Document
        ↓
[Handover Review] → Project Leader reviews notes & reassigns unfinished tasks
        ↓
     [Exited] → Read-only archival; member retains their verified contribution record
```

### B. Single Point of Failure (SPOF) Calculation
A task is flagged as an **SPOF Risk** when:
1. `status` is `'Assigned'` or `'In Progress'`.
2. `assigned_to` is populated with an active user ID.
3. `backup_member_id` IS NULL or unassigned.
4. If the assignee departs or falls ill, no secondary member has contextual responsibility for the task.

The Continuity Dashboard (`ContinuityDashboardModal.tsx`) identifies these tasks immediately and prompts the leader to designate a backup.

### C. Ownerless Project Prevention
- A project owner cannot trigger a normal exit without first designating a new owner via `/api/continuity/:projectId/transfer-ownership`.
- In case of an emergency exit by the owner, the backend flags the project as requiring leadership reassignment, prioritizing the member with the highest verified contribution profile.

### D. Fair Contribution Scoring
- **NEVER** rank members purely by task count. A member who completed one high-effort architectural refactor (20 hours) must not be ranked below someone who fixed 3 typos.
- Metrics combine:
  - Estimated & logged effort hours (`effortHoursContributed`)
  - Pull requests reviewed (`reviewedPrsCount`)
  - Documentation authored in Notion/Collynk (`documentedPagesCount`)
  - Agreement compliance (`hasAcceptedLatestAgreement`)

---

## 3. Database Schema Overview (`phase6_team_continuity_schema.sql`)

| Table Name | Primary Purpose | Key Foreign Keys & Constraints |
|---|---|---|
| `project_roles` | Role permissions & custom roles | `project_id -> projects(id)` |
| `project_agreements` | 8 project commitment policies | `project_id -> projects(id)`, unique on project |
| `agreement_versions` | Immutable audit trail of agreement revisions | `agreement_id -> project_agreements(id)` |
| `agreement_acceptances` | Member acceptance records | `(project_id, user_id, accepted_version)` unique |
| `project_integrations` | GitHub, Notion, Zoom credential metadata | `project_id -> projects(id)` |
| `github_issues` | Synced GitHub issues linked to tasks | `project_id`, `task_id -> project_tasks(id)` |
| `github_pull_requests` | Linked pull requests | `project_id`, `task_id -> project_tasks(id)` |
| `notion_pages` | Knowledge base pages & docs | `project_id -> projects(id)` |
| `meeting_notes` | Zoom sync notes, decisions & tasks | `project_id`, `meeting_id -> project_meetings(id)` |
| `exit_requests` | Member departure requests & emergency flags | `project_id`, `user_id -> auth.users(id)` |
| `handover_documents` | Work summaries, bugs, and next steps | `exit_request_id -> exit_requests(id)` |
| `project_activity_logs` | Audit log of all continuity actions | `project_id -> projects(id)` |
| `access_reviews` | Post-exit security & repo access reviews | `exit_request_id -> exit_requests(id)` |

---

## 4. Backend Endpoints (`campus-backend/src/routes/continuity.routes.js`)

All endpoints are mounted under `/api/continuity` and use `requireAuth` middleware (verifies Supabase JWT):

- `GET /:projectId/health`: Computes real-time continuity health score, SPOF tasks, blocked tasks, and recommendations.
- `POST /:projectId/exit`: Initiates regular or emergency exit.
- `POST /:projectId/handover`: Departing member submits completed work, open bugs, and next steps.
- `POST /:projectId/handover/approve`: Leader signs off on handover and reassigns tasks to backup members.
- `POST /:projectId/transfer-ownership`: Transfers project creator/owner role to another team member.
- `POST /:projectId/notion/generate-docs`: Generates structured templates for 12 standard project documents.
- `GET /:projectId/contribution/:userId`: Fetches constructive, multi-dimensional contribution metrics.

---

## 5. Important Conventions & Rules for Future Work
1. **Always verify with `npx tsc --noEmit`**: Do not introduce any TypeScript compilation regression.
2. **Never expose secrets**: GitHub OAuth client secrets, Zoom credentials, and Supabase Service Role keys belong only on the Railway backend or in `.env` (never `EXPO_PUBLIC_*`).
3. **No toxic competition**: Keep contribution metrics private to the member and their project leaders. Never create a campus-wide public shaming leaderboard.
4. **Always update `AGENTS.md`**: Whenever database or architectural changes are made, keep `AGENTS.md` up-to-date.

