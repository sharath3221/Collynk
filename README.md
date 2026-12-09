# 🚀 Collynk — Connect Beyond Campus

**Collynk** is a campus social networking and team collaboration platform designed to connect students from different colleges in one place. One college shouldn't limit your network!

Brand tagline: *"Talk. Connect. Grow."*

---

## 🌟 Core Features

- 🤝 **Cross-College Networking:** Discover and connect with students from other colleges based on their interests, skills, department, and goals.
- 🎙️ **Anonymous Voice & Video Matching:** Random matchmaking with students from your campus network powered by LiveKit.
- 🏆 **Campus Gamification:** Earn XP, climb streaks, complete daily challenges, and unlock achievement badges.
- 📅 **Campus Feed & Events:** Discover student hackathons, workshops, cultural fests, and tickets via Razorpay.
- 🛠️ **Project Workspace & Team Continuity:** End-to-end student project management with **Team Commitment Agreements**, **Task Accountability**, **Handover Management**, and **GitHub, Notion & Zoom Integrations**.

---

## 🛡️ Team Commitment & Continuity System

Collynk includes an engineering continuity framework to prevent student project collapse during hackathons and capstone projects:

1. **Project Commitment Agreement**: Pre-join agreement covering 8 core policies (commitment hours, role expectations, communication, exit, handover, shared IP ownership, financial policy, and confidentiality).
2. **Task Accountability & Backup Coverage**: Every critical task features primary and secondary (backup) assignees, effort tracking, evidence submission, and Single Point of Failure (SPOF) risk alerts.
3. **Emergency Exit & Handover Workflow**: Departing members can submit structured handovers (completed work, pending items, known bugs, credentials) for leader sign-off and task reassignment without academic or monetary penalties.
4. **Continuity Health Safeguards**: 1-tap real-time audit of project single points of failure, blocked tasks, unreviewed pull requests, and departure requests.
5. **Constructive Contribution Profile**: Private, multi-dimensional contribution metrics based on effort hours, PR reviews, documentation, and reliability instead of toxic task-count ranking.
6. **External Integrations**:
   - **GitHub**: Link tasks to issues & pull requests, track repository health, and conduct post-exit access reviews.
   - **Notion**: Generate 12 standardized project markdown documentation templates, export/import sprint tasks.
   - **Zoom**: 1-tap live team sync meetings, scheduling, and post-meeting decision note capture.

---

## 📱 Download the App

You can install the latest Android APK for Collynk directly using the link below:

📥 **[Download Collynk APK](https://expo.dev/artifacts/eas/j96RbDX_VDX55yU4d7dtSrwkd0zTNz4etlDOTfFa_og.apk)**

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Mobile App** | Expo SDK 57 + React Native 0.86 (Expo Router, NativeWind v4, Tailwind CSS 3) |
| **Backend API** | Node.js (Node 22) + Express.js on Railway |
| **Database & Auth** | Supabase Postgres with Row Level Security (RLS) & Supabase Auth |
| **Realtime** | Supabase Realtime Channels (Chat, Matching, Notifications) |
| **Voice & Video** | LiveKit Cloud |
| **AI Matching** | Google Gemini 2.0 Flash |
| **Payments** | Razorpay |

---

## 📚 Documentation & Architecture Guides

- 🏗️ **[Project Architecture & Diagrams](PROJECT_ARCHITECTURE.md)** — Architectural diagrams, data flows, and security policies.
- 🔌 **[Integrations Setup Guide](INTEGRATION_SETUP.md)** — Step-by-step setup for GitHub, Notion, and Zoom.
- 🤖 **[AI Handover Guide](AI_HANDOVER.md)** — Detailed specification of state machines, edge cases, and continuity tables.
- 📈 **[Implementation Progress](PROGRESS.md)** — Roadmap status and completed phase checklist.
- 📜 **[Agents Architecture Manual](AGENTS.md)** — Single source of truth for the entire codebase.

---

## 🚀 Getting Started Locally

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Run database migrations in Supabase**
   - Execute `database_scripts/phase6_team_continuity_schema.sql` in the Supabase SQL Editor.

3. **Start the local Expo development server**
   ```bash
   npx expo start
   ```
