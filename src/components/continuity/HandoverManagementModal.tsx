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
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { ContinuityService } from '../../services/continuity.service';
import { HandoverDocument, ExitRequest } from '../../types/continuity';
import { supabase } from '../../lib/supabase';

interface HandoverManagementModalProps {
  visible: boolean;
  onClose: () => void;
  projectId: string;
  projectTitle: string;
  mode: 'author' | 'review';
  exitRequest?: ExitRequest | null;
  existingHandover?: HandoverDocument | null;
  pendingTasks?: any[];
  teamMembers?: any[];
  onHandoverProcessed?: () => void;
}

export const HandoverManagementModal: React.FC<HandoverManagementModalProps> = ({
  visible,
  onClose,
  projectId,
  projectTitle,
  mode = 'author',
  exitRequest,
  existingHandover,
  pendingTasks = [],
  teamMembers = [],
  onHandoverProcessed,
}) => {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  // Authoring state
  const [completedWork, setCompletedWork] = useState(existingHandover?.completed_work_summary || '');
  const [pendingWork, setPendingWork] = useState(existingHandover?.pending_work_summary || '');
  const [knownBugs, setKnownBugs] = useState(existingHandover?.known_bugs_issues || '');
  const [credentials, setCredentials] = useState(existingHandover?.credentials_resources || '');
  const [nextSteps, setNextSteps] = useState(existingHandover?.recommended_next_steps || '');
  const [notionUrl, setNotionUrl] = useState(existingHandover?.notion_page_url || '');
  const [submitting, setSubmitting] = useState(false);

  // Reviewer state
  const [resolvedHandover, setResolvedHandover] = useState<HandoverDocument | null>(existingHandover || null);
  const [loadingHandover, setLoadingHandover] = useState(false);
  const [reviewerNotes, setReviewerNotes] = useState('');
  const [reassignments, setReassignments] = useState<Record<string, string>>({}); // taskId -> newAssigneeId

  useEffect(() => {
    if (!visible) return;
    if (existingHandover) {
      setResolvedHandover(existingHandover);
      return;
    }
    if (mode === 'review' && (exitRequest?.id || exitRequest?.user_id)) {
      let active = true;
      setLoadingHandover(true);
      const query = supabase
        .from('handover_documents')
        .select('*')
        .eq('project_id', projectId);

      const scoped = exitRequest?.id
        ? query.eq('exit_request_id', exitRequest.id)
        : query.eq('user_id', exitRequest!.user_id);

      scoped
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
        .then(({ data }) => {
          if (active) {
            setResolvedHandover(data || null);
            setLoadingHandover(false);
          }
        }, () => {
          if (active) setLoadingHandover(false);
        });
      return () => { active = false; };
    }
  }, [visible, mode, existingHandover, exitRequest?.id, exitRequest?.user_id, projectId]);

  const handleSelectReassignee = (taskId: string, newAssigneeId: string) => {
    setReassignments(prev => ({ ...prev, [taskId]: newAssigneeId }));
  };

  const handleSubmitAuthoring = async () => {
    if (!completedWork.trim() || !pendingWork.trim()) {
      Alert.alert('Required Fields', 'Please fill in both the Completed Work and Pending Work summaries.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await ContinuityService.submitHandover(projectId, {
        exit_request_id: exitRequest?.id,
        completed_work_summary: completedWork.trim(),
        pending_work_summary: pendingWork.trim(),
        known_bugs_issues: knownBugs.trim() || undefined,
        credentials_resources: credentials.trim() || undefined,
        recommended_next_steps: nextSteps.trim() || undefined,
        notion_page_url: notionUrl.trim() || undefined,
      });

      if (res.success) {
        Alert.alert('Handover Submitted', 'Your handover document was submitted to the project leader for review.');
        onClose();
        if (onHandoverProcessed) onHandoverProcessed();
      } else {
        Alert.alert('Error', res.error || 'Failed to submit handover.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveHandover = async () => {
    if (!exitRequest) {
      Alert.alert('Missing Data', 'Cannot process approval without an active exit request.');
      return;
    }

    setSubmitting(true);
    try {
      const taskReassignments = Object.entries(reassignments).map(([taskId, newAssigneeId]) => ({
        taskId,
        newAssigneeId,
      }));

      const res = await ContinuityService.approveHandover(projectId, {
        handoverId: resolvedHandover?.id,
        exitRequestId: exitRequest.id,
        targetUserId: exitRequest.user_id,
        reviewerNotes: reviewerNotes.trim() || 'Handover reviewed and approved.',
        taskReassignments,
      });

      if (res.success) {
        Alert.alert('Handover Approved', 'Member transition finalized and unfinished tasks reassigned.');
        onClose();
        if (onHandoverProcessed) onHandoverProcessed();
      } else {
        Alert.alert('Error', res.error || 'Failed to approve handover.');
      }
    } finally {
      setSubmitting(false);
    }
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
                <MaterialIcons name="assignment-turned-in" size={22} color={isDark ? '#bec2ff' : '#4648d4'} />
              </View>
              <View className="flex-1">
                <Text className="text-lg font-bold text-on-surface">
                  {mode === 'review' ? 'Review Member Handover' : 'Document Project Handover'}
                </Text>
                <Text className="text-xs text-on-surface-variant">
                  {mode === 'review' ? `Exiting: ${exitRequest?.user?.name || 'Teammate'}` : 'Ensure team continuity'}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} className="p-2 rounded-full bg-surface-variant/40">
              <MaterialIcons name="close" size={20} color={isDark ? '#fff' : '#000'} />
            </TouchableOpacity>
          </View>

          <ScrollView className="px-5 py-4" showsVerticalScrollIndicator={false}>
            {mode === 'author' ? (
              /* Member Authoring Form */
              <View>
                <View className="p-3.5 rounded-2xl bg-surface-variant/20 border border-outline/10 mb-4">
                  <Text className="text-xs text-on-surface-variant leading-5">
                    Please provide detailed documentation so your teammates can seamlessly pick up where you left off.
                  </Text>
                </View>

                {/* 1. Completed Work */}
                <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">
                  1. Completed Work & Modules *
                </Text>
                <TextInput
                  value={completedWork}
                  onChangeText={setCompletedWork}
                  multiline
                  numberOfLines={4}
                  placeholder="e.g., Finished authentication API, created database migration, built home feed..."
                  placeholderTextColor="#888"
                  className={`p-3.5 rounded-xl text-on-surface text-xs mb-4 border min-h-[80px] ${
                    isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
                  }`}
                  textAlignVertical="top"
                />

                {/* 2. Pending Work */}
                <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">
                  2. Pending & In-Progress Tasks *
                </Text>
                <TextInput
                  value={pendingWork}
                  onChangeText={setPendingWork}
                  multiline
                  numberOfLines={4}
                  placeholder="e.g., Profile picture upload is halfway done in profile.service.ts..."
                  placeholderTextColor="#888"
                  className={`p-3.5 rounded-xl text-on-surface text-xs mb-4 border min-h-[80px] ${
                    isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
                  }`}
                  textAlignVertical="top"
                />

                {/* 3. Known Bugs */}
                <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">
                  3. Known Bugs, Edge Cases & Warnings
                </Text>
                <TextInput
                  value={knownBugs}
                  onChangeText={setKnownBugs}
                  multiline
                  numberOfLines={3}
                  placeholder="e.g., Cache invalidation issue on logout; token expiration..."
                  placeholderTextColor="#888"
                  className={`p-3.5 rounded-xl text-on-surface text-xs mb-4 border min-h-[70px] ${
                    isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
                  }`}
                  textAlignVertical="top"
                />

                {/* 4. Credentials & Resources */}
                <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">
                  4. Credentials, File Locations & Access
                </Text>
                <TextInput
                  value={credentials}
                  onChangeText={setCredentials}
                  multiline
                  numberOfLines={2}
                  placeholder="e.g., Figma design file in drive link, third-party test keys..."
                  placeholderTextColor="#888"
                  className={`p-3.5 rounded-xl text-on-surface text-xs mb-4 border min-h-[60px] ${
                    isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
                  }`}
                  textAlignVertical="top"
                />

                {/* 5. Recommended Next Steps */}
                <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">
                  5. Recommended Immediate Next Steps
                </Text>
                <TextInput
                  value={nextSteps}
                  onChangeText={setNextSteps}
                  multiline
                  numberOfLines={2}
                  placeholder="e.g., Merge PR #12 first, run npm install, update Supabase schema..."
                  placeholderTextColor="#888"
                  className={`p-3.5 rounded-xl text-on-surface text-xs mb-4 border min-h-[60px] ${
                    isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
                  }`}
                  textAlignVertical="top"
                />

                {/* Notion Page Link */}
                <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">
                  Linked Notion Documentation Page (Optional)
                </Text>
                <TextInput
                  value={notionUrl}
                  onChangeText={setNotionUrl}
                  placeholder="https://notion.so/..."
                  placeholderTextColor="#888"
                  autoCapitalize="none"
                  className={`p-3 rounded-xl text-on-surface mb-6 border ${
                    isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
                  }`}
                />

                <TouchableOpacity
                  onPress={handleSubmitAuthoring}
                  disabled={submitting}
                  className="bg-primary py-3.5 rounded-2xl items-center flex-row justify-center mb-6 shadow-sm"
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <>
                      <MaterialIcons name="send" size={18} color={isDark ? '#1a1a1a' : '#fff'} />
                      <Text className={`font-bold text-sm ml-2 ${isDark ? 'text-[#1a1a1a]' : 'text-white'}`}>
                        Submit Handover to Leader
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            ) : (
              /* Project Leader Review Mode */
              <View>
                {/* Handover Details */}
                <View className="p-4 rounded-2xl bg-surface border border-outline/15 shadow-sm mb-4">
                  {loadingHandover ? (
                    <ActivityIndicator size="small" color="#4648d4" />
                  ) : (
                    <>
                      <Text className="text-xs font-bold text-primary uppercase mb-1">Completed Work</Text>
                      <Text className="text-xs text-on-surface mb-3 leading-5">
                        {resolvedHandover?.completed_work_summary || 'No handover document submitted yet.'}
                      </Text>

                      <Text className="text-xs font-bold text-[#FF9800] uppercase mb-1">Pending Work</Text>
                      <Text className="text-xs text-on-surface mb-3 leading-5">
                        {resolvedHandover?.pending_work_summary || 'N/A'}
                      </Text>

                      {resolvedHandover?.known_bugs_issues ? (
                        <>
                          <Text className="text-xs font-bold text-[#ba1a1a] uppercase mb-1">Known Bugs & Issues</Text>
                          <Text className="text-xs text-on-surface mb-3 leading-5">
                            {resolvedHandover.known_bugs_issues}
                          </Text>
                        </>
                      ) : null}

                      {resolvedHandover?.recommended_next_steps ? (
                        <>
                          <Text className="text-xs font-bold text-[#4CAF50] uppercase mb-1">Recommended Next Steps</Text>
                          <Text className="text-xs text-on-surface leading-5">
                            {resolvedHandover.recommended_next_steps}
                          </Text>
                        </>
                      ) : null}
                    </>
                  )}
                </View>

                {/* Task Reassignment Section */}
                <Text className="text-xs font-bold text-on-surface-variant uppercase mb-2">
                  Reassign Unfinished Tasks ({pendingTasks.length})
                </Text>
                {pendingTasks.length === 0 ? (
                  <View className="p-3 rounded-xl bg-surface-variant/30 mb-4">
                    <Text className="text-xs text-on-surface-variant">No unfinished tasks remaining.</Text>
                  </View>
                ) : (
                  <View className="gap-2.5 mb-5">
                    {pendingTasks.map((task) => (
                      <View
                        key={task.id}
                        className="p-3 rounded-xl bg-surface border border-outline/15 shadow-sm"
                      >
                        <Text className="text-xs font-bold text-on-surface mb-1.5">{task.title}</Text>
                        <Text className="text-[11px] text-on-surface-variant mb-2">
                          Select new assignee:
                        </Text>
                        <View className="flex-row flex-wrap gap-1.5">
                          {teamMembers
                            .filter(m => m.user_id !== exitRequest?.user_id)
                            .map((member) => {
                              const isSelected = reassignments[task.id] === member.user_id;
                              return (
                                <TouchableOpacity
                                  key={member.user_id}
                                  onPress={() => handleSelectReassignee(task.id, member.user_id)}
                                  className={`px-3 py-1.5 rounded-lg border ${
                                    isSelected
                                      ? 'bg-primary border-primary'
                                      : 'bg-surface-variant/40 border-outline/20'
                                  }`}
                                >
                                  <Text
                                    className={`text-[11px] font-semibold ${
                                      isSelected ? (isDark ? 'text-[#1a1a1a]' : 'text-white') : 'text-on-surface'
                                    }`}
                                  >
                                    {member.profiles?.name || member.role || 'Member'}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                        </View>
                      </View>
                    ))}
                  </View>
                )}

                {/* Reviewer Notes */}
                <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">
                  Reviewer Notes
                </Text>
                <TextInput
                  value={reviewerNotes}
                  onChangeText={setReviewerNotes}
                  placeholder="e.g., Reviewed code branch. Tasks successfully reassigned."
                  placeholderTextColor="#888"
                  className={`p-3 rounded-xl text-on-surface text-xs mb-6 border ${
                    isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
                  }`}
                />

                {/* Approve Button */}
                <TouchableOpacity
                  onPress={handleApproveHandover}
                  disabled={submitting}
                  className="bg-[#4CAF50] py-3.5 rounded-2xl items-center flex-row justify-center mb-6 shadow-sm"
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <>
                      <MaterialIcons name="check-circle" size={18} color="#fff" />
                      <Text className="text-white font-bold text-sm ml-2">
                        Approve Handover & Finalize Exit
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

