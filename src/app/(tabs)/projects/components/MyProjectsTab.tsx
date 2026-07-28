import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { BlurView } from 'expo-blur';
import { useColorScheme } from 'nativewind';
import { MaterialIcons } from '@expo/vector-icons';
import { supabase } from '../../../../lib/supabase';
import { useRouter } from 'expo-router';

export default function MyProjectsTab() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMyProjects();
  }, []);

  const fetchMyProjects = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Fetch projects where I am the creator OR I am a member
      const { data, error } = await supabase
        .from('projects')
        .select(`
          *,
          members:project_members!inner (user_id)
        `)
        .eq('members.user_id', user.id);

      if (error) throw error;
      setProjects(data || []);
    } catch (error) {
      console.error('Error fetching my projects:', error);
    } finally {
      setLoading(false);
    }
  };

  const renderProjectCard = ({ item }: { item: any }) => (
    <TouchableOpacity 
      className="mb-4 rounded-3xl overflow-hidden border border-outline/30"
      onPress={() => router.push(`/project/${item.id}`)}
    >
      <BlurView 
        intensity={isDark ? 30 : 60} 
        tint={isDark ? 'dark' : 'light'} 
      >
        <View className="p-5">
          <View className="flex-row justify-between items-start mb-2">
          <View className="flex-1">
            <Text className="text-lg font-bold text-on-surface mb-1">{item.title}</Text>
            <Text className="text-sm text-on-surface-variant" numberOfLines={2}>{item.description}</Text>
          </View>
          <View className="bg-primary/20 p-2 rounded-full ml-3">
            <MaterialIcons name="chevron-right" size={24} color={isDark ? '#bec2ff' : '#4648d4'} />
          </View>
        </View>

        <View className="flex-row items-center mt-4 pt-4 border-t border-outline/20">
          <View className="flex-1 flex-row items-center">
            <MaterialIcons name="group" size={16} color={isDark ? '#bec2ff' : '#4648d4'} />
            <Text className="text-xs text-on-surface-variant ml-2 font-medium">Workspace</Text>
          </View>
          <View className={`px-3 py-1 rounded-full ${item.status === 'Completed' ? 'bg-[#4CAF50]/20' : 'bg-[#FFC107]/20'}`}>
            <Text className={`text-[10px] font-bold ${item.status === 'Completed' ? 'text-[#4CAF50]' : 'text-[#FFC107]'}`}>{item.status}</Text>
          </View>
        </View>
        </View>
      </BlurView>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center py-20">
        <ActivityIndicator size="large" color={isDark ? '#bec2ff' : '#4648d4'} />
      </View>
    );
  }

  return (
    <View className="flex-1">
      <FlatList
        data={projects}
        keyExtractor={(item) => item.id}
        renderItem={renderProjectCard}
        contentContainerStyle={{ paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View className="items-center justify-center py-10">
            <MaterialIcons name="folder-open" size={48} color={isDark ? '#444' : '#ccc'} />
            <Text className="text-on-surface-variant text-base mt-4">You are not in any projects.</Text>
          </View>
        }
      />
    </View>
  );
}
