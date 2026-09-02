import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { SectionHeader } from '../components/ui/SectionHeader';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { ProgressBar } from '../components/ui/ProgressBar';
import { GamificationService, GamificationSummary } from '../services/gamification.service';
import { Colors, BadgeDefinitions, XPConfig } from '../constants/design-tokens';

export default function GamificationScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [summary, setSummary] = useState<GamificationSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const data = await GamificationService.getSummary();
      setSummary(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadData();
  }, [loadData]);

  if (loading && !refreshing) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        <ScreenHeader title="Rewards" showBack onBack={() => router.back()} />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </View>
    );
  }

  const profile = summary?.profile;
  const challenge = summary?.challenge;
  
  const totalXp = profile?.totalXp || 0;
  const currentLevel = Math.floor(totalXp / XPConfig.levelMultiplier) + 1;
  const xpInLevel = totalXp % XPConfig.levelMultiplier;
  const xpProgress = xpInLevel / XPConfig.levelMultiplier;

  const earnedBadgeIds = new Set(summary?.badges.map(b => b.badge_id) || []);

  const stats = [
    { label: 'Total XP', value: totalXp, icon: 'stars' as const, color: Colors.primary },
    { label: 'Day Streak', value: profile?.currentStreak || 0, icon: 'local-fire-department' as const, color: '#ef4444' },
    { label: 'Talks', value: profile?.conversationCount || 0, icon: 'headset' as const, color: Colors.secondary },
  ];

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <ScreenHeader title="Rewards & Progress" showBack onBack={() => router.back()} />

      <ScrollView 
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 100 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      >
        <View className="px-5 pt-6 gap-6">

          {/* Level Overview */}
          <Card variant="gradient" padding="lg" className="items-center py-8">
            <View className="w-20 h-20 rounded-full bg-white/20 items-center justify-center mb-3">
              <Text className="text-[32px] font-extrabold text-white">{currentLevel}</Text>
            </View>
            <Text className="text-[24px] font-bold text-white mb-6">Level {currentLevel}</Text>
            
            <View className="w-full bg-white/20 rounded-full h-3 mb-3 overflow-hidden">
              <View className="h-full bg-white rounded-full" style={{ width: `${xpProgress * 100}%` }} />
            </View>
            <View className="flex-row justify-between w-full px-1">
              <Text className="text-[12px] font-semibold text-white/80">{xpInLevel} XP</Text>
              <Text className="text-[12px] font-semibold text-white/80">{XPConfig.levelMultiplier} XP</Text>
            </View>
          </Card>

          {/* Stats Row */}
          <View className="flex-row gap-3">
            {stats.map((stat) => (
              <Card key={stat.label} variant="default" padding="md" className="flex-1 items-center">
                <MaterialIcons name={stat.icon} size={24} color={stat.color} />
                <Text className="text-[20px] font-bold text-on-surface mt-2">{stat.value}</Text>
                <Text className="text-[11px] font-semibold text-outline uppercase tracking-wider mt-1">{stat.label}</Text>
              </Card>
            ))}
          </View>

          {/* Daily Challenge */}
          {challenge && (
            <View>
              <SectionHeader title="Daily Challenge" />
              <Card variant="elevated" padding="lg">
                <View className="flex-row justify-between items-start mb-3">
                  <View className="flex-1 pr-4">
                    <Text className="text-[16px] font-bold text-on-surface mb-1">Target: {challenge.targetValue}</Text>
                    <Text className="text-[14px] text-on-surface-variant leading-relaxed">{challenge.description}</Text>
                  </View>
                  <View className="bg-primary/10 px-3 py-1.5 rounded-full flex-row items-center gap-1">
                    <MaterialIcons name="stars" size={14} color={Colors.primary} />
                    <Text className="text-[12px] font-bold text-primary">+{challenge.xpReward}</Text>
                  </View>
                </View>
                
                <View className="mt-2">
                  <ProgressBar
                    progress={challenge.completed ? 1 : challenge.progress / challenge.targetValue}
                    color={challenge.completed ? 'success' : 'primary'}
                    height={10}
                  />
                  <View className="flex-row justify-between items-center mt-2">
                    <Text className="text-[12px] font-semibold text-outline">
                      {challenge.completed ? 'Completed ✓' : `${Math.min(challenge.progress, challenge.targetValue)} / ${challenge.targetValue}`}
                    </Text>
                    {!challenge.completed && (
                      <TouchableOpacity onPress={() => router.push('/(tabs)/home')} activeOpacity={0.7}>
                        <Text className="text-[13px] font-bold text-primary">Do it now →</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </Card>
            </View>
          )}

          {/* Badges Collection */}
          <View>
            <SectionHeader title="Badge Collection" />
            <Card variant="default" padding="lg">
              <View className="flex-row flex-wrap justify-between gap-y-6">
                {BadgeDefinitions.map(badge => (
                  <View key={badge.id} className="w-[30%] items-center">
                    <Badge
                      name={badge.name}
                      icon={badge.icon}
                      emoji={badge.emoji}
                      earned={earnedBadgeIds.has(badge.id)}
                      size="md"
                    />
                  </View>
                ))}
              </View>
            </Card>
          </View>

        </View>
      </ScrollView>
    </View>
  );
}
