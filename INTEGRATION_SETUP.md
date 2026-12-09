# Collynk — Integrations Setup Guide (GitHub, Notion & Zoom)

This guide provides instructions for configuring and testing external integrations (GitHub, Notion, and Zoom) in Collynk.

---

## 1. GitHub Integration

### Overview
Collynk connects to GitHub to link development work directly to project tasks, issues, and pull requests, preventing lost momentum when members exit.

### Connecting a Repository
1. Open the **Project Workspace** → go to the **Tasks** tab.
2. Tap the **GitHub** button in the top action bar to open the `GitHubIntegrationModal`.
3. Enter the repository details:
   - **Repository Owner / Organization** (e.g. `collynk-org`)
   - **Repository Name** (e.g. `campusconnect`)
4. Tap **Connect Repository**.

### Linking Tasks to Issues & Pull Requests
- When creating or editing a task in `TaskDetailModal`, paste:
  - **GitHub Issue URL** (e.g. `https://github.com/org/repo/issues/42`)
  - **GitHub Pull Request URL** (e.g. `https://github.com/org/repo/pull/15`)
- When a member initiates an exit, Collynk automatically queries open issues and pull requests linked to the departing member's tasks so the team leader can review and reassign them.

### Optional: Setting Up Webhooks on GitHub
To automatically synchronize task state on pull request merge:
1. In your GitHub repository, go to **Settings** → **Webhooks** → **Add webhook**.
2. **Payload URL**: `https://<YOUR-BACKEND-URL>/api/continuity/github/webhook`
3. **Content type**: `application/json`
4. **Secret**: Set a secret key and add it to backend environment as `GITHUB_WEBHOOK_SECRET`.
5. **Events**: Select `Issues` and `Pull requests`.

---

## 2. Notion Integration

### Overview
Collynk uses Notion as an external knowledge base and sprint roadmap tracker. Collynk can generate structured markdown templates for students or link existing Notion databases.

### Linking a Notion Workspace
1. In the **Project Overview** tab, scroll to the **Process Tracking & Sync** card.
2. Tap **Notion Options** → **Connect Notion Page**.
3. Paste the URL of your team's Notion page (e.g. `https://notion.so/myteam/Project-Roadmap-xxxxxx`).
4. Tap **Save Notion Link**.

### Generating Standard Project Documentation
Collynk provides pre-built templates for student hackathons and capstone projects:
1. Open the Notion modal and tap **Generate Documentation Templates**.
2. Select any of the 12 document templates:
   - Project Overview
   - Problem Statement & User Personas
   - Objectives & Key Results (OKRs)
   - Architecture & Tech Stack
   - Database Schema (Postgres)
   - API Specifications
   - Team Roles & Responsibility Matrix
   - Development Sprint Roadmap
   - Meeting Notes & Decisions
   - Member Handover Template
   - Final Project Report
3. Tap **Copy Template Markdown** or **Export** and paste directly into your Notion workspace.

### Exporting & Importing Tasks (Kanban Sync)
- **Export to Notion**: Formats your Collynk tasks as Notion markdown checkboxes (`- [ ] Task Title`) ready to paste into any Notion page.
- **Import from Notion**: Paste a checklist or bullet list from Notion to batch-create tasks in your Collynk Kanban board.

---

## 3. Zoom Integration

### Overview
Collynk enables student teams to conduct live face-to-face sync meetings, schedule weekly standups, and record meeting decisions without leaving the project context.

### Starting an Instant Meeting
1. In any project screen, tap the **Video Cam icon** in the top navigation bar or the **Zoom Team Meeting** card on the Overview screen.
2. Tap **Instant Meeting** or **Join Call**.
3. Collynk will attempt to deep-link directly into the installed Zoom mobile app (`zoomus://` protocol) with fallback to the web browser.

### Scheduling a Project Meeting
1. In the Zoom modal, select **Schedule New Meeting**.
2. Enter:
   - **Meeting Title** (e.g. "Sprint 2 Architecture Review")
   - **Meeting URL / Room ID** (your personal or recurring Zoom link)
   - **Date and Time**
   - **Duration** (e.g. 45 mins)
3. Tap **Schedule Meeting**.
4. The meeting is saved to `project_meetings` and immediately announced in the team project chat.

### Recording Meeting Decisions & Notes
1. After the meeting concludes, open **Manage Meetings** → tap on the meeting.
2. Tap **Add Meeting Notes & Decisions**.
3. Record:
   - Meeting Summary
   - Decisions Made
   - Action Items & Tasks Assigned
4. Tap **Save Notes** (with optional toggle to copy notes in Notion format).

---

## 4. Running the Database Script in Supabase

To apply the continuity schema to your Supabase project:
1. Open your [Supabase Dashboard](https://supabase.com/dashboard).
2. Select your project → Navigate to **SQL Editor**.
3. Open `database_scripts/phase6_team_continuity_schema.sql` from the repository.
4. Copy the entire contents, paste into the SQL Editor, and click **Run**.
5. Verify that the tables (`project_agreements`, `exit_requests`, `handover_documents`, `project_roles`, etc.) and enum types are created successfully.

