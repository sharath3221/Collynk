import React from 'react';
import { View, Text, ScrollView, Image, TouchableOpacity, SafeAreaView, ImageBackground, ActivityIndicator } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { useProfileStore } from '../../store/useProfileStore';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { profile } = useProfileStore();

  if (!profile) {
    return (
      <View className="flex-1 bg-surface items-center justify-center">
        <ActivityIndicator size="large" color="#4648d4" />
      </View>
    );
  }

  // Pick colors for interest chips dynamically
  const CHIP_COLORS = [
    { bg: 'bg-primary/10', border: 'border-primary/5', text: 'text-primary' },
    { bg: 'bg-secondary/10', border: 'border-secondary/5', text: 'text-secondary' },
    { bg: 'bg-[#007cb1]/20', border: 'border-[#007cb1]/5', text: 'text-[#007cb1]' },
    { bg: 'bg-[#5516be]/10', border: 'border-[#5516be]/5', text: 'text-[#5516be]' },
    { bg: 'bg-error/10', border: 'border-error/5', text: 'text-error' },
  ];

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {/* Top App Bar */}
      <View className="flex-row justify-between items-center px-5 w-full h-16 bg-surface/80 border-b border-surface-variant z-50">
        <View className="flex-row items-center gap-3">
          <Image 
            source={require('../../../assets/images/logo.png')} 
            style={{ width: 32, height: 32, borderRadius: 16 }}
            resizeMode="contain"
          />
          <Text className="text-[22px] font-bold text-primary">Campus Connect</Text>
        </View>
        <View className="flex-row items-center gap-3">
          <TouchableOpacity 
            className="w-10 h-10 rounded-full items-center justify-center bg-surface-container"
            onPress={() => router.push('/settings')}
          >
            <MaterialIcons name="settings" size={24} color="#767586" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 100 }}>
        <View className="px-5 space-y-6 pt-6">
          
          {/* Hero Section / Profile Card */}
          <View className="w-full flex items-center bg-surface-container-low p-6 rounded-[24px] shadow-sm border border-surface-variant z-10">
            <View className="relative">
              {profile.avatar_url ? (
                <Image 
                  source={{ uri: profile.avatar_url }} 
                  className="w-24 h-24 rounded-full border-4 border-white shadow-xl bg-surface-variant"
                />
              ) : (
                <View className="w-24 h-24 rounded-full border-4 border-white shadow-xl bg-surface-variant items-center justify-center">
                  <Text className="text-3xl font-bold text-on-surface-variant">{profile.name.charAt(0).toUpperCase()}</Text>
                </View>
              )}
              <View className="absolute bottom-1 right-1 w-6 h-6 bg-sky-400 border-4 border-white rounded-full" />
            </View>
            <View className="items-center mt-4">
              <Text className="text-[26px] font-bold text-on-surface">{profile.name}</Text>
              <Text className="text-[14px] font-semibold text-primary tracking-wide uppercase mt-1">
                {profile.department} • Year {profile.year}
              </Text>
            </View>
          </View>

          {/* Reputation Section */}
          <View className="flex-row justify-between w-full pt-2 gap-4">
            <View className="flex-1 bg-surface-container-low p-4 rounded-[20px] items-center justify-center border border-surface-variant shadow-sm flex-row gap-3">
              <MaterialIcons name="thumb-up" size={24} color="#4648d4" />
              <View className="items-center">
                <Text className="text-[20px] font-bold text-on-surface">{profile.total_likes || 0}</Text>
                <Text className="text-[12px] font-semibold text-outline uppercase tracking-wider">Likes</Text>
              </View>
            </View>
            <View className="flex-1 bg-surface-container-low p-4 rounded-[20px] items-center justify-center border border-surface-variant shadow-sm flex-row gap-3">
              <MaterialIcons name="thumb-down" size={24} color="#ba1a1a" />
              <View className="items-center">
                <Text className="text-[20px] font-bold text-on-surface">{profile.total_dislikes || 0}</Text>
                <Text className="text-[12px] font-semibold text-outline uppercase tracking-wider">Dislikes</Text>
              </View>
            </View>
          </View>

          {/* Bio Section */}
          <View className="pt-10 space-y-2">
            <Text className="text-[14px] font-semibold text-outline-variant uppercase tracking-widest px-2">Campus</Text>
            <View className="bg-surface-container/50 p-5 rounded-[24px] shadow-sm border border-outline-variant/20 space-y-3">
              <View className="flex-row items-center gap-3">
                <MaterialIcons name="school" size={20} color="#4648d4" />
                <Text className="text-[16px] font-bold text-on-surface-variant">{profile.college_name.replace('.com', '')}</Text>
              </View>
              <View className="flex-row items-center gap-3">
                <MaterialIcons name="badge" size={20} color="#767586" />
                <Text className="text-[14px] font-bold text-on-surface-variant">USN: {profile.college_email.split('@')[0].toUpperCase()}</Text>
              </View>
              <View className="flex-row items-center gap-3">
                <MaterialIcons name="email" size={20} color="#767586" />
                <Text className="text-[14px] text-on-surface-variant">{profile.college_email}</Text>
              </View>
              <View className="flex-row items-center gap-3">
                <MaterialIcons name="record-voice-over" size={20} color="#767586" />
                <Text className="text-[14px] text-on-surface-variant">{profile.preferred_language} • {profile.communication_level}</Text>
              </View>
            </View>
          </View>

          {/* Interests Chips */}
          <View className="space-y-4 pt-2">
            <Text className="text-[14px] font-semibold text-outline-variant uppercase tracking-widest px-2">Interests</Text>
            <View className="flex-row flex-wrap gap-3">
              {profile.interests && profile.interests.length > 0 ? profile.interests.map((interest, index) => {
                const colors = CHIP_COLORS[index % CHIP_COLORS.length];
                return (
                  <View key={`int-${index}`} className={`px-5 py-2.5 rounded-full border ${colors.bg} ${colors.border}`}>
                    <Text className={`text-[14px] font-bold ${colors.text}`}>{interest}</Text>
                  </View>
                );
              }) : <Text className="text-on-surface-variant px-2 italic">No interests added yet.</Text>}
            </View>
          </View>

          {/* Skills Chips */}
          <View className="space-y-4 pt-4 mb-4">
            <Text className="text-[14px] font-semibold text-outline-variant uppercase tracking-widest px-2">Skills</Text>
            <View className="flex-row flex-wrap gap-3">
              {profile.skills && profile.skills.length > 0 ? profile.skills.map((skill, index) => {
                // Use a slightly different color rotation for skills
                const colors = CHIP_COLORS[(index + 2) % CHIP_COLORS.length];
                return (
                  <View key={`skill-${index}`} className={`px-5 py-2.5 rounded-lg border ${colors.bg} ${colors.border}`}>
                    <Text className={`text-[14px] font-bold ${colors.text}`}>{skill}</Text>
                  </View>
                );
              }) : <Text className="text-on-surface-variant px-2 italic">No skills added yet.</Text>}
            </View>
          </View>

        </View>
      </ScrollView>

    </View>
  );
}
