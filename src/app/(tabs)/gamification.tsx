import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, RefreshControl, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { GamificationService, GamificationProfile, DailyChallenge } from '../../services/gamification.service';
import { useAuthStore } from '../../store/useAuthStore';
import { useColorScheme } from 'nativewind';

export default function GamificationScreen() {
  const insets = useSafeAreaInsets();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const { session } = useAuthStore();
  
  const [profile, setProfile] = useState<GamificationProfile | null>(null);
  const [challenge, setChallenge] = useState<DailyChallenge | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [profileData, challengeData] = await Promise.all([
        GamificationService.getProfile(),
        GamificationService.getDailyChallenge()
      ]);
      setProfile(profileData);
      setChallenge(challengeData.challenge);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  if (loading && !refreshing) {
    return (
      <View className="flex-1 bg-surface items-center justify-center">
        <ActivityIndicator size="large" color="#4648d4" />
      </View>
    );
  }

  // Placeholder static badges logic for UI demonstration
  const allBadges = [
    { id: '1', name: 'First Talk', icon: 'mic', earned: profile?.conversationCount >= 1 },
    { id: '2', name: '10 Conversations', icon: 'forum', earned: profile?.conversationCount >= 10 },
    { id: '3', name: 'Campus Connector', icon: 'group', earned: profile?.conversationCount >= 25 && profile?.currentStreak >= 7 },
  ];

  return (
    <ScrollView 
      className="flex-1 bg-surface"
      contentContainerStyle={{ paddingTop: insets.top + 20, paddingBottom: 100 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View className="px-6">
        {/* Header */}
        <Text className="text-[32px] font-bold text-on-surface mb-6">Rewards & XP</Text>
        
        {/* Main Stats Row */}
        <View className="flex-row gap-4 mb-6">
          <View className={`flex-1 rounded-[24px] p-5 border ${isDark ? 'bg-[#1a1b4b] border-[#2f32a0]' : 'bg-primary/10 border-primary/20'}`}>
            <View className={`w-10 h-10 rounded-full items-center justify-center mb-3 ${isDark ? 'bg-[#2f32a0]' : 'bg-primary/20'}`}>
              <MaterialIcons name="stars" size={24} color={isDark ? '#8c91ff' : '#4648d4'} />
            </View>
            <Text className={`text-[28px] font-extrabold ${isDark ? 'text-[#8c91ff]' : 'text-primary'}`}>{profile?.totalXp || 0}</Text>
            <Text className={`text-[14px] font-bold mt-1 uppercase tracking-wider ${isDark ? 'text-[#8c91ff]/70' : 'text-primary/70'}`}>Total XP</Text>
          </View>

          <View className={`flex-1 rounded-[24px] p-5 border ${isDark ? 'bg-[#3b1212] border-[#8a1a1a]' : 'bg-[#ba1a1a]/10 border-[#ba1a1a]/20'}`}>
            <View className={`w-10 h-10 rounded-full items-center justify-center mb-3 ${isDark ? 'bg-[#8a1a1a]' : 'bg-[#ba1a1a]/20'}`}>
              <MaterialIcons name="local-fire-department" size={24} color={isDark ? '#ff8989' : '#ba1a1a'} />
            </View>
            <Text className={`text-[28px] font-extrabold ${isDark ? 'text-[#ff8989]' : 'text-[#ba1a1a]'}`}>{profile?.currentStreak || 0}</Text>
            <Text className={`text-[14px] font-bold mt-1 uppercase tracking-wider ${isDark ? 'text-[#ff8989]/70' : 'text-[#ba1a1a]/70'}`}>Day Streak</Text>
          </View>
        </View>

        {/* Daily Challenge */}
        <Text className="text-[20px] font-bold text-on-surface mb-3 mt-4">Daily Challenge</Text>
        
        {!challenge ? (
           <View className={`w-full rounded-[24px] p-5 mb-8 items-center justify-center ${isDark ? 'bg-[#1e1e1e]' : 'bg-surface-variant'}`}>
             <MaterialIcons name="event-busy" size={32} color={isDark ? '#777777' : '#999999'} className="mb-2" />
             <Text className="text-[16px] font-bold text-on-surface text-center mb-1">No challenge available today.</Text>
             <Text className="text-[14px] text-outline text-center">Check back tomorrow!</Text>
           </View>
        ) : (
          <View className={`w-full rounded-[24px] p-5 mb-8 ${isDark ? 'bg-[#1e1e1e]' : 'bg-surface-variant'}`}>
            <View className="flex-row items-center justify-between mb-2">
              <View className="flex-row items-center flex-1">
                <Text className="text-[16px] font-bold text-on-surface flex-shrink-0" numberOfLines={1}>{challenge.title}</Text>
                {challenge.completed && (
                  <View className="bg-[#4caf50]/20 rounded-full px-2 py-1 ml-2 flex-row items-center">
                    <MaterialIcons name="check-circle" size={12} color="#4caf50" />
                    <Text className="text-[10px] font-bold text-[#4caf50] ml-1">DONE</Text>
                  </View>
                )}
              </View>
              <Text className={`text-[14px] font-bold ${isDark ? 'text-[#8c91ff]' : 'text-primary'}`}>+{challenge.xpReward} XP</Text>
            </View>
            
            <Text className="text-[14px] text-outline mb-4">{challenge.description}</Text>
            
            <View className="flex-row items-center justify-between mb-1">
               <Text className="text-[12px] font-bold text-outline">
                 {challenge.completed ? 'Completed ✓' : `${Math.min(challenge.progress, challenge.targetValue)} / ${challenge.targetValue}`}
               </Text>
            </View>

            <View className="h-3 w-full bg-outline-variant/30 rounded-full overflow-hidden">
              <View 
                className={`h-full rounded-full ${challenge.completed ? 'bg-[#4caf50]' : 'bg-primary'}`}
                style={{ width: `${Math.min((challenge.progress / challenge.targetValue) * 100, 100)}%` }}
              />
            </View>
          </View>
        )}

        {/* Badge Collection */}
        <View className="flex-row items-center justify-between mb-4">
          <Text className="text-[20px] font-bold text-on-surface">Badge Collection</Text>
          <Text className={`text-[14px] font-bold ${isDark ? 'text-[#8c91ff]' : 'text-primary'}`}>
            {allBadges.filter(b => b.earned).length} / {allBadges.length}
          </Text>
        </View>

        <View className="flex-row flex-wrap gap-4">
          {allBadges.map(badge => (
            <View 
              key={badge.id}
              className={`w-[100px] h-[120px] rounded-[24px] items-center justify-center p-3 border 
                ${badge.earned 
                  ? (isDark ? 'bg-[#1a1b4b] border-[#2f32a0]' : 'bg-primary/10 border-primary/20')
                  : (isDark ? 'bg-[#1e1e1e] border-transparent' : 'bg-surface-variant border-transparent opacity-60')}`}
            >
              <View className={`w-14 h-14 rounded-full items-center justify-center mb-2 shadow-sm
                ${badge.earned 
                  ? (isDark ? 'bg-[#2f32a0]' : 'bg-primary') 
                  : (isDark ? 'bg-[#333333]' : 'bg-outline-variant')}`}
              >
                <MaterialIcons name={badge.icon as any} size={28} color={isDark && !badge.earned ? '#777777' : '#ffffff'} />
              </View>
              <Text 
                className={`text-[12px] font-bold text-center leading-tight
                  ${badge.earned 
                    ? (isDark ? 'text-[#8c91ff]' : 'text-primary') 
                    : 'text-outline'}`}
              >
                {badge.name}
              </Text>
            </View>
          ))}
        </View>

      </View>
    </ScrollView>
  );
}
