import { Linking, Platform, Share, Alert } from 'react-native';
import { supabase } from '../lib/supabase';
import { Project, ProjectMeeting, TaskStatus } from '../types/project';

export class ProjectService {
  /**
   * Fetch a single project with details
   */
  static async getProject(projectId: string): Promise<Project | null> {
    const { data, error } = await supabase
      .from('projects')
      .select(`
        *,
        creator:creator_id (id, name, college_name, avatar_url),
        members:project_members (id, user_id, role, profiles:user_id (id, name, college_name, avatar_url))
      `)
      .eq('id', projectId)
      .single();

    if (error) {
      console.error('Error fetching project:', error);
      return null;
    }
    return data;
  }

  /**
   * Update Notion and/or Zoom URLs on a project
   */
  static async updateProjectIntegrations(
    projectId: string, 
    integrations: { notion_url?: string; zoom_meeting_url?: string }
  ): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('projects')
        .update({
          ...(integrations.notion_url !== undefined ? { notion_url: integrations.notion_url.trim() || null } : {}),
          ...(integrations.zoom_meeting_url !== undefined ? { zoom_meeting_url: integrations.zoom_meeting_url.trim() || null } : {}),
        })
        .eq('id', projectId);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error updating project integrations:', error);
      return false;
    }
  }

  /**
   * Fetch scheduled meetings for a project
   */
  static async getMeetings(projectId: string): Promise<ProjectMeeting[]> {
    try {
      const { data, error } = await supabase
        .from('project_meetings')
        .select(`
          *,
          creator:creator_id (id, name, avatar_url)
        `)
        .eq('project_id', projectId)
        .order('scheduled_at', { ascending: true });

      if (error) {
        // If table doesn't exist yet, return empty list gracefully
        console.warn('Could not fetch project meetings:', error.message);
        return [];
      }
      return data || [];
    } catch (err) {
      console.error('Error getting meetings:', err);
      return [];
    }
  }

  /**
   * Schedule a new Zoom meeting
   */
  static async createMeeting(
    projectId: string,
    meeting: {
      title: string;
      scheduled_at: string;
      meeting_url: string;
      meeting_id?: string;
      passcode?: string;
    }
  ): Promise<ProjectMeeting | null> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .from('project_meetings')
        .insert({
          project_id: projectId,
          creator_id: user.id,
          title: meeting.title.trim(),
          scheduled_at: meeting.scheduled_at,
          meeting_url: meeting.meeting_url.trim(),
          meeting_id: meeting.meeting_id?.trim() || null,
          passcode: meeting.passcode?.trim() || null,
        })
        .select(`
          *,
          creator:creator_id (id, name, avatar_url)
        `)
        .single();

      if (error) throw error;

      // Also post a meeting notification to project chat if available
      try {
        const formattedDate = new Date(meeting.scheduled_at).toLocaleString([], {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
        await supabase.from('project_chat').insert({
          project_id: projectId,
          user_id: user.id,
          message: `🎥 Scheduled Zoom Meeting: "${meeting.title}"\n📅 ${formattedDate}\n🔗 ${meeting.meeting_url}`,
        });
      } catch (chatErr) {
        // Non-critical, ignore if chat insert fails
      }

      return data;
    } catch (err: any) {
      console.error('Error creating meeting:', err);
      throw err;
    }
  }

  /**
   * Delete a scheduled meeting
   */
  static async deleteMeeting(meetingId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('project_meetings')
        .delete()
        .eq('id', meetingId);

      if (error) throw error;
      return true;
    } catch (err) {
      console.error('Error deleting meeting:', err);
      return false;
    }
  }

  /**
   * Batch create tasks from parsed text (e.g. copied from Notion)
   */
  static async batchCreateTasks(projectId: string, rawText: string): Promise<number> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      // Parse lines: clean bullets like "- [ ]", "*", "-", "1.", etc.
      const lines = rawText
        .split('\n')
        .map(l => l.trim())
        .filter(l => l.length > 0);

      const taskTitles: string[] = [];

      for (const line of lines) {
        // Strip markdown checkboxes, bullet markers, numbering
        let cleaned = line
          .replace(/^[-*+]\s*\[[\sxX]\]\s*/, '') // - [ ] or - [x]
          .replace(/^[-*+]\s*/, '')              // - or * or +
          .replace(/^\d+[\.\)]\s*/, '')          // 1. or 1)
          .trim();

        if (cleaned.length > 0) {
          taskTitles.push(cleaned);
        }
      }

      if (taskTitles.length === 0) return 0;

      const records = taskTitles.map(title => ({
        project_id: projectId,
        title,
        status: 'To Do' as TaskStatus,
        priority: 'Medium',
        creator_id: user?.id || null,
      }));

      const { data, error } = await supabase
        .from('project_tasks')
        .insert(records)
        .select('id');

      if (error) throw error;
      return data?.length || taskTitles.length;
    } catch (err) {
      console.error('Error batch creating tasks:', err);
      throw err;
    }
  }

  /**
   * Generate Notion Markdown for current project tasks
   */
  static generateNotionTasksMarkdown(projectTitle: string, tasks: any[]): string {
    const todoTasks = tasks.filter(t => t.status === 'To Do');
    const inProgressTasks = tasks.filter(t => t.status === 'In Progress');
    const reviewTasks = tasks.filter(t => t.status === 'Review');
    const completedTasks = tasks.filter(t => t.status === 'Completed');

    let md = `# 📋 ${projectTitle} — Tasks & Process Tracker\n\n`;
    md += `*Generated from Collynk Project Workspace*\n\n`;

    md += `## ⏳ To Do (${todoTasks.length})\n`;
    if (todoTasks.length === 0) md += `- [ ] (No tasks)\n`;
    todoTasks.forEach(t => {
      const assignee = t.assignee?.name ? ` (@${t.assignee.name})` : '';
      md += `- [ ] ${t.title}${assignee}\n`;
    });
    md += `\n`;

    md += `## 🚀 In Progress (${inProgressTasks.length})\n`;
    if (inProgressTasks.length === 0) md += `- [ ] (None in progress)\n`;
    inProgressTasks.forEach(t => {
      const assignee = t.assignee?.name ? ` (@${t.assignee.name})` : '';
      md += `- [ ] ${t.title}${assignee}\n`;
    });
    md += `\n`;

    md += `## 🔍 Under Review (${reviewTasks.length})\n`;
    if (reviewTasks.length === 0) md += `- [ ] (None in review)\n`;
    reviewTasks.forEach(t => {
      const assignee = t.assignee?.name ? ` (@${t.assignee.name})` : '';
      md += `- [ ] ${t.title}${assignee}\n`;
    });
    md += `\n`;

    md += `## ✅ Completed (${completedTasks.length})\n`;
    if (completedTasks.length === 0) md += `- [ ] (No completed tasks)\n`;
    completedTasks.forEach(t => {
      const assignee = t.assignee?.name ? ` (@${t.assignee.name})` : '';
      md += `- [x] ${t.title}${assignee}\n`;
    });

    return md;
  }

  /**
   * Generate a comprehensive Notion Project Roadmap & Process Tracking template
   */
  static generateNotionProjectTemplate(projectTitle: string, description?: string): string {
    return `# 🎯 ${projectTitle} — Project Workspace & Roadmap

## 📌 Project Overview
${description || 'Build and launch this campus project collaboratively.'}

---

## 🧭 Milestone & Process Tracker
- [ ] **Phase 1: Discovery & Architecture** (Specs, DB schema, Tech stack)
- [ ] **Phase 2: Core Development** (MVP features, API, UI screens)
- [ ] **Phase 3: Integration & Testing** (Zoom syncs, bug fixes, QA)
- [ ] **Phase 4: Launch & Portfolio Showcase** (Campus deployment, demo)

---

## 📋 To-Do Sprint Backlog
- [ ] Define project scope and deliverables
- [ ] Set up GitHub repository and team access
- [ ] Build initial UI wireframes and user flow
- [ ] Implement backend API endpoints
- [ ] Conduct weekly Zoom team standups
- [ ] Deploy preview and gather student feedback

---

## 👥 Meeting Syncs & Notes
- **Weekly Zoom Sync**: Weekly team meeting to review progress and assign tasks
- **Notion Tracker**: Daily async updates and to-do checklists
`;
  }

  /**
   * Share / Copy text via Native Share
   */
  static async shareText(title: string, message: string): Promise<void> {
    try {
      await Share.share({
        title,
        message,
      });
    } catch (err: any) {
      console.error('Error sharing text:', err);
    }
  }

  /**
   * Open Zoom meeting link (handles zoomus:// and web URLs)
   */
  static async openZoom(rawUrl: string): Promise<void> {
    let url = rawUrl?.trim();
    if (!url) {
      Alert.alert('No Zoom Link', 'Please provide or schedule a Zoom meeting link first.');
      return;
    }

    if (!url.startsWith('http://') && !url.startsWith('https://') && !url.startsWith('zoomus://')) {
      url = `https://${url}`;
    }

    try {
      // Check if we can open in native Zoom app directly
      const meetingIdMatch = url.match(/\/j\/(\d+)/);
      if (meetingIdMatch && meetingIdMatch[1]) {
        const meetingId = meetingIdMatch[1];
        // Parse pwd parameter if exists
        const pwdMatch = url.match(/[?&]pwd=([^&#]+)/);
        const pwdParam = pwdMatch ? `&pwd=${pwdMatch[1]}` : '';
        const zoomScheme = `zoomus://join?confno=${meetingId}${pwdParam}`;

        const canOpen = await Linking.canOpenURL(zoomScheme).catch(() => false);
        if (canOpen) {
          await Linking.openURL(zoomScheme);
          return;
        }
      }

      await Linking.openURL(url);
    } catch (err) {
      console.error('Error launching Zoom URL:', err);
      // Fallback: try raw URL
      try {
        await Linking.openURL(url);
      } catch (fallbackErr) {
        Alert.alert('Cannot Open Link', 'Could not open the Zoom meeting link.');
      }
    }
  }

  /**
   * Open Notion board/page or blank page
   */
  static async openNotion(rawUrl?: string): Promise<void> {
    let url = rawUrl?.trim();
    if (!url) {
      url = 'https://www.notion.so/new';
    }

    if (!url.startsWith('http://') && !url.startsWith('https://') && !url.startsWith('notion://')) {
      url = `https://${url}`;
    }

    try {
      // Try native Notion app scheme if possible
      if (url.includes('notion.so/')) {
        const pageSlug = url.split('notion.so/')[1];
        if (pageSlug) {
          const notionScheme = `notion://${pageSlug}`;
          const canOpen = await Linking.canOpenURL(notionScheme).catch(() => false);
          if (canOpen) {
            await Linking.openURL(notionScheme);
            return;
          }
        }
      }

      await Linking.openURL(url);
    } catch (err) {
      console.error('Error launching Notion URL:', err);
      try {
        await Linking.openURL(url);
      } catch (fallbackErr) {
        Alert.alert('Cannot Open Link', 'Could not open Notion. Please check your browser or installed Notion app.');
      }
    }
  }
}

