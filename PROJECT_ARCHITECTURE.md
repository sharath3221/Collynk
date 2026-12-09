# Collynk — Project Architecture & Continuity System

## 1. System Overview

Collynk's architecture combines a cross-platform mobile client with a cloud database and a specialized micro-backend for computation-intensive features, video matchmaking, and team continuity management.

```mermaid
flowchart TD
    Client["Collynk Mobile App\n(Expo SDK 57 / React Native 0.86)"]
    
    subgraph Storage & Realtime
        SupabaseAuth["Supabase Auth\n(JWT & Sessions)"]
        SupabaseDB["Supabase Postgres\n(RLS, Triggers, Views)"]
        SupabaseRealtime["Supabase Realtime\n(Chat & Notifications)"]
    end
    
    subgraph Express Backend on Railway
        RailwayAPI["Express.js (Node 22)"]
        ContinuityRouter["/api/continuity\n(Handover, Health, Exits)"]
        GeminiService["Google Gemini 2.0 Flash\n(Teammate Recommendations)"]
        LiveKitToken["LiveKit JWT Service\n(Audio/Video Calling)"]
    end
    
    subgraph External Platforms
        GitHubAPI["GitHub API\n(Issues, Pull Requests, Webhooks)"]
        NotionAPI["Notion API\n(Knowledge Base & Roadmaps)"]
        ZoomAPI["Zoom Meeting URL\n(Deep Links & Live Sync)"]
    end
    
    Client -->|Anon Key + JWT| SupabaseAuth
    Client -->|RLS-protected queries| SupabaseDB
    Client -->|WebSockets| SupabaseRealtime
    Client -->|REST with Bearer JWT| RailwayAPI
    
    RailwayAPI --> ContinuityRouter
    RailwayAPI --> GeminiService
    RailwayAPI --> LiveKitToken
    
    RailwayAPI -->|Service Role Key (Bypass RLS)| SupabaseDB
    
    Client -.->|Task Links| GitHubAPI
    Client -.->|Template Export/Import| NotionAPI
    Client -.->|Deep Link zoomus://| ZoomAPI
```

---

## 2. Team Commitment & Continuity Architecture

```mermaid
sequenceDiagram
    autonumber
    actor Member as Team Member
    actor Leader as Project Leader
    participant App as Mobile Workspace
    participant DB as Supabase Postgres
    participant API as Express API (Railway)

    Note over Member,App: 1. Project Commitment Agreement
    Leader->>App: Customizes weekly hours & policies
    App->>DB: Upserts project_agreements & creates agreement_versions (v1)
    Member->>App: Opens Commitment Agreement
    Member->>App: Checks agreement checkbox & submits
    App->>DB: Records in agreement_acceptances (v1, is_latest=true)
    App->>DB: Sets project_members.commitment_agreed = true

    Note over Member,App: 2. Task Accountability & Backup
    Leader->>App: Creates Task (Assignee: Member A, Backup: Member B)
    App->>DB: Inserts into project_tasks (assigned_to, backup_member_id)
    App->>API: GET /api/continuity/:id/health
    API-->>App: Calculates 0 SPOF risks (all tasks backed up)

    Note over Member,Leader: 3. Member Exit & Handover
    Member->>App: Clicks "Leave Project" (Reason: Academic / Emergency)
    App->>API: POST /api/continuity/:id/exit
    API->>DB: Inserts exit_requests (status: 'Exit Requested')
    Member->>App: Completes Handover Document (completed, pending, bugs, links)
    App->>API: POST /api/continuity/:id/handover
    API->>DB: Saves handover_documents (status: 'Submitted')
    Leader->>App: Reviews Handover & reassigns pending tasks to backup members
    App->>API: POST /api/continuity/:id/handover/approve
    API->>DB: Reassigns project_tasks, updates project_members status to 'Exited'
    API->>DB: Logs action in project_activity_logs
```

---

## 3. Database Security & Row Level Security (RLS) Model

All tables in `phase6_team_continuity_schema.sql` enforce strict RLS policies:

- **Public / Read Permissions**: Project members can view their project's agreements, version history, task assignments, and meetings.
- **Write Permissions**:
  - Only authenticated project creators/leaders can update project agreements, create custom roles, and approve handovers.
  - Departing members can only insert or edit their own `exit_requests` and `handover_documents`.
  - Sensitive administrative transitions (such as project ownership handover and emergency exit release) execute through the backend API with the `supabaseAdmin` service role key after validating the caller's JWT.
- **Audit Trails**: All major events (agreement acceptance, exit initiation, task reassignment) append an immutable record to `project_activity_logs`.

---

## 4. Design System Compliance

All continuity UI components strictly follow Collynk's established design tokens defined in [`src/constants/design-tokens.ts`](src/constants/design-tokens.ts):

| Design Element | Token / Value | Usage in Continuity System |
|---|---|---|
| **Primary** | `#4648d4` (Indigo) | Agreement sign buttons, primary tabs, active state |
| **Secondary** | `#6b38d4` (Purple) | Handover pending state, role badges |
| **Success / Safe** | `#4CAF50` (Green) | Agreement accepted, healthy continuity status |
| **Warning / SPOF** | `#FF9800` (Amber) | Single Points of Failure, blocked tasks, exit pending |
| **Surface Dark** | `#121212` / `#1e1e24` | Dark mode container backgrounds |
| **Surface Light** | `#f9f9f9` / `#ffffff` | Light mode card backgrounds |
| **Border Radii** | `rounded-2xl`, `rounded-3xl` | Standard Collynk curved cards & modals |

