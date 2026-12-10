# Collynk (CampusConnect) — Project Architecture

> **Read this before writing ANY code.** This is the single source of truth for the project's structure, tech stack, conventions, and deployment pipeline.

> **CRITICAL AI RULE**: If you make any architectural, structural, database, or API changes during a conversation, you MUST automatically update this `AGENTS.md` file at the end of your task so it remains the single source of truth.

Read the exact versioned docs at https://docs.expo.dev/versions/v57.0.0/ before writing any Expo code.

---

## 1. What Is Collynk?

Collynk is a **campus social networking app** that lets college students:
- **Anonymous voice/video calls** — random matchmaking with students, powered by LiveKit.
- **Gamification** — XP, daily challenges, streaks, badges.
- **Campus feed** — stories, events, clubs.
- **Projects** — create/join/discover student projects with AI-powered recommendations.
- **Payments** — event ticket checkout via Razorpay.

App name in stores: **Collynk** (internal repo name: `campusconnect`).
Brand tagline: *"Talk. Connect. Grow."*

---

## 2. Tech Stack

| Layer | Technology | Notes |
|---|---|---|
| **Mobile App** | Expo SDK 57 + React Native 0.86 | Expo Router (file-based routing from `src/app/`) |
| **Styling** | NativeWind v4 + Tailwind CSS 3 | Design tokens in `src/constants/design-tokens.ts` |
| **State** | Zustand v5 | Stores in `src/store/` |
| **Auth** | Supabase Auth | Google OAuth + email. Listener in `useAuthStore` |
| **Database** | Supabase (Postgres) | RLS enabled. Schemas in `database_scripts/` |
| **Realtime** | Supabase Realtime | Used for matchmaking notifications |
| **Storage** | Supabase Storage | Avatars, event images |
| **Voice/Video** | LiveKit Cloud | `@livekit/react-native` with native dev build |
| **Backend API** | Express.js (Node 22) | `campus-backend/` — deployed on Railway |
| **AI** | Google Gemini 2.0 Flash | Project/teammate recommendations |
| **Payments** | Razorpay | Test mode. `react-native-razorpay` |
| **Build** | EAS Build | `eas.json` config. APK at `collynk-preview.apk` |

---

## 3. Repository Structure

```
campusconnect/
├── src/                          # ← MOBILE APP SOURCE
│   ├── app/                      # Expo Router file-based routes
│   │   ├── _layout.tsx           # Root layout: AuthGuard, theme, splash
│   │   ├── index.tsx             # Entry redirect
│   │   ├── (auth)/               # Auth screens (login, signup, create-profile)
│   │   ├── (tabs)/               # Bottom tab navigator
│   │   │   ├── _layout.tsx       # Tab bar config
│   │   │   ├── home.tsx          # Home feed (stories, quick actions, events)
│   │   │   ├── campus.tsx        # Campus tab (events, clubs)
│   │   │   ├── messages.tsx      # Conversations list
│   │   │   ├── profile.tsx       # User profile + gamification stats
│   │   │   ├── gamification.tsx  # XP, streak, daily challenge, badges
│   │   │   └── projects/         # Projects tab (list, create)
│   │   ├── call/                 # Call screens
│   │   │   ├── audio.tsx         # Voice call (LiveKit room)
│   │   │   ├── video.tsx         # Video call (LiveKit room)
│   │   │   └── feedback.tsx      # Post-call feedback form
│   │   ├── match/                # Matchmaking flow
│   │   │   ├── searching.tsx     # Searching animation
│   │   │   └── found.tsx         # Match found screen
│   │   ├── chat/[groupId].tsx    # Group chat (event/club)
│   │   ├── campus/               # Campus sub-screens
│   │   │   ├── checkout.tsx      # Razorpay payment
│   │   │   ├── create-club.tsx   # Club creation
│   │   │   ├── create-event.tsx  # Event creation
│   │   │   ├── event-admin/      # Event management
│   │   │   └── team/             # Team registration
│   │   ├── project/              # Project workspace modals & screens
│   │   │   ├── [id]/             # Overview, tasks, teammates, chat, leader-dashboard, completion
│   │   │   ├── join/[id].tsx     # 2-step Project Details & Digital Agreement Join Flow
│   │   │   └── checkout/[id].tsx # Razorpay Refundable Commitment Deposit Checkout & Receipt
│   │   ├── commitments/          # Student Commitment Dashboard & Refund History screens
│   │   ├── admin/index.tsx       # Admin Completion Verification, Disputes & Refund Console
│   │   ├── profile/edit.tsx      # Edit profile
│   │   ├── user/[id].tsx         # View other user's profile
│   │   ├── explore.tsx           # Explore/discover students
│   │   ├── notifications.tsx     # Notification center
│   │   ├── settings.tsx          # App settings
│   │   ├── story-viewer.tsx      # Full-screen story viewer
│   │   └── gamification.tsx      # Standalone gamification page
│   │
│   ├── components/               # Shared components
│   │   ├── continuity/           # Team Commitment & Continuity System components
│   │   │   ├── CommitmentAgreementModal.tsx # 8-policy agreement review & leader editor
│   │   │   ├── MemberExitModal.tsx          # Member exit & emergency release flow
│   │   │   ├── HandoverManagementModal.tsx  # Handover doc authoring & leader review
│   │   │   ├── ContinuityDashboardModal.tsx # Single Point of Failure (SPOF) risk inspector
│   │   │   ├── ContributionProfileModal.tsx # Constructive, fair contribution tracking
│   │   │   ├── GitHubIntegrationModal.tsx   # Repo connect, issues/PRs, access review
│   │   │   └── TaskDetailModal.tsx          # Task accountability & backup coverage
│   │   ├── project/              # Project workspace modals & components
│   │   │   ├── NotionIntegrationModal.tsx # Notion board linking, template generator, import/export
│   │   │   └── ZoomMeetingModal.tsx       # Live Zoom meetings & scheduling
│   │   ├── ui/                   # Design system components
│   │   │   ├── Avatar.tsx        # User avatar with status ring
│   │   │   ├── Badge.tsx         # Achievement badge
│   │   │   ├── Button.tsx        # Primary button
│   │   │   ├── Card.tsx          # Card container
│   │   │   ├── Chip.tsx          # Tag/chip
│   │   │   ├── EmptyState.tsx    # Empty state placeholder
│   │   │   ├── ErrorState.tsx    # Error state
│   │   │   ├── ProgressBar.tsx   # XP progress bar
│   │   │   ├── ScreenHeader.tsx  # Screen header
│   │   │   ├── SectionHeader.tsx # Section title
│   │   │   ├── SkeletonLoader.tsx# Loading skeletons
│   │   │   └── Toast.tsx         # Toast notifications
│   │   └── animated-icon.tsx     # Animated tab icons
│   │
│   ├── services/                 # API & business logic layer
│   │   ├── auth.service.ts       # Google OAuth, Supabase auth helpers
│   │   ├── call.service.ts       # LiveKit token fetch, icebreakers
│   │   ├── campus.service.ts     # Events, clubs, teams, stories CRUD
│   │   ├── continuity.service.ts # Commitment agreements, exits, handovers, SPOF health
│   │   ├── deposit.service.ts    # Refundable deposits, completion verification, refunds & admin
│   │   ├── feed.service.ts       # Home feed data aggregation
│   │   ├── gamification.service.ts # XP, streaks, challenges (calls backend API)
│   │   ├── match.service.ts      # Matchmaking queue, realtime subscription
│   │   ├── notification.service.ts # Push notification helpers
│   │   ├── profile.service.ts    # Profile CRUD, avatar upload
│   │   ├── project.service.ts    # Project workspace, Zoom meetings, Notion sync & parsing
│   │   └── story.service.ts      # Campus stories CRUD
│   │
│   ├── store/                    # Zustand state stores
│   │   ├── useAuthStore.ts       # Session, auth listener, deep link handler
│   │   ├── useMatchStore.ts      # Match status, search, realtime channel
│   │   └── useProfileStore.ts    # Current user profile cache
│   │
│   ├── lib/
│   │   └── supabase.ts           # Supabase client init (AsyncStorage, anon key)
│   │
│   ├── constants/
│   │   ├── design-tokens.ts      # Colors, spacing, typography, shadows, brand
│   │   └── theme.ts              # React Navigation theme
│   │
│   ├── types/
│   │   ├── continuity.ts         # Continuity agreements, handovers, health report interfaces
│   │   ├── deposits.ts           # Commitment deposit, refund, completion & dispute types
│   │   └── project.ts            # Project & Kanban task interfaces
│   │
│   ├── hooks/                    # Custom hooks (color scheme)
│   ├── providers/
│   │   └── auth-provider.tsx     # Auth context provider
│   ├── core/validation/          # Zod validation schemas
│   └── global.css                # Tailwind base styles
│
├── campus-backend/               # ← EXPRESS.JS BACKEND (deployed on Railway)
│   ├── index.js                  # Entry: Express app, CORS, routes, LiveKit token
│   ├── Dockerfile                # Node 22-alpine container
│   ├── Procfile                  # Railway start command
│   ├── package.json              # Backend dependencies
│   └── src/
│       ├── middleware/
│       │   └── auth.middleware.js # JWT verification & requireAdmin check, exports supabaseAdmin
│       ├── routes/
│       │   ├── continuity.routes.js   # /api/continuity/* (Handover, exits, health, ownership)
│       │   ├── deposits.routes.js     # /api/deposits/* (Deposits, webhooks, completion, refunds, disputes, admin)
│       │   ├── gamification.routes.js # /api/gamification/*
│       │   ├── payment.routes.js      # /api/payments/*
│       │   └── projects.routes.js     # /api/projects/* (Gemini AI recommendations)
│       ├── controllers/
│       │   └── gamification.controller.js # Request handlers
│       └── services/
│           ├── deposit.service.js         # Core refundable deposit & completion verification logic
│           └── gamification.service.js    # Core gamification logic (XP, streaks, challenges, badges)
│
├── database_scripts/             # ← SQL MIGRATION SCRIPTS (run in Supabase SQL Editor)
│   ├── database_schema.sql       # Core tables: profiles, matches, calls, feedback, reports
│   ├── campus_events_schema.sql  # Events, clubs, registrations
│   ├── campus_feed_schema.sql    # Stories, feed items
│   ├── event_chat_schema.sql     # Group chat messages
│   ├── phase4_gamification.sql   # user_gamification, xp_transactions, badges, user_badges
│   ├── phase4_daily_challenges.sql # daily_challenges, user_daily_challenges
│   ├── phase5_projects_schema.sql  # Projects, applications, team members
│   ├── phase6_team_continuity_schema.sql # Commitment agreements, exits, handovers, SPOF safeguards
│   ├── phase7_commitment_deposits_schema.sql # Refundable deposits, refunds, completion requests, disputes, webhooks, audit_logs
│   ├── matchmaking_rpc.sql       # RPC for atomic matchmaking
│   ├── notifications_schema.sql  # Notifications table
│   ├── razorpay_schema.sql       # Payment records
│   └── ...                       # Various migration/fix scripts
│
├── app.json                      # Expo config (name: Collynk, scheme: collynk)
├── eas.json                      # EAS Build profiles
├── tailwind.config.js            # Tailwind theme (custom colors matching design tokens)
├── .env                          # All secrets (Supabase, LiveKit, Razorpay, Gemini)
└── design.md                     # UI/UX design reference
```

---

## 4. Database Schema (Supabase Postgres)

### Core Tables
| Table | Purpose |
|---|---|
| `profiles` | User profiles (name, college, department, year, interests, skills, language, avatar) |
| `match_queue` | Active matchmaking queue entries |
| `matches` | Completed match records (user1_id, user2_id) |
| `calls` | Call records (match_id, duration, status) |
| `conversation_prompts` | Icebreaker prompts for calls |
| `feedback` | Post-call ratings and feedback |
| `reports` | User reports for moderation |
| `blocked_users` | Block list |

### Gamification Tables
| Table | Purpose |
|---|---|
| `user_gamification` | Per-user XP total, streak, longest_streak, last_activity_date |
| `xp_transactions` | Immutable XP ledger (amount, action_type, reference_id). Unique constraint on (user_id, reference_id) for idempotency |
| `badges` | Badge definitions (requirement_type, requirement_value) |
| `user_badges` | Earned badges per user |
| `daily_challenges` | Challenge pool (title, challenge_type, target_value, xp_reward, rotation_order) |
| `user_daily_challenges` | Per-user daily challenge progress |

### Campus Tables
| Table | Purpose |
|---|---|
| `events` | Campus events (title, date, venue, price, capacity) |
| `clubs` | Student clubs |
| `event_registrations` | Event signups with payment status |
| `team_registrations` | Team event registrations |
| `group_messages` | Event/club group chat messages |
| `campus_stories` | Short-lived campus stories |
| `notifications` | In-app notifications |

### Projects & Continuity Tables
| Table | Purpose |
|---|---|
| `projects` | Student projects (title, description, skills_needed, status, notion_url, zoom_meeting_url) |
| `project_applications` | Join requests |
| `project_members` | Team members (role, membership_status, commitment_agreed, agreed_at, assigned_responsibilities) |
| `project_tasks` | Sprint Kanban tasks (To Do, In Progress, Review, Completed, Blocked, backup_member_id, effort hours, URLs) |
| `project_meetings` | Scheduled team Zoom sync meetings |
| `project_chat` | Realtime team chat messages |
| `project_agreements` | 8-policy commitment agreements per project (weekly hours, duration, policies) |
| `agreement_versions` | Immutable historical version snapshots of agreements |
| `agreement_acceptances` | Member-specific agreement acceptance records and timestamps |
| `project_roles` | Project roles & custom permission definitions |
| `exit_requests` | Member exit requests with emergency bypass, reasons, and status tracking |
| `handover_documents` | Work summaries, open bugs, credentials, and next steps for departing members |
| `project_integrations` | External credentials metadata (GitHub repo, Notion workspace) |
| `github_issues` | Synced GitHub issues linked to Collynk Kanban tasks |
| `github_pull_requests` | Synced GitHub PRs with review and merge status |
| `notion_pages` | Generated Notion project documentation pages |
| `meeting_notes` | Zoom sync notes, decisions & tasks with Notion sync flag |
| `project_activity_logs` | Immutable audit trail of continuity events (acceptance, exits, handovers) |
| `access_reviews` | Post-exit security & repo access reviews |
| `project_deposits` | Refundable commitment deposit orders, Razorpay IDs, capture & refundable window |
| `project_refunds` | 1-to-1 refund ledger (`UNIQUE deposit_id`) tracking Razorpay refund lifecycle & retries |
| `project_completion_requests` | Leader deliverable submissions & verification statuses |
| `project_completion_confirmations` | Team member completion confirmations & completion dispute triggers |
| `project_exit_requests` | Formal exit requests with handover status & fair refund eligibility |
| `project_disputes` | Completion, exit refund & deposit disputes escalated to Collynk Admin |
| `payment_webhook_events` | Idempotent Razorpay webhook log (`UNIQUE provider_event_id`) |
| `audit_logs` | Append-only immutable audit log for financial & governance events |

**All tables have RLS enabled.** Users can only read/write their own data.

---

## 5. Key Data Flows

### Matchmaking Flow
```
home.tsx → match/searching.tsx → (Supabase RPC: find_match) → match/found.tsx → call/audio.tsx
                                                                                  ↓
                                                                 LiveKit Room (5 min timer)
                                                                                  ↓
                                                                 call/feedback.tsx
                                                                                  ↓
                                                          Backend: POST /api/gamification/complete-conversation
                                                                                  ↓
                                                          Awards XP → Updates streak → Evaluates daily challenge → Checks badges
```

### Gamification Flow
```
Profile page loads → GET /api/gamification/summary (via GamificationService.getSummary())
                     ↓
                     Backend fetches: getProfile(userId) + getDailyChallenge(userId, tz)
                     ↓
                     Returns: { profile: { totalXp, currentStreak, longestStreak, conversationCount }, challenge: {...} }
```

### Auth Flow
```
login.tsx → Supabase Auth (Google OAuth / email) → useAuthStore listener → AuthGuard
              ↓                                                               ↓
         Deep link handler                                    Has profile? → (tabs)/home
         (OAuth redirect)                                     No profile? → create-profile
```

### Team Commitment & Continuity Flow
```
1. Project Creation / Join:
   Member views 8-policy Commitment Agreement → Accepts (vX) → project_members.commitment_agreed = true

2. Task Accountability & Single Point of Failure (SPOF) Prevention:
   Tasks created with primary assignee + backup_member_id + effort estimate.
   Continuity Dashboard monitors SPOF risks and blocked tasks in real time.

3. Member Departure & Handover:
   Member initiates exit (Regular or Emergency) → exit_requests record created.
   Departing member documents completed work, pending tasks, bugs & links → handover_documents submitted.
   Project leader reviews handover, reassigns unfinished tasks to backups, and signs off.
   Member transitions to 'Exited' status; verified contribution record is permanently preserved.
```

### Project Collaboration & Tracking Flow (Zoom & Notion)
```
Project Tasks / Overview
   ├── Zoom Sync:
   │    ├── Instant Meeting: launches Zoom app/web via Linking
   │    ├── Schedule Meeting: inserts into `project_meetings`, notifies in `project_chat`
   │    └── Join Meeting: 1-tap deep link (`zoomus://` or https web fallback)
   │
   └── Notion Process Tracker:
        ├── Connect URL: stores `notion_url` in `projects` table
        ├── Create To-Dos: generates structured project roadmap template for Notion
        ├── Export Tasks: formats Kanban tasks to Notion markdown checkboxes (`- [ ]`)
        └── Import Tasks: pastes Notion checklist and batch-creates records in `project_tasks`
```

---

## 6. Backend API Endpoints (Express on Railway)

**Base URL**: `https://campusconnect-production-059f.up.railway.app`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/health` | No | Health check |
| GET | `/` | No | Status message |
| POST | `/get-livekit-token` | No | Generate LiveKit JWT for a room |
| GET | `/api/gamification/summary` | JWT | Combined profile + daily challenge |
| GET | `/api/gamification/profile` | JWT | User XP, streak, conversation count |
| GET | `/api/gamification/daily-challenge` | JWT | Today's challenge + progress |
| POST | `/api/gamification/complete-conversation` | JWT | Award XP after a call (body: `{ matchId }`) |
| POST | `/api/payments/create-order` | No | Create Razorpay order (body: `{ amount, eventId, userId }`) |
| POST | `/api/projects/recommend` | No | AI project/teammate recommendations (body: `{ userProfile, availableProjects }`) |
| GET | `/api/continuity/:projectId/health` | JWT | Real-time continuity health report & SPOF risks |
| POST | `/api/continuity/:projectId/exit` | JWT | Initiate regular or emergency member exit |
| POST | `/api/continuity/:projectId/handover` | JWT | Submit departing member handover document |
| POST | `/api/continuity/:projectId/handover/approve` | JWT | Leader approves handover & reassigns unfinished tasks |
| POST | `/api/continuity/:projectId/transfer-ownership` | JWT | Transfer project ownership before exit |
| POST | `/api/continuity/:projectId/notion/generate-docs` | JWT | Generate structured markdown templates for 12 project docs |
| GET | `/api/continuity/:projectId/contribution/:userId` | JWT | Constructive multi-dimensional contribution metrics |
| GET | `/api/deposits/projects/:projectId/join-preview` | JWT | Project details, agreement & deposit preview |
| POST | `/api/deposits/projects/:projectId/accept-agreement` | JWT | Accept digital agreement (activates free projects or sets Payment Pending) |
| POST | `/api/deposits/projects/:projectId/create-order` | JWT | Create Razorpay order with server-validated DB amount |
| POST | `/api/deposits/verify-payment` | JWT | Verify HMAC signature + Razorpay capture & activate membership |
| POST | `/api/deposits/record-failure` | JWT | Record cancelled/failed checkout without activating membership |
| POST | `/api/deposits/webhook` | HMAC | Idempotent Razorpay webhook handler (`payment.*`, `refund.*`) |
| GET | `/api/deposits/my-dashboard` | JWT | Student Commitment Dashboard data |
| GET | `/api/deposits/projects/:projectId/leader-dashboard` | JWT | Project Leader read-only deposit & roster commitment dashboard |
| POST | `/api/deposits/projects/:projectId/completion/submit` | JWT | Leader submits final project deliverables for verification |
| POST | `/api/deposits/projects/:projectId/completion/review` | JWT | Member confirms completion or raises completion dispute |
| POST | `/api/deposits/projects/:projectId/exit` | JWT | Submit regular or emergency exit request with handover |
| POST | `/api/deposits/projects/:projectId/exit/:exitRequestId/review` | JWT | Leader approves handover & triggers refund or escalates to Admin |
| POST | `/api/deposits/projects/:projectId/invite-replacement` | JWT | Invite replacement candidate for a vacated role |
| POST | `/api/deposits/projects/:projectId/cancel` | JWT | Cancel project & initiate 100% refunds for paid deposits |
| POST | `/api/deposits/projects/:projectId/disputes` | JWT | Raise completion/exit/deposit dispute |
| GET | `/api/deposits/admin/overview` | Admin JWT | Admin verification, disputes, refunds & audit logs overview |
| POST | `/api/deposits/projects/:projectId/admin/verify-completion` | Admin JWT | Verify completion & trigger automatic 100% Razorpay refunds |
| POST | `/api/deposits/admin/refunds/:refundId/retry` | Admin JWT | Retry failed refund or sync live status from Razorpay |
| POST | `/api/deposits/admin/disputes/:disputeId/resolve` | Admin JWT | Resolve dispute with transparent decision & optional refund |

**Auth**: JWT = Supabase access token in `Authorization: Bearer <token>` header.

---

## 7. Environment Variables

All env vars live in the root `.env` file. The Expo app reads `EXPO_PUBLIC_*` vars; the backend reads the rest.

| Variable | Used By | Purpose |
|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | App | Supabase project URL |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | App | Supabase anon key (public, RLS-protected) |
| `EXPO_PUBLIC_LIVEKIT_BACKEND_URL` | App | Backend URL for LiveKit tokens & gamification API |
| `EXPO_PUBLIC_RAZORPAY_KEY_ID` | App | Razorpay public key |
| `SUPABASE_URL` | Backend | Same Supabase URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Backend | Supabase admin key (bypasses RLS) — **NEVER expose to frontend** |
| `LIVEKIT_URL` | Backend | LiveKit Cloud WebSocket URL |
| `LIVEKIT_API_KEY` | Backend | LiveKit API key |
| `LIVEKIT_API_SECRET` | Backend | LiveKit API secret |
| `RAZORPAY_KEY_SECRET` | Backend | Razorpay secret key |
| `RAZORPAY_WEBHOOK_SECRET` | Backend | Secret configured in Razorpay Dashboard Webhooks (HMAC verification) |
| `ADMIN_USER_IDS` | Backend | Optional comma-separated UUIDs granted `system_admin` access |
| `ADMIN_EMAILS` | Backend | Optional comma-separated emails granted `system_admin` access |
| `GEMINI_API_KEY` | Backend | Google Gemini API key |

---

## 8. Design System

**Primary color**: `#4648d4` (indigo)
**Secondary**: `#6b38d4` (purple)
**Accent**: `#00628d` (teal)

All design constants live in [`src/constants/design-tokens.ts`](src/constants/design-tokens.ts):
- `Colors` — hex values for programmatic use
- `Spacing` — 8px grid system
- `Radii` — border radius scale
- `Shadows` — elevation system
- `Typography` — font size/weight/line-height presets
- `Brand` — app name, taglines
- `XPConfig` — gamification constants (10 XP/conversation, 20 XP/challenge, 50 XP/streak, 1000 XP/level)
- `BadgeDefinitions` — client-side badge list
- `QuickActions` — home screen action buttons

Styling uses **NativeWind** (Tailwind CSS classes in React Native). Custom colors are mapped in `tailwind.config.js`.

---

## 9. Deployment

| Component | Platform | Trigger |
|---|---|---|
| Mobile App | EAS Build → APK / TestFlight | `eas build --platform android --profile preview` |
| Backend | Railway | Auto-deploy on push to `main` (watches `campus-backend/`) |
| Database | Supabase Cloud | Manual SQL via dashboard or `database_scripts/` |

**Railway config**: Uses Dockerfile (`node:22-alpine`). Root directory set to `campus-backend/` in Railway dashboard.

---

## 10. Conventions & Gotchas

1. **LiveKit requires a dev build** — `@livekit/react-native` has native modules, won't work in Expo Go. Always use `npx expo run:ios` or a dev client APK.
2. **Supabase client** — Frontend uses anon key with RLS. Backend uses service role key (admin, bypasses RLS).
3. **Gamification is server-side** — XP/streaks/challenges are computed on the Express backend, not the client. The client only displays data from `/api/gamification/summary`.
4. **Matchmaking uses Supabase RPC** — `find_match` is a Postgres function for atomic queue pop + match creation.
5. **File naming** — Screens use kebab-case filenames. Components use PascalCase. Services use dot-notation (`foo.service.ts`).
6. **State management** — Zustand stores are minimal. No Redux. Each store is a single file with a clear responsibility.
7. **No server-side rendering** — This is a pure mobile app. Web output is `static` but not the primary target.
8. **React Compiler is enabled** — `experiments.reactCompiler: true` in app.json. Be mindful of memoization assumptions.
9. **Team Continuity & Handover Safeguards**:
   - Single Point of Failure (SPOF) tasks are active tasks missing a `backup_member_id`.
   - Never rank members by raw task count; evaluate effort hours, PR reviews, and documentation contributions fairly.
   - Emergency exits bypass notice periods without penalty, immediately opening the task reassignment workflow.
   - Project owners cannot exit without transferring ownership (`/api/continuity/:projectId/transfer-ownership`).
   - Material changes to `project_agreements` increment the version number and require renewed acceptance from all members.
10. **Native Modal Context & NavigationStateContext**: React Native native `<Modal>` host views do not inherit the root `NavigationContainer`'s `NavigationStateContext`. React Navigation throws `MISSING_CONTEXT_ERROR` from default getters whenever native interop components evaluate outside the immediate provider. This is permanently guarded via [`scripts/patch-navigation.js`](scripts/patch-navigation.js) executed as `postinstall` in `package.json`.
11. **Dark Mode & NativeWind v4**: `tailwind.config.js` is configured with `darkMode: 'class'` to allow manual and in-app theme toggling via `useColorScheme().setColorScheme()`. In NativeWind v4, CSS variables for dark mode are bound to `.dark:root` in `src/global.css`. The active theme choice is stored in `AsyncStorage` under `'collynk_theme_preference'` and restored upon app startup in `src/app/_layout.tsx`.
12. **Floating Action Button (FAB) Alignment**: Screens inside `(tabs)` with a floating action button (such as `src/app/(tabs)/campus.tsx`) compute `fabBottom` dynamically from `useSafeAreaInsets().bottom`, platform tab bar margins, and the `64px` floating tab bar height so interactive controls never overlap the bottom navigation bar.
13. **Database Enum & Handover Safeguards**: `database_scripts/phase6_team_continuity_schema.sql` extends the Postgres `task_status` enum with `'Blocked'`, `'Assigned'`, and `'Backlog'` and enforces `UNIQUE(project_id, title)` on `notion_pages`. Reassigned tasks upon handover approval transition to `'To Do'` so they remain immediately visible in the Kanban board, and `HandoverManagementModal` auto-fetches submitted `handover_documents` when opened in leader `review` mode.
14. **100% Refundable Commitment Deposit Architecture**:
    - Never trust client payment amounts, signatures, or client completion confirmation alone; all orders, HMAC signature checks, Razorpay API capture checks, webhooks (`/api/deposits/webhook`), and refunds are executed exclusively on `campus-backend` via `DepositService`.
    - `project_deposits` enforces an immutable amount/currency/project trigger and partial unique index preventing duplicate active deposits per user/project; `project_refunds` enforces `UNIQUE(deposit_id)` preventing double refunds.
    - Captured Razorpay payments have a 180-day Refunds API eligibility window and depend on available Razorpay settlement/float balance; the UI explicitly frames deposits as **100% refundable security deposits (refundable liability, ₹0 fees)** and never as bank escrow unless an RBI-regulated escrow arrangement is connected.
    - Refunds stay `'Processing'` until confirmed `'processed'` via Razorpay `refund.processed` webhook or `retryOrSyncRefund`. Project leaders have strictly read-only visibility and cannot withdraw, transfer, or confiscate member deposits.
