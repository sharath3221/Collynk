import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, RefreshControl, ActivityIndicator, Image } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { useRouter } from 'expo-router';
import { supabase } from '../../../lib/supabase';
import { Project } from '../../../types/project';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Alert } from 'react-native';
import { BlurView } from 'expo-blur';
import TeammatesTab from './components/TeammatesTab';
import MyProjectsTab from './components/MyProjectsTab';
import PortfolioTab from './components/PortfolioTab';

export default function ProjectsDiscoverScreen() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab] = useState<'Discover' | 'Teammates' | 'My Projects' | 'Portfolio'>('Discover');
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchProjects = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('projects')
        .select(`
          *,
          creator:creator_id (id, name, college_name),
          roles:project_roles (id, title, required_skills, is_filled),
          members:project_members (id, user_id, role)
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setProjects(data as any);
    } catch (error) {
      console.error('Error fetching projects:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const handleJoinProject = async (projectId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert('Error', 'You must be logged in to join a project.');
        return;
      }

      const { error } = await supabase
        .from('project_join_requests')
        .insert({
          project_id: projectId,
          user_id: user.id,
          status: 'Pending',
        });

      if (error) throw error;
      Alert.alert('Success', 'Join request sent! The project creator will review it.');
    } catch (error: any) {
      if (error.code === '23505') {
        Alert.alert('Already Applied', 'You have already sent a join request for this project.');
      } else {
        console.error('Error joining project:', error);
        Alert.alert('Error', 'Failed to send join request.');
      }
    }
  };

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchProjects();
  }, [fetchProjects]);

  const tabs = ['Discover', 'Teammates', 'My Projects', 'Portfolio'] as const;

  return (
    <View className="flex-1 bg-surface" style={{ paddingTop: insets.top }}>
      {/* Header & Tabs */}
      <View className="px-5 pb-2">
        <View className="flex-row justify-between items-center mb-4">
          <Text className="text-3xl font-bold text-on-surface">Projects Hub</Text>
          <TouchableOpacity 
            onPress={() => router.push('/projects/create')}
            className="w-10 h-10 bg-primary/20 rounded-full items-center justify-center border border-primary/30"
          >
            <MaterialIcons name="add" size={24} color={isDark ? '#bec2ff' : '#4648d4'} />
          </TouchableOpacity>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-2">
          {tabs.map((tab) => (
            <TouchableOpacity
              key={tab}
              onPress={() => setActiveTab(tab)}
              className={`mr-3 px-5 py-2 rounded-full border ${
                activeTab === tab 
                  ? 'bg-primary border-primary' 
                  : 'bg-surface-variant border-outline/30'
              }`}
            >
              <Text className={`font-semibold ${activeTab === tab ? (isDark ? 'text-[#1a1a1a]' : 'text-white') : 'text-on-surface-variant'}`}>
                {tab}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Main Content */}
      <View className="flex-1">
        {activeTab === 'Discover' && (
          <ScrollView
            contentContainerStyle={{ padding: 20, paddingBottom: 100 }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={isDark ? '#fff' : '#000'} />}
          >
            {/* Filters Row */}
            <View className="flex-row items-center mb-6">
              <TouchableOpacity className="flex-row items-center bg-surface-variant px-4 py-2 rounded-lg mr-2 border border-outline/20">
                <MaterialIcons name="tune" size={20} color={isDark ? '#fff' : '#000'} />
                <Text className="text-on-surface ml-2 font-medium">Filters</Text>
              </TouchableOpacity>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {['Hackathon', 'Startup', 'Web', 'AI', 'Mobile'].map(filter => (
                  <View key={filter} className="bg-primary/10 px-4 py-2 rounded-lg mr-2 border border-primary/20">
                    <Text className="text-primary font-medium">{filter}</Text>
                  </View>
                ))}
              </ScrollView>
            </View>

            {loading && !refreshing ? (
              <ActivityIndicator size="large" color="#4648d4" className="mt-10" />
            ) : projects.length === 0 ? (
              <View className="items-center justify-center mt-20">
                <MaterialIcons name="rocket-launch" size={64} color={isDark ? '#333' : '#ddd'} />
                <Text className="text-on-surface-variant text-lg font-medium mt-4">No projects found</Text>
                <Text className="text-on-surface-variant text-sm mt-1 text-center">Be the first to create a project and invite others!</Text>
              </View>
            ) : (
              projects.map(project => (
                <View key={project.id} className="mb-5 rounded-3xl overflow-hidden border border-outline/20 bg-surface-variant/50">
                  <BlurView intensity={isDark ? 30 : 60} tint={isDark ? 'dark' : 'light'}>
                    <View className="p-5">
                      <View className="flex-row justify-between items-start mb-3">
                      <View className="flex-1">
                        <Text className="text-lg font-bold text-on-surface mb-1">{project.title}</Text>
                        <Text className="text-sm text-primary font-medium">{project.category} • {project.difficulty}</Text>
                      </View>
                      <TouchableOpacity className="p-2 bg-surface-variant rounded-full">
                        <MaterialIcons name="bookmark-border" size={22} color={isDark ? '#bec2ff' : '#4648d4'} />
                      </TouchableOpacity>
                    </View>
                    
                    <Text className="text-on-surface-variant mb-4" numberOfLines={3}>
                      {project.description}
                    </Text>

                    <View className="flex-row flex-wrap mb-4">
                      {project.roles?.map(role => (
                        <View key={role.id} className="bg-surface px-3 py-1.5 rounded-md mr-2 mb-2 border border-outline/20">
                          <Text className="text-xs text-on-surface font-medium">{role.title}</Text>
                        </View>
                      ))}
                    </View>

                    <View className="flex-row items-center justify-between mt-2 pt-4 border-t border-outline/20">
                      <View className="flex-row items-center">
                        {project.creator?.avatar_url ? (
                          <Image source={{ uri: project.creator.avatar_url }} className="w-8 h-8 rounded-full bg-surface-variant" />
                        ) : (
                          <View className="w-8 h-8 rounded-full bg-primary/20 items-center justify-center">
                            <MaterialIcons name="person" size={16} color="#4648d4" />
                          </View>
                        )}
                        <View className="ml-2">
                          <Text className="text-xs text-on-surface font-semibold">{project.creator?.name || 'Anonymous'}</Text>
                          <Text className="text-[10px] text-on-surface-variant">{project.creator?.college_name || 'University'}</Text>
                        </View>
                      </View>

                      <TouchableOpacity 
                        onPress={() => handleJoinProject(project.id)}
                        className="flex-row items-center bg-primary px-4 py-2 rounded-full"
                      >
                        <Text className={`${isDark ? 'text-[#1a1a1a]' : 'text-white'} font-bold text-sm mr-1`}>Join Project</Text>
                        <MaterialIcons name="arrow-forward" size={16} color={isDark ? '#1a1a1a' : '#fff'} />
                      </TouchableOpacity>
                      </View>
                    </View>
                  </BlurView>
                </View>
              ))
            )}
          </ScrollView>
        )}
        
        {activeTab === 'Teammates' && (
          <View className="flex-1 px-5 pt-4">
            <TeammatesTab />
          </View>
        )}

        {activeTab === 'My Projects' && (
          <View className="flex-1 px-5 pt-4">
            <MyProjectsTab />
          </View>
        )}

        {activeTab === 'Portfolio' && (
          <View className="flex-1 px-5 pt-4">
            <PortfolioTab />
          </View>
        )}

        {activeTab !== 'Discover' && activeTab !== 'Teammates' && activeTab !== 'My Projects' && activeTab !== 'Portfolio' && (
          <View className="flex-1 items-center justify-center">
            <MaterialIcons name="construction" size={64} color={isDark ? '#333' : '#ddd'} />
            <Text className="text-on-surface-variant text-lg font-medium mt-4">Coming Soon</Text>
            <Text className="text-on-surface-variant text-sm mt-1 text-center">We're building this section right now!</Text>
          </View>
        )}
      </View>
    </View>
  );
}
