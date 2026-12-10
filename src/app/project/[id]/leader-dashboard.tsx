import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Modal,
  TextInput,
} from 'react-native';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { DepositService } from '../../../services/deposit.service';
import { supabase } from '../../../lib/supabase';
import { ScreenHeader } from '../../../components/ui/ScreenHeader';
import { Card } from '../../../components/ui/Card';
import { ProgressBar } from '../../../components/ui/ProgressBar';
import { ErrorState } from '../../../components/ui/ErrorState';
import { Colors } from '../../../constants/design-tokens';

export default function ProjectLeaderDashboardScreen() {
  const { id } = useLocalSearchParams();
  const projectId = (Array.isArray(id) ? id[0] : id) as string;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [dashboard, setDashboard] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Replacement invite state
  const [inviteModalVisible, setInviteModalVisible] = useState(false);
  const [selectedRoleForReplace, setSelectedRoleForReplace] = useState<any>(null);
  const [candidateProfiles, setCandidateProfiles] = useState<any[]>([]);
  const [invitingUserId, setInvitingUserId] = useState<string | null>(null);

  // Exit review modal state
  const [reviewExitModal, setReviewExitModal] = useState<any>(null);
  const [leaderNotes, setLeaderNotes] = useState('');
  const [refundRec, setRefundRec] = useState<'Full Refund Approved' | 'Under Admin Review'>('Full Refund Approved');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setErrorMsg(null);
    try {
      const res = await DepositService.getLeaderDashboard(projectId);
      setDashboard(res);
    } catch (e: any) {
      setErrorMsg(e.message || 'Unable to load leader commitment dashboard');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [projectId]);

  useFocusEffect(
    useCallback(() => {
      if (projectId) loadData();
    }, [projectId, loadData])
  );

  const openReplacementPicker = async (role: any) => {
    setSelectedRoleForReplace(role);
    setInviteModalVisible(true);
    const memberIds = (dashboard?.memberSummaries || []).map((m: any) => m.user_id);
    const { data } = await supabase
      .from('profiles')
      .select('id, name, college_name, department')
      .not('id', 'in', `(${memberIds.length ? memberIds.map((x: string) => `"${x}"`).join(',') : '"00000000-0000-0000-0000-000000000000"'})`)
      .limit(20);
    setCandidateProfiles(data || []);
  };

  const sendReplacementInvite = async (candidateId: string, candidateName: string) => {
    if (!selectedRoleForReplace) return;
    setInvitingUserId(candidateId);
    try {
      await DepositService.inviteReplacement(projectId, {
        roleId: selectedRoleForReplace.id,
        candidateUserId: candidateId,
        roleTitle: selectedRoleForReplace.title,
        requiredSkills: selectedRoleForReplace.required_skills || [],
      });
      Alert.alert('Invitation Sent', `Invited ${candidateName} to fill "${selectedRoleForReplace.title}".`);
      setInviteModalVisible(false);
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to send replacement invite');
    } finally {
      setInvitingUserId(null);
    }
  };

  const handleReviewExit = async () => {
    if (!reviewExitModal) return;
    setReviewSubmitting(true);
    try {
      await DepositService.reviewExitRequest(projectId, reviewExitModal.id, {
        handoverStatus: 'Approved',
        leaderNotes: leaderNotes.trim(),
        refundRecommendation:
          reviewExitModal.refund_decision === 'Not Applicable' ? 'Not Applicable' : refundRec,
      });
      Alert.alert(
        'Exit Reviewed',
        refundRec === 'Full Refund Approved'
          ? 'Member marked Exited, vacant role opened, and 100% deposit refund initiated.'
          : 'Member marked Exited and refund escalated transparently to Collynk Admin review.'
      );
      setReviewExitModal(null);
      setLeaderNotes('');
      loadData();
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to review exit request');
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleCancelProject = () => {
    Alert.alert(
      'Cancel Project & Refund All Deposits?',
      'Cancelling will automatically trigger 100% refunds of every member commitment deposit.',
      [
        { text: 'Keep Active', style: 'cancel' },
        {
          text: 'Cancel & Refund All',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await DepositService.cancelProject(projectId, 'Cancelled by project leader');
              Alert.alert('Project Cancelled', `Initiated ${res.refunds.length} full deposit refund(s).`);
              loadData();
            } catch (e: any) {
              Alert.alert('Error', e.message || 'Cancellation failed');
            }
          },
        },
      ]
    );
  };

  if (loading && !refreshing) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <ScreenHeader title="Leader Dashboard" showBack onBack={() => router.back()} />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </View>
    );
  }

  if (errorMsg && !dashboard) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <ScreenHeader title="Leader Dashboard" showBack onBack={() => router.back()} />
        <ErrorState title="Unable to load Leader Hub" description={errorMsg} onRetry={loadData} />
      </View>
    );
  }

  const project = dashboard?.project;
  const members = dashboard?.memberSummaries || [];
  const exitRequests = dashboard?.exitRequests || [];
  const vacantRoles = dashboard?.vacantRoles || [];
  const missedDeadlines = dashboard?.missedDeadlines || [];
  const isLeader = !!dashboard?.isLeader;

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <ScreenHeader
        title="Leader Commitment Hub"
        showBack
        onBack={() => router.back()}
        rightActions={
          <TouchableOpacity
            onPress={() => DepositService.checkDeadlines(projectId).then((r) => Alert.alert('Deadlines Checked', `Sent ${r.notifiedCount} deadline reminder(s).`))}
            className="p-2 rounded-full bg-primary/10"
          >
            <MaterialIcons name="notifications-active" size={20} color={Colors.primary} />
          </TouchableOpacity>
        }
      />

      <ScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 110 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} tintColor={Colors.primary} />
        }
      >
        {/* Deposit Read-Only Protection Banner */}
        <View
          style={{
            backgroundColor: isDark ? 'rgba(70, 72, 212, 0.14)' : '#eef2ff',
            borderColor: 'rgba(70, 72, 212, 0.35)',
            borderWidth: 1,
          }}
          className="p-4 rounded-2xl mb-5 flex-row items-start gap-2.5"
        >
          <MaterialIcons name="lock-outline" size={20} color={Colors.primary} />
          <Text className="text-xs text-on-surface-variant flex-1 leading-4">
            {dashboard?.notice}
          </Text>
        </View>

        {/* Overview KPI Grid */}
        <View className="flex-row gap-3 mb-4">
          <Card variant="default" padding="md" className="flex-1">
            <Text className="text-[11px] font-bold text-outline uppercase">Team Roster</Text>
            <Text className="text-2xl font-bold text-on-surface mt-1">
              {dashboard?.activeMembersCount || 0} / {project?.max_members || 5}
            </Text>
            <Text className="text-[10px] text-on-surface-variant">Active Collaborators</Text>
          </Card>
          <Card variant="default" padding="md" className="flex-1">
            <Text className="text-[11px] font-bold text-outline uppercase">Deposit Setting</Text>
            <Text className="text-2xl font-bold text-primary mt-1">
              ₹{project?.commitment_deposit_amount || 0}
            </Text>
            <Text className="text-[10px] text-on-surface-variant">100% Refundable</Text>
          </Card>
        </View>

        {/* Task Progress & Missed Deadlines */}
        <Card variant="default" padding="lg" className="mb-5">
          <View className="flex-row justify-between items-center mb-2">
            <Text className="text-sm font-bold text-on-surface">Project Completion Status</Text>
            <Text className="text-xs font-bold text-primary">{project?.completion_status || 'In Progress'}</Text>
          </View>
          <ProgressBar progress={(dashboard?.taskCompletionPercent || 0) / 100} label="Tasks Completed" showPercentage />
          <View className="flex-row justify-between items-center mt-3 pt-3 border-t border-outline-variant/15">
            <Text className="text-xs text-on-surface-variant">
              Missed Deadlines: <Text className="font-bold text-error">{missedDeadlines.length}</Text>
            </Text>
            <TouchableOpacity onPress={() => router.push(`/project/${projectId}/tasks` as any)}>
              <Text className="text-xs font-bold text-primary">Manage Tasks →</Text>
            </TouchableOpacity>
          </View>
        </Card>

        {/* Primary Leader Completion Trigger */}
        {isLeader && project?.completion_status !== 'Verified Completed' && project?.status !== 'Cancelled' && (
          <View className="gap-2.5 mb-6">
            <TouchableOpacity
              onPress={() => router.push(`/project/${projectId}/completion` as any)}
              className="bg-primary py-3.5 px-4 rounded-2xl flex-row items-center justify-center"
            >
              <MaterialIcons name="fact-check" size={18} color="#fff" />
              <Text className="text-white font-bold text-sm ml-2">
                {project?.completion_status === 'Submitted For Verification' || project?.completion_status === 'Team Review'
                  ? 'View Completion Verification Status'
                  : 'Submit Project for Completion Verification'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleCancelProject}
              className="py-3 px-4 rounded-2xl border border-error/40 items-center"
            >
              <Text className="text-error font-bold text-xs">Cancel Project & Auto-Refund All Deposits</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Member Commitment Matrix */}
        <Text className="text-base font-bold text-on-surface mb-3">Team Agreements & Deposit Statuses</Text>
        <View className="gap-3 mb-6">
          {members.map((m: any) => (
            <Card key={m.id} variant="default" padding="md">
              <View className="flex-row justify-between items-start mb-2">
                <View className="flex-1">
                  <Text className="text-sm font-bold text-on-surface">{m.profiles?.name || 'Student'}</Text>
                  <Text className="text-xs text-primary">{m.role} • {m.membership_status}</Text>
                </View>
                <View className="px-2.5 py-1 rounded-full bg-surface-variant">
                  <Text className="text-[10px] font-bold text-on-surface">{m.depositStatus}</Text>
                </View>
              </View>
              <View className="flex-row justify-between text-xs pt-2 border-t border-outline-variant/15">
                <Text className="text-[11px] text-on-surface-variant">
                  Agreement: {m.agreementAccepted ? `✓ v${m.acceptedVersion}` : 'Pending'}
                </Text>
                <Text className="text-[11px] text-on-surface-variant">
                  Tasks: {m.tasksCompleted}/{m.tasksAssigned} ({m.effortHours}h)
                </Text>
                <Text className="text-[11px] font-bold text-on-surface">₹{m.depositAmount}</Text>
              </View>
            </Card>
          ))}
        </View>

        {/* Exit Requests Management */}
        <Text className="text-base font-bold text-on-surface mb-3">Exit & Handover Requests ({exitRequests.length})</Text>
        {exitRequests.length === 0 ? (
          <Card variant="outlined" padding="md" className="mb-6">
            <Text className="text-xs text-on-surface-variant">No exit requests submitted.</Text>
          </Card>
        ) : (
          <View className="gap-3 mb-6">
            {exitRequests.map((ex: any) => (
              <Card key={ex.id} variant="default" padding="md">
                <View className="flex-row justify-between items-start mb-1.5">
                  <View className="flex-1">
                    <Text className="text-sm font-bold text-on-surface">{ex.user?.name || 'Member'}</Text>
                    <Text className="text-xs text-warning font-semibold">{ex.exit_reason} • {ex.status}</Text>
                  </View>
                  <Text className="text-[10px] font-bold text-on-surface-variant">{ex.refund_decision}</Text>
                </View>
                {ex.completed_work ? (
                  <Text className="text-xs text-on-surface-variant mb-2">Handover: {ex.completed_work}</Text>
                ) : null}
                {isLeader && ex.status !== 'Exited' && (
                  <TouchableOpacity
                    onPress={() => {
                      setReviewExitModal(ex);
                      setRefundRec('Full Refund Approved');
                    }}
                    className="bg-primary py-2 rounded-xl items-center mt-1"
                  >
                    <Text className="text-white text-xs font-bold">Review Exit & Handover</Text>
                  </TouchableOpacity>
                )}
              </Card>
            ))}
          </View>
        )}

        {/* Vacant Positions for Member Replacement */}
        <Text className="text-base font-bold text-on-surface mb-3">Open / Vacant Replacement Positions ({vacantRoles.length})</Text>
        {vacantRoles.length === 0 ? (
          <Card variant="outlined" padding="md">
            <Text className="text-xs text-on-surface-variant">All defined roles are currently filled.</Text>
          </Card>
        ) : (
          <View className="gap-3">
            {vacantRoles.map((role: any) => (
              <Card key={role.id} variant="default" padding="md">
                <View className="flex-row justify-between items-center">
                  <View className="flex-1 pr-3">
                    <Text className="text-sm font-bold text-on-surface">{role.title}</Text>
                    <Text className="text-xs text-on-surface-variant">
                      {role.vacated_by ? 'Vacant after member exit' : 'Open role'} • Skills: {(role.required_skills || []).join(', ') || 'General'}
                    </Text>
                  </View>
                  {isLeader && (
                    <TouchableOpacity
                      onPress={() => openReplacementPicker(role)}
                      className="bg-primary/15 px-3 py-2 rounded-xl"
                    >
                      <Text className="text-xs font-bold text-primary">Invite Replacement</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </Card>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Review Exit Modal */}
      <Modal visible={!!reviewExitModal} animationType="slide" transparent onRequestClose={() => setReviewExitModal(null)}>
        <View className="flex-1 justify-end bg-black/60">
          <View className="rounded-t-3xl p-5 pb-8" style={{ backgroundColor: isDark ? '#19191d' : '#ffffff' }}>
            <Text className="text-lg font-bold text-on-surface mb-1">Review Member Exit</Text>
            <Text className="text-xs text-on-surface-variant mb-3">
              Leaders cannot confiscate deposits. Approve a fair 100% refund or escalate to Collynk Admin review.
            </Text>

            {reviewExitModal?.refund_decision !== 'Not Applicable' && (
              <View className="gap-2 mb-4">
                <TouchableOpacity
                  onPress={() => setRefundRec('Full Refund Approved')}
                  className={`p-3 rounded-xl border ${refundRec === 'Full Refund Approved' ? 'bg-success/10 border-success' : 'border-outline/20'}`}
                >
                  <Text className="text-xs font-bold text-on-surface">Approve Full 100% Refund (Mutual / Emergency Exit)</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setRefundRec('Under Admin Review')}
                  className={`p-3 rounded-xl border ${refundRec === 'Under Admin Review' ? 'bg-warning/10 border-warning' : 'border-outline/20'}`}
                >
                  <Text className="text-xs font-bold text-on-surface">Escalate Refund Decision to Admin Review</Text>
                </TouchableOpacity>
              </View>
            )}

            <TextInput
              value={leaderNotes}
              onChangeText={setLeaderNotes}
              placeholder="Handover approval & refund review notes..."
              placeholderTextColor="#888"
              className={`p-3 rounded-xl border mb-4 text-on-surface ${isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'}`}
            />

            <View className="flex-row gap-3">
              <TouchableOpacity onPress={() => setReviewExitModal(null)} className="flex-1 py-3 rounded-xl border border-outline-variant items-center">
                <Text className="text-on-surface font-bold text-xs">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleReviewExit} disabled={reviewSubmitting} className="flex-1 py-3 rounded-xl bg-primary items-center">
                {reviewSubmitting ? <ActivityIndicator color="#fff" size="small" /> : <Text className="text-white font-bold text-xs">Confirm Exit Review</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Invite Replacement Candidate Modal */}
      <Modal visible={inviteModalVisible} animationType="slide" transparent onRequestClose={() => setInviteModalVisible(false)}>
        <View className="flex-1 justify-end bg-black/60">
          <View className="rounded-t-3xl p-5 max-h-[75%]" style={{ backgroundColor: isDark ? '#19191d' : '#ffffff' }}>
            <View className="flex-row justify-between items-center mb-3">
              <Text className="text-lg font-bold text-on-surface">Invite Replacement ({selectedRoleForReplace?.title})</Text>
              <TouchableOpacity onPress={() => setInviteModalVisible(false)}>
                <MaterialIcons name="close" size={22} color={isDark ? '#fff' : '#000'} />
              </TouchableOpacity>
            </View>
            <ScrollView>
              {candidateProfiles.map((c) => (
                <View key={c.id} className="flex-row items-center justify-between py-3 border-b border-outline/10">
                  <View className="flex-1 pr-2">
                    <Text className="text-sm font-bold text-on-surface">{c.name}</Text>
                    <Text className="text-xs text-on-surface-variant">{c.department || 'Student'} • {c.college_name}</Text>
                  </View>
                  <TouchableOpacity
                    disabled={invitingUserId === c.id}
                    onPress={() => sendReplacementInvite(c.id, c.name)}
                    className="bg-primary px-3 py-1.5 rounded-xl"
                  >
                    <Text className="text-white text-xs font-bold">{invitingUserId === c.id ? 'Sending...' : 'Invite'}</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}
