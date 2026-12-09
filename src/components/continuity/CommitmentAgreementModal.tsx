import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform,
  Share,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { ContinuityService } from '../../services/continuity.service';
import { ProjectAgreement } from '../../types/continuity';
import { supabase } from '../../lib/supabase';

interface CommitmentAgreementModalProps {
  visible: boolean;
  onClose: () => void;
  projectId: string;
  projectTitle: string;
  isOwnerOrLeader?: boolean;
  currentUserId?: string;
  onAccepted?: () => void;
}

export const CommitmentAgreementModal: React.FC<CommitmentAgreementModalProps> = ({
  visible,
  onClose,
  projectId,
  projectTitle,
  isOwnerOrLeader = false,
  currentUserId,
  onAccepted,
}) => {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [agreement, setAgreement] = useState<ProjectAgreement | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAccepted, setIsAccepted] = useState(false);
  const [agreeChecked, setAgreeChecked] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  // Editable fields
  const [weeklyHours, setWeeklyHours] = useState('8');
  const [duration, setDuration] = useState('3 months');
  const [meetingFreq, setMeetingFreq] = useState('Weekly');
  const [noticePeriod, setNoticePeriod] = useState('7 days');
  const [changeSummary, setChangeSummary] = useState('');

  useEffect(() => {
    if (visible && projectId) {
      loadAgreementData();
    }
  }, [visible, projectId]);

  const loadAgreementData = async () => {
    setLoading(true);
    try {
      const data = await ContinuityService.getAgreement(projectId);
      setAgreement(data);
      setWeeklyHours(String(data.weekly_hours_commitment || 8));
      setDuration(data.expected_duration || '3 months');
      setMeetingFreq(data.meeting_frequency || 'Weekly');
      setNoticePeriod(data.exit_notice_period || '7 days');

      let uid = currentUserId;
      if (!uid) {
        const { data: userData } = await supabase.auth.getUser();
        uid = userData.user?.id;
      }

      if (uid) {
        const acc = await ContinuityService.getMemberAcceptance(projectId, uid);
        setIsAccepted(!!acc && acc.accepted_version === data.current_version);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = async () => {
    if (!agreeChecked) {
      Alert.alert('Agreement Required', 'Please confirm that you have read and agree to the commitment terms.');
      return;
    }

    if (!agreement) return;

    setAccepting(true);
    try {
      const success = await ContinuityService.acceptAgreement(
        projectId,
        agreement.id,
        agreement.current_version
      );

      if (success) {
        setIsAccepted(true);
        Alert.alert('Agreement Accepted', 'You have accepted the Project Commitment Agreement!');
        if (onAccepted) onAccepted();
      } else {
        Alert.alert('Error', 'Failed to record agreement acceptance.');
      }
    } finally {
      setAccepting(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!agreement) return;

    setSavingEdit(true);
    try {
      const updated = await ContinuityService.updateAgreement(
        projectId,
        agreement.id,
        {
          weekly_hours_commitment: parseInt(weeklyHours) || 8,
          expected_duration: duration.trim(),
          meeting_frequency: meetingFreq.trim(),
          exit_notice_period: noticePeriod.trim(),
        },
        changeSummary.trim() || 'Agreement terms modified by project leader.'
      );

      if (updated) {
        setAgreement(updated);
        setIsEditing(false);
        setIsAccepted(false); // Lead needs to re-accept or teammates re-accept
        Alert.alert('Agreement Updated', `New version (v${updated.current_version}) saved. Team members will be prompted to re-accept.`);
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const handleShareAgreement = () => {
    if (!agreement) return;
    const text = `📜 ${projectTitle} — Project Commitment Agreement (v${agreement.current_version})
⏱ Expected Duration: ${agreement.expected_duration}
⌛ Weekly Commitment: ${agreement.weekly_hours_commitment} hours/week
📅 Meeting Frequency: ${agreement.meeting_frequency}

1. COMMITMENT: Members agree to contribute according to assigned responsibilities.
2. COMMUNICATION: Daily async check-ins. 24h notice for unavailability.
3. EMERGENCY & EXIT POLICY: ${agreement.exit_notice_period}. Immediate emergency exits permitted without penalties.
4. HANDOVER POLICY: Document completed & pending code, bugs, and credentials before exit.
5. OWNERSHIP & CONFIDENTIALITY: Shared code rights. Individual pre-existing IP protected. Confidential credentials protected.
6. FINANCIAL POLICY: ${agreement.financial_policy}
`;
    Share.share({ title: `${projectTitle} Agreement`, message: text });
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/60">
        <View
          className="rounded-t-3xl max-h-[90%] pb-6"
          style={{ backgroundColor: isDark ? '#19191d' : '#ffffff' }}
        >
          {/* Header */}
          <View className="px-5 pt-5 pb-3 flex-row items-center justify-between border-b border-outline/10">
            <View className="flex-row items-center flex-1 mr-2">
              <View className="w-9 h-9 rounded-xl bg-primary/15 items-center justify-center mr-3">
                <MaterialIcons name="handshake" size={22} color={isDark ? '#bec2ff' : '#4648d4'} />
              </View>
              <View className="flex-1">
                <View className="flex-row items-center">
                  <Text className="text-lg font-bold text-on-surface" numberOfLines={1}>Team Agreement</Text>
                  <View className="ml-2 px-2 py-0.5 rounded-full bg-primary/20">
                    <Text className="text-[10px] font-bold text-primary">v{agreement?.current_version || 1}</Text>
                  </View>
                </View>
                <Text className="text-xs text-on-surface-variant">Commitment & Continuity Policy</Text>
              </View>
            </View>

            <View className="flex-row items-center">
              <TouchableOpacity onPress={handleShareAgreement} className="p-2 mr-1 rounded-full bg-surface-variant/40">
                <MaterialIcons name="share" size={18} color={isDark ? '#bec2ff' : '#4648d4'} />
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose} className="p-2 rounded-full bg-surface-variant/40">
                <MaterialIcons name="close" size={20} color={isDark ? '#fff' : '#000'} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Loading */}
          {loading ? (
            <View className="py-20 items-center justify-center">
              <ActivityIndicator size="large" color="#4648d4" />
            </View>
          ) : isEditing ? (
            /* Editing Form for Project Leader */
            <ScrollView className="px-5 py-4" showsVerticalScrollIndicator={false}>
              <Text className="text-base font-bold text-on-surface mb-1">Configure Agreement Terms</Text>
              <Text className="text-xs text-on-surface-variant mb-4">
                Updating terms will create a new version and notify team members to re-accept.
              </Text>

              <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Weekly Commitment (Hours/Week)</Text>
              <TextInput
                value={weeklyHours}
                onChangeText={setWeeklyHours}
                keyboardType="numeric"
                className={`p-3 rounded-xl text-on-surface mb-3 border ${isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'}`}
              />

              <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Expected Duration</Text>
              <TextInput
                value={duration}
                onChangeText={setDuration}
                placeholder="e.g., 3 months"
                placeholderTextColor="#888"
                className={`p-3 rounded-xl text-on-surface mb-3 border ${isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'}`}
              />

              <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Meeting Frequency</Text>
              <TextInput
                value={meetingFreq}
                onChangeText={setMeetingFreq}
                placeholder="e.g., Weekly Zoom Standup"
                placeholderTextColor="#888"
                className={`p-3 rounded-xl text-on-surface mb-3 border ${isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'}`}
              />

              <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Exit Notice Policy</Text>
              <TextInput
                value={noticePeriod}
                onChangeText={setNoticePeriod}
                placeholder="e.g., 7 days notice requested (Emergency exit permitted)"
                placeholderTextColor="#888"
                className={`p-3 rounded-xl text-on-surface mb-3 border ${isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'}`}
              />

              <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Change Summary (Reason for Update)</Text>
              <TextInput
                value={changeSummary}
                onChangeText={setChangeSummary}
                placeholder="e.g., Adjusted weekly hours for exam period"
                placeholderTextColor="#888"
                className={`p-3 rounded-xl text-on-surface mb-5 border ${isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'}`}
              />

              <View className="flex-row items-center justify-end gap-3 mb-6">
                <TouchableOpacity onPress={() => setIsEditing(false)} className="px-4 py-2.5">
                  <Text className="text-xs font-semibold text-on-surface-variant">Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleSaveEdit}
                  disabled={savingEdit}
                  className="bg-primary px-5 py-2.5 rounded-xl flex-row items-center"
                >
                  {savingEdit ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text className={`text-xs font-bold ${isDark ? 'text-[#1a1a1a]' : 'text-white'}`}>Publish New Version</Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          ) : (
            /* Agreement Review View */
            <ScrollView 
              className="px-5 py-4" 
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 50 }}
            >
              {/* Status Banner */}
              <View className={`p-3.5 rounded-2xl mb-4 flex-row items-center justify-between ${
                isAccepted ? 'bg-[#4CAF50]/15 border border-[#4CAF50]/30' : 'bg-primary/10 border border-primary/20'
              }`}>
                <View className="flex-row items-center flex-1 mr-2">
                  <MaterialIcons
                    name={isAccepted ? 'verified' : 'info'}
                    size={20}
                    color={isAccepted ? '#4CAF50' : (isDark ? '#bec2ff' : '#4648d4')}
                  />
                  <Text className="text-xs font-bold text-on-surface ml-2">
                    {isAccepted ? 'You have accepted this agreement' : 'Commitment Agreement Review Required'}
                  </Text>
                </View>
                {isOwnerOrLeader && (
                  <TouchableOpacity
                    onPress={() => setIsEditing(true)}
                    className="bg-surface-variant/50 px-2.5 py-1 rounded-lg"
                  >
                    <Text className="text-[11px] font-bold text-primary">Edit Terms</Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Policy Cards */}
              <View className="gap-3 mb-5">
                {/* 1. Commitment & Time */}
                <View className="p-3.5 rounded-2xl bg-surface border border-outline/15 shadow-sm">
                  <View className="flex-row items-center mb-1.5">
                    <MaterialIcons name="schedule" size={16} color="#4648d4" />
                    <Text className="text-xs font-bold text-on-surface ml-1.5">1. Commitment & Hours</Text>
                  </View>
                  <Text className="text-xs text-on-surface-variant leading-5">
                    Expected effort: <Text className="font-bold text-on-surface">{agreement?.weekly_hours_commitment} hours/week</Text> over <Text className="font-bold text-on-surface">{agreement?.expected_duration}</Text>. Members commit to active progress on assigned tasks and sprint milestones.
                  </Text>
                </View>

                {/* 2. Responsibilities */}
                <View className="p-3.5 rounded-2xl bg-surface border border-outline/15 shadow-sm">
                  <View className="flex-row items-center mb-1.5">
                    <MaterialIcons name="assignment-ind" size={16} color="#4648d4" />
                    <Text className="text-xs font-bold text-on-surface ml-1.5">2. Member Responsibilities</Text>
                  </View>
                  <Text className="text-xs text-on-surface-variant leading-5">
                    Each member agrees to lead their assigned role (Frontend, Backend, Design, Testing) and assign backup coverage for critical milestones.
                  </Text>
                </View>

                {/* 3. Communication & Meetings */}
                <View className="p-3.5 rounded-2xl bg-surface border border-outline/15 shadow-sm">
                  <View className="flex-row items-center mb-1.5">
                    <MaterialIcons name="forum" size={16} color="#4648d4" />
                    <Text className="text-xs font-bold text-on-surface ml-1.5">3. Communication Policy</Text>
                  </View>
                  <Text className="text-xs text-on-surface-variant leading-5">
                    {agreement?.communication_rules} Active participation in {agreement?.meeting_frequency} Zoom syncs is expected.
                  </Text>
                </View>

                {/* 4. Exit Policy (Emergency Protected) */}
                <View className="p-3.5 rounded-2xl bg-surface border border-outline/15 shadow-sm">
                  <View className="flex-row items-center mb-1.5">
                    <MaterialIcons name="exit-to-app" size={16} color="#FF9800" />
                    <Text className="text-xs font-bold text-on-surface ml-1.5">4. Exit & Emergency Policy</Text>
                  </View>
                  <Text className="text-xs text-on-surface-variant leading-5">
                    {agreement?.exit_notice_period}. Members facing unexpected academic or personal emergencies may initiate an <Text className="font-bold text-[#FF9800]">immediate Emergency Exit</Text> without negative academic or platform penalties.
                  </Text>
                </View>

                {/* 5. Handover Policy */}
                <View className="p-3.5 rounded-2xl bg-surface border border-outline/15 shadow-sm">
                  <View className="flex-row items-center mb-1.5">
                    <MaterialIcons name="sync-alt" size={16} color="#4648d4" />
                    <Text className="text-xs font-bold text-on-surface ml-1.5">5. Handover & Continuity</Text>
                  </View>
                  <Text className="text-xs text-on-surface-variant leading-5">
                    {agreement?.handover_requirements} Exiting members document open tasks, pull requests, and known bugs so teammates can continue without disruption.
                  </Text>
                </View>

                {/* 6. Intellectual Property & Ownership */}
                <View className="p-3.5 rounded-2xl bg-surface border border-outline/15 shadow-sm">
                  <View className="flex-row items-center mb-1.5">
                    <MaterialIcons name="copyright" size={16} color="#4648d4" />
                    <Text className="text-xs font-bold text-on-surface ml-1.5">6. Project Ownership & IP</Text>
                  </View>
                  <Text className="text-xs text-on-surface-variant leading-5">
                    {agreement?.ownership_rules} Pre-existing intellectual property brought by any member remains their exclusive property.
                  </Text>
                </View>

                {/* 7. Financial Transparency */}
                <View className="p-3.5 rounded-2xl bg-surface border border-outline/15 shadow-sm">
                  <View className="flex-row items-center mb-1.5">
                    <MaterialIcons name="account-balance-wallet" size={16} color="#4CAF50" />
                    <Text className="text-xs font-bold text-on-surface ml-1.5">7. Financial Policy</Text>
                  </View>
                  <Text className="text-xs text-on-surface-variant leading-5">
                    {agreement?.financial_policy}
                  </Text>
                </View>

                {/* 8. Confidentiality */}
                <View className="p-3.5 rounded-2xl bg-surface border border-outline/15 shadow-sm">
                  <View className="flex-row items-center mb-1.5">
                    <MaterialIcons name="security" size={16} color="#4648d4" />
                    <Text className="text-xs font-bold text-on-surface ml-1.5">8. Confidentiality & Privacy</Text>
                  </View>
                  <Text className="text-xs text-on-surface-variant leading-5">
                    {agreement?.confidentiality_rules}
                  </Text>
                </View>
              </View>

              {/* Acceptance Box */}
              {!isAccepted ? (
                <View 
                  style={{
                    backgroundColor: isDark ? 'rgba(70, 72, 212, 0.12)' : 'rgba(70, 72, 212, 0.06)',
                    borderColor: agreeChecked ? '#4648d4' : (isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.1)'),
                    borderWidth: 1.5,
                  }}
                  className="p-4 rounded-2xl mb-8"
                >
                  <TouchableOpacity
                    onPress={() => setAgreeChecked(prev => !prev)}
                    activeOpacity={0.7}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    className="flex-row items-center mb-4"
                  >
                    {/* Radio / Checkbox Indicator with guaranteed rendering */}
                    <View
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: 13,
                        borderWidth: 2,
                        borderColor: agreeChecked ? '#4648d4' : (isDark ? '#888899' : '#9999aa'),
                        backgroundColor: agreeChecked ? '#4648d4' : (isDark ? '#22222a' : '#ffffff'),
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginRight: 12,
                      }}
                    >
                      {agreeChecked ? (
                        <MaterialIcons name="check" size={17} color="#ffffff" />
                      ) : null}
                    </View>
                    <Text 
                      style={{ color: isDark ? '#f0f0f5' : '#1a1a24' }}
                      className="text-xs flex-1 leading-5 font-semibold"
                    >
                      I have reviewed and agree to abide by the Collynk Team Commitment & Continuity Agreement (v{agreement?.current_version || 1}).
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={handleAccept}
                    disabled={accepting || !agreeChecked}
                    activeOpacity={0.8}
                    style={{
                      backgroundColor: agreeChecked ? '#4648d4' : (isDark ? '#2b2b36' : '#dcdce4'),
                      paddingVertical: 14,
                      borderRadius: 14,
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexDirection: 'row',
                      opacity: accepting ? 0.7 : (agreeChecked ? 1 : 0.6),
                      shadowColor: agreeChecked ? '#4648d4' : 'transparent',
                      shadowOffset: { width: 0, height: 4 },
                      shadowOpacity: agreeChecked ? 0.35 : 0,
                      shadowRadius: 8,
                      elevation: agreeChecked ? 4 : 0,
                    }}
                  >
                    {accepting ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <>
                        <MaterialIcons 
                          name="verified" 
                          size={18} 
                          color={agreeChecked ? '#ffffff' : (isDark ? '#777788' : '#888899')} 
                        />
                        <Text 
                          style={{
                            color: agreeChecked ? '#ffffff' : (isDark ? '#888899' : '#777788'),
                            fontWeight: '700',
                            fontSize: 13,
                            marginLeft: 8,
                          }}
                        >
                          Accept Commitment Agreement
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              ) : (
                <View 
                  style={{
                    backgroundColor: isDark ? 'rgba(76, 175, 80, 0.15)' : 'rgba(76, 175, 80, 0.1)',
                    borderColor: 'rgba(76, 175, 80, 0.4)',
                    borderWidth: 1,
                    paddingVertical: 14,
                    paddingHorizontal: 16,
                    borderRadius: 16,
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: 32,
                    flexDirection: 'row',
                  }}
                >
                  <MaterialIcons name="check-circle" size={18} color="#4CAF50" />
                  <Text style={{ color: '#4CAF50', fontWeight: '700', fontSize: 13, marginLeft: 8 }}>
                    You accepted this agreement version (v{agreement?.current_version || 1}).
                  </Text>
                </View>
              )}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
};

