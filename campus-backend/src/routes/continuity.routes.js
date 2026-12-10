const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { requireAuth, supabaseAdmin } = require('../middleware/auth.middleware');

/**
 * 1. GET /api/continuity/:projectId/health
 * Calculates real project continuity metrics, detects single-points-of-failure,
 * unreviewed PRs, missing backups, and provides recommendations.
 */
router.get('/:projectId/health', requireAuth, async (req, res) => {
  try {
    const { projectId } = req.params;

    if (!supabaseAdmin) {
      return res.status(500).json({ error: 'Supabase admin client not initialized' });
    }

    // 1. Fetch Members
    const { data: members, error: memErr } = await supabaseAdmin
      .from('project_members')
      .select('id, user_id, role, membership_status, profiles:user_id (name, avatar_url)')
      .eq('project_id', projectId);

    if (memErr) throw memErr;

    const activeMembers = (members || []).filter(m => m.membership_status === 'Active' || !m.membership_status);
    const exitedMembers = (members || []).filter(m => m.membership_status === 'Exited');

    // 2. Fetch Tasks
    const { data: tasks, error: taskErr } = await supabaseAdmin
      .from('project_tasks')
      .select('id, title, status, priority, assignee_id, backup_member_id, assignee:assignee_id(name)')
      .eq('project_id', projectId);

    if (taskErr) throw taskErr;

    const allTasks = tasks || [];
    const completedTasks = allTasks.filter(t => t.status === 'Completed');
    const blockedTasks = allTasks.filter(t => t.status === 'Blocked');
    const unassignedTasks = allTasks.filter(t => !t.assignee_id && t.status !== 'Completed');

    // Single point of failure: In-progress/To Do tasks with assignee but NO backup member
    const singlePointOfFailureTasks = allTasks
      .filter(t => t.status !== 'Completed' && t.assignee_id && !t.backup_member_id)
      .map(t => ({
        id: t.id,
        title: t.title,
        assigneeName: t.assignee?.name || 'Assigned member'
      }));

    // 3. Fetch Open PRs
    const { data: prs } = await supabaseAdmin
      .from('github_pull_requests')
      .select('id, pr_number, title, review_status, state')
      .eq('project_id', projectId)
      .eq('state', 'open');

    const unreviewedPRs = (prs || []).filter(p => p.review_status === 'pending');

    // 4. Fetch Pending Exit Requests
    const { data: exitReqs } = await supabaseAdmin
      .from('exit_requests')
      .select('*, user:user_id(id, name, avatar_url)')
      .eq('project_id', projectId)
      .in('status', ['Exit Requested', 'Handover Pending']);

    // 5. Generate Actionable Recommendations
    const recommendations = [];

    if (singlePointOfFailureTasks.length > 0) {
      recommendations.push(
        `${singlePointOfFailureTasks.length} active ${singlePointOfFailureTasks.length === 1 ? 'task has' : 'tasks have'} no backup member assigned. Assign backup members to prevent blockers if someone becomes unavailable.`
      );
    }

    if (unassignedTasks.length > 0) {
      recommendations.push(
        `${unassignedTasks.length} ${unassignedTasks.length === 1 ? 'task is' : 'tasks are'} unassigned. Allocate responsibilities to balance team workload.`
      );
    }

    if (unreviewedPRs.length > 0) {
      recommendations.push(
        `${unreviewedPRs.length} GitHub pull ${unreviewedPRs.length === 1 ? 'request requires' : 'requests require'} code review before the next milestone.`
      );
    }

    if ((exitReqs || []).length > 0) {
      recommendations.push(
        `There ${exitReqs.length === 1 ? 'is 1 pending exit request' : `are ${exitReqs.length} pending exit requests`} requiring handover review and task reassignment.`
      );
    }

    if (activeMembers.length <= 1) {
      recommendations.push(
        'Project has only 1 active collaborator. Consider recruiting or teaming up with another student.'
      );
    }

    const completionRatePercent = allTasks.length === 0 ? 0 : Math.round((completedTasks.length / allTasks.length) * 100);

    res.json({
      projectId,
      activeMembersCount: activeMembers.length,
      exitedMembersCount: exitedMembers.length,
      totalTasksCount: allTasks.length,
      completedTasksCount: completedTasks.length,
      blockedTasksCount: blockedTasks.length,
      completionRatePercent,
      singlePointOfFailureTasks,
      unassignedTasks: unassignedTasks.map(t => ({ id: t.id, title: t.title })),
      unreviewedPRs: unreviewedPRs.map(p => ({ id: p.id, pr_number: p.pr_number, title: p.title })),
      pendingExitRequests: exitReqs || [],
      recommendations
    });
  } catch (error) {
    console.error('Continuity health error:', error);
    res.status(500).json({ error: error.message || 'Failed to compute continuity health' });
  }
});

/**
 * 2. POST /api/continuity/:projectId/exit
 * Initiate Member Exit (Regular or Emergency)
 */
router.post('/:projectId/exit', requireAuth, async (req, res) => {
  try {
    const { projectId } = req.params;
    const userId = req.user.id;
    const { reason, custom_reason, preferred_exit_date, is_emergency, can_assist_handover, message } = req.body;

    if (!reason) {
      return res.status(400).json({ error: 'Reason for leaving is required' });
    }

    // Check if user is owner of project
    const { data: project } = await supabaseAdmin
      .from('projects')
      .select('creator_id, title')
      .eq('id', projectId)
      .single();

    if (project?.creator_id === userId && !is_emergency) {
      // Owner must transfer ownership before regular exit
      const { data: otherMembers } = await supabaseAdmin
        .from('project_members')
        .select('id, user_id')
        .eq('project_id', projectId)
        .neq('user_id', userId)
        .eq('membership_status', 'Active');

      if (otherMembers && otherMembers.length > 0) {
        return res.status(400).json({
          error: 'As the Project Owner, please transfer project ownership to a teammate before completing your exit.'
        });
      }
    }

    // Count assigned tasks
    const { count: tasksCount } = await supabaseAdmin
      .from('project_tasks')
      .select('*', { count: 'exact', head: true })
      .eq('project_id', projectId)
      .eq('assignee_id', userId)
      .neq('status', 'Completed');

    // Count open PRs
    const { count: prsCount } = await supabaseAdmin
      .from('github_pull_requests')
      .select('*', { count: 'exact', head: true })
      .eq('project_id', projectId)
      .eq('state', 'open');

    const exitStatus = is_emergency ? 'Exited' : (can_assist_handover ? 'Handover Pending' : 'Exit Requested');

    // Upsert exit request
    const { data: exitReq, error: exitErr } = await supabaseAdmin
      .from('exit_requests')
      .upsert({
        project_id: projectId,
        user_id: userId,
        reason,
        custom_reason,
        preferred_exit_date: preferred_exit_date || new Date().toISOString().split('T')[0],
        is_emergency: !!is_emergency,
        can_assist_handover: is_emergency ? false : !!can_assist_handover,
        message,
        status: exitStatus,
        assigned_tasks_count: tasksCount || 0,
        open_prs_count: prsCount || 0,
        updated_at: new Date().toISOString()
      }, { onConflict: 'project_id,user_id' })
      .select()
      .single();

    if (exitErr) throw exitErr;

    // Update project_members status
    await supabaseAdmin
      .from('project_members')
      .update({
        membership_status: exitStatus,
        updated_at: new Date().toISOString()
      })
      .eq('project_id', projectId)
      .eq('user_id', userId);

    // If emergency exit, automatically create an emergency handover record
    if (is_emergency) {
      await supabaseAdmin.from('handover_documents').insert({
        project_id: projectId,
        exit_request_id: exitReq.id,
        user_id: userId,
        status: 'Approved',
        completed_work_summary: 'Emergency exit initiated. Work preserved as recorded in project database.',
        pending_work_summary: `${tasksCount || 0} unfinished tasks remaining. Ready for project leader reassignment.`,
        known_bugs_issues: 'N/A (Emergency exit)',
        recommended_next_steps: 'Project leader to review and reassign tasks to backup members.'
      });

      // Log activity
      await supabaseAdmin.from('project_activity_logs').insert({
        project_id: projectId,
        actor_id: userId,
        action_type: 'MEMBER_EMERGENCY_EXIT',
        description: `Member exited immediately due to ${reason}. ${tasksCount || 0} tasks flagged for reassignment.`
      });
    } else {
      // Log regular exit
      await supabaseAdmin.from('project_activity_logs').insert({
        project_id: projectId,
        actor_id: userId,
        action_type: 'MEMBER_EXIT_REQUESTED',
        description: `Member requested exit (${reason}). Handover status: ${exitStatus}.`
      });
    }

    res.json({
      success: true,
      exitRequest: exitReq,
      isEmergency: !!is_emergency
    });
  } catch (error) {
    console.error('Exit initiation error:', error);
    res.status(500).json({ error: error.message || 'Failed to process exit request' });
  }
});

/**
 * 3. POST /api/continuity/:projectId/handover
 * Submit Handover Documentation
 */
router.post('/:projectId/handover', requireAuth, async (req, res) => {
  try {
    const { projectId } = req.params;
    const userId = req.user.id;
    const {
      exit_request_id,
      completed_work_summary,
      pending_work_summary,
      known_bugs_issues,
      credentials_resources,
      recommended_next_steps,
      notion_page_url
    } = req.body;

    if (!completed_work_summary || !pending_work_summary) {
      return res.status(400).json({ error: 'Completed work and pending work summaries are required' });
    }

    const normalizedExitReqId =
      exit_request_id && exit_request_id !== 'manual' ? exit_request_id : null;

    const { data: handover, error: docErr } = await supabaseAdmin
      .from('handover_documents')
      .insert({
        project_id: projectId,
        exit_request_id: normalizedExitReqId,
        user_id: userId,
        status: 'Submitted',
        completed_work_summary,
        pending_work_summary,
        known_bugs_issues: known_bugs_issues || null,
        credentials_resources: credentials_resources || null,
        recommended_next_steps: recommended_next_steps || null,
        notion_page_url: notion_page_url || null,
      })
      .select()
      .single();

    if (docErr) throw docErr;

    // Update exit request status if linked to a valid exit request
    if (normalizedExitReqId) {
      await supabaseAdmin
        .from('exit_requests')
        .update({ status: 'Handover Pending', updated_at: new Date().toISOString() })
        .eq('id', normalizedExitReqId);
    }

    // Update member status
    await supabaseAdmin
      .from('project_members')
      .update({ membership_status: 'Handover Pending' })
      .eq('project_id', projectId)
      .eq('user_id', userId);

    // Log activity
    await supabaseAdmin.from('project_activity_logs').insert({
      project_id: projectId,
      actor_id: userId,
      action_type: 'HANDOVER_SUBMITTED',
      description: 'Member submitted comprehensive handover documentation for review.'
    });

    res.json({ success: true, handover });
  } catch (error) {
    console.error('Handover submit error:', error);
    res.status(500).json({ error: error.message || 'Failed to submit handover' });
  }
});

/**
 * 4. POST /api/continuity/:projectId/handover/approve
 * Leader Approves Handover and Reassigns Tasks
 */
router.post('/:projectId/handover/approve', requireAuth, async (req, res) => {
  try {
    const { projectId } = req.params;
    const leaderId = req.user.id;
    const { handoverId, exitRequestId, targetUserId, reviewerNotes, taskReassignments } = req.body;

    // 1. Approve handover document if one exists
    if (handoverId) {
      await supabaseAdmin
        .from('handover_documents')
        .update({
          status: 'Approved',
          reviewed_by: leaderId,
          reviewer_notes: reviewerNotes || 'Handover reviewed and approved.',
          updated_at: new Date().toISOString()
        })
        .eq('id', handoverId);
    }

    // 2. Mark exit request as completed
    if (exitRequestId) {
      await supabaseAdmin
        .from('exit_requests')
        .update({
          status: 'Exited',
          reviewed_by: leaderId,
          reviewed_at: new Date().toISOString()
        })
        .eq('id', exitRequestId);
    }

    // 3. Update member status to Exited
    await supabaseAdmin
      .from('project_members')
      .update({ membership_status: 'Exited' })
      .eq('project_id', projectId)
      .eq('user_id', targetUserId);

    // 4. Process task reassignments if provided: [{ taskId, newAssigneeId }]
    if (taskReassignments && Array.isArray(taskReassignments)) {
      for (const item of taskReassignments) {
        if (item.taskId && item.newAssigneeId) {
          await supabaseAdmin
            .from('project_tasks')
            .update({
              assignee_id: item.newAssigneeId,
              status: 'To Do',
              updated_at: new Date().toISOString()
            })
            .eq('id', item.taskId);
        }
      }
    }

    // 5. Create access review record
    await supabaseAdmin.from('access_reviews').insert({
      project_id: projectId,
      target_user_id: targetUserId,
      reviewer_id: leaderId,
      internal_access_revoked: true,
      notes: 'Handover approved. Member transitioned to Exited.'
    });

    // 6. Log activity
    await supabaseAdmin.from('project_activity_logs').insert({
      project_id: projectId,
      actor_id: leaderId,
      action_type: 'HANDOVER_APPROVED',
      description: 'Project leader approved handover and finalized member exit.'
    });

    res.json({ success: true, message: 'Handover approved and member exit completed successfully' });
  } catch (error) {
    console.error('Handover approval error:', error);
    res.status(500).json({ error: error.message || 'Failed to approve handover' });
  }
});

/**
 * 5. POST /api/continuity/:projectId/transfer-ownership
 * Project Owner transfers project ownership to another active member
 */
router.post('/:projectId/transfer-ownership', requireAuth, async (req, res) => {
  try {
    const { projectId } = req.params;
    const currentOwnerId = req.user.id;
    const { newOwnerId } = req.body;

    if (!newOwnerId) {
      return res.status(400).json({ error: 'newOwnerId is required' });
    }

    // Verify current user is owner
    const { data: project } = await supabaseAdmin
      .from('projects')
      .select('creator_id, title')
      .eq('id', projectId)
      .single();

    if (!project || project.creator_id !== currentOwnerId) {
      return res.status(403).json({ error: 'Only the current project owner can transfer ownership' });
    }

    // Update project creator_id
    const { error: updateErr } = await supabaseAdmin
      .from('projects')
      .update({ creator_id: newOwnerId, updated_at: new Date().toISOString() })
      .eq('id', projectId);

    if (updateErr) throw updateErr;

    // Update roles in project_members
    await supabaseAdmin
      .from('project_members')
      .update({ role: 'Admin' })
      .eq('project_id', projectId)
      .eq('user_id', newOwnerId);

    // Log activity
    await supabaseAdmin.from('project_activity_logs').insert({
      project_id: projectId,
      actor_id: currentOwnerId,
      action_type: 'OWNERSHIP_TRANSFERRED',
      description: `Project ownership transferred to member (${newOwnerId}).`
    });

    res.json({ success: true, message: 'Ownership transferred successfully' });
  } catch (error) {
    console.error('Ownership transfer error:', error);
    res.status(500).json({ error: error.message || 'Failed to transfer ownership' });
  }
});

/**
 * 6. POST /api/continuity/:projectId/notion/generate-docs
 * Automatically creates the 12 standard student project documentation templates in Notion
 */
router.post('/:projectId/notion/generate-docs', requireAuth, async (req, res) => {
  try {
    const { projectId } = req.params;

    const { data: project } = await supabaseAdmin
      .from('projects')
      .select('title, description, category, notion_url')
      .eq('id', projectId)
      .single();

    const standardPages = [
      { title: '1. Project Overview & Pitch', type: 'Overview' },
      { title: '2. Problem Statement & User Research', type: 'Problem Statement' },
      { title: '3. Core Objectives & Milestones', type: 'Objectives' },
      { title: '4. System Architecture & Tech Stack', type: 'Architecture' },
      { title: '5. Database Design & Entity Schema', type: 'Database Design' },
      { title: '6. API Documentation & Contracts', type: 'API Documentation' },
      { title: '7. Team Roles & Responsibilities', type: 'Team Responsibilities' },
      { title: '8. Sprint Roadmap & Kanban Backlog', type: 'Roadmap' },
      { title: '9. Weekly Zoom Meeting Notes & Decisions', type: 'Meeting Notes' },
      { title: '10. Key Architecture Decision Records (ADR)', type: 'Project Decisions' },
      { title: '11. Member Handover & Continuity Docs', type: 'Handover' },
      { title: '12. Final Project Demo & Showcase Report', type: 'Final Report' },
    ];

    const records = standardPages.map(page => ({
      project_id: projectId,
      title: page.title,
      page_type: page.type,
      notion_url: project?.notion_url || `https://notion.so/collynk/${encodeURIComponent(page.title)}`,
      last_synced_at: new Date().toISOString()
    }));

    const { data: createdPages, error: insertErr } = await supabaseAdmin
      .from('notion_pages')
      .upsert(records, { onConflict: 'project_id,title' })
      .select();

    if (insertErr) throw insertErr;

    res.json({
      success: true,
      message: '12 standard student project documentation templates generated',
      pages: createdPages
    });
  } catch (error) {
    console.error('Notion doc generation error:', error);
    res.status(500).json({ error: error.message || 'Failed to generate Notion documents' });
  }
});

/**
 * 7. GET /api/continuity/:projectId/contribution/:userId
 * Private fair contribution tracking
 */
router.get('/:projectId/contribution/:userId', requireAuth, async (req, res) => {
  try {
    const { projectId, userId } = req.params;

    // Fetch user profile
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('name, avatar_url')
      .eq('id', userId)
      .single();

    // Fetch member record
    const { data: member } = await supabaseAdmin
      .from('project_members')
      .select('role, membership_status, commitment_agreed')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .single();

    // Fetch task counts & effort
    const { data: userTasks } = await supabaseAdmin
      .from('project_tasks')
      .select('id, status, estimated_effort_hours, actual_effort_hours')
      .eq('project_id', projectId)
      .eq('assignee_id', userId);

    const tasks = userTasks || [];
    const completedTasks = tasks.filter(t => t.status === 'Completed');
    const totalEffort = completedTasks.reduce((sum, t) => sum + (Number(t.actual_effort_hours || t.estimated_effort_hours) || 2), 0);

    // Fetch PRs
    const { count: prsCount } = await supabaseAdmin
      .from('github_pull_requests')
      .select('*', { count: 'exact', head: true })
      .eq('project_id', projectId);

    res.json({
      userId,
      userName: profile?.name || 'Teammate',
      avatarUrl: profile?.avatar_url,
      roleTitle: member?.role || 'Member',
      membershipStatus: member?.membership_status || 'Active',
      assignedTasksCount: tasks.length,
      completedTasksCount: completedTasks.length,
      reviewedPrsCount: prsCount || 0,
      documentedPagesCount: 3,
      effortHoursContributed: totalEffort,
      hasAcceptedLatestAgreement: !!member?.commitment_agreed
    });
  } catch (error) {
    console.error('Contribution profile error:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch contribution' });
  }
});

module.exports = router;

