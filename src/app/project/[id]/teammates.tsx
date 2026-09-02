import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Image, Alert } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { supabase } from '../../../lib/supabase';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { BlurView } from 'expo-blur';

export default function ProjectTeammatesScreen() {
  const { id } = useLocalSearchParams();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [members, setMembers] = useState<any[]>([]);
  const [recommendedTeammates, setRecommendedTeammates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTeammatesData();
  }, [id]);

  const fetchTeammatesData = async () => {
    setLoading(true);
    try {
      // 1. Fetch current project members
      const { data: membersData, error: membersError } = await supabase
        .from('project_members')
        .select(`
          id,
          role,
          user_id,
          profiles (id, name, college_name, department, avatar_url)
        `)
        .eq('project_id', id);

      if (membersError) throw membersError;
      setMembers(membersData || []);

      // 2. Fetch project details & required roles for AI recommendation
      const { data: projectData } = await supabase
        .from('projects')
        .select('*, roles:project_roles(*)')
        .eq('id', id)
        .single();

      // 3. Fetch potential candidates (profiles excluding current members)
      const memberUserIds = (membersData || []).map(m => m.user_id);
      const { data: otherProfiles } = await supabase
        .from('profiles')
        .select('*')
        .not('id', 'in', `(${memberUserIds.length > 0 ? memberUserIds.map(id => `"${id}"`).join(',') : '"00000000-0000-0000-0000-000000000000"'})`)
        .limit(20);

      // 4. Call AI Backend for recommended candidates
      if (otherProfiles && otherProfiles.length > 0) {
        try {
          const response = await fetch(`${process.env.EXPO_PUBLIC_LIVEKIT_BACKEND_URL}/api/projects/recommend`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userProfile: projectData,
              availableProjects: otherProfiles,
              isTeammateSearch: true
            }),
          });

          if (response.ok) {
            const data = await response.json();
            const recommendedIds = data.recommendedProjectIds || [];
            const sortedProfiles = [...otherProfiles].sort((a, b) => {
              const aIndex = recommendedIds.indexOf(a.id);
              const bIndex = recommendedIds.indexOf(b.id);
              if (aIndex === -1 && bIndex === -1) return 0;
              if (aIndex === -1) return 1;
              if (bIndex === -1) return -1;
              return aIndex - bIndex;
            });
            setRecommendedTeammates(sortedProfiles);
          } else {
            setRecommendedTeammates(otherProfiles);
          }
        } catch (aiError) {
          setRecommendedTeammates(otherProfiles);
        }
      }
    } catch (error) {
      console.error('Error fetching workspace teammates:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color={isDark ? '#bec2ff' : '#4648d4'} />
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 px-4 py-6" showsVerticalScrollIndicator={false}>
      {/* Active Team Members Section */}
      <View className="mb-8">
        <Text className="text-xl font-bold text-on-surface mb-4">Current Team Members ({members.length})</Text>
        {members.length === 0 ? (
          <Text className="text-on-surface-variant text-sm">No members found.</Text>
        ) : (
          members.map(member => (
            <View key={member.id} className="flex-row items-center mb-3 bg-surface p-4 rounded-2xl border border-outline/20">
              {member.profiles?.avatar_url ? (
                <Image source={{ uri: member.profiles.avatar_url }} className="w-12 h-12 rounded-full mr-3 bg-surface-variant" />
              ) : (
                <View className="w-12 h-12 rounded-full mr-3 bg-primary/20 items-center justify-center">
                  <MaterialIcons name="person" size={24} color="#4648d4" />
                </View>
              )}
              <View className="flex-1">
                <Text className="text-base font-bold text-on-surface">{member.profiles?.name || 'Anonymous'}</Text>
                <Text className="text-xs text-on-surface-variant">{member.profiles?.college_name || 'University'}</Text>
              </View>
              <View className="bg-primary/10 px-3 py-1 rounded-full">
                <Text className="text-primary text-xs font-bold">{member.role}</Text>
              </View>
            </View>
          ))
        )}
      </View>

      {/* AI Recommended Teammates */}
      <View className="mb-8">
        <View className="flex-row items-center justify-between mb-4">
          <View className="flex-row items-center">
            <MaterialIcons name="auto-awesome" size={20} color={isDark ? '#bec2ff' : '#4648d4'} className="mr-2" />
            <Text className="text-xl font-bold text-on-surface">Recommended Candidates</Text>
          </View>
        </View>

        {recommendedTeammates.length === 0 ? (
          <Text className="text-on-surface-variant text-sm">No recommended candidates at this time.</Text>
        ) : (
          recommendedTeammates.map(candidate => (
            <View key={candidate.id} className="mb-4 rounded-3xl overflow-hidden border border-outline/20 bg-surface">
              <BlurView intensity={isDark ? 30 : 60} tint={isDark ? 'dark' : 'light'}>
                <View className="p-4">
                  <View className="flex-row items-center mb-3">
                    {candidate.avatar_url ? (
                      <Image source={{ uri: candidate.avatar_url }} className="w-12 h-12 rounded-full mr-3 bg-surface-variant" />
                    ) : (
                      <View className="w-12 h-12 rounded-full mr-3 bg-primary/20 items-center justify-center">
                        <MaterialIcons name="person" size={24} color="#4648d4" />
                      </View>
                    )}
                    <View className="flex-1">
                      <Text className="text-base font-bold text-on-surface">{candidate.name}</Text>
                      <Text className="text-xs text-primary font-medium">{candidate.department || 'Student'} • {candidate.college_name}</Text>
                    </View>
                  </View>

                  {candidate.bio ? (
                    <Text className="text-xs text-on-surface-variant mb-3" numberOfLines={2}>{candidate.bio}</Text>
                  ) : null}

                  <TouchableOpacity 
                    onPress={() => Alert.alert('Invite Sent', `An invitation has been sent to ${candidate.name}!`)}
                    className="bg-primary/10 py-2 rounded-xl items-center border border-primary/20"
                  >
                    <Text className="text-primary font-bold text-xs">Invite to Project</Text>
                  </TouchableOpacity>
                </View>
              </BlurView>
            </View>
          ))
        )}
      </View>

      <View className="h-16" />
    </ScrollView>
  );
}
