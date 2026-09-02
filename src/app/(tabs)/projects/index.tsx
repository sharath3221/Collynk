import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, RefreshControl } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { supabase } from '../../../lib/supabase';
import { Project } from '../../../types/project';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Alert } from 'react-native';
import TeammatesTab from './components/TeammatesTab';
import MyProjectsTab from './components/MyProjectsTab';
import PortfolioTab from './components/PortfolioTab';
import { ScreenHeader } from '../../../components/ui/ScreenHeader';
import { Card } from '../../../components/ui/Card';
import { Avatar } from '../../../components/ui/Avatar';
import { Chip } from '../../../components/ui/Chip';
import { EmptyState } from '../../../components/ui/EmptyState';
import { SkeletonProjectCard } from '../../../components/ui/SkeletonLoader';
import { Colors } from '../../../constants/design-tokens';

const CATEGORIES = ['All', 'Hackathon', 'Startup', 'Web', 'AI', 'Mobile'];

export default function ProjectsDiscoverScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab] = useState<'Discover' | 'My Projects' | 'Portfolio'>('Discover');
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchProjects = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from('projects')
        .select('*, creator:creator_id (id, name, college_name), roles:project_roles (id, title, required_skills, is_filled), members:project_members (id, user_id, role)')
        .order('created_at', { ascending: false });

      if (!error && data) {
        if (user) {
          setProjects(data.filter((p: any) => p.creator_id !== user.id && !p.members?.some((m: any) => m.user_id === user.id)));
        } else {
          setProjects(data as any);
        }
      }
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
      const { error } = await supabase.from('project_join_requests').insert({ project_id: projectId, user_id: user.id, status: 'Pending' });
      if (error) throw error;
      Alert.alert('Success', 'Join request sent!');
    } catch (error: any) {
      if (error.code === '23505') Alert.alert('Already Applied', 'You have already sent a join request for this project.');
      else Alert.alert('Error', 'Failed to send join request.');
    }
  };

  useEffect(() => { fetchProjects(); }, [fetchProjects]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchProjects();
  };

  const displayedProjects = React.useMemo(() => {
    if (selectedCategory === 'All') return projects;
    const cat = selectedCategory.toLowerCase();
    return projects.filter(p => 
      p.category?.toLowerCase() === cat ||
      p.title?.toLowerCase().includes(cat) ||
      p.roles?.some((r: any) => r.title?.toLowerCase().includes(cat))
    );
  }, [projects, selectedCategory]);

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <ScreenHeader
        title="Projects Hub"
        rightActions={
          <TouchableOpacity 
            onPress={() => router.push('/projects/create')}
            className="w-10 h-10 bg-primary/10 rounded-full items-center justify-center"
          >
            <MaterialIcons name="add" size={24} color={Colors.primary} />
          </TouchableOpacity>
        }
      />

      <View className="px-5 pt-3 pb-2 border-b border-outline-variant/10">
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View className="flex-row gap-2">
            {['Discover', 'My Projects', 'Portfolio'].map((tab) => (
              <Chip
                key={tab}
                label={tab}
                selected={activeTab === tab}
                onPress={() => setActiveTab(tab as any)}
                variant={activeTab === tab ? 'filled' : 'outlined'}
              />
            ))}
          </View>
        </ScrollView>
      </View>

      <View className="flex-1">
        {activeTab === 'Discover' && (
          <ScrollView
            contentContainerStyle={{ padding: 20, paddingBottom: 100 }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
          >
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-6 -mx-5 px-5">
              <View className="flex-row gap-2">
                <View className="flex-row items-center bg-surface-variant px-3 py-1.5 rounded-full mr-1">
                  <MaterialIcons name="tune" size={16} color={Colors.onSurfaceVariant} />
                  <Text className="text-on-surface-variant ml-1 font-semibold text-[13px]">Filters</Text>
                </View>
                {CATEGORIES.map(filter => (
                  <Chip
                    key={filter}
                    label={filter}
                    selected={selectedCategory === filter}
                    onPress={() => setSelectedCategory(filter)}
                    variant={selectedCategory === filter ? 'filled' : 'tonal'}
                    color="secondary"
                  />
                ))}
              </View>
            </ScrollView>

            <View className="gap-4">
              {loading && !refreshing ? (
                <>
                  <SkeletonProjectCard />
                  <SkeletonProjectCard />
                </>
              ) : displayedProjects.length === 0 ? (
                <EmptyState
                  emoji="🚀"
                  title="No projects found"
                  description="Try selecting a different filter or create a new project!"
                />
              ) : (
                displayedProjects.map(project => (
                  <Card key={project.id} variant="elevated" padding="lg">
                    <View className="flex-row justify-between items-start mb-3">
                      <View className="flex-1 pr-4">
                        <Text className="text-[18px] font-bold text-on-surface mb-1">{project.title}</Text>
                        <Text className="text-[13px] font-semibold text-primary">{project.category} • {project.difficulty}</Text>
                      </View>
                      <TouchableOpacity className="p-1.5 bg-surface-variant rounded-full">
                        <MaterialIcons name="bookmark-border" size={20} color={Colors.primary} />
                      </TouchableOpacity>
                    </View>
                    
                    <Text className="text-[14px] text-on-surface-variant mb-4 leading-relaxed" numberOfLines={3}>
                      {project.description}
                    </Text>

                    <View className="flex-row flex-wrap gap-2 mb-4">
                      {project.roles?.map(role => (
                        <View key={role.id} className="bg-surface px-3 py-1.5 rounded-lg border border-outline-variant/20">
                          <Text className="text-[11px] font-bold text-on-surface">{role.title}</Text>
                        </View>
                      ))}
                    </View>

                    <View className="flex-row items-center justify-between pt-4 border-t border-outline-variant/15">
                      <View className="flex-row items-center gap-2">
                        <Avatar uri={project.creator?.avatar_url} name={project.creator?.name} size="xs" />
                        <View>
                          <Text className="text-[12px] font-bold text-on-surface">{project.creator?.name || 'Anonymous'}</Text>
                          <Text className="text-[10px] text-on-surface-variant">{project.creator?.college_name || 'University'}</Text>
                        </View>
                      </View>
                      <TouchableOpacity 
                        onPress={() => handleJoinProject(project.id)}
                        className="flex-row items-center bg-primary/10 px-4 py-2 rounded-full"
                      >
                        <Text className="text-primary font-bold text-[13px] mr-1">Apply</Text>
                        <MaterialIcons name="arrow-forward" size={14} color={Colors.primary} />
                      </TouchableOpacity>
                    </View>
                  </Card>
                ))
              )}
            </View>
          </ScrollView>
        )}
        
        {activeTab === 'My Projects' && <MyProjectsTab />}
        {activeTab === 'Portfolio' && <PortfolioTab />}
      </View>
    </View>
  );
}
