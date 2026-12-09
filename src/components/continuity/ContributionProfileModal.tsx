import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { ContinuityService } from '../../services/continuity.service';
import { MemberContributionProfile } from '../../types/continuity';

interface ContributionProfileModalProps {
  visible: boolean;
  onClose: () => void;
  projectId: string;
  userId: string;
}

export const ContributionProfileModal: React.FC<ContributionProfileModalProps> = ({
  visible,
  onClose,
  projectId,
  userId,
}) => {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [profile, setProfile] = useState<MemberContributionProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (visible && projectId && userId) {
      loadProfile();
    }
  }, [visible, projectId, userId]);

  const loadProfile = async () => {
    setLoading(true);
    try {
      const data = await ContinuityService.getContributionProfile(projectId, userId);
      setProfile(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/60">
        <View
          className="rounded-t-3xl max-h-[85%] pb-6"
          style={{ backgroundColor: isDark ? '#19191d' : '#ffffff' }}
        >
          {/* Header */}
          <View className="px-5 pt-5 pb-3 flex-row items-center justify-between border-b border-outline/10">
            <View className="flex-row items-center flex-1 mr-2">
              <View className="w-9 h-9 rounded-xl bg-primary/15 items-center justify-center mr-3">
                <MaterialIcons name="person" size={22} color={isDark ? '#bec2ff' : '#4648d4'} />
              </View>
              <View className="flex-1">
                <Text className="text-lg font-bold text-on-surface">Contribution Profile</Text>
                <Text className="text-xs text-on-surface-variant">Private & Fair Work Verification</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} className="p-2 rounded-full bg-surface-variant/40">
              <MaterialIcons name="close" size={20} color={isDark ? '#fff' : '#000'} />
            </TouchableOpacity>
          </View>

          {loading ? (
            <View className="py-20 items-center justify-center">
              <ActivityIndicator size="large" color="#4648d4" />
            </View>
          ) : (
            <ScrollView className="px-5 py-4" showsVerticalScrollIndicator={false}>
              {/* Member Overview Card */}
              <View className="p-4 rounded-2xl bg-surface border border-outline/15 shadow-sm mb-4">
                <View className="flex-row items-center justify-between mb-2">
                  <View>
                    <Text className="text-base font-bold text-on-surface">{profile?.userName}</Text>
                    <Text className="text-xs text-on-surface-variant">{profile?.roleTitle}</Text>
                  </View>
                  <View className={`px-2.5 py-1 rounded-full ${
                    profile?.membershipStatus === 'Active' ? 'bg-[#4CAF50]/15' : 'bg-surface-variant'
                  }`}>
                    <Text className={`text-[11px] font-bold ${
                      profile?.membershipStatus === 'Active' ? 'text-[#4CAF50]' : 'text-on-surface-variant'
                    }`}>
                      {profile?.membershipStatus}
                    </Text>
                  </View>
                </View>

                <View className="flex-row items-center mt-2 pt-2 border-t border-outline/10">
                  <MaterialIcons
                    name={profile?.hasAcceptedLatestAgreement ? 'check-circle' : 'pending'}
                    size={16}
                    color={profile?.hasAcceptedLatestAgreement ? '#4CAF50' : '#FF9800'}
                  />
                  <Text className="text-xs text-on-surface-variant ml-1.5">
                    {profile?.hasAcceptedLatestAgreement
                      ? 'Commitment Agreement Accepted'
                      : 'Agreement Pending Acceptance'}
                  </Text>
                </View>
              </View>

              {/* Verified Metrics Grid */}
              <View className="flex-row flex-wrap justify-between mb-4">
                <View className="w-[48%] p-3.5 rounded-2xl bg-surface border border-outline/15 mb-3 shadow-sm">
                  <Text className="text-[11px] text-on-surface-variant">Completed Tasks</Text>
                  <Text className="text-2xl font-bold text-primary mt-1">{profile?.completedTasksCount || 0}</Text>
                  <Text className="text-[10px] text-on-surface-variant mt-0.5">
                    {profile?.assignedTasksCount || 0} total assigned
                  </Text>
                </View>

                <View className="w-[48%] p-3.5 rounded-2xl bg-surface border border-outline/15 mb-3 shadow-sm">
                  <Text className="text-[11px] text-on-surface-variant">Effort Contributed</Text>
                  <Text className="text-2xl font-bold text-[#4CAF50] mt-1">{profile?.effortHoursContributed || 0}h</Text>
                  <Text className="text-[10px] text-on-surface-variant mt-0.5">Verified sprint hours</Text>
                </View>

                <View className="w-[48%] p-3.5 rounded-2xl bg-surface border border-outline/15 shadow-sm">
                  <Text className="text-[11px] text-on-surface-variant">Code Reviews</Text>
                  <Text className="text-2xl font-bold text-on-surface mt-1">{profile?.reviewedPrsCount || 0}</Text>
                  <Text className="text-[10px] text-on-surface-variant mt-0.5">PRs reviewed & merged</Text>
                </View>

                <View className="w-[48%] p-3.5 rounded-2xl bg-surface border border-outline/15 shadow-sm">
                  <Text className="text-[11px] text-on-surface-variant">Documentation</Text>
                  <Text className="text-2xl font-bold text-on-surface mt-1">{profile?.documentedPagesCount || 0}</Text>
                  <Text className="text-[10px] text-on-surface-variant mt-0.5">Notion pages authored</Text>
                </View>
              </View>

              {/* Fairness Assurance Note */}
              <View className="p-4 rounded-2xl bg-surface-variant/30 border border-outline/10 mb-6">
                <View className="flex-row items-center mb-1.5">
                  <MaterialIcons name="verified-user" size={16} color="#4648d4" />
                  <Text className="text-xs font-bold text-on-surface ml-1.5">Collynk Fair Contribution Policy</Text>
                </View>
                <Text className="text-xs text-on-surface-variant leading-5">
                  Contributions are evaluated fairly based on verified task complexity, PR reviews, and technical documentation—never by raw task count alone or subjective opinions.
                </Text>
              </View>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
};

