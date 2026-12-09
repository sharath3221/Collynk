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
import { MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { supabase } from '../../lib/supabase';
import { ProjectTask, TaskPriority, TaskStatus } from '../../types/project';

interface TaskDetailModalProps {
  visible: boolean;
  onClose: () => void;
  task: ProjectTask | null;
  projectId: string;
  teamMembers?: any[];
  onTaskUpdated?: () => void;
  onTaskDeleted?: () => void;
}

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({
  visible,
  onClose,
  task,
  projectId,
  teamMembers = [],
  onTaskUpdated,
  onTaskDeleted,
}) => {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('To Do');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [assigneeId, setAssigneeId] = useState<string | undefined>(undefined);
  const [backupMemberId, setBackupMemberId] = useState<string | undefined>(undefined);
  const [estimatedHours, setEstimatedHours] = useState('2');
  const [actualHours, setActualHours] = useState('');
  const [deadline, setDeadline] = useState('');
  const [githubPrUrl, setGithubPrUrl] = useState('');
  const [notionUrl, setNotionUrl] = useState('');
  const [completionEvidence, setCompletionEvidence] = useState('');
  const [blockedReason, setBlockedReason] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (task) {
      setTitle(task.title || '');
      setDescription(task.description || '');
      setStatus(task.status || 'To Do');
      setPriority(task.priority || 'Medium');
      setAssigneeId(task.assignee_id);
      setBackupMemberId(task.backup_member_id);
      setEstimatedHours(String(task.estimated_effort_hours || 2));
      setActualHours(task.actual_effort_hours ? String(task.actual_effort_hours) : '');
      setDeadline(task.deadline ? task.deadline.split('T')[0] : '');
      setGithubPrUrl(task.github_pr_url || '');
      setNotionUrl(task.notion_page_url || '');
      setCompletionEvidence(task.completion_evidence || '');
      setBlockedReason(task.blocked_reason || '');
    }
  }, [task, visible]);

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert('Required', 'Task title cannot be empty.');
      return;
    }

    if (!task) return;

    setSaving(true);
    try {
      const updates = {
        title: title.trim(),
        description: description.trim() || null,
        status,
        priority,
        assignee_id: assigneeId || null,
        backup_member_id: backupMemberId || null,
        estimated_effort_hours: parseFloat(estimatedHours) || 2,
        actual_effort_hours: actualHours ? parseFloat(actualHours) : null,
        deadline: deadline.trim() ? new Date(deadline.trim()).toISOString() : null,
        github_pr_url: githubPrUrl.trim() || null,
        notion_page_url: notionUrl.trim() || null,
        completion_evidence: completionEvidence.trim() || null,
        blocked_reason: status === 'Blocked' ? blockedReason.trim() : null,
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from('project_tasks')
        .update(updates)
        .eq('id', task.id);

      if (error) throw error;

      Alert.alert('Success', 'Task accountability details saved.');
      onClose();
      if (onTaskUpdated) onTaskUpdated();
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to update task.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!task) return;
    Alert.alert('Delete Task', 'Are you sure you want to delete this task?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('project_tasks').delete().eq('id', task.id);
          onClose();
          if (onTaskDeleted) onTaskDeleted();
        },
      },
    ]);
  };

  const statuses: TaskStatus[] = ['To Do', 'In Progress', 'Review', 'Completed', 'Blocked'];
  const priorities: TaskPriority[] = ['Low', 'Medium', 'High', 'Urgent'];

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/60">
        <View
          className="rounded-t-3xl max-h-[92%] pb-6"
          style={{ backgroundColor: isDark ? '#19191d' : '#ffffff' }}
        >
          {/* Header */}
          <View className="px-5 pt-5 pb-3 flex-row items-center justify-between border-b border-outline/10">
            <View className="flex-row items-center flex-1 mr-2">
              <View className="w-9 h-9 rounded-xl bg-primary/15 items-center justify-center mr-3">
                <MaterialIcons name="fact-check" size={22} color={isDark ? '#bec2ff' : '#4648d4'} />
              </View>
              <View className="flex-1">
                <Text className="text-lg font-bold text-on-surface" numberOfLines={1}>Task Accountability</Text>
                <Text className="text-xs text-on-surface-variant">Continuous ownership & backup coverage</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} className="p-2 rounded-full bg-surface-variant/40">
              <MaterialIcons name="close" size={20} color={isDark ? '#fff' : '#000'} />
            </TouchableOpacity>
          </View>

          <ScrollView className="px-5 py-4" showsVerticalScrollIndicator={false}>
            {/* Title */}
            <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Task Title *</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              className={`p-3 rounded-xl text-on-surface font-semibold mb-3 border ${
                isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
              }`}
            />

            {/* Description */}
            <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Description</Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={3}
              placeholder="What needs to be delivered..."
              placeholderTextColor="#888"
              className={`p-3 rounded-xl text-on-surface text-xs mb-3 border min-h-[60px] ${
                isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
              }`}
              textAlignVertical="top"
            />

            {/* Status Selector */}
            <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1.5">Status</Text>
            <View className="flex-row flex-wrap gap-1.5 mb-3">
              {statuses.map((s) => {
                const isSelected = status === s;
                return (
                  <TouchableOpacity
                    key={s}
                    onPress={() => setStatus(s)}
                    className={`px-3 py-1.5 rounded-lg border ${
                      isSelected
                        ? s === 'Blocked'
                          ? 'bg-[#ba1a1a] border-[#ba1a1a]'
                          : 'bg-primary border-primary'
                        : 'bg-surface-variant/40 border-outline/20'
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-bold ${
                        isSelected ? (isDark ? 'text-[#1a1a1a]' : 'text-white') : 'text-on-surface'
                      }`}
                    >
                      {s}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* If Blocked -> Show Blocked Reason */}
            {status === 'Blocked' && (
              <View className="p-3 rounded-xl bg-[#ba1a1a]/10 border border-[#ba1a1a]/30 mb-3">
                <Text className="text-xs font-bold text-[#ba1a1a] mb-1">Blocked Reason *</Text>
                <TextInput
                  value={blockedReason}
                  onChangeText={setBlockedReason}
                  placeholder="Why is this blocked? (e.g., waiting for API key, dependent PR...)"
                  placeholderTextColor="#888"
                  className={`p-2.5 rounded-lg text-on-surface text-xs border ${
                    isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#fff] border-[#e0e0e0]'
                  }`}
                />
              </View>
            )}

            {/* Priority Selector */}
            <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1.5">Priority</Text>
            <View className="flex-row flex-wrap gap-1.5 mb-3">
              {priorities.map((p) => {
                const isSelected = priority === p;
                return (
                  <TouchableOpacity
                    key={p}
                    onPress={() => setPriority(p)}
                    className={`px-3 py-1.5 rounded-lg border ${
                      isSelected ? 'bg-primary border-primary' : 'bg-surface-variant/40 border-outline/20'
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-bold ${
                        isSelected ? (isDark ? 'text-[#1a1a1a]' : 'text-white') : 'text-on-surface'
                      }`}
                    >
                      {p}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Primary Assignee */}
            <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1.5">
              Primary Assignee
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row gap-1.5 mb-3">
              <TouchableOpacity
                onPress={() => setAssigneeId(undefined)}
                className={`px-3 py-1.5 rounded-lg border ${
                  !assigneeId ? 'bg-primary border-primary' : 'bg-surface-variant/40 border-outline/20'
                }`}
              >
                <Text className={`text-[11px] font-semibold ${!assigneeId ? (isDark ? 'text-[#1a1a1a]' : 'text-white') : 'text-on-surface'}`}>
                  Unassigned
                </Text>
              </TouchableOpacity>
              {teamMembers.map((m) => {
                const isSelected = assigneeId === m.user_id;
                return (
                  <TouchableOpacity
                    key={m.user_id}
                    onPress={() => setAssigneeId(m.user_id)}
                    className={`px-3 py-1.5 rounded-lg border ${
                      isSelected ? 'bg-primary border-primary' : 'bg-surface-variant/40 border-outline/20'
                    }`}
                  >
                    <Text className={`text-[11px] font-semibold ${isSelected ? (isDark ? 'text-[#1a1a1a]' : 'text-white') : 'text-on-surface'}`}>
                      {m.profiles?.name || m.role}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Backup Member (Critical for Continuity) */}
            <View className="flex-row items-center justify-between mb-1">
              <View className="flex-row items-center">
                <MaterialIcons name="security" size={14} color="#FF9800" />
                <Text className="text-xs font-bold text-[#FF9800] ml-1 uppercase">
                  Backup Member (Continuity Cover)
                </Text>
              </View>
              {!backupMemberId && (
                <Text className="text-[10px] text-[#ba1a1a] font-bold">Needs Backup!</Text>
              )}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row gap-1.5 mb-4">
              <TouchableOpacity
                onPress={() => setBackupMemberId(undefined)}
                className={`px-3 py-1.5 rounded-lg border ${
                  !backupMemberId ? 'bg-surface-variant border-outline/40' : 'bg-surface-variant/40 border-outline/20'
                }`}
              >
                <Text className="text-[11px] font-semibold text-on-surface">None (SPOF)</Text>
              </TouchableOpacity>
              {teamMembers
                .filter(m => m.user_id !== assigneeId)
                .map((m) => {
                  const isSelected = backupMemberId === m.user_id;
                  return (
                    <TouchableOpacity
                      key={m.user_id}
                      onPress={() => setBackupMemberId(m.user_id)}
                      className={`px-3 py-1.5 rounded-lg border ${
                        isSelected ? 'bg-[#FF9800] border-[#FF9800]' : 'bg-surface-variant/40 border-outline/20'
                      }`}
                    >
                      <Text className={`text-[11px] font-semibold ${isSelected ? 'text-white font-bold' : 'text-on-surface'}`}>
                        {m.profiles?.name || m.role}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
            </ScrollView>

            {/* Effort & Deadline Row */}
            <View className="flex-row justify-between mb-3">
              <View className="flex-1 mr-2">
                <Text className="text-[11px] font-bold text-on-surface-variant uppercase mb-1">Est. Effort (Hours)</Text>
                <TextInput
                  value={estimatedHours}
                  onChangeText={setEstimatedHours}
                  keyboardType="numeric"
                  className={`p-2.5 rounded-xl text-on-surface text-xs border ${
                    isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
                  }`}
                />
              </View>
              <View className="flex-1 ml-2">
                <Text className="text-[11px] font-bold text-on-surface-variant uppercase mb-1">Deadline (YYYY-MM-DD)</Text>
                <TextInput
                  value={deadline}
                  onChangeText={setDeadline}
                  placeholder="2026-11-20"
                  placeholderTextColor="#888"
                  className={`p-2.5 rounded-xl text-on-surface text-xs border ${
                    isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
                  }`}
                />
              </View>
            </View>

            {/* GitHub & Notion Links */}
            <Text className="text-[11px] font-bold text-on-surface-variant uppercase mb-1">GitHub PR / Issue URL</Text>
            <TextInput
              value={githubPrUrl}
              onChangeText={setGithubPrUrl}
              placeholder="https://github.com/org/repo/pull/12"
              placeholderTextColor="#888"
              autoCapitalize="none"
              className={`p-2.5 rounded-xl text-on-surface text-xs mb-3 border ${
                isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
              }`}
            />

            <Text className="text-[11px] font-bold text-on-surface-variant uppercase mb-1">Notion Document URL</Text>
            <TextInput
              value={notionUrl}
              onChangeText={setNotionUrl}
              placeholder="https://notion.so/..."
              placeholderTextColor="#888"
              autoCapitalize="none"
              className={`p-2.5 rounded-xl text-on-surface text-xs mb-3 border ${
                isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
              }`}
            />

            {/* Completion Evidence (if completed) */}
            <Text className="text-[11px] font-bold text-on-surface-variant uppercase mb-1">Completion Evidence</Text>
            <TextInput
              value={completionEvidence}
              onChangeText={setCompletionEvidence}
              placeholder="Commit SHA, demo link, or verification note..."
              placeholderTextColor="#888"
              className={`p-2.5 rounded-xl text-on-surface text-xs mb-5 border ${
                isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
              }`}
            />

            {/* Action Buttons */}
            <View className="flex-row items-center justify-between mb-6">
              <TouchableOpacity
                onPress={handleDelete}
                className="p-3 rounded-xl bg-[#ba1a1a]/15 flex-row items-center"
              >
                <MaterialIcons name="delete-outline" size={18} color="#ba1a1a" />
                <Text className="text-[#ba1a1a] font-bold text-xs ml-1">Delete</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleSave}
                disabled={saving}
                className="bg-primary px-6 py-3 rounded-xl flex-row items-center shadow-sm"
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <MaterialIcons name="save" size={18} color={isDark ? '#1a1a1a' : '#fff'} />
                    <Text className={`font-bold text-xs ml-1.5 ${isDark ? 'text-[#1a1a1a]' : 'text-white'}`}>
                      Save Accountability Details
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

