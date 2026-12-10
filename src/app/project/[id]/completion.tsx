import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { DepositService } from '../../../services/deposit.service';
import { supabase } from '../../../lib/supabase';
import { ScreenHeader } from '../../../components/ui/ScreenHeader';
import { Card } from '../../../components/ui/Card';
import { ErrorState } from '../../../components/ui/ErrorState';
import { Colors } from '../../../constants/design-tokens';

export default function ProjectCompletionVerificationScreen() {
  const { id } = useLocalSearchParams();
  const projectId = (Array.isArray(id) ? id[0] : id) as string;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [dashboard, setDashboard] = useState<any>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Leader submission form fields
  const [finalDesc, setFinalDesc] = useState('');
  const [githubLink, setGithubLink] = useState('');
  const [docLink, setDocLink] = useState('');
  const [deliverables, setDeliverables] = useState('');
  const [summary, setSummary] = useState('');
  const [evidenceText, setEvidenceText] = useState('');

  // Member review dispute comment
  const [disputeComment, setDisputeComment] = useState('');

  const loadData = useCallback(async () => {
    setErrorMsg(null);
    try {
      const [{ data: { user } }, dash, adminFlag] = await Promise.all([
        supabase.auth.getUser(),
        DepositService.getLeaderDashboard(projectId),
        DepositService.checkIsAdmin(),
      ]);
      setCurrentUserId(user?.id || null);
      setDashboard(dash);
      setIsAdmin(adminFlag);
      if (dash?.project?.github_url && !githubLink) setGithubLink(dash.project.github_url);
      if (dash?.project?.notion_url && !docLink) setDocLink(dash.project.notion_url);
    } catch (e: any) {
      setErrorMsg(e.message || 'Unable to load completion workflow');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useFocusEffect(
    useCallback(() => {
      if (projectId) loadData();
    }, [projectId, loadData])
  );

  const handleLeaderSubmit = async () => {
    if (!finalDesc.trim() || !deliverables.trim() || !summary.trim()) {
      Alert.alert('Required Fields', 'Please enter final description, deliverables, and completion summary.');
      return;
    }
    setSubmitting(true);
    try {
      const evidenceLinks = evidenceText
        .split(/[\n,]/)
        .map((s) => s.trim())
        .filter(Boolean);

      await DepositService.submitCompletion(projectId, {
        final_description: finalDesc.trim(),
        github_repo_link: githubLink.trim() || undefined,
        documentation_link: docLink.trim() || undefined,
        deliverables: deliverables.trim(),
        completion_summary: summary.trim(),
        evidence_links: evidenceLinks,
      });

      Alert.alert(
        'Submitted for Verification',
        'All active team members have been notified to confirm completion. Once confirmed and admin-verified, 100% deposit refunds will be initiated.'
      );
      loadData();
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMemberDecision = async (completionRequestId: string, decision: 'Confirmed' | 'Disputed') => {
    if (decision === 'Disputed' && !disputeComment.trim()) {
      Alert.alert('Dispute Details Needed', 'Please enter your reason for raising a completion dispute.');
      return;
    }

    setSubmitting(true);
    try {
      await DepositService.reviewCompletion(projectId, {
        completionRequestId,
        decision,
        comments: disputeComment.trim(),
      });
      Alert.alert(
        decision === 'Confirmed' ? 'Completion Confirmed' : 'Dispute Raised',
        decision === 'Confirmed'
          ? 'Your confirmation has been recorded. Admin verification will release 100% of your deposit.'
          : 'A completion dispute has been escalated to Collynk Admin.'
      );
      loadData();
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Could not record response');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminVerify = async (completionRequestId: string) => {
    setSubmitting(true);
    try {
      const res = await DepositService.adminVerifyCompletion(projectId, {
        completionRequestId,
        adminNotes: 'Verified deliverables, team confirmations, and deposit records.',
      });
      Alert.alert(
        'Project Successfully Completed!',
        `Verification complete. Initiated ${res.refundsProcessed.length} full (100%) deposit refund(s).`
      );
      loadData();
    } catch (e: any) {
      Alert.alert('Verification Blocked', e.message || 'Could not verify completion');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <ScreenHeader title="Completion Verification" showBack onBack={() => router.back()} />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </View>
    );
  }

  if (errorMsg && !dashboard) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <ScreenHeader title="Completion Verification" showBack onBack={() => router.back()} />
        <ErrorState title="Unable to load completion view" description={errorMsg} onRetry={loadData} />
      </View>
    );
  }

  const project = dashboard?.project;
  const isLeader = !!dashboard?.isLeader;
  const latestReq = dashboard?.completionRequests?.[0];
  const confirmations = latestReq?.confirmations || [];
  const myConfirmation = confirmations.find((c: any) => c.user_id === currentUserId);
  const inputStyle = `p-3.5 rounded-xl border text-on-surface mb-4 ${
    isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
  }`;

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <ScreenHeader title="Completion Verification" showBack onBack={() => router.back()} />

      <ScrollView className="flex-1 px-5 pt-4" contentContainerStyle={{ paddingBottom: 100 }} keyboardShouldPersistTaps="handled">
        <Card variant="default" padding="lg" className="mb-5">
          <Text className="text-lg font-bold text-on-surface mb-1">{project?.title}</Text>
          <Text className="text-xs text-on-surface-variant">
            Status: <Text className="font-bold text-primary">{project?.completion_status || 'In Progress'}</Text>
          </Text>
          {project?.completion_status === 'Verified Completed' && (
            <View className="mt-3 p-3 rounded-xl bg-success/15 border border-success/30">
              <Text className="text-xs font-bold text-success">
                Project Successfully Completed — 100% deposit refunds initiated!
              </Text>
            </View>
          )}
        </Card>

        {latestReq ? (
          /* Show Submitted Verification Package + Member Review / Admin Action */
          <View className="gap-4">
            <Card variant="elevated" padding="lg">
              <View className="flex-row justify-between items-center mb-3">
                <Text className="text-base font-bold text-on-surface">Submitted Deliverables</Text>
                <View className="px-2.5 py-1 rounded-full bg-primary/15">
                  <Text className="text-[10px] font-bold text-primary">{latestReq.verification_status}</Text>
                </View>
              </View>

              <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Final Description</Text>
              <Text className="text-xs text-on-surface leading-5 mb-3">{latestReq.final_description}</Text>

              <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Deliverables</Text>
              <Text className="text-xs text-on-surface leading-5 mb-3">{latestReq.deliverables}</Text>

              <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Completion Summary</Text>
              <Text className="text-xs text-on-surface leading-5 mb-3">{latestReq.completion_summary}</Text>

              {latestReq.github_repo_link && (
                <Text className="text-xs text-primary mb-1">GitHub: {latestReq.github_repo_link}</Text>
              )}
              {latestReq.documentation_link && (
                <Text className="text-xs text-primary mb-1">Documentation: {latestReq.documentation_link}</Text>
              )}

              <View className="pt-3 mt-2 border-t border-outline-variant/15">
                <Text className="text-xs font-bold text-on-surface-variant">
                  Member Confirmations Recorded: {confirmations.length}
                </Text>
              </View>
            </Card>

            {/* Step 2: Non-submitter Active Member Review */}
            {currentUserId !== latestReq.submitted_by &&
              latestReq.verification_status !== 'Verified Completed' && (
                <Card variant="default" padding="lg">
                  <Text className="text-base font-bold text-on-surface mb-2">Team Completion Review</Text>
                  {myConfirmation ? (
                    <Text className="text-xs font-semibold text-success">
                      You responded: {myConfirmation.decision} ({new Date(myConfirmation.responded_at).toLocaleDateString()})
                    </Text>
                  ) : (
                    <>
                      <Text className="text-xs text-on-surface-variant mb-3 leading-5">
                        Review the deliverables above. Confirm completion to proceed toward automatic 100% deposit refund, or raise a dispute if work is incomplete.
                      </Text>
                      <TextInput
                        value={disputeComment}
                        onChangeText={setDisputeComment}
                        placeholder="Optional confirmation note or required dispute details..."
                        placeholderTextColor="#888"
                        className={inputStyle}
                      />
                      <View className="flex-row gap-3">
                        <TouchableOpacity
                          onPress={() => handleMemberDecision(latestReq.id, 'Disputed')}
                          disabled={submitting}
                          className="flex-1 py-3 rounded-xl bg-error/15 border border-error/30 items-center"
                        >
                          <Text className="text-error font-bold text-xs">Raise Completion Dispute</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => handleMemberDecision(latestReq.id, 'Confirmed')}
                          disabled={submitting}
                          className="flex-1 py-3 rounded-xl bg-success items-center"
                        >
                          <Text className="text-white font-bold text-xs">Confirm Project Completion</Text>
                        </TouchableOpacity>
                      </View>
                    </>
                  )}
                </Card>
              )}

            {/* Step 3 & 4: System Admin Final Verification */}
            {isAdmin && latestReq.verification_status !== 'Verified Completed' && (
              <TouchableOpacity
                onPress={() => handleAdminVerify(latestReq.id)}
                disabled={submitting}
                className="bg-success py-4 rounded-2xl items-center flex-row justify-center"
              >
                <MaterialIcons name="admin-panel-settings" size={20} color="#fff" />
                <Text className="text-white font-bold text-sm ml-2">
                  Admin: Verify Completion & Initiate 100% Refunds
                </Text>
              </TouchableOpacity>
            )}
          </View>
        ) : isLeader ? (
          /* Step 1: Leader Completion Submission Form */
          <Card variant="default" padding="lg">
            <Text className="text-base font-bold text-on-surface mb-1">
              Submit Project for Completion Verification
            </Text>
            <Text className="text-xs text-on-surface-variant mb-4 leading-4">
              Once submitted, team members review and confirm deliverables. After admin verification, 100% of every eligible member&apos;s commitment deposit is refunded.
            </Text>

            <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Final Project Description *</Text>
            <TextInput
              value={finalDesc}
              onChangeText={setFinalDesc}
              multiline
              numberOfLines={3}
              placeholder="Final summary of what was shipped..."
              placeholderTextColor="#888"
              textAlignVertical="top"
              className={`${inputStyle} min-h-[80px]`}
            />

            <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">GitHub Repository Link (Optional)</Text>
            <TextInput
              value={githubLink}
              onChangeText={setGithubLink}
              placeholder="https://github.com/..."
              placeholderTextColor="#888"
              autoCapitalize="none"
              className={inputStyle}
            />

            <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Project Documentation / Notion URL</Text>
            <TextInput
              value={docLink}
              onChangeText={setDocLink}
              placeholder="https://notion.so/..."
              placeholderTextColor="#888"
              autoCapitalize="none"
              className={inputStyle}
            />

            <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Final Deliverables *</Text>
            <TextInput
              value={deliverables}
              onChangeText={setDeliverables}
              multiline
              numberOfLines={3}
              placeholder="Mobile APK, backend API endpoints, documentation..."
              placeholderTextColor="#888"
              textAlignVertical="top"
              className={`${inputStyle} min-h-[80px]`}
            />

            <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Completion Summary *</Text>
            <TextInput
              value={summary}
              onChangeText={setSummary}
              multiline
              numberOfLines={3}
              placeholder="Summary of team milestones achieved..."
              placeholderTextColor="#888"
              textAlignVertical="top"
              className={`${inputStyle} min-h-[80px]`}
            />

            <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Evidence URLs (Demo, Screenshots, PRs)</Text>
            <TextInput
              value={evidenceText}
              onChangeText={setEvidenceText}
              placeholder="Comma or line separated URLs..."
              placeholderTextColor="#888"
              autoCapitalize="none"
              className={inputStyle}
            />

            <TouchableOpacity
              onPress={handleLeaderSubmit}
              disabled={submitting}
              className="bg-primary py-4 rounded-2xl items-center flex-row justify-center"
            >
              {submitting ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <>
                  <MaterialIcons name="send" size={18} color="#fff" />
                  <Text className="text-white font-bold text-sm ml-2">Submit Project for Completion Verification</Text>
                </>
              )}
            </TouchableOpacity>
          </Card>
        ) : (
          <Card variant="outlined" padding="lg">
            <Text className="text-sm font-bold text-on-surface mb-1">Waiting for Project Leader</Text>
            <Text className="text-xs text-on-surface-variant leading-5">
              The project leader has not submitted this project for completion verification yet. Once submitted, you will be notified to confirm completion or raise a dispute.
            </Text>
          </Card>
        )}
      </ScrollView>
    </View>
  );
}
