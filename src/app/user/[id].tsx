import React, { useEffect, useState } from 'react';
import { View, Text, Image, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useColorScheme } from 'react-native';

export default function UserProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  const colorScheme = useColorScheme();
  const iconColor = colorScheme === 'dark' ? '#E6E1E5' : '#1C1B1F';

  useEffect(() => {
    if (!id) return;
    fetchProfile();
  }, [id]);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', id)
        .single();
        
      if (data) {
        setProfile(data);
      }
    } catch (err) {
      console.error('Error fetching profile:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" style={{ flex: 1 }}>
      {/* Top App Bar */}
      <View className="flex-row items-center px-4 w-full h-14 bg-surface/80 border-b border-surface-variant z-50">
        <TouchableOpacity onPress={() => router.back()} className="p-2 -ml-2 mr-2">
          <MaterialIcons name="arrow-back" size={24} color={iconColor} />
        </TouchableOpacity>
        <Text className="text-[18px] font-bold text-on-surface">User Info</Text>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#4648d4" />
        </View>
      ) : profile ? (
        <View className="flex-1 items-center px-6 pt-10">
          <View className="w-24 h-24 rounded-full overflow-hidden bg-surface-variant items-center justify-center mb-4">
            {profile.avatar_url ? (
              <Image source={{ uri: profile.avatar_url }} className="w-full h-full" />
            ) : (
              <MaterialIcons name="person" size={48} color="#767586" />
            )}
          </View>
          
          <Text className="text-[24px] font-bold text-on-surface mb-1">{profile.name}</Text>
          <Text className="text-[14px] text-on-surface-variant mb-6">{profile.email}</Text>

          <View className="w-full bg-surface-container rounded-2xl p-4 mb-4">
            <View className="flex-row items-center mb-3">
              <MaterialIcons name="school" size={20} color="#4648d4" />
              <Text className="text-[16px] font-medium text-on-surface ml-3">{profile.college_name || 'No College'}</Text>
            </View>
            <View className="flex-row items-center mb-3">
              <MaterialIcons name="thumb-up" size={20} color="#4648d4" />
              <Text className="text-[16px] font-medium text-on-surface ml-3">{profile.total_likes || 0} Likes</Text>
            </View>
            <View className="flex-row items-center">
              <MaterialIcons name="thumb-down" size={20} color="#ba1a1a" />
              <Text className="text-[16px] font-medium text-on-surface ml-3">{profile.total_dislikes || 0} Dislikes</Text>
            </View>
          </View>
        </View>
      ) : (
        <View className="flex-1 items-center justify-center">
          <Text className="text-on-surface-variant">User not found</Text>
        </View>
      )}
    </SafeAreaView>
  );
}
