import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, Image, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { useProfileStore } from '../../store/useProfileStore';
import { GamificationService, GamificationProfile } from '../../services/gamification.service';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Card } from '../../components/ui/Card';
import { Avatar } from '../../components/ui/Avatar';
import { Chip } from '../../components/ui/Chip';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { SkeletonProfile } from '../../components/ui/SkeletonLoader';
import { Colors, BadgeDefinitions, XPConfig } from '../../constants/design-tokens';

const CHIP_COLORS: Array<'primary' | 'secondary' | 'accent' | 'success' | 'warning'> = [
  'primary', 'secondary', 'accent', 'success', 'warning',
];

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { profile, fetchProfile } = useProfileStore();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [gamification, setGamification] = useState<GamificationProfile | null>(null);

  const loadData = useCallback(async () => {
    try {
      if (!profile) setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await fetchProfile(user.id);
        try {
          const summary = await GamificationService.getSummary();
          setGamification(summary.profile);
        } catch (_) {}
      }
    } catch (error) {
      console.error('Error loading profile:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [fetchProfile, profile]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
  }, [loadData]);

  if (loading && !profile && !refreshing) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <ScreenHeader
          rightActions={
            <TouchableOpacity 
              className="w-10 h-10 rounded-full items-center justify-center bg-surface-container-low"
              onPress={() => router.push('/settings')}
            >
              <MaterialIcons name="settings" size={22} color={Colors.outline} />
            </TouchableOpacity>
          }
        />
        <SkeletonProfile />
      </View>
    );
  }

  if (!profile && !loading) {
    return (
      <View className="flex-1 bg-background items-center justify-center p-6" style={{ paddingTop: insets.top }}>
        <View className="w-24 h-24 rounded-full bg-primary/10 items-center justify-center mb-6">
          <MaterialIcons name="account-circle" size={56} color={Colors.primary} />
        </View>
        <Text className="text-[24px] font-bold text-on-surface text-center mb-2">Profile Not Found</Text>
        <Text className="text-[15px] text-outline text-center mb-8 max-w-[280px]">
          Set up your campus profile to connect with peers and projects.
        </Text>
        <Button
          title="Setup Profile"
          onPress={() => router.push('/create-profile' as any)}
          icon="person-add"
        />
      </View>
    );
  }

  // Calculate level from XP
  const totalXp = gamification?.totalXp || 0;
  const currentLevel = Math.floor(totalXp / XPConfig.levelMultiplier) + 1;
  const xpInLevel = totalXp % XPConfig.levelMultiplier;
  const xpProgress = xpInLevel / XPConfig.levelMultiplier;

  // Badge earned logic
  const earnedBadges = BadgeDefinitions.map(badge => ({
    ...badge,
    earned: (() => {
      switch (badge.id) {
        case 'first_talk': return (gamification?.conversationCount || 0) >= 1;
        case '10_conversations': return (gamification?.conversationCount || 0) >= 10;
        case 'campus_connector': return (gamification?.conversationCount || 0) >= 25;
        case '7_day_streak': return (gamification?.currentStreak || 0) >= 7;
        default: return false;
      }
    })(),
  }));

  const stats = [
    { label: 'Conversations', value: gamification?.conversationCount || 0, icon: 'chat-bubble' as const, color: Colors.primary },
    { label: 'Total XP', value: totalXp, icon: 'stars' as const, color: Colors.secondary },
    { label: 'Day Streak', value: gamification?.currentStreak || 0, icon: 'local-fire-department' as const, color: '#ef4444' },
  ];

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <ScreenHeader
        rightActions={
          <TouchableOpacity 
            className="w-10 h-10 rounded-full items-center justify-center bg-surface-container-low"
            onPress={() => router.push('/settings')}
            accessibilityLabel="Settings"
          >
            <MaterialIcons name="settings" size={22} color={Colors.outline} />
          </TouchableOpacity>
        }
      />

      <ScrollView 
        style={{ flex: 1 }}
        className="flex-1" 
        alwaysBounceVertical={true}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 120 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} colors={[Colors.primary]} />
        }
      >
        <View className="px-5 gap-5 pt-6">
          
          {/* ── Profile Hero ──────────────────────────── */}
          <View className="items-center gap-3">
            <Avatar
              uri={profile?.avatar_url}
              name={profile?.name}
              size="2xl"
              status="online"
              showRing
            />
            <View className="items-center gap-1">
              <Text className="text-[26px] font-bold text-on-surface">{profile?.name}</Text>
              <Text className="text-[14px] font-semibold text-primary tracking-wide">
                {profile?.department} • Year {profile?.year}
              </Text>
            </View>
            <TouchableOpacity 
              onPress={() => router.push('/profile/edit')}
              className="flex-row items-center gap-1.5 px-4 py-2 rounded-full bg-surface-container-low border border-outline-variant/20 mt-1"
            >
              <MaterialIcons name="edit" size={14} color={Colors.outline} />
              <Text className="text-[13px] font-semibold text-on-surface-variant">Edit Profile</Text>
            </TouchableOpacity>
          </View>

          {/* ── Stats Row ─────────────────────────────── */}
          <View className="flex-row gap-3">
            {stats.map((stat) => (
              <Card key={stat.label} variant="default" padding="md" className="flex-1 items-center">
                <MaterialIcons name={stat.icon} size={22} color={stat.color} />
                <Text className="text-[22px] font-extrabold text-on-surface mt-1">{stat.value}</Text>
                <Text className="text-[11px] font-semibold text-outline uppercase tracking-wider mt-0.5">{stat.label}</Text>
              </Card>
            ))}
          </View>

          {/* ── XP & Level ────────────────────────────── */}
          <Card variant="default" padding="lg">
            <View className="flex-row items-center justify-between mb-3">
              <View className="flex-row items-center gap-2">
                <View className="w-8 h-8 rounded-lg bg-primary/10 items-center justify-center">
                  <Text className="text-[14px] font-extrabold text-primary">{currentLevel}</Text>
                </View>
                <Text className="text-[15px] font-bold text-on-surface">Level {currentLevel}</Text>
              </View>
              <TouchableOpacity 
                onPress={() => router.push('/(tabs)/gamification')}
                activeOpacity={0.7}
              >
                <Text className="text-[13px] font-semibold text-primary">View All Rewards →</Text>
              </TouchableOpacity>
            </View>
            <ProgressBar
              progress={xpProgress}
              label={`${xpInLevel} / ${XPConfig.levelMultiplier} XP`}
              showPercentage
            />
          </Card>

          {/* ── Achievement Badges ─────────────────────── */}
          <View>
            <SectionHeader 
              title="Achievements" 
              actionLabel={`${earnedBadges.filter(b => b.earned).length}/${earnedBadges.length}`}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5 px-5">
              <View className="flex-row gap-3">
                {earnedBadges.map(badge => (
                  <Badge
                    key={badge.id}
                    name={badge.name}
                    icon={badge.icon}
                    emoji={badge.emoji}
                    earned={badge.earned}
                  />
                ))}
              </View>
            </ScrollView>
          </View>

          {/* ── Commitments & Deposits Shortcut ─────────── */}
          <Card variant="default" padding="lg">
            <View className="flex-row items-center justify-between mb-3">
              <View className="flex-row items-center gap-2.5">
                <View className="w-9 h-9 rounded-xl bg-success/15 items-center justify-center">
                  <MaterialIcons name="account-balance-wallet" size={20} color={Colors.success} />
                </View>
                <View>
                  <Text className="text-[15px] font-bold text-on-surface">Project Commitments</Text>
                  <Text className="text-[11px] text-on-surface-variant">Agreements, refundable deposits & refunds</Text>
                </View>
              </View>
            </View>
            <View className="flex-row gap-2.5">
              <TouchableOpacity
                onPress={() => router.push('/commitments' as any)}
                className="flex-1 bg-primary/10 py-2.5 rounded-xl items-center"
              >
                <Text className="text-xs font-bold text-primary">My Dashboard</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => router.push('/commitments/refunds' as any)}
                className="flex-1 bg-success/10 py-2.5 rounded-xl items-center"
              >
                <Text className="text-xs font-bold text-success">Refund History</Text>
              </TouchableOpacity>
            </View>
          </Card>

          {/* ── Campus Info ────────────────────────────── */}
          <View>
            <SectionHeader title="Campus" />
            <Card variant="default" padding="lg">
              <View className="gap-3.5">
                <View className="flex-row items-center gap-3">
                  <MaterialIcons name="school" size={20} color={Colors.primary} />
                  <Text className="text-[15px] font-semibold text-on-surface">{profile?.college_name || 'University'}</Text>
                </View>
                <View className="flex-row items-center gap-3">
                  <MaterialIcons name="badge" size={20} color={Colors.outline} />
                  <Text className="text-[14px] text-on-surface-variant">USN: {profile?.usn || (profile?.college_email ? profile.college_email.split('@')[0].toUpperCase() : 'N/A')}</Text>
                </View>
                <View className="flex-row items-center gap-3">
                  <MaterialIcons name="email" size={20} color={Colors.outline} />
                  <Text className="text-[14px] text-on-surface-variant">{profile?.college_email}</Text>
                </View>
                <View className="flex-row items-center gap-3">
                  <MaterialIcons name="record-voice-over" size={20} color={Colors.outline} />
                  <Text className="text-[14px] text-on-surface-variant">{profile?.preferred_language || 'English'} • {profile?.communication_level || 'Intermediate'}</Text>
                </View>
              </View>
            </Card>
          </View>

          {/* ── Interests ──────────────────────────────── */}
          <View>
            <SectionHeader title="Interests" />
            <View className="flex-row flex-wrap gap-2.5">
              {profile?.interests && profile.interests.length > 0 ? profile.interests.map((interest: string, index: number) => (
                <Chip
                  key={`int-${index}`}
                  label={interest}
                  color={CHIP_COLORS[index % CHIP_COLORS.length]}
                  variant="tonal"
                />
              )) : (
                <Text className="text-on-surface-variant px-1 italic text-[14px]">No interests added yet.</Text>
              )}
            </View>
          </View>

          {/* ── Skills ─────────────────────────────────── */}
          <View>
            <SectionHeader title="Skills" />
            <View className="flex-row flex-wrap gap-2.5">
              {profile?.skills && profile.skills.length > 0 ? profile.skills.map((skill: string, index: number) => (
                <Chip
                  key={`skill-${index}`}
                  label={skill}
                  color={CHIP_COLORS[(index + 2) % CHIP_COLORS.length]}
                  variant="outlined"
                />
              )) : (
                <Text className="text-on-surface-variant px-1 italic text-[14px]">No skills added yet.</Text>
              )}
            </View>
          </View>

        </View>
      </ScrollView>
    </View>
  );
}
