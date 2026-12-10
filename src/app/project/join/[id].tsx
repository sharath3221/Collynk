import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { DepositService } from '../../../services/deposit.service';
import { JoinPreviewResponse } from '../../../types/deposits';
import { ScreenHeader } from '../../../components/ui/ScreenHeader';
import { Avatar } from '../../../components/ui/Avatar';
import { ErrorState } from '../../../components/ui/ErrorState';
import { Colors } from '../../../constants/design-tokens';

export default function JoinProjectFlowScreen() {
  const { id } = useLocalSearchParams();
  const projectId = (Array.isArray(id) ? id[0] : id) as string;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [step, setStep] = useState<1 | 2>(1);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [preview, setPreview] = useState<JoinPreviewResponse | null>(null);
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [agreeChecked, setAgreeChecked] = useState(false);

  const loadPreview = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await DepositService.getJoinPreview(projectId);
      setPreview(data);

      const openRoles = (data.project.roles || []).filter((r: any) => !r.is_filled);
      if (openRoles.length > 0 && !selectedRoleId) {
        setSelectedRoleId(openRoles[0].id);
      }

      if (data.myMember?.membership_status === 'Active') {
        // Already an active member — allow easy navigation straight to workspace
      } else if (data.hasAcceptedLatestAgreement && data.project.deposit_required && (data.project.commitment_deposit_amount || 0) > 0) {
        setAgreeChecked(true);
      }
    } catch (e: any) {
      setErrorMsg(e.message || 'Unable to load project details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (projectId) loadPreview();
  }, [projectId]);

  const handleAcceptAgreement = async () => {
    if (!agreeChecked || !preview) {
      Alert.alert('Agreement Required', 'Please check the box confirming you accept all project terms and deposit conditions.');
      return;
    }

    setSubmitting(true);
    try {
      const chosenRole = (preview.project.roles || []).find((r: any) => r.id === selectedRoleId);
      const res = await DepositService.acceptAgreementAndJoin(projectId, {
        roleId: selectedRoleId,
        roleTitle: chosenRole?.title || 'Member',
        responsibilities: chosenRole?.description || preview.project.roles_responsibilities_summary || '',
      });

      if (res.requiresDeposit) {
        router.push({
          pathname: `/project/checkout/${projectId}` as any,
          params: selectedRoleId ? { roleId: selectedRoleId } : {},
        });
      } else {
        Alert.alert(
          'Joined Successfully!',
          `You have accepted the Commitment Agreement and joined "${preview.project.title}".`,
          [
            {
              text: 'Open Workspace',
              onPress: () => router.replace(`/project/${projectId}` as any),
            },
          ]
        );
      }
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Could not record agreement acceptance');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <ScreenHeader title="Join Project" showBack onBack={() => router.back()} />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text className="text-on-surface-variant mt-3 text-sm">Loading project commitment details...</Text>
        </View>
      </View>
    );
  }

  if (errorMsg || !preview) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <ScreenHeader title="Join Project" showBack onBack={() => router.back()} />
        <ErrorState title="Could Not Load Project" description={errorMsg || 'Project unavailable'} onRetry={loadPreview} />
      </View>
    );
  }

  const { project, agreement, agreementTerms, myMember } = preview;
  const depositAmount = Number(project.commitment_deposit_amount || 0);
  const isDepositRequired = !!project.deposit_required && depositAmount > 0;
  const isAlreadyActive = myMember?.membership_status === 'Active';
  const activeMembers = (project.members || []).filter((m: any) => m.membership_status === 'Active' || !m.membership_status);
  const openRoles = (project.roles || []).filter((r: any) => !r.is_filled);
  const selectedRole = (project.roles || []).find((r: any) => r.id === selectedRoleId);

  const agreementClauses = [
    { icon: 'assignment', title: '1. Project Participation Requirements', body: `Commit actively throughout the duration (${agreementTerms.expected_duration || '3 months'}) on scheduled project milestones.` },
    { icon: 'badge', title: '2. Assigned Responsibilities', body: `Selected Role: ${selectedRole?.title || 'Collaborator'}. ${selectedRole?.description || project.roles_responsibilities_summary || 'Deliver assigned sprint items and document progress.'}` },
    { icon: 'schedule', title: '3. Expected Weekly Contribution', body: String(agreementTerms.weekly_contribution_expectation || `${agreement?.weekly_hours_commitment || 8} hours/week`) },
    { icon: 'event', title: '4. Project Deadlines', body: String(agreementTerms.task_deadline_policy) },
    { icon: 'forum', title: '5. Communication Policies', body: String(agreementTerms.communication_rules) },
    { icon: 'videocam', title: '6. Attendance Expectations', body: String(agreementTerms.attendance_expectations) },
    { icon: 'event-busy', title: '7. Rules for Requesting Leave', body: String(agreementTerms.leave_request_policy) },
    { icon: 'exit-to-app', title: '8. Rules for Leaving a Project', body: String(agreementTerms.exit_notice_period) },
    { icon: 'verified-user', title: '9. Full Refund Conditions & Deposit Protection', body: String(agreementTerms.refund_conditions) },
    { icon: 'fact-check', title: '10. Completion & Verification Process', body: String(agreementTerms.completion_verification_process) },
    { icon: 'gavel', title: '11. Dispute Resolution Policy', body: String(agreementTerms.dispute_resolution) },
    { icon: 'copyright', title: '12. Intellectual Property & Ownership Terms', body: String(agreementTerms.ownership_rules) },
  ];

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <ScreenHeader
        title={step === 1 ? 'Step 1: Project Info' : 'Step 2: Digital Agreement'}
        showBack
        onBack={() => (step === 2 ? setStep(1) : router.back())}
      />

      {/* Stepper Indicator */}
      <View className="px-5 py-3 flex-row items-center justify-between border-b border-outline-variant/15 bg-surface">
        {[
          { num: 1, label: 'Project Info' },
          { num: 2, label: 'Agreement' },
          { num: 3, label: isDepositRequired ? 'Deposit' : 'Activate' },
        ].map((item, idx) => {
          const isCurrent = step === item.num;
          const isPast = step > item.num;
          return (
            <React.Fragment key={item.num}>
              <View className="flex-row items-center">
                <View
                  className={`w-6 h-6 rounded-full items-center justify-center ${
                    isCurrent || isPast ? 'bg-primary' : 'bg-surface-variant'
                  }`}
                >
                  <Text className={`text-[11px] font-bold ${isCurrent || isPast ? 'text-white' : 'text-on-surface-variant'}`}>
                    {isPast ? '✓' : item.num}
                  </Text>
                </View>
                <Text className={`text-xs font-bold ml-1.5 ${isCurrent ? 'text-primary' : 'text-on-surface-variant'}`}>
                  {item.label}
                </Text>
              </View>
              {idx < 2 && <View className="flex-1 h-[1px] bg-outline-variant/30 mx-2" />}
            </React.Fragment>
          );
        })}
      </View>

      <ScrollView className="flex-1 px-5 pt-5" contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        {isAlreadyActive && (
          <View className="mb-4 p-4 rounded-2xl bg-success/15 border border-success/30 flex-row items-center justify-between">
            <View className="flex-1 pr-3">
              <Text className="text-sm font-bold text-success">You are an Active Member</Text>
              <Text className="text-xs text-on-surface-variant mt-0.5">Your agreement & membership are active.</Text>
            </View>
            <TouchableOpacity onPress={() => router.replace(`/project/${projectId}` as any)} className="bg-success px-3.5 py-2 rounded-xl">
              <Text className="text-white text-xs font-bold">Open Workspace</Text>
            </TouchableOpacity>
          </View>
        )}

        {step === 1 ? (
          /* STEP 1: PROJECT DETAILS & DEPOSIT INFO */
          <View className="gap-4">
            <View className="p-5 rounded-3xl bg-surface border border-outline-variant/20">
              <View className="flex-row items-center justify-between mb-2">
                <View className="px-3 py-1 rounded-full bg-primary/10">
                  <Text className="text-xs font-bold text-primary">{project.category} • {project.difficulty}</Text>
                </View>
                <View className={`px-3 py-1 rounded-full ${isDepositRequired ? 'bg-warning/15' : 'bg-success/15'}`}>
                  <Text className={`text-xs font-bold ${isDepositRequired ? 'text-warning' : 'text-success'}`}>
                    {isDepositRequired ? `₹${depositAmount} Deposit` : 'Free (₹0)'}
                  </Text>
                </View>
              </View>
              <Text className="text-2xl font-bold text-on-surface mb-2">{project.title}</Text>
              <Text className="text-sm text-on-surface-variant leading-6">{project.description}</Text>
            </View>

            {/* Deposit Protection Breakdown */}
            <View
              style={{
                backgroundColor: isDark ? 'rgba(70, 72, 212, 0.14)' : '#eef2ff',
                borderColor: 'rgba(70, 72, 212, 0.35)',
                borderWidth: 1,
              }}
              className="p-5 rounded-3xl"
            >
              <View className="flex-row items-center mb-2">
                <MaterialIcons name="security" size={20} color={isDark ? '#bec2ff' : '#4648d4'} />
                <Text className="text-base font-bold text-on-surface ml-2">Commitment Deposit Summary</Text>
              </View>
              <View className="gap-1.5 mt-2">
                <View className="flex-row justify-between">
                  <Text className="text-xs text-on-surface-variant">Project Commitment Deposit</Text>
                  <Text className="text-sm font-bold text-on-surface">₹{depositAmount}</Text>
                </View>
                <View className="flex-row justify-between">
                  <Text className="text-xs text-on-surface-variant">Refund After Successful Completion</Text>
                  <Text className="text-sm font-bold text-success">₹{depositAmount} (100%)</Text>
                </View>
                <View className="flex-row justify-between">
                  <Text className="text-xs text-on-surface-variant">Platform / Leader Fee Deduction</Text>
                  <Text className="text-sm font-bold text-on-surface">₹0</Text>
                </View>
              </View>
              <Text className="text-[11px] text-on-surface-variant mt-3 leading-4">
                {isDepositRequired
                  ? 'This is a temporary 100% refundable security deposit held under Collynk’s refundable liability ledger — NOT a fee or leader income. Leaders cannot withdraw or confiscate deposits.'
                  : 'This project is free (₹0 deposit). Accepting the agreement will activate your membership immediately.'}
              </Text>
            </View>

            {/* Project Leader & Team */}
            <View className="p-5 rounded-3xl bg-surface border border-outline-variant/20">
              <Text className="text-sm font-bold text-on-surface mb-3">Project Leader & Team</Text>
              <View className="flex-row items-center pb-3 mb-3 border-b border-outline-variant/15">
                <Avatar uri={project.creator?.avatar_url} name={project.creator?.name} size="md" />
                <View className="ml-3 flex-1">
                  <Text className="text-sm font-bold text-on-surface">{project.creator?.name || 'Project Leader'}</Text>
                  <Text className="text-xs text-on-surface-variant">
                    {project.creator?.college_name || 'University'} • Project Leader
                  </Text>
                </View>
              </View>
              <Text className="text-xs text-on-surface-variant">
                Active Members: {activeMembers.length} / {project.max_members || 5} • Duration: {project.project_duration || agreement?.expected_duration || '3 months'}
              </Text>
              {project.expected_completion_date && (
                <Text className="text-xs text-on-surface-variant mt-1">
                  Target Completion: {project.expected_completion_date}
                </Text>
              )}
            </View>

            {/* Required Skills & Responsibilities */}
            <View className="p-5 rounded-3xl bg-surface border border-outline-variant/20">
              <Text className="text-sm font-bold text-on-surface mb-2">Responsibilities & Schedule</Text>
              <Text className="text-xs text-on-surface-variant leading-5 mb-2">
                {project.roles_responsibilities_summary || agreementTerms.weekly_contribution_expectation}
              </Text>
              <Text className="text-xs text-on-surface-variant mb-3">
                Meetings: {project.meeting_schedule || agreement?.meeting_frequency || 'Weekly'}
              </Text>

              {project.required_skills && project.required_skills.length > 0 && (
                <View className="flex-row flex-wrap gap-1.5">
                  {project.required_skills.map((skill: string) => (
                    <View key={skill} className="px-2.5 py-1 rounded-full bg-primary/10">
                      <Text className="text-[11px] font-semibold text-primary">{skill}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>

            {/* Select Role (Including Vacant Replacement Roles) */}
            {openRoles.length > 0 && (
              <View className="p-5 rounded-3xl bg-surface border border-outline-variant/20">
                <Text className="text-sm font-bold text-on-surface mb-2">Select Your Role</Text>
                <Text className="text-xs text-on-surface-variant mb-3">
                  Choose an open or vacant team role to take ownership of:
                </Text>
                <View className="gap-2.5">
                  {openRoles.map((role: any) => {
                    const selected = selectedRoleId === role.id;
                    return (
                      <TouchableOpacity
                        key={role.id}
                        onPress={() => setSelectedRoleId(role.id)}
                        className={`p-3.5 rounded-2xl border ${
                          selected ? 'bg-primary/10 border-primary' : 'bg-surface-variant/30 border-outline-variant/20'
                        }`}
                      >
                        <View className="flex-row items-center justify-between">
                          <Text className="text-sm font-bold text-on-surface">{role.title}</Text>
                          {role.vacant_since && (
                            <View className="px-2 py-0.5 rounded-full bg-warning/20">
                              <Text className="text-[10px] font-bold text-warning">Vacant Replacement</Text>
                            </View>
                          )}
                        </View>
                        {role.description ? (
                          <Text className="text-xs text-on-surface-variant mt-1">{role.description}</Text>
                        ) : null}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}
          </View>
        ) : (
          /* STEP 2: DIGITAL AGREEMENT ACCEPTANCE */
          <View className="gap-3">
            <View className="p-4 rounded-2xl bg-primary/10 border border-primary/25 mb-1">
              <Text className="text-sm font-bold text-primary">
                Digital Commitment Agreement (v{agreement?.current_version || 1})
              </Text>
              <Text className="text-xs text-on-surface-variant mt-1">
                Review all 12 terms carefully. Acceptance is versioned and timestamped to protect both you and your team.
              </Text>
            </View>

            {agreementClauses.map((clause) => (
              <View key={clause.title} className="p-4 rounded-2xl bg-surface border border-outline-variant/20">
                <View className="flex-row items-center mb-1.5">
                  <MaterialIcons name={clause.icon as any} size={16} color={Colors.primary} />
                  <Text className="text-xs font-bold text-on-surface ml-2 flex-1">{clause.title}</Text>
                </View>
                <Text className="text-xs text-on-surface-variant leading-5">{clause.body}</Text>
              </View>
            ))}

            {/* Explicit Acceptance Radio Checkbox */}
            <TouchableOpacity
              onPress={() => setAgreeChecked((p) => !p)}
              activeOpacity={0.75}
              style={{
                backgroundColor: isDark ? 'rgba(70, 72, 212, 0.14)' : 'rgba(70, 72, 212, 0.07)',
                borderColor: agreeChecked ? Colors.primary : 'rgba(128,128,128,0.25)',
                borderWidth: 1.5,
              }}
              className="p-4 rounded-2xl mt-2 flex-row items-center"
            >
              <View
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 13,
                  borderWidth: 2,
                  borderColor: agreeChecked ? Colors.primary : '#888',
                  backgroundColor: agreeChecked ? Colors.primary : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginRight: 12,
                }}
              >
                {agreeChecked && <MaterialIcons name="check" size={16} color="#ffffff" />}
              </View>
              <Text className="text-xs font-semibold text-on-surface flex-1 leading-5">
                I explicitly accept the Project Commitment Agreement (v{agreement?.current_version || 1}), assigned responsibilities, exit handover terms, and 100% refundable deposit policy (₹{depositAmount}).
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Bottom Sticky CTA */}
      {!isAlreadyActive && (
        <View
          className="px-5 py-4 border-t border-outline-variant/15 bg-surface"
          style={{ paddingBottom: insets.bottom > 0 ? insets.bottom + 8 : 20 }}
        >
          {step === 1 ? (
            <TouchableOpacity
              onPress={() => setStep(2)}
              className="bg-primary py-4 rounded-2xl items-center flex-row justify-center"
            >
              <Text className="text-white font-bold text-sm mr-2">Continue to Digital Agreement</Text>
              <MaterialIcons name="arrow-forward" size={18} color="#ffffff" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={handleAcceptAgreement}
              disabled={!agreeChecked || submitting}
              style={{
                backgroundColor: agreeChecked ? Colors.primary : isDark ? '#2b2b36' : '#dcdce4',
                opacity: submitting ? 0.7 : 1,
              }}
              className="py-4 rounded-2xl items-center flex-row justify-center"
            >
              {submitting ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <>
                  <MaterialIcons
                    name={isDepositRequired ? 'lock' : 'check-circle'}
                    size={18}
                    color={agreeChecked ? '#ffffff' : '#777'}
                  />
                  <Text
                    style={{ color: agreeChecked ? '#ffffff' : '#777' }}
                    className="font-bold text-sm ml-2"
                  >
                    {isDepositRequired
                      ? `Accept & Proceed to Deposit (₹${depositAmount})`
                      : 'Accept Agreement & Join Free Project'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}
