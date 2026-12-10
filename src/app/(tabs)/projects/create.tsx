import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Switch,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { supabase } from '../../../lib/supabase';

interface DraftRole {
  title: string;
  responsibilities: string;
  skills: string;
}

export default function CreateProjectScreen() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Web');
  const [difficulty, setDifficulty] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Intermediate');
  const [maxMembers, setMaxMembers] = useState(5);
  const [remoteOnly, setRemoteOnly] = useState(true);
  const [notionUrl, setNotionUrl] = useState('');
  const [zoomUrl, setZoomUrl] = useState('');

  // Project Commitment Settings
  const [skillsText, setSkillsText] = useState('');
  const [projectDuration, setProjectDuration] = useState('3 months');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [expectedCompletionDate, setExpectedCompletionDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 3);
    return d.toISOString().split('T')[0];
  });
  const [weeklyHours, setWeeklyHours] = useState('8');
  const [weeklyExpectation, setWeeklyExpectation] = useState('8 hours/week of active sprint deliverables and async updates');
  const [meetingSchedule, setMeetingSchedule] = useState('Weekly 45-min Zoom standup (Saturdays 6 PM)');
  const [taskDeadlinesPolicy, setTaskDeadlinesPolicy] = useState('Weekly sprint milestones; 24h advance notice for delays.');
  const [rolesSummary, setRolesSummary] = useState('Frontend, Backend, UI/UX & Testing with backup coverage.');
  const [roles, setRoles] = useState<DraftRole[]>([
    { title: 'Frontend Developer', responsibilities: 'UI screens, state & testing', skills: 'React Native, TypeScript' },
    { title: 'Backend Developer', responsibilities: 'APIs, database & security', skills: 'Node.js, Postgres' },
  ]);
  const [newRoleTitle, setNewRoleTitle] = useState('');
  const [newRoleResp, setNewRoleResp] = useState('');
  const [newRoleSkills, setNewRoleSkills] = useState('');

  // Refundable Deposit Settings (₹0 free or custom INR amount)
  const [depositMode, setDepositMode] = useState<'free' | 'deposit'>('free');
  const [depositAmountInput, setDepositAmountInput] = useState('500');
  const [loading, setLoading] = useState(false);

  const parsedDepositAmount = depositMode === 'free' ? 0 : Math.max(0, Math.round(Number(depositAmountInput) || 0));

  const addDraftRole = () => {
    if (!newRoleTitle.trim()) return;
    setRoles((prev) => [
      ...prev,
      {
        title: newRoleTitle.trim(),
        responsibilities: newRoleResp.trim() || 'Feature implementation and documentation',
        skills: newRoleSkills.trim(),
      },
    ]);
    setNewRoleTitle('');
    setNewRoleResp('');
    setNewRoleSkills('');
  };

  const removeDraftRole = (index: number) => {
    setRoles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleCreate = async (status: 'Recruiting' | 'Draft' = 'Recruiting') => {
    if (!title.trim() || !description.trim()) {
      Alert.alert('Missing Fields', 'Please enter a project title and description.');
      return;
    }

    if (depositMode === 'deposit' && parsedDepositAmount < 50) {
      Alert.alert(
        'Invalid Deposit Amount',
        'Please either choose ₹0 (Free project) or enter a valid refundable deposit amount of at least ₹50.'
      );
      return;
    }

    if (depositMode === 'deposit') {
      const startMs = new Date(startDate).getTime();
      const endMs = new Date(expectedCompletionDate).getTime();
      if (!isNaN(startMs) && !isNaN(endMs)) {
        if (endMs <= startMs) {
          Alert.alert('Invalid Dates', 'Expected completion date must be after the project start date.');
          return;
        }
        const days = (endMs - startMs) / (1000 * 60 * 60 * 24);
        if (days > 170) {
          Alert.alert(
            'Razorpay Refund Window Advisory',
            'Razorpay standard refunds require completion verification within 180 days (6 months) of payment capture. Please select an expected completion date within 170 days.'
          );
          return;
        }
      }
    }

    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const requiredSkillsArr = skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const { data, error } = await supabase
        .from('projects')
        .insert({
          title: title.trim(),
          description: description.trim(),
          category,
          difficulty,
          max_members: maxMembers,
          remote_only: remoteOnly,
          creator_id: user.id,
          status,
          visibility: 'Public',
          commitment_deposit_amount: parsedDepositAmount,
          deposit_required: parsedDepositAmount > 0,
          completion_status: 'Not Started',
          project_duration: projectDuration.trim() || '3 months',
          start_date: startDate || null,
          expected_completion_date: expectedCompletionDate || null,
          roles_responsibilities_summary: rolesSummary.trim(),
          weekly_contribution_expectation: weeklyExpectation.trim(),
          meeting_schedule: meetingSchedule.trim(),
          task_deadlines_policy: taskDeadlinesPolicy.trim(),
          required_skills: requiredSkillsArr,
          ...(notionUrl.trim() ? { notion_url: notionUrl.trim() } : {}),
          ...(zoomUrl.trim() ? { zoom_meeting_url: zoomUrl.trim() } : {}),
        })
        .select()
        .single();

      if (error) throw error;

      // Add creator as Active Project Leader (creators never pay a deposit to lead their own project)
      await supabase.from('project_members').insert({
        project_id: data.id,
        user_id: user.id,
        role: 'Admin',
        membership_status: 'Active',
        commitment_agreed: true,
        agreed_at: new Date().toISOString(),
        deposit_status: 'Not Required',
      });

      // Seed structured roles needed for joining & replacement visibility
      if (roles.length > 0) {
        await supabase.from('project_roles').insert(
          roles.map((r) => ({
            project_id: data.id,
            title: r.title,
            role_type: 'Custom',
            description: r.responsibilities,
            required_skills: r.skills
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
            is_filled: false,
          }))
        );
      }

      // Create initial versioned commitment agreement reflecting leader's settings
      const parsedHours = Math.max(1, parseInt(weeklyHours, 10) || 8);
      const financialPolicy =
        parsedDepositAmount > 0
          ? `Refundable Commitment Security Deposit: ₹${parsedDepositAmount}. 100% refunded to original payment method after verified completion (₹0 fees deducted).`
          : 'Free project (₹0 commitment deposit required).';

      const { data: ag } = await supabase
        .from('project_agreements')
        .insert({
          project_id: data.id,
          current_version: 1,
          agreement_version: 1,
          status: 'Active',
          expected_duration: projectDuration.trim() || '3 months',
          weekly_hours_commitment: parsedHours,
          meeting_frequency: meetingSchedule.trim() || 'Weekly',
          task_deadline_policy: taskDeadlinesPolicy.trim(),
          financial_policy: financialPolicy,
        })
        .select()
        .single();

      if (ag) {
        await supabase.from('agreement_versions').insert({
          agreement_id: ag.id,
          project_id: data.id,
          version: 1,
          terms_snapshot: ag,
          change_summary: 'Created alongside project commitment settings.',
          created_by: user.id,
        });
      }

      Alert.alert(
        status === 'Draft' ? 'Draft Saved' : 'Project Published!',
        parsedDepositAmount > 0
          ? `Project created with a ₹${parsedDepositAmount} 100% refundable commitment deposit requirement.`
          : 'Free project created successfully!'
      );
      router.back();
    } catch (error: any) {
      console.error(error);
      Alert.alert('Error', error.message || 'Failed to create project');
    } finally {
      setLoading(false);
    }
  };

  const categories = ['Web', 'Mobile', 'AI', 'Game Dev', 'IoT', 'Startup'];
  const difficulties = ['Beginner', 'Intermediate', 'Advanced'] as const;
  const durations = ['1 month', '2 months', '3 months', '5 months'];
  const depositPresets = ['250', '500', '1000', '2000'];

  const inputStyle = `bg-surface-variant/50 text-on-surface px-4 py-3 rounded-xl border ${
    isDark ? 'border-[#333333]' : 'border-[#e0e0e0]'
  }`;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View className="flex-1 bg-surface" style={{ paddingTop: insets.top }}>
        {/* Header */}
        <View className="flex-row items-center justify-between px-5 py-4 border-b border-surface-variant">
          <View className="flex-row items-center">
            <TouchableOpacity onPress={() => router.back()} className="p-2 -ml-2 rounded-full">
              <MaterialIcons name="close" size={24} color={isDark ? '#fff' : '#000'} />
            </TouchableOpacity>
            <Text className="text-[18px] font-bold text-on-surface ml-2">Create Project</Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
          {/* Basic Details */}
          <View className="mb-6 rounded-2xl overflow-hidden bg-surface-variant/10 border border-outline/15">
            <BlurView intensity={isDark ? 20 : 50} tint={isDark ? 'dark' : 'light'} className="p-5">
              <Text className="text-base font-bold text-on-surface mb-4">1. Project Basics</Text>

              <Text className="text-on-surface font-semibold mb-1.5">Project Name *</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="E.g., Campus EV Carpool App"
                placeholderTextColor={isDark ? '#908fa0' : '#888'}
                className={`${inputStyle} mb-4`}
              />

              <Text className="text-on-surface font-semibold mb-1.5">Description *</Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="What are you building, goals, and deliverables?"
                placeholderTextColor={isDark ? '#908fa0' : '#888'}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                className={`${inputStyle} mb-4 min-h-[96px]`}
              />

              <Text className="text-on-surface font-semibold mb-1.5">Required Skills (comma-separated)</Text>
              <TextInput
                value={skillsText}
                onChangeText={setSkillsText}
                placeholder="React Native, TypeScript, Node.js, UI Design"
                placeholderTextColor={isDark ? '#908fa0' : '#888'}
                className={`${inputStyle} mb-4`}
              />

              <Text className="text-on-surface font-semibold mb-1.5">Category</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
                {categories.map((c) => (
                  <TouchableOpacity
                    key={c}
                    onPress={() => setCategory(c)}
                    className={`px-4 py-2 rounded-full mr-2 border ${
                      category === c ? 'bg-primary border-primary' : `bg-surface ${isDark ? 'border-[#333]' : 'border-[#e0e0e0]'}`
                    }`}
                  >
                    <Text className={`font-medium ${category === c ? 'text-white' : 'text-on-surface-variant'}`}>{c}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text className="text-on-surface font-semibold mb-1.5">Difficulty</Text>
              <View className={`flex-row bg-surface-variant/50 p-1 rounded-lg border mb-4 ${isDark ? 'border-[#333]' : 'border-[#e0e0e0]'}`}>
                {difficulties.map((d) => (
                  <TouchableOpacity
                    key={d}
                    onPress={() => setDifficulty(d)}
                    className={`flex-1 py-2 items-center rounded-md ${difficulty === d ? 'bg-primary' : 'bg-transparent'}`}
                  >
                    <Text className={`font-medium ${difficulty === d ? 'text-white' : 'text-on-surface'}`}>{d}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View className={`flex-row items-center justify-between mb-4 bg-surface-variant/30 p-3.5 rounded-xl border ${isDark ? 'border-[#333]' : 'border-[#e0e0e0]'}`}>
                <Text className="text-on-surface font-semibold">Required Team Members</Text>
                <View className="flex-row items-center">
                  <TouchableOpacity
                    onPress={() => setMaxMembers((m) => Math.max(2, m - 1))}
                    className="w-8 h-8 rounded-full bg-surface items-center justify-center border border-outline/20"
                  >
                    <MaterialIcons name="remove" size={16} color={isDark ? '#fff' : '#000'} />
                  </TouchableOpacity>
                  <Text className="text-on-surface font-bold text-lg mx-4">{maxMembers}</Text>
                  <TouchableOpacity
                    onPress={() => setMaxMembers((m) => Math.min(20, m + 1))}
                    className="w-8 h-8 rounded-full bg-surface items-center justify-center border border-outline/20"
                  >
                    <MaterialIcons name="add" size={16} color={isDark ? '#fff' : '#000'} />
                  </TouchableOpacity>
                </View>
              </View>

              <View className={`flex-row items-center justify-between bg-surface-variant/30 p-3.5 rounded-xl border ${isDark ? 'border-[#333]' : 'border-[#e0e0e0]'}`}>
                <View>
                  <Text className="text-on-surface font-semibold">Remote Only</Text>
                  <Text className="text-on-surface-variant text-xs">Online collaboration mode</Text>
                </View>
                <Switch
                  value={remoteOnly}
                  onValueChange={setRemoteOnly}
                  trackColor={{ false: '#464554', true: '#4648d4' }}
                  thumbColor="#fff"
                />
              </View>
            </BlurView>
          </View>

          {/* Project Commitment Settings */}
          <View className="mb-6 rounded-2xl overflow-hidden bg-surface-variant/10 border border-primary/25 p-5">
            <View className="flex-row items-center mb-1">
              <MaterialIcons name="verified-user" size={20} color={isDark ? '#bec2ff' : '#4648d4'} />
              <Text className="text-base font-bold text-on-surface ml-2">2. Project Commitment Settings</Text>
            </View>
            <Text className="text-xs text-on-surface-variant mb-4">
              Set clear timelines, expectations, and refundable deposit terms before teammates join.
            </Text>

            <Text className="text-on-surface font-semibold mb-1.5">Project Duration</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3">
              {durations.map((dur) => (
                <TouchableOpacity
                  key={dur}
                  onPress={() => setProjectDuration(dur)}
                  className={`px-3.5 py-1.5 rounded-full mr-2 border ${
                    projectDuration === dur ? 'bg-primary border-primary' : 'bg-surface border-outline/20'
                  }`}
                >
                  <Text className={`text-xs font-bold ${projectDuration === dur ? 'text-white' : 'text-on-surface-variant'}`}>
                    {dur}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View className="flex-row gap-3 mb-4">
              <View className="flex-1">
                <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Start Date</Text>
                <TextInput
                  value={startDate}
                  onChangeText={setStartDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#888"
                  className={inputStyle}
                />
              </View>
              <View className="flex-1">
                <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Expected Completion</Text>
                <TextInput
                  value={expectedCompletionDate}
                  onChangeText={setExpectedCompletionDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#888"
                  className={inputStyle}
                />
              </View>
            </View>

            <View className="flex-row gap-3 mb-4">
              <View className="w-28">
                <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Hrs / Week</Text>
                <TextInput
                  value={weeklyHours}
                  onChangeText={setWeeklyHours}
                  keyboardType="numeric"
                  className={inputStyle}
                />
              </View>
              <View className="flex-1">
                <Text className="text-xs font-bold text-on-surface-variant uppercase mb-1">Weekly Contribution</Text>
                <TextInput
                  value={weeklyExpectation}
                  onChangeText={setWeeklyExpectation}
                  placeholder="Expected weekly output"
                  placeholderTextColor="#888"
                  className={inputStyle}
                />
              </View>
            </View>

            <Text className="text-on-surface font-semibold mb-1.5">Meeting Schedule</Text>
            <TextInput
              value={meetingSchedule}
              onChangeText={setMeetingSchedule}
              placeholder="e.g. Weekly Zoom standup on Saturdays"
              placeholderTextColor="#888"
              className={`${inputStyle} mb-4`}
            />

            <Text className="text-on-surface font-semibold mb-1.5">Task Deadlines Policy</Text>
            <TextInput
              value={taskDeadlinesPolicy}
              onChangeText={setTaskDeadlinesPolicy}
              placeholder="Policy for sprint milestones & extensions"
              placeholderTextColor="#888"
              className={`${inputStyle} mb-4`}
            />

            <Text className="text-on-surface font-semibold mb-1.5">Roles & Responsibilities Overview</Text>
            <TextInput
              value={rolesSummary}
              onChangeText={setRolesSummary}
              placeholder="Summarize role division"
              placeholderTextColor="#888"
              className={`${inputStyle} mb-3`}
            />

            {/* Role Slots Builder */}
            <View className="p-3 rounded-xl bg-surface/80 border border-outline/15 mb-5">
              <Text className="text-xs font-bold text-on-surface-variant uppercase mb-2">Open Team Roles ({roles.length})</Text>
              {roles.map((r, idx) => (
                <View key={`${r.title}-${idx}`} className="flex-row items-center justify-between py-2 border-b border-outline/10">
                  <View className="flex-1 pr-2">
                    <Text className="text-xs font-bold text-on-surface">{r.title}</Text>
                    <Text className="text-[11px] text-on-surface-variant">{r.responsibilities}</Text>
                  </View>
                  <TouchableOpacity onPress={() => removeDraftRole(idx)}>
                    <MaterialIcons name="delete-outline" size={18} color="#ba1a1a" />
                  </TouchableOpacity>
                </View>
              ))}
              <View className="mt-2.5 gap-2">
                <TextInput
                  value={newRoleTitle}
                  onChangeText={setNewRoleTitle}
                  placeholder="Add Role (e.g., ML Engineer)"
                  placeholderTextColor="#888"
                  className={`${inputStyle} py-2 text-xs`}
                />
                <View className="flex-row gap-2">
                  <TextInput
                    value={newRoleResp}
                    onChangeText={setNewRoleResp}
                    placeholder="Responsibilities"
                    placeholderTextColor="#888"
                    className={`${inputStyle} flex-1 py-2 text-xs`}
                  />
                  <TouchableOpacity onPress={addDraftRole} className="bg-primary px-4 rounded-xl items-center justify-center">
                    <Text className="text-white text-xs font-bold">Add Role</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* Commitment Deposit Configuration */}
            <Text className="text-on-surface font-bold text-sm mb-2">Refundable Commitment Deposit (Per Member)</Text>
            <View className={`flex-row p-1 rounded-xl border mb-3 ${isDark ? 'bg-[#1c1c22] border-[#333]' : 'bg-surface-variant border-[#e0e0e0]'}`}>
              <TouchableOpacity
                onPress={() => setDepositMode('free')}
                className={`flex-1 py-2.5 rounded-lg items-center ${depositMode === 'free' ? 'bg-primary' : ''}`}
              >
                <Text className={`text-xs font-bold ${depositMode === 'free' ? 'text-white' : 'text-on-surface'}`}>
                  ₹0 — Free Project
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setDepositMode('deposit')}
                className={`flex-1 py-2.5 rounded-lg items-center ${depositMode === 'deposit' ? 'bg-primary' : ''}`}
              >
                <Text className={`text-xs font-bold ${depositMode === 'deposit' ? 'text-white' : 'text-on-surface'}`}>
                  Refundable Deposit (₹)
                </Text>
              </TouchableOpacity>
            </View>

            {depositMode === 'deposit' && (
              <View className="mb-3">
                <View className="flex-row gap-2 mb-2.5">
                  {depositPresets.map((preset) => (
                    <TouchableOpacity
                      key={preset}
                      onPress={() => setDepositAmountInput(preset)}
                      className={`flex-1 py-2 rounded-xl border items-center ${
                        depositAmountInput === preset ? 'bg-primary/15 border-primary' : 'bg-surface border-outline/20'
                      }`}
                    >
                      <Text className={`text-xs font-bold ${depositAmountInput === preset ? 'text-primary' : 'text-on-surface'}`}>
                        ₹{preset}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput
                  value={depositAmountInput}
                  onChangeText={setDepositAmountInput}
                  keyboardType="numeric"
                  placeholder="Custom refundable deposit amount in ₹"
                  placeholderTextColor="#888"
                  className={inputStyle}
                />
              </View>
            )}

            {/* Required Legal & Refund Protection Warning */}
            <View
              style={{
                backgroundColor: isDark ? 'rgba(245, 158, 11, 0.14)' : '#fffbeb',
                borderColor: 'rgba(245, 158, 11, 0.4)',
                borderWidth: 1,
              }}
              className="p-3.5 rounded-xl flex-row items-start gap-2.5"
            >
              <MaterialIcons name="shield" size={20} color="#d97706" />
              <View className="flex-1">
                <Text className="text-xs font-bold text-[#d97706] mb-1">100% Refundable Security Deposit Rule</Text>
                <Text className="text-[11px] leading-4 text-on-surface-variant">
                  Every participating member must receive their full commitment deposit back after successful project completion and verification. Project leaders cannot use, withdraw, transfer, confiscate, or spend members&apos; deposits.
                </Text>
              </View>
            </View>
          </View>

          {/* Optional Integrations */}
          <View className="rounded-2xl bg-surface-variant/10 border border-outline/15 p-5">
            <Text className="text-base font-bold text-on-surface mb-3">3. Integrations (Optional)</Text>

            <Text className="text-on-surface font-semibold mb-1.5">Notion Workspace URL</Text>
            <TextInput
              value={notionUrl}
              onChangeText={setNotionUrl}
              placeholder="https://www.notion.so/..."
              placeholderTextColor="#888"
              autoCapitalize="none"
              className={`${inputStyle} mb-4`}
            />

            <Text className="text-on-surface font-semibold mb-1.5">Default Zoom Meeting Link</Text>
            <TextInput
              value={zoomUrl}
              onChangeText={setZoomUrl}
              placeholder="https://zoom.us/j/..."
              placeholderTextColor="#888"
              autoCapitalize="none"
              className={inputStyle}
            />
          </View>
        </ScrollView>

        {/* Bottom Actions */}
        <View
          className="px-5 py-4 border-t border-surface-variant flex-row bg-surface"
          style={{ paddingBottom: Platform.OS === 'android' ? 80 : 20 }}
        >
          <TouchableOpacity
            onPress={() => handleCreate('Draft')}
            disabled={loading}
            className="flex-1 py-3.5 rounded-full border border-primary mr-2 items-center justify-center"
          >
            <Text className="text-primary font-bold">Save Draft</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => handleCreate('Recruiting')}
            disabled={loading}
            className="flex-1 py-3.5 rounded-full bg-primary ml-2 items-center justify-center flex-row"
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <Text className="text-white font-bold">Publish Project</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
