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
          <TouchableOpacity className="w-10 h-10 rounded-full items-center justify-center bg-surface-container">
            <MaterialIcons name="settings" size={24} color="#767586" />
          </TouchableOpacity>
        </View>
        <Text className="text-[22px] font-bold text-primary">Campus Connect</Text>
        <View className="flex-row items-center gap-3">
          <TouchableOpacity 
            className="px-4 py-2 rounded-full bg-primary/10"
            onPress={() => router.push('/profile/edit')}
          >
            <Text className="text-primary font-bold text-[14px]">Edit Profile</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 100 }}>
        <View className="px-5 space-y-6 pt-6">
          
          {/* Hero Section / Profile Card */}
          <View className="relative w-full flex items-center justify-end" style={{ height: 260 }}>
            <View className="absolute inset-0 rounded-[24px] overflow-hidden bg-primary/10">
               <View className="absolute inset-0 bg-white/20" />
            </View>
            <View className="bg-white/60 p-6 rounded-[24px] w-full items-center gap-4 shadow-lg border border-white/20 z-10 mb-[-24px] mx-2">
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
              <View className="items-center">
                <Text className="text-[26px] font-bold text-on-surface">{profile.name}</Text>
                <Text className="text-[14px] font-semibold text-primary tracking-wide uppercase mt-1">
                  {profile.department} • Year {profile.year}
                </Text>
              </View>
            </View>
          </View>

          {/* Bio Section */}
          <View className="pt-10 space-y-2">
            <Text className="text-[14px] font-semibold text-outline-variant uppercase tracking-widest px-2">Campus</Text>
            <View className="bg-white/50 p-5 rounded-[24px] shadow-sm border border-white/20 space-y-3">
              <View className="flex-row items-center gap-3">
                <MaterialIcons name="school" size={20} color="#4648d4" />
                <Text className="text-[16px] font-bold text-on-surface-variant">{profile.college_name}</Text>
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
              {profile.interests.map((interest, index) => {
                const colors = CHIP_COLORS[index % CHIP_COLORS.length];
                return (
                  <View key={index} className={`px-5 py-2.5 rounded-full border ${colors.bg} ${colors.border}`}>
                    <Text className={`text-[14px] font-bold ${colors.text}`}>{interest}</Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Sign Out Button */}
          <View className="pt-6">
            <TouchableOpacity 
              className="w-full py-4 px-6 border-2 border-error/50 rounded-[24px] flex-row items-center justify-center gap-2 bg-error/5"
              onPress={() => supabase.auth.signOut()}
            >
              <MaterialIcons name="logout" size={24} color="#ba1a1a" />
              <Text className="font-bold text-[14px] text-error">Sign Out</Text>
            </TouchableOpacity>
          </View>

        </View>
      </ScrollView>

    </View>
  );
}
