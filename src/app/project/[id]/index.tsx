import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, Alert, TouchableOpacity, Modal, Image, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '../../../lib/supabase';
import { MaterialIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useColorScheme } from 'nativewind';
import { ProjectService } from '../../../services/project.service';
import { ContinuityService } from '../../../services/continuity.service';
import { ZoomMeetingModal } from '../../../components/project/ZoomMeetingModal';
import { NotionIntegrationModal } from '../../../components/project/NotionIntegrationModal';
import { CommitmentAgreementModal } from '../../../components/continuity/CommitmentAgreementModal';
import { ContinuityDashboardModal } from '../../../components/continuity/ContinuityDashboardModal';
import { MemberExitModal } from '../../../components/continuity/MemberExitModal';
import { HandoverManagementModal } from '../../../components/continuity/HandoverManagementModal';
import { ProjectMeeting } from '../../../types/project';
import { ProjectAgreement, ExitRequest, ContinuityHealthReport } from '../../../types/continuity';

export default function ProjectOverviewScreen() {
  const { id } = useLocalSearchParams();
  const projectId = (Array.isArray(id) ? id[0] : id) as string;
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  
  const [project, setProject] = useState<any>(null);
  const [progress, setProgress] = useState({ completed: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);
  const [membersModalVisible, setMembersModalVisible] = useState(false);
  const [meetings, setMeetings] = useState<ProjectMeeting[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [zoomModalVisible, setZoomModalVisible] = useState(false);
  const [notionModalVisible, setNotionModalVisible] = useState(false);

  // Continuity & Agreement State
  const [agreementModalVisible, setAgreementModalVisible] = useState(false);
  const [continuityModalVisible, setContinuityModalVisible] = useState(false);
  const [exitModalVisible, setExitModalVisible] = useState(false);
  const [handoverModalVisible, setHandoverModalVisible] = useState(false);
  const [handoverMode, setHandoverMode] = useState<'author' | 'review'>('author');
  const [selectedExitRequest, setSelectedExitRequest] = useState<ExitRequest | null>(null);

  const [agreement, setAgreement] = useState<ProjectAgreement | null>(null);
  const [hasAcceptedAgreement, setHasAcceptedAgreement] = useState(false);
  const [continuityReport, setContinuityReport] = useState<ContinuityHealthReport | null>(null);
  const [pendingExitRequests, setPendingExitRequests] = useState<ExitRequest[]>([]);
  const [currentUserMember, setCurrentUserMember] = useState<any>(null);

  useEffect(() => {
    fetchInitialData();
  }, [id]);

  const fetchInitialData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const userId = user?.id || null;
      setCurrentUserId(userId);
      
      await Promise.all([
        fetchProjectDetails(),
        fetchProgress(),
        fetchPendingRequests(),
        fetchMeetings(),
        fetchAllTasks(),
        fetchContinuityData(userId)
      ]);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const fetchContinuityData = async (userId: string | null) => {
    if (!projectId) return;
    try {
      const projId = projectId;
      const ag = await ContinuityService.getAgreement(projId);
      setAgreement(ag);

      if (userId) {
        const acceptance = await ContinuityService.getMemberAcceptance(projId, userId);
        setHasAcceptedAgreement(!!acceptance);

        // Fetch current user's membership details in project_members
        const { data: memberRec } = await supabase
          .from('project_members')
          .select('*')
          .eq('project_id', projId)
          .eq('user_id', userId)
          .maybeSingle();
        setCurrentUserMember(memberRec);
      }

      const health = await ContinuityService.getHealthReport(projId);
      setContinuityReport(health);

      const exits = await ContinuityService.getExitRequests(projId);
      setPendingExitRequests(exits.filter(e => e.status === 'Exit Requested' || e.status === 'Handover Pending'));
    } catch (err) {
      console.warn('Error fetching continuity data:', err);
    }
  };

  const fetchMeetings = async () => {
    try {
      const data = await ProjectService.getMeetings(projectId);
      setMeetings(data);
    } catch (err) {
      console.error('Error fetching meetings:', err);
    }
  };

  const fetchAllTasks = async () => {
    try {
      const { data } = await supabase
        .from('project_tasks')
        .select('*')
        .eq('project_id', id);
      setTasks(data || []);
    } catch (err) {
      console.error('Error fetching tasks for overview:', err);
    }
  };

  const fetchProjectDetails = async () => {
    try {
      const { data, error } = await supabase
        .from('projects')
        .select(`
          *,
          creator:creator_id (name, college_name),
          members:project_members (id, user_id, role, profiles:user_id (name, college_name, avatar_url))
        `)
        .eq('id', id)
        .single();
      
      if (error) throw error;
      setProject(data);
    } catch (error) {
      console.error('Error fetching project details:', error);
    }
  };

  const fetchProgress = async () => {
    try {
      const { data, error } = await supabase
        .from('project_tasks')
        .select('status')
        .eq('project_id', id);

      if (error) throw error;
      
      const total = data.length;
      const completed = data.filter(t => t.status === 'Completed').length;
      setProgress({ total, completed });
    } catch (error) {
      console.error('Error fetching progress:', error);
    }
  };

  const fetchPendingRequests = async () => {
    try {
      const { data, error } = await supabase
        .from('project_join_requests')
        .select(`
          id,
          status,
          user_id,
          profiles (name, college_name, avatar_url)
        `)
        .eq('project_id', id)
        .eq('status', 'Pending');

      if (error) throw error;
      setPendingRequests(data || []);
    } catch (error) {
      console.error('Error fetching pending requests:', error);
    }
  };

  const handleApproveRequest = async (requestId: string, userId: string) => {
    try {
      const { error: updateError } = await supabase
        .from('project_join_requests')
        .update({ status: 'Accepted' })
        .eq('id', requestId);
      if (updateError) throw updateError;

      const { error: insertError } = await supabase
        .from('project_members')
        .insert({
          project_id: id,
          user_id: userId,
          role: 'Member'
        });
      if (insertError && insertError.code !== '23505') throw insertError;

      Alert.alert('Success', 'Request approved!');
      fetchInitialData();
    } catch (error) {
      console.error('Error approving request:', error);
      Alert.alert('Error', 'Failed to approve request.');
    }
  };

  const handleRejectRequest = async (requestId: string) => {
    try {
      const { error: updateError } = await supabase
        .from('project_join_requests')
        .update({ status: 'Rejected' })
        .eq('id', requestId);
      if (updateError) throw updateError;

      Alert.alert('Success', 'Request rejected.');
      fetchPendingRequests();
    } catch (error) {
      console.error('Error rejecting request:', error);
      Alert.alert('Error', 'Failed to reject request.');
    }
  };

  const handleCompleteProject = async () => {
    if (!currentUserId) return;
    
    try {
      // 1. Update project status
      const { error: updateError } = await supabase
        .from('projects')
        .update({ status: 'Completed' })
        .eq('id', id);
        
      if (updateError) throw updateError;

      // 2. Add to portfolio for the creator
      const { error: portfolioError } = await supabase
        .from('project_portfolio')
        .insert({
          project_id: id,
          user_id: currentUserId,
          custom_role: 'Creator & Lead',
          custom_description: 'Led the successful completion of this project from end to end.',
        });

      if (portfolioError && portfolioError.code !== '23505') { // Ignore unique violation if already added
        console.error('Error adding to portfolio:', portfolioError);
      }

      Alert.alert('Success', 'Project completed and added to your Portfolio!');
      
      // Refresh
      fetchProjectDetails();
    } catch (error) {
      console.error('Error completing project:', error);
      Alert.alert('Error', 'Failed to complete project.');
    }
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color={isDark ? '#bec2ff' : '#4648d4'} />
      </View>
    );
  }

  if (!project) {
    return (
      <View className="flex-1 items-center justify-center">
        <Text className="text-on-surface">Project not found.</Text>
      </View>
    );
  }

  const percentComplete = progress.total === 0 ? 0 : Math.round((progress.completed / progress.total) * 100);

  return (
    <View className="flex-1">
      <ScrollView 
        className="flex-1 px-4 py-6" 
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Title & Status */}
      <View className="mb-6">
        <Text className="text-3xl font-bold text-on-surface mb-2">{project.title}</Text>
        <View className="flex-row items-center">
          <View className={`px-3 py-1 rounded-full ${project.status === 'Completed' ? 'bg-[#4CAF50]/20' : 'bg-primary/20'}`}>
            <Text className={`text-xs font-bold ${project.status === 'Completed' ? 'text-[#4CAF50]' : 'text-primary'}`}>{project.status}</Text>
          </View>
          <Text className="text-on-surface-variant text-sm ml-3">Created by {project.creator?.name}</Text>
        </View>
      </View>

      {/* Progress Tracker */}
      <View className="mb-8 bg-surface rounded-3xl p-5 border border-outline/20">
        <View className="flex-row justify-between items-end mb-2">
          <Text className="text-lg font-bold text-on-surface">Overall Progress</Text>
          <Text className="text-sm font-bold text-primary">{percentComplete}%</Text>
        </View>
        <View className="h-3 bg-surface-variant rounded-full overflow-hidden">
          <View 
            className="h-full bg-primary rounded-full" 
            style={{ width: `${percentComplete}%` }} 
          />
        </View>
        <Text className="text-xs text-on-surface-variant mt-2 text-right">
          {progress.completed} of {progress.total} tasks completed
        </Text>
      </View>

      {/* Description */}
      <View className="mb-8">
        <Text className="text-lg font-bold text-on-surface mb-2">Description</Text>
        <Text className="text-base text-on-surface-variant leading-6">{project.description}</Text>
      </View>

      {/* Details Grid */}
      <View className="flex-row flex-wrap justify-between mb-8">
        <View className="w-[48%] bg-surface rounded-2xl p-4 mb-4 border border-outline/20">
          <MaterialIcons name="category" size={24} color={isDark ? '#bec2ff' : '#4648d4'} className="mb-2" />
          <Text className="text-xs text-on-surface-variant mb-1">Category</Text>
          <Text className="font-bold text-on-surface">{project.category}</Text>
        </View>
        <View className="w-[48%] bg-surface rounded-2xl p-4 mb-4 border border-outline/20">
          <MaterialIcons name="fitness-center" size={24} color={isDark ? '#bec2ff' : '#4648d4'} className="mb-2" />
          <Text className="text-xs text-on-surface-variant mb-1">Difficulty</Text>
          <Text className="font-bold text-on-surface">{project.difficulty}</Text>
        </View>

        <TouchableOpacity 
          className="w-[48%] bg-surface rounded-2xl p-4 mb-4 border border-outline/20"
          onPress={() => setMembersModalVisible(true)}
        >
          <MaterialIcons name="groups" size={24} color={isDark ? '#bec2ff' : '#4648d4'} className="mb-2" />
          <Text className="text-xs text-on-surface-variant mb-1">Members</Text>
          <Text className="font-bold text-on-surface">{project.members?.length} / {project.max_members || '∞'}</Text>
        </TouchableOpacity>
      </View>

      {/* Team Sync & Process Tracking: Zoom & Notion */}
      <View className="mb-8 bg-surface rounded-3xl p-5 border border-outline/20 shadow-sm">
        <View className="flex-row items-center justify-between mb-4">
          <View>
            <Text className="text-lg font-bold text-on-surface">Process Tracking & Sync</Text>
            <Text className="text-xs text-on-surface-variant">Live Zoom meetings & Notion to-do lists</Text>
          </View>
          <View className="flex-row items-center">
            <View className="w-2 h-2 rounded-full bg-[#4CAF50] mr-1.5" />
            <Text className="text-[11px] font-bold text-on-surface-variant">Active</Text>
          </View>
        </View>

        {/* Zoom Sync Card */}
        <View 
          className="p-4 rounded-2xl mb-3 border border-outline/15"
          style={{ backgroundColor: isDark ? '#1e1e24' : '#f0f6ff' }}
        >
          <View className="flex-row items-center justify-between mb-2">
            <View className="flex-row items-center flex-1 mr-2">
              <View className="w-8 h-8 rounded-xl bg-[#2D8CFF] items-center justify-center mr-2.5 shadow-sm">
                <MaterialIcons name="videocam" size={20} color="#fff" />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-bold text-on-surface">Zoom Team Meeting</Text>
                <Text className="text-xs text-on-surface-variant" numberOfLines={1}>
                  {meetings.length > 0 
                    ? `Next: ${meetings[0].title}`
                    : 'Live sync & video calls'}
                </Text>
              </View>
            </View>

            {meetings.length > 0 ? (
              <TouchableOpacity
                onPress={() => ProjectService.openZoom(meetings[0].meeting_url)}
                className="bg-[#2D8CFF] px-3.5 py-1.5 rounded-xl shadow-sm"
              >
                <Text className="text-white text-xs font-bold">Join Call</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={() => setZoomModalVisible(true)}
                className="bg-[#2D8CFF] px-3 py-1.5 rounded-xl"
              >
                <Text className="text-white text-xs font-bold">Schedule</Text>
              </TouchableOpacity>
            )}
          </View>

          <View className="flex-row items-center justify-between pt-2 border-t border-outline/10 mt-1">
            <Text className="text-[11px] text-on-surface-variant">
              {meetings.length} scheduled {meetings.length === 1 ? 'meeting' : 'meetings'}
            </Text>
            <TouchableOpacity onPress={() => setZoomModalVisible(true)}>
              <Text className="text-xs font-bold text-[#2D8CFF]">Manage Meetings &gt;</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Notion Tracker Card */}
        <View 
          className="p-4 rounded-2xl border border-outline/15"
          style={{ backgroundColor: isDark ? '#1e1e24' : '#f8f9fa' }}
        >
          <View className="flex-row items-center justify-between mb-2">
            <View className="flex-row items-center flex-1 mr-2">
              <View 
                className="w-8 h-8 rounded-xl items-center justify-center mr-2.5 border"
                style={{
                  backgroundColor: isDark ? '#2b2b33' : '#000000',
                  borderColor: isDark ? '#444' : '#222',
                }}
              >
                <Text 
                  className="text-white font-extrabold text-sm"
                  style={{ fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif' }}
                >
                  N
                </Text>
              </View>
              <View className="flex-1">
                <Text className="text-sm font-bold text-on-surface">Notion Workspace</Text>
                <Text className="text-xs text-on-surface-variant" numberOfLines={1}>
                  {project.notion_url ? 'Roadmap & To-Dos connected' : 'To-do lists & sprint backlog'}
                </Text>
              </View>
            </View>

            {project.notion_url ? (
              <TouchableOpacity
                onPress={() => ProjectService.openNotion(project.notion_url)}
                className="px-3.5 py-1.5 rounded-xl shadow-sm"
                style={{ backgroundColor: isDark ? '#ffffff' : '#000000' }}
              >
                <Text 
                  className="text-xs font-bold"
                  style={{ color: isDark ? '#000000' : '#ffffff' }}
                >
                  Open Board
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={() => setNotionModalVisible(true)}
                className="bg-primary px-3 py-1.5 rounded-xl"
              >
                <Text className={`text-xs font-bold ${isDark ? 'text-[#1a1a1a]' : 'text-white'}`}>
                  Connect
                </Text>
              </TouchableOpacity>
            )}
          </View>

          <View className="flex-row items-center justify-between pt-2 border-t border-outline/10 mt-1">
            <Text className="text-[11px] text-on-surface-variant">
              {project.notion_url ? 'Linked to team workspace' : 'Create to-do list & roadmap'}
            </Text>
            <TouchableOpacity onPress={() => setNotionModalVisible(true)}>
              <Text className="text-xs font-bold text-primary">Notion Options &gt;</Text>
            </TouchableOpacity>
          </View>
        </View>

      </View>
      
      {/* Team Commitment & Continuity Hub */}
      <View className="mb-8 bg-surface rounded-3xl p-5 border border-outline/20 shadow-sm">
        <View className="flex-row items-center justify-between mb-4">
          <View>
            <Text className="text-lg font-bold text-on-surface">Commitment & Continuity</Text>
            <Text className="text-xs text-on-surface-variant">Team agreements, refundable deposits & risk mitigation</Text>
          </View>
          <TouchableOpacity 
            onPress={() => setContinuityModalVisible(true)}
            className="flex-row items-center px-2.5 py-1 rounded-full bg-[#4CAF50]/15"
          >
            <MaterialIcons name="shield" size={14} color="#4CAF50" className="mr-1" />
            <Text className="text-[11px] font-bold text-[#4CAF50]">
              {continuityReport ? `${continuityReport.completionRatePercent}% Safe` : 'Healthy'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Refundable Deposit & Quick Governance Actions */}
        <View
          className="p-4 rounded-2xl mb-3 border border-primary/25"
          style={{ backgroundColor: isDark ? 'rgba(70, 72, 212, 0.14)' : '#eef2ff' }}
        >
          <View className="flex-row items-center justify-between mb-2">
            <View className="flex-1 pr-2">
              <Text className="text-sm font-bold text-on-surface">
                {project.deposit_required && (project.commitment_deposit_amount || 0) > 0
                  ? `₹${project.commitment_deposit_amount} Refundable Deposit`
                  : 'Free Project (₹0 Deposit)'}
              </Text>
              <Text className="text-[11px] text-on-surface-variant">
                Completion Status: {project.completion_status || 'In Progress'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => router.push(`/project/join/${projectId}` as any)}
              className="px-3 py-1.5 rounded-xl bg-primary"
            >
              <Text className="text-white text-xs font-bold">Join / Deposit Info</Text>
            </TouchableOpacity>
          </View>

          <View className="flex-row gap-2 pt-2 border-t border-outline/10 mt-1">
            <TouchableOpacity
              onPress={() => router.push(`/project/${projectId}/leader-dashboard` as any)}
              className="flex-1 py-2 px-3 rounded-xl bg-surface border border-outline/20 items-center"
            >
              <Text className="text-xs font-bold text-on-surface">Leader Hub</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push(`/project/${projectId}/completion` as any)}
              className="flex-1 py-2 px-3 rounded-xl bg-surface border border-primary/30 items-center"
            >
              <Text className="text-xs font-bold text-primary">Completion & Refunds</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 1. Project Commitment Agreement Card */}
        <View 
          className="p-4 rounded-2xl mb-3 border border-outline/15"
          style={{ backgroundColor: isDark ? '#1a1d24' : '#f4f6fb' }}
        >
          <View className="flex-row items-center justify-between mb-2">
            <View className="flex-row items-center flex-1 mr-2">
              <View className="w-8 h-8 rounded-xl bg-primary/20 items-center justify-center mr-2.5">
                <MaterialIcons name="gavel" size={18} color={isDark ? '#bec2ff' : '#4648d4'} />
              </View>
              <View className="flex-1">
                <View className="flex-row items-center">
                  <Text className="text-sm font-bold text-on-surface mr-2">Commitment Agreement</Text>
                  <View className="bg-primary/10 px-2 py-0.5 rounded-full">
                    <Text className="text-[10px] font-bold text-primary">v{agreement?.current_version || 1}.0</Text>
                  </View>
                </View>
                <Text className="text-xs text-on-surface-variant" numberOfLines={1}>
                  {agreement?.weekly_hours_commitment || 8} hrs/wk • {agreement?.meeting_frequency || 'Weekly'} sync • 8 policies
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={() => setAgreementModalVisible(true)}
              className={`px-3 py-1.5 rounded-xl ${hasAcceptedAgreement ? 'bg-[#4CAF50]/15' : 'bg-primary'}`}
            >
              <Text className={`text-xs font-bold ${hasAcceptedAgreement ? 'text-[#4CAF50]' : (isDark ? 'text-[#1a1a1a]' : 'text-white')}`}>
                {hasAcceptedAgreement ? '✓ Accepted' : 'Review & Sign'}
              </Text>
            </TouchableOpacity>
          </View>

          <View className="flex-row items-center justify-between pt-2 border-t border-outline/10 mt-1">
            <Text className="text-[11px] text-on-surface-variant">
              {hasAcceptedAgreement ? 'Terms verified for fair accountability' : 'Review roles, exit & ownership policies'}
            </Text>
            <TouchableOpacity onPress={() => setAgreementModalVisible(true)}>
              <Text className="text-xs font-bold text-primary">
                {currentUserId === project?.creator_id ? 'Edit Policies >' : 'View Agreement >'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 2. Continuity Safeguards & SPOF Risk Card */}
        <View 
          className="p-4 rounded-2xl mb-3 border border-outline/15"
          style={{ backgroundColor: isDark ? '#1d1b24' : '#faf5ff' }}
        >
          <View className="flex-row items-center justify-between mb-2">
            <View className="flex-row items-center flex-1 mr-2">
              <View className={`w-8 h-8 rounded-xl items-center justify-center mr-2.5 ${(continuityReport?.singlePointOfFailureTasks?.length || 0) > 0 ? 'bg-[#FF9800]/20' : 'bg-[#4CAF50]/20'}`}>
                <MaterialIcons 
                  name={(continuityReport?.singlePointOfFailureTasks?.length || 0) > 0 ? 'warning' : 'verified-user'} 
                  size={18} 
                  color={(continuityReport?.singlePointOfFailureTasks?.length || 0) > 0 ? '#FF9800' : '#4CAF50'} 
                />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-bold text-on-surface">Continuity Safeguards</Text>
                <Text className="text-xs text-on-surface-variant" numberOfLines={1}>
                  {(continuityReport?.singlePointOfFailureTasks?.length || 0) > 0 
                    ? `${continuityReport?.singlePointOfFailureTasks?.length} tasks need backup assignees`
                    : 'All active tasks have backup coverage'}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={() => setContinuityModalVisible(true)}
              className="px-3 py-1.5 rounded-xl bg-surface border border-outline/20"
            >
              <Text className="text-xs font-bold text-on-surface">Inspect</Text>
            </TouchableOpacity>
          </View>

          <View className="flex-row items-center justify-between pt-2 border-t border-outline/10 mt-1">
            <Text className="text-[11px] text-on-surface-variant">
              {continuityReport?.blockedTasksCount || 0} blocked • {pendingExitRequests.length} pending handovers
            </Text>
            <TouchableOpacity onPress={() => setContinuityModalVisible(true)}>
              <Text className="text-xs font-bold text-primary">Health Details &gt;</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 3. Member Handover / Exit Action Triggers */}
        {/* If Current User has an active exit request */}
        {currentUserMember?.membership_status === 'Exit Requested' || currentUserMember?.membership_status === 'Handover Pending' ? (
          <View className="p-3.5 rounded-2xl bg-[#FF9800]/10 border border-[#FF9800]/25 mb-2">
            <View className="flex-row items-center mb-1.5">
              <MaterialIcons name="assignment-late" size={18} color="#FF9800" className="mr-2" />
              <Text className="text-xs font-bold text-[#FF9800]">Handover Required ({currentUserMember.membership_status})</Text>
            </View>
            <Text className="text-[11px] text-on-surface-variant mb-3">
              Document your completed work, known bugs, and resources so team momentum continues seamlessly.
            </Text>
            <TouchableOpacity
              onPress={() => {
                setHandoverMode('author');
                setHandoverModalVisible(true);
              }}
              className="bg-[#FF9800] py-2 px-3 rounded-xl items-center"
            >
              <Text className="text-white text-xs font-bold">Write / Edit Handover Document</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* If Owner/Leader and there are pending exit requests to review */}
        {currentUserId === project?.creator_id && pendingExitRequests.length > 0 ? (
          <View className="p-3.5 rounded-2xl bg-primary/10 border border-primary/25 mb-2">
            <View className="flex-row items-center justify-between mb-1.5">
              <View className="flex-row items-center">
                <MaterialIcons name="rate-review" size={18} color={isDark ? '#bec2ff' : '#4648d4'} className="mr-2" />
                <Text className="text-xs font-bold text-primary">{pendingExitRequests.length} Handover(s) Awaiting Review</Text>
              </View>
            </View>
            <Text className="text-[11px] text-on-surface-variant mb-3">
              Review departing member handover notes, reassign pending tasks, and verify team access safely.
            </Text>
            <TouchableOpacity
              onPress={() => {
                setSelectedExitRequest(pendingExitRequests[0]);
                setHandoverMode('review');
                setHandoverModalVisible(true);
              }}
              className="bg-primary py-2 px-3 rounded-xl items-center"
            >
              <Text className={`${isDark ? 'text-[#1a1a1a]' : 'text-white'} text-xs font-bold`}>
                Review Handover & Reassign Tasks
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Regular Member Exit Button (shown if user is a member and hasn't requested exit) */}
        {currentUserMember && currentUserMember.membership_status === 'Active' ? (
          <View className="flex-row justify-end mt-1">
            <TouchableOpacity 
              onPress={() => setExitModalVisible(true)}
              className="flex-row items-center py-1.5 px-3 rounded-xl bg-outline/10"
            >
              <MaterialIcons name="exit-to-app" size={16} color={isDark ? '#aaa' : '#666'} className="mr-1.5" />
              <Text className="text-xs font-medium text-on-surface-variant">Leave Project / Handover</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
      
      {/* Pending Join Requests */}
      {currentUserId === project.creator_id && pendingRequests.length > 0 && (
        <View className="mb-8 bg-surface rounded-3xl p-5 border border-outline/20">
          <Text className="text-lg font-bold text-on-surface mb-4">Pending Requests</Text>
          {pendingRequests.map(request => (
            <View key={request.id} className="flex-row items-center justify-between mb-4 bg-surface-variant p-3 rounded-2xl border border-outline/10">
              <View className="flex-1">
                <Text className="text-base font-bold text-on-surface">{request.profiles?.name || 'Anonymous'}</Text>
                <Text className="text-xs text-on-surface-variant">{request.profiles?.college_name || 'University'}</Text>
              </View>
              <View className="flex-row">
                <TouchableOpacity 
                  onPress={() => handleRejectRequest(request.id)}
                  className="bg-[#F44336]/10 px-3 py-2 rounded-lg mr-2"
                >
                  <Text className="text-[#F44336] font-bold text-sm">Reject</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  onPress={() => handleApproveRequest(request.id, request.user_id)}
                  className="bg-[#4CAF50]/10 px-3 py-2 rounded-lg"
                >
                  <Text className="text-[#4CAF50] font-bold text-sm">Approve</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      )}
      
      {currentUserId === project.creator_id && project.status !== 'Completed' && (
        <TouchableOpacity 
          onPress={() => router.push(`/project/${projectId}/completion` as any)}
          className="bg-primary rounded-full py-4 mt-8 items-center"
        >
          <Text className={`${isDark ? 'text-[#1a1a1a]' : 'text-white'} font-bold text-base`}>
            Submit Project for Completion Verification
          </Text>
        </TouchableOpacity>
      )}
      
      <View className="h-24" />
    </ScrollView>

      {/* Members Modal */}
      <Modal visible={membersModalVisible} animationType="slide" transparent={true} onRequestClose={() => setMembersModalVisible(false)}>
        <View className="flex-1 justify-end bg-black/50">
          <View className="bg-surface rounded-t-3xl p-5 max-h-[80%] shadow-lg">
            <View className="flex-row justify-between items-center mb-6">
              <Text className="text-2xl font-bold text-on-surface">Team Members</Text>
              <TouchableOpacity onPress={() => setMembersModalVisible(false)} className="bg-surface-variant p-2 rounded-full">
                <MaterialIcons name="close" size={24} color={isDark ? '#fff' : '#000'} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {project.members?.map((member: any) => (
                <View key={member.id} className="flex-row items-center mb-4 bg-surface-variant/50 p-3 rounded-2xl">
                  {member.profiles?.avatar_url ? (
                    <Image source={{ uri: member.profiles.avatar_url }} className="w-12 h-12 rounded-full mr-4 bg-surface-variant" />
                  ) : (
                    <View className="w-12 h-12 rounded-full mr-4 bg-primary/20 items-center justify-center">
                      <MaterialIcons name="person" size={24} color="#4648d4" />
                    </View>
                  )}
                  <View className="flex-1">
                    <Text className="text-base font-bold text-on-surface">{member.profiles?.name || 'Anonymous'}</Text>
                    <Text className="text-xs text-on-surface-variant">{member.profiles?.college_name || 'University'}</Text>
                  </View>
                  <View className="bg-primary/10 px-3 py-1 rounded-full">
                    <Text className="text-primary text-xs font-bold">{member.role}</Text>
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Zoom Modal */}
      {zoomModalVisible && (
        <ZoomMeetingModal
          visible={zoomModalVisible}
          onClose={() => setZoomModalVisible(false)}
          projectId={projectId}
          projectTitle={project?.title || 'Project'}
          onMeetingScheduled={() => {
            fetchMeetings();
          }}
        />
      )}

      {/* Notion Modal */}
      {notionModalVisible && (
        <NotionIntegrationModal
          visible={notionModalVisible}
          onClose={() => setNotionModalVisible(false)}
          projectId={projectId}
          projectTitle={project?.title || 'Project'}
          projectDescription={project?.description}
          notionUrl={project?.notion_url}
          tasks={tasks}
          onNotionUrlUpdated={(url) => {
            setProject((prev: any) => ({ ...prev, notion_url: url }));
          }}
          onTasksImported={() => {
            fetchProgress();
            fetchAllTasks();
          }}
        />
      )}

      {/* Commitment Agreement Modal */}
      {agreementModalVisible && (
        <CommitmentAgreementModal
          visible={agreementModalVisible}
          onClose={() => setAgreementModalVisible(false)}
          projectId={projectId}
          projectTitle={project?.title || 'Project'}
          isOwnerOrLeader={currentUserId === project?.creator_id}
          currentUserId={currentUserId || undefined}
          onAccepted={() => {
            setHasAcceptedAgreement(true);
            fetchContinuityData(currentUserId);
          }}
        />
      )}

      {/* Continuity Dashboard Modal */}
      {continuityModalVisible && (
        <ContinuityDashboardModal
          visible={continuityModalVisible}
          onClose={() => setContinuityModalVisible(false)}
          projectId={projectId}
          projectTitle={project?.title || 'Project'}
          isOwnerOrLeader={currentUserId === project?.creator_id}
          onOpenHandoverReview={(req) => {
            setSelectedExitRequest(req);
            setHandoverMode('review');
            setHandoverModalVisible(true);
          }}
        />
      )}

      {/* Member Exit Modal */}
      {exitModalVisible && (
        <MemberExitModal
          visible={exitModalVisible}
          onClose={() => setExitModalVisible(false)}
          projectId={projectId}
          projectTitle={project?.title || 'Project'}
          isOwner={currentUserId === project?.creator_id}
          assignedTasks={tasks.filter(t => (t.assignee_id || t.assigned_to) === currentUserId)}
          onExitInitiated={(isEmergency) => {
            fetchContinuityData(currentUserId);
            if (!isEmergency) {
              setHandoverMode('author');
              setHandoverModalVisible(true);
            }
          }}
        />
      )}

      {/* Handover Management Modal */}
      {handoverModalVisible && (
        <HandoverManagementModal
          visible={handoverModalVisible}
          onClose={() => {
            setHandoverModalVisible(false);
            setSelectedExitRequest(null);
          }}
          projectId={projectId}
          projectTitle={project?.title || 'Project'}
          mode={handoverMode}
          exitRequest={selectedExitRequest || (pendingExitRequests.length > 0 ? pendingExitRequests[0] : null)}
          pendingTasks={tasks.filter(t => (t.assignee_id || t.assigned_to) === (selectedExitRequest?.user_id || currentUserId))}
          teamMembers={project?.members || []}
          onHandoverProcessed={() => {
            fetchInitialData();
          }}
        />
      )}
    </View>
  );
}
