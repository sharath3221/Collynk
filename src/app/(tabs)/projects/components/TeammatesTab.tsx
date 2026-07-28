import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator, Image, Alert, Linking } from 'react-native';
import { BlurView } from 'expo-blur';
import { useColorScheme } from 'nativewind';
import { MaterialIcons } from '@expo/vector-icons';
import { supabase } from '../../../../lib/supabase';

export default function TeammatesTab() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  
  const [teammates, setTeammates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    fetchRecommendedTeammates();
  }, []);

  const fetchRecommendedTeammates = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // 1. Fetch user's own profile
      const { data: userProfile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      // 2. Fetch all other profiles
      const { data: otherProfiles, error } = await supabase
        .from('profiles')
        .select('*')
        .neq('id', user.id)
        .limit(50); // Limit for performance

      if (error) throw error;

      // 3. Call AI Backend for recommendations
      try {
        const response = await fetch(`${process.env.EXPO_PUBLIC_LIVEKIT_BACKEND_URL}/api/projects/recommend`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userProfile,
            availableProjects: otherProfiles, // Passing profiles instead of projects for this tab
            isTeammateSearch: true
          }),
        });

        if (response.ok) {
          const data = await response.json();
          const recommendedIds = data.recommendedProjectIds || [];
          
          // Sort profiles based on AI recommendation
          const sortedProfiles = [...(otherProfiles || [])].sort((a, b) => {
            const aIndex = recommendedIds.indexOf(a.id);
            const bIndex = recommendedIds.indexOf(b.id);
            if (aIndex === -1 && bIndex === -1) return 0;
            if (aIndex === -1) return 1;
            if (bIndex === -1) return -1;
            return aIndex - bIndex;
          });
          
          setTeammates(sortedProfiles);
        } else {
          // Fallback to random if AI fails
          setTeammates(otherProfiles || []);
        }
      } catch (aiError) {
        console.log("AI Recommendation failed, falling back to all profiles", aiError);
        setTeammates(otherProfiles || []);
      }

    } catch (error) {
      console.error('Error fetching teammates:', error);
      Alert.alert('Error', 'Failed to load teammates.');
    } finally {
      setLoading(false);
    }
  };

  const renderTeammateCard = ({ item }: { item: any }) => (
    <View className="mb-4 rounded-3xl overflow-hidden border border-outline/30">
      <BlurView 
        intensity={isDark ? 30 : 60} 
        tint={isDark ? 'dark' : 'light'} 
      >
        <View className="p-5">
          <View className="flex-row items-center mb-4">
          <View className="w-12 h-12 rounded-full bg-primary/20 items-center justify-center mr-4">
            <MaterialIcons name="person" size={24} color={isDark ? '#bec2ff' : '#4648d4'} />
          </View>
          <View className="flex-1">
            <Text className="text-lg font-bold text-on-surface">{item.name}</Text>
            <Text className="text-xs text-primary font-medium">{item.department || 'General'} • {item.college_name}</Text>
          </View>
        </View>

        {item.interests && item.interests.length > 0 && (
          <View className="flex-row flex-wrap mb-2">
            {item.interests.slice(0, 3).map((interest: string, index: number) => (
              <View key={`int-${index}`} className="bg-surface-variant/50 px-3 py-1 rounded-full mr-2 mb-2">
                <Text className="text-[10px] text-on-surface-variant font-medium">{interest}</Text>
              </View>
            ))}
          </View>
        )}

        {item.skills && item.skills.length > 0 && (
          <View className="flex-row flex-wrap mb-4">
            {item.skills.slice(0, 3).map((skill: string, index: number) => (
              <View key={`skill-${index}`} className="bg-primary/10 border border-primary/20 px-3 py-1 rounded-lg mr-2 mb-2">
                <Text className="text-[10px] text-primary font-bold">{skill}</Text>
              </View>
            ))}
          </View>
        )}

        <View className="flex-row justify-between items-center mt-2 pt-4 border-t border-outline/20">
          <Text className="text-xs text-on-surface-variant">Communication: {item.communication_level}</Text>
            <TouchableOpacity 
              className="bg-primary flex-row items-center px-4 py-2 rounded-full"
              onPress={async () => {
                if (item.college_email) {
                  const url = `mailto:${item.college_email}?subject=Hi from CampusConnect!`;
                  try {
                    const supported = await Linking.canOpenURL(url);
                    if (supported) {
                      await Linking.openURL(url);
                    } else {
                      Alert.alert('Email Client Not Found', `Could not open the email client. You can reach out to: ${item.college_email}`);
                    }
                  } catch (error) {
                    Alert.alert('Error', `Could not open email client. Email: ${item.college_email}`);
                  }
                } else {
                  Alert.alert('Error', 'No email available for this student.');
                }
              }}
            >
              <Text className={`${isDark ? 'text-[#1a1a1a]' : 'text-white'} font-bold text-xs mr-1`}>Message</Text>
              <MaterialIcons name="chat" size={14} color={isDark ? '#1a1a1a' : '#fff'} />
            </TouchableOpacity>
          </View>
        </View>
      </BlurView>
    </View>
  );

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center py-20">
        <ActivityIndicator size="large" color={isDark ? '#bec2ff' : '#4648d4'} />
        <Text className="text-on-surface-variant mt-4 font-medium">Finding the best matches...</Text>
      </View>
    );
  }

  return (
    <View className="flex-1">
      <FlatList
        data={teammates}
        keyExtractor={(item) => item.id}
        renderItem={renderTeammateCard}
        contentContainerStyle={{ paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View className="items-center justify-center py-10">
            <Text className="text-on-surface-variant text-base">No teammates found.</Text>
          </View>
        }
      />
    </View>
  );
}
