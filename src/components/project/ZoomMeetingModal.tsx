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
  KeyboardAvoidingView,
} from 'react-native';
import { MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { ProjectService } from '../../services/project.service';
import { ProjectMeeting } from '../../types/project';

interface ZoomMeetingModalProps {
  visible: boolean;
  onClose: () => void;
  projectId: string;
  projectTitle: string;
  onMeetingScheduled?: () => void;
}

export const ZoomMeetingModal: React.FC<ZoomMeetingModalProps> = ({
  visible,
  onClose,
  projectId,
  projectTitle,
  onMeetingScheduled,
}) => {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [activeTab, setActiveTab] = useState<'meetings' | 'schedule'>('meetings');
  const [meetings, setMeetings] = useState<ProjectMeeting[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form states
  const [title, setTitle] = useState('');
  const [dateText, setDateText] = useState('');
  const [timeText, setTimeText] = useState('');
  const [zoomUrl, setZoomUrl] = useState('');
  const [passcode, setPasscode] = useState('');

  useEffect(() => {
    if (visible) {
      loadMeetings();
      // Pre-fill some defaults for scheduling
      setTitle(`${projectTitle} — Sprint Sync`);
      const now = new Date();
      now.setMinutes(now.getMinutes() + 30);
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');
      setDateText(`${year}-${month}-${day}`);
      const hours = String(now.getHours()).padStart(2, '0');
      const mins = String(now.getMinutes()).padStart(2, '0');
      setTimeText(`${hours}:${mins}`);
    }
  }, [visible, projectId]);

  const loadMeetings = async () => {
    setLoading(true);
    try {
      const data = await ProjectService.getMeetings(projectId);
      setMeetings(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleStartInstantMeeting = async () => {
    // Open Zoom app or instant meeting room
    await ProjectService.openZoom('https://zoom.us/start/videomeeting');
  };

  const handleScheduleMeeting = async () => {
    if (!title.trim()) {
      Alert.alert('Missing Field', 'Please enter a meeting title.');
      return;
    }
    if (!zoomUrl.trim()) {
      Alert.alert('Missing Field', 'Please enter a Zoom meeting URL.');
      return;
    }

    setSubmitting(true);
    try {
      // Parse date and time
      let scheduledAt = new Date().toISOString();
      if (dateText.trim() && timeText.trim()) {
        const parsed = new Date(`${dateText.trim()}T${timeText.trim()}:00`);
        if (!isNaN(parsed.getTime())) {
          scheduledAt = parsed.toISOString();
        }
      }

      await ProjectService.createMeeting(projectId, {
        title: title.trim(),
        scheduled_at: scheduledAt,
        meeting_url: zoomUrl.trim(),
        passcode: passcode.trim() || undefined,
      });

      Alert.alert('Success', 'Zoom meeting scheduled and shared with your team!');
      setActiveTab('meetings');
      await loadMeetings();
      if (onMeetingScheduled) onMeetingScheduled();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to schedule Zoom meeting.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteMeeting = async (meetingId: string) => {
    Alert.alert('Delete Meeting', 'Are you sure you want to delete this scheduled meeting?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const success = await ProjectService.deleteMeeting(meetingId);
          if (success) {
            loadMeetings();
            if (onMeetingScheduled) onMeetingScheduled();
          } else {
            Alert.alert('Error', 'Could not delete meeting.');
          }
        },
      },
    ]);
  };

  const handleShareMeeting = (meeting: ProjectMeeting) => {
    const formatted = new Date(meeting.scheduled_at).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const message = `🎥 Zoom Meeting: ${meeting.title}\n📅 ${formatted}\n🔗 Join: ${meeting.meeting_url}${
      meeting.passcode ? `\n🔑 Passcode: ${meeting.passcode}` : ''
    }`;
    ProjectService.shareText(`Zoom Meeting: ${meeting.title}`, message);
  };

  const fillQuickPreset = (preset: 'now' | 'today' | 'tomorrow') => {
    const d = new Date();
    if (preset === 'now') {
      d.setMinutes(d.getMinutes() + 10);
    } else if (preset === 'today') {
      d.setHours(17, 0, 0, 0); // 5 PM today
    } else if (preset === 'tomorrow') {
      d.setDate(d.getDate() + 1);
      d.setHours(11, 0, 0, 0); // 11 AM tomorrow
    }
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    setDateText(`${year}-${month}-${day}`);
    const hours = String(d.getHours()).padStart(2, '0');
    const mins = String(d.getMinutes()).padStart(2, '0');
    setTimeText(`${hours}:${mins}`);
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1 justify-end bg-black/60"
      >
        <View
          className="rounded-t-3xl max-h-[85%] pb-6"
          style={{ backgroundColor: isDark ? '#1a1a1e' : '#ffffff' }}
        >
          {/* Header */}
          <View className="px-5 pt-5 pb-3 flex-row items-center justify-between border-b border-outline/10">
            <View className="flex-row items-center">
              <View className="w-9 h-9 rounded-xl bg-[#2D8CFF]/20 items-center justify-center mr-3">
                <MaterialIcons name="videocam" size={22} color="#2D8CFF" />
              </View>
              <View>
                <Text className="text-xl font-bold text-on-surface">Zoom Team Sync</Text>
                <Text className="text-xs text-on-surface-variant">Live video meetings & progress reviews</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} className="p-2 rounded-full bg-surface-variant/40">
              <MaterialIcons name="close" size={20} color={isDark ? '#fff' : '#000'} />
            </TouchableOpacity>
          </View>

          {/* Quick Instant Meeting Banner */}
          <View className="mx-5 my-3 p-3.5 rounded-2xl bg-[#2D8CFF]/10 border border-[#2D8CFF]/30 flex-row items-center justify-between">
            <View className="flex-1 mr-3">
              <Text className="text-sm font-bold text-[#2D8CFF]">Instant Sync Call</Text>
              <Text className="text-xs text-on-surface-variant mt-0.5">Jump on a quick call with your team right now</Text>
            </View>
            <TouchableOpacity
              onPress={handleStartInstantMeeting}
              className="bg-[#2D8CFF] px-3.5 py-2 rounded-xl flex-row items-center shadow-sm"
              activeOpacity={0.8}
            >
              <MaterialIcons name="video-call" size={18} color="#fff" />
              <Text className="text-white text-xs font-bold ml-1.5">Start Now</Text>
            </TouchableOpacity>
          </View>

          {/* Tab Selector */}
          <View className="flex-row mx-5 mb-3 bg-surface-variant/30 rounded-xl p-1">
            <TouchableOpacity
              onPress={() => setActiveTab('meetings')}
              className={`flex-1 py-2 rounded-lg items-center ${activeTab === 'meetings' ? 'bg-primary' : 'bg-transparent'}`}
            >
              <Text
                className={`text-xs font-bold ${
                  activeTab === 'meetings'
                    ? (isDark ? 'text-[#1a1a1a]' : 'text-white')
                    : 'text-on-surface-variant'
                }`}
              >
                Scheduled Meetings ({meetings.length})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setActiveTab('schedule')}
              className={`flex-1 py-2 rounded-lg items-center ${activeTab === 'schedule' ? 'bg-primary' : 'bg-transparent'}`}
            >
              <Text
                className={`text-xs font-bold ${
                  activeTab === 'schedule'
                    ? (isDark ? 'text-[#1a1a1a]' : 'text-white')
                    : 'text-on-surface-variant'
                }`}
              >
                + Schedule Meeting
              </Text>
            </TouchableOpacity>
          </View>

          {/* Tab Content */}
          <ScrollView className="px-5" showsVerticalScrollIndicator={false}>
            {activeTab === 'meetings' ? (
              <View className="pb-6">
                {loading ? (
                  <View className="py-10 items-center justify-center">
                    <ActivityIndicator size="small" color="#2D8CFF" />
                  </View>
                ) : meetings.length === 0 ? (
                  <View className="py-8 items-center justify-center bg-surface-variant/20 rounded-2xl p-6 text-center">
                    <MaterialIcons name="event-busy" size={40} color={isDark ? '#666' : '#aaa'} />
                    <Text className="text-base font-bold text-on-surface mt-3">No Scheduled Meetings</Text>
                    <Text className="text-xs text-on-surface-variant text-center mt-1 mb-4 leading-4">
                      Schedule a Zoom meeting to review sprint tasks, track project progress, or do live pair programming.
                    </Text>
                    <TouchableOpacity
                      onPress={() => setActiveTab('schedule')}
                      className="bg-primary px-4 py-2 rounded-xl flex-row items-center"
                    >
                      <MaterialIcons name="add" size={18} color={isDark ? '#1a1a1a' : '#fff'} />
                      <Text className={`text-xs font-bold ml-1 ${isDark ? 'text-[#1a1a1a]' : 'text-white'}`}>
                        Schedule First Meeting
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  meetings.map((meeting) => {
                    const d = new Date(meeting.scheduled_at);
                    const isUpcoming = d.getTime() > Date.now() - 1000 * 60 * 60 * 2; // within last 2 hours or future
                    const formattedDate = d.toLocaleDateString([], { month: 'short', day: 'numeric', weekday: 'short' });
                    const formattedTime = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

                    return (
                      <View
                        key={meeting.id}
                        className="mb-3.5 p-4 rounded-2xl bg-surface border border-outline/15 shadow-sm"
                      >
                        <View className="flex-row items-start justify-between">
                          <View className="flex-1 mr-2">
                            <Text className="text-base font-bold text-on-surface mb-1">
                              {meeting.title}
                            </Text>
                            <View className="flex-row items-center flex-wrap">
                              <View className="flex-row items-center mr-3 mb-1">
                                <MaterialIcons name="calendar-today" size={13} color="#2D8CFF" />
                                <Text className="text-xs text-on-surface-variant ml-1 font-medium">
                                  {formattedDate} at {formattedTime}
                                </Text>
                              </View>
                              {meeting.creator?.name && (
                                <Text className="text-xs text-on-surface-variant mb-1">
                                  by {meeting.creator.name}
                                </Text>
                              )}
                            </View>
                            {meeting.passcode ? (
                              <Text className="text-[11px] text-on-surface-variant mt-0.5">
                                Passcode: <Text className="font-bold text-primary">{meeting.passcode}</Text>
                              </Text>
                            ) : null}
                          </View>

                          <TouchableOpacity
                            onPress={() => handleDeleteMeeting(meeting.id)}
                            className="p-1.5"
                          >
                            <MaterialIcons name="delete-outline" size={18} color="#ba1a1a" />
                          </TouchableOpacity>
                        </View>

                        {/* Meeting Actions */}
                        <View className="flex-row items-center justify-between mt-3 pt-3 border-t border-outline/10">
                          <TouchableOpacity
                            onPress={() => handleShareMeeting(meeting)}
                            className="flex-row items-center bg-surface-variant/40 px-3 py-1.5 rounded-lg"
                          >
                            <MaterialIcons name="share" size={14} color={isDark ? '#bec2ff' : '#4648d4'} />
                            <Text className="text-xs font-semibold text-primary ml-1.5">Share Link</Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            onPress={() => ProjectService.openZoom(meeting.meeting_url)}
                            className="bg-[#2D8CFF] px-4 py-2 rounded-xl flex-row items-center shadow-sm"
                            activeOpacity={0.8}
                          >
                            <MaterialIcons name="videocam" size={16} color="#fff" />
                            <Text className="text-white text-xs font-bold ml-1.5">Join Zoom</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })
                )}
              </View>
            ) : (
              /* Schedule Form */
              <View className="pb-8">
                <Text className="text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1">
                  Meeting Topic
                </Text>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="e.g., Weekly Sync & Task Review"
                  placeholderTextColor={isDark ? '#888' : '#aaa'}
                  className={`px-3.5 py-2.5 rounded-xl text-on-surface mb-3 border ${
                    isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
                  }`}
                />

                {/* Quick Presets */}
                <Text className="text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                  When
                </Text>
                <View className="flex-row mb-3">
                  <TouchableOpacity
                    onPress={() => fillQuickPreset('now')}
                    className="mr-2 px-3 py-1.5 rounded-lg bg-surface-variant/40 border border-outline/20"
                  >
                    <Text className="text-xs font-medium text-on-surface">In 10 mins</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => fillQuickPreset('today')}
                    className="mr-2 px-3 py-1.5 rounded-lg bg-surface-variant/40 border border-outline/20"
                  >
                    <Text className="text-xs font-medium text-on-surface">Today 5 PM</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => fillQuickPreset('tomorrow')}
                    className="px-3 py-1.5 rounded-lg bg-surface-variant/40 border border-outline/20"
                  >
                    <Text className="text-xs font-medium text-on-surface">Tomorrow 11 AM</Text>
                  </TouchableOpacity>
                </View>

                <View className="flex-row justify-between mb-3">
                  <View className="flex-1 mr-2">
                    <Text className="text-[11px] text-on-surface-variant mb-1">Date (YYYY-MM-DD)</Text>
                    <TextInput
                      value={dateText}
                      onChangeText={setDateText}
                      placeholder="2026-11-04"
                      placeholderTextColor={isDark ? '#888' : '#aaa'}
                      className={`px-3 py-2 rounded-xl text-on-surface border ${
                        isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
                      }`}
                    />
                  </View>
                  <View className="flex-1 ml-2">
                    <Text className="text-[11px] text-on-surface-variant mb-1">Time (HH:MM)</Text>
                    <TextInput
                      value={timeText}
                      onChangeText={setTimeText}
                      placeholder="16:00"
                      placeholderTextColor={isDark ? '#888' : '#aaa'}
                      className={`px-3 py-2 rounded-xl text-on-surface border ${
                        isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
                      }`}
                    />
                  </View>
                </View>

                {/* Zoom URL */}
                <View className="flex-row items-center justify-between mb-1">
                  <Text className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">
                    Zoom Meeting URL
                  </Text>
                  <TouchableOpacity
                    onPress={() => setZoomUrl('https://zoom.us/j/' + Math.floor(1000000000 + Math.random() * 9000000000))}
                  >
                    <Text className="text-[11px] font-bold text-[#2D8CFF]">Sample Link</Text>
                  </TouchableOpacity>
                </View>
                <TextInput
                  value={zoomUrl}
                  onChangeText={setZoomUrl}
                  placeholder="https://zoom.us/j/1234567890"
                  placeholderTextColor={isDark ? '#888' : '#aaa'}
                  autoCapitalize="none"
                  className={`px-3.5 py-2.5 rounded-xl text-on-surface mb-3 border ${
                    isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
                  }`}
                />

                {/* Passcode (Optional) */}
                <Text className="text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1">
                  Passcode (Optional)
                </Text>
                <TextInput
                  value={passcode}
                  onChangeText={setPasscode}
                  placeholder="e.g., 123456"
                  placeholderTextColor={isDark ? '#888' : '#aaa'}
                  className={`px-3.5 py-2.5 rounded-xl text-on-surface mb-5 border ${
                    isDark ? 'bg-[#222227] border-[#333]' : 'bg-[#f4f4f6] border-[#e0e0e0]'
                  }`}
                />

                <TouchableOpacity
                  onPress={handleScheduleMeeting}
                  disabled={submitting}
                  className="bg-[#2D8CFF] py-3.5 rounded-2xl items-center flex-row justify-center shadow-md"
                  activeOpacity={0.8}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <>
                      <MaterialIcons name="videocam" size={20} color="#fff" />
                      <Text className="text-white font-bold text-sm ml-2">
                        Schedule & Notify Team
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

