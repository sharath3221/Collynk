import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
  Switch,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { ContinuityService } from '../../services/continuity.service';
import { DepositService } from '../../services/deposit.service';
import { ExitReasonType } from '../../types/continuity';

interface MemberExitModalProps {
  visible: boolean;
  onClose: () => void;
  projectId: string;
  projectTitle: string;
  isOwner?: boolean;
  assignedTasks?: any[];
  onExitInitiated?: (isEmergency?: boolean) => void;
  onOpenOwnershipTransfer?: () => void;
}

export const MemberExitModal: React.FC<MemberExitModalProps> = ({
  visible,
  onClose,
  projectId,
  projectTitle,
  isOwner = false,
  assignedTasks = [],
  onExitInitiated,
  onOpenOwnershipTransfer,
}) => {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [selectedReason, setSelectedReason] = useState<ExitReasonType>('Academic');
  const [customReason, setCustomReason] = useState('');
  const [isEmergency, setIsEmergency] = useState(false);
  const [canAssistHandover, setCanAssistHandover] = useState(true);
  const [message, setMessage] = useState('');
  const [completedWork, setCompletedWork] = useState('');
  const [pendingWork, setPendingWork] = useState('');
  const [handoverDocs, setHandoverDocs] = useState('');
  const [preferredDate, setPreferredDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().split('T')[0];
  });
  const [submitting, setSubmitting] = useState(false);

  const reasons: Array<{ label: string; value: ExitReasonType }> = [
    { label: 'Academic workload & exams', value: 'Academic' },
    { label: 'Placement & internship prep', value: 'Placement' },
    { label: 'Personal & health reasons', value: 'Personal' },
    { label: 'Lack of interest / direction', value: 'Lack of Interest' },
    { label: 'Conflict with team members', value: 'Conflict' },
    { label: 'My contributions completed', value: 'Project Completed' },
    { label: 'Other', value: 'Other' },
  ];

  const handleSubmitExit = async () => {
    if (isOwner && !isEmergency) {
      Alert.alert(
        'Project Owner Notice',
        'As the project creator and owner, you must transfer project ownership to another active member before completing regular exit.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Transfer Ownership',
            onPress: () => {
              onClose();
              if (onOpenOwnershipTransfer) onOpenOwnershipTransfer();
            },
          },
        ]
      );
      return;
    }

    Alert.alert(
      isEmergency ? 'Confirm Immediate Emergency Exit' : 'Confirm Exit Request',
      isEmergency
        ? 'You will be released from the project immediately. Your assigned tasks will be flagged for leader reassignment.'
        : `Submit your exit request with preferred exit date: ${preferredDate}? You will be prompted to submit handover documentation.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: isEmergency ? 'Exit Immediately' : 'Submit Request',
          style: isEmergency ? 'destructive' : 'default',
          onPress: async () => {
            setSubmitting(true);
            try {
              const targetDate = isEmergency ? new Date().toISOString().split('T')[0] : preferredDate;
              const depositExitRes = await DepositService.submitExitRequest(projectId, {
                exit_reason: selectedReason,
                custom_reason: customReason.trim() || undefined,
                is_emergency: isEmergency,
                current_task_status: `${assignedTasks.length} task(s) flagged for handover`,
                completed_work: completedWork.trim() || message.trim() || undefined,
                pending_work: pendingWork.trim() || undefined,
                handover_docs: handoverDocs.trim() || undefined,
                preferred_exit_date: targetDate,
              }).catch(() => null);

              // Also mirror into legacy continuity exit workflow when applicable
              const legacyRes = await ContinuityService.initiateExit(projectId, {
                reason: selectedReason,
                custom_reason: customReason.trim() || undefined,
                preferred_exit_date: targetDate,
                is_emergency: isEmergency,
                can_assist_handover: isEmergency ? false : canAssistHandover,
                message: message.trim() || undefined,
              }).catch(() => ({ success: false, error: undefined, isEmergency }));

              if (depositExitRes || legacyRes.success) {
                Alert.alert(
                  isEmergency ? 'Emergency Exit Completed' : 'Exit Request Submitted',
                  isEmergency
                    ? 'You have exited the project. Any refundable deposit is protected for automatic 100% return.'
                    : 'Your project leader has been notified. Complete your handover so your deposit eligibility can be reviewed fairly.'
                );
                onClose();
                if (onExitInitiated) onExitInitiated(isEmergency);
              } else {
                Alert.alert('Error', legacyRes.error || 'Failed to submit exit request.');
              }
            } finally {
              setSubmitting(false);
            }
          },
        },
      ]
    );
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/60">
        <View
          className="rounded-t-3xl max-h-[88%] pb-6"
          style={{ backgroundColor: isDark ? '#19191d' : '#ffffff' }}
        >
          {/* Header */}
          <View className="px-5 pt-5 pb-3 flex-row items-center justify-between border-b border-outline/10">
            <View className="flex-row items-center flex-1 mr-2">
              <View className="w-9 h-9 rounded-xl bg-[#ba1a1a]/15 items-center justify-center mr-3">
                <MaterialIcons name="exit-to-app" size={22} color="#ba1a1a" />
              </View>
              <View className="flex-1">
                <Text className="text-lg font-bold text-on-surface">Leave Project</Text>
                <Text className="text-xs text-on-surface-variant">Team Continuity & Handover</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} className="p-2 rounded-full bg-surface-variant/40">
              <MaterialIcons name="close" size={20} color={isDark ? '#fff' : '#000'} />
            </TouchableOpacity>
          </View>

          <ScrollView className="px-5 py-4" showsVerticalScrollIndicator={false}>
            {/* Context Notice */}
            <View className="p-3.5 rounded-2xl bg-surface-variant/20 border border-outline/10 mb-4">
              <Text className="text-xs text-on-surface-variant leading-5">
                We understand student commitments evolve. Initiating an exit ensures your work is documented and teammates can continue without disruption.
              </Text>
            </View>

            {/* Emergency Exit Switch */}
            <View className="p-4 rounded-2xl bg-[#FF9800]/10 border border-[#FF9800]/30 mb-4 flex-row items-center justify-between">
              <View className="flex-1 mr-3">
                <View className="flex-row items-center">
                  <MaterialIcons name="warning" size={16} color="#FF9800" />
                  <Text className="text-sm font-bold text-[#FF9800] ml-1">Emergency Exit</Text>
                </View>
                <Text className="text-[11px] text-on-surface-variant mt-0.5 leading-4">
                  Immediate release due to personal or health emergency. Skips handover requirement.
                </Text>
              </View>
              <Switch
                value={isEmergency}
                onValueChange={(val) => {
                  setIsEmergency(val);
                  if (val) setCanAssistHandover(false);
                }}
                trackColor={{ false: '#444', true: '#FF9800' }}
              />
            </View>

            {/* Reason Selector */}
            <Text className="text-xs font-bold text-on-surface-variant uppercase mb-2">Reason for Leaving</Text>
            <View className="gap-2 mb-4">
              {reasons.map((r) => {
                const isSelected = selectedReason === r.value;
                return (
                  <TouchableOpacity
                    key={r.value}
                    onPress={() => setSelectedReason(r.value)}
                    className={`p-3 rounded-xl border flex-row items-center justify-between ${
                      isSelected
                        ? 'bg-primary/10 border-primary'
                        : isDark
                        ? 'bg-[#222227] border-[#333]'
                        : 'bg-[#f4f4f6] border-[#e0e0e0]'
                    }`}
                  >
                    <Text className={`text-xs ${isSelected ? 'font-bold text-primary' : 'text-on-surface'}`}>
                      {r.label}
                    </Text>
                    {isSelected && <MaterialIcons name="check-circle" size={16} color="#4648d4" />}
                  </TouchableOpacity>
                );
              })}
            </View>

            {selectedReason === 'Other' && (
              <View className="mb-4">
                <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Details</Text>
                <TextInput
                  value={customReason}
                  onChangeText={setCustomReason}
                  placeholder="Brief explanation..."
                  placeholderTextColor="#888"
                  className={`p-3 rounded-xl text-on-surface border ${
                    isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
                  }`}
                />
              </View>
            )}

            {!isEmergency && (
              <>
                {/* Handover Assistance */}
                <View className="p-3.5 rounded-2xl bg-surface border border-outline/15 mb-4 flex-row items-center justify-between">
                  <View className="flex-1 mr-3">
                    <Text className="text-xs font-bold text-on-surface">Can assist with handover</Text>
                    <Text className="text-[11px] text-on-surface-variant mt-0.5">
                      Answer questions and document in-progress tasks
                    </Text>
                  </View>
                  <Switch
                    value={canAssistHandover}
                    onValueChange={setCanAssistHandover}
                    trackColor={{ false: '#444', true: '#4648d4' }}
                  />
                </View>

                {/* Preferred Date */}
                <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Preferred Exit Date</Text>
                <TextInput
                  value={preferredDate}
                  onChangeText={setPreferredDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#888"
                  className={`p-3 rounded-xl text-on-surface mb-4 border ${
                    isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
                  }`}
                />
              </>
            )}

            {/* Note to Leader */}
            <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Completed Work Summary</Text>
            <TextInput
              value={completedWork}
              onChangeText={setCompletedWork}
              multiline
              numberOfLines={2}
              placeholder="Modules or tasks completed so far..."
              placeholderTextColor="#888"
              className={`p-3 rounded-xl text-on-surface text-xs mb-3 border min-h-[55px] ${
                isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
              }`}
              textAlignVertical="top"
            />

            <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Pending Work & Handover Links</Text>
            <TextInput
              value={pendingWork}
              onChangeText={setPendingWork}
              multiline
              numberOfLines={2}
              placeholder="Remaining tasks and PR / Notion doc links..."
              placeholderTextColor="#888"
              className={`p-3 rounded-xl text-on-surface text-xs mb-3 border min-h-[55px] ${
                isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
              }`}
              textAlignVertical="top"
            />

            <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Handover Document Link (Optional)</Text>
            <TextInput
              value={handoverDocs}
              onChangeText={setHandoverDocs}
              placeholder="https://notion.so/... or GitHub branch"
              placeholderTextColor="#888"
              autoCapitalize="none"
              className={`p-3 rounded-xl text-on-surface text-xs mb-3 border ${
                isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
              }`}
            />

            <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Note to Project Leader (Optional)</Text>
            <TextInput
              value={message}
              onChangeText={setMessage}
              multiline
              numberOfLines={2}
              placeholder="Any helpful notes for task reassignment..."
              placeholderTextColor="#888"
              className={`p-3 rounded-xl text-on-surface text-xs mb-4 border min-h-[60px] ${
                isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
              }`}
              textAlignVertical="top"
            />

            {/* Deposit Refund Protection Guarantee */}
            <View className="p-3.5 rounded-2xl bg-[#4CAF50]/10 border border-[#4CAF50]/25 mb-4">
              <Text className="text-[11px] font-bold text-[#4CAF50] mb-1">Fair Deposit Protection Policy</Text>
              <Text className="text-[11px] text-on-surface-variant leading-4">
                Leaving midway never causes automatic deposit forfeiture. Emergencies and mutual releases receive 100% refunds, and any dispute goes to transparent Collynk Admin review.
              </Text>
            </View>

            {/* Assigned Tasks Summary */}
            {assignedTasks.length > 0 && (
              <View className="p-3.5 rounded-2xl bg-surface border border-outline/15 mb-6">
                <Text className="text-xs font-bold text-on-surface mb-2">
                  Tasks Flagged for Reassignment ({assignedTasks.length})
                </Text>
                {assignedTasks.map((t, idx) => (
                  <View key={t.id || idx} className="flex-row items-center mb-1.5">
                    <MaterialIcons name="arrow-right" size={16} color="#888" />
                    <Text className="text-xs text-on-surface-variant flex-1" numberOfLines={1}>
                      {t.title}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {/* Submit Button */}
            <TouchableOpacity
              onPress={handleSubmitExit}
              disabled={submitting}
              className={`py-3.5 rounded-2xl items-center flex-row justify-center mb-6 shadow-sm ${
                isEmergency ? 'bg-[#ba1a1a]' : 'bg-primary'
              }`}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <MaterialIcons name="exit-to-app" size={18} color="#fff" />
                  <Text className="text-white font-bold text-sm ml-2">
                    {isEmergency ? 'Execute Emergency Exit' : 'Submit Exit Request'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

