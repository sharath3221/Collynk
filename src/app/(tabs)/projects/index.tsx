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
          setProjects(
            data.filter(
              (p: any) =>
                p.status !== 'Draft' &&
                p.status !== 'Cancelled' &&
                p.creator_id !== user.id &&
                !p.members?.some((m: any) => m.user_id === user.id && m.membership_status === 'Active')
            )
          );
        } else {
          setProjects(data.filter((p: any) => p.status !== 'Draft' && p.status !== 'Cancelled') as any);
        }
      }
    } catch (error) {
      console.error('Error fetching projects:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const handleJoinProject = (projectId: string) => {
    router.push(`/project/join/${projectId}` as any);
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
          <View className="flex-row items-center gap-2">
            <TouchableOpacity
              onPress={() => router.push('/commitments' as any)}
              className="px-3 h-10 bg-secondary/10 rounded-full items-center justify-center flex-row gap-1"
            >
              <MaterialIcons name="account-balance-wallet" size={18} color={Colors.secondary} />
              <Text className="text-[12px] font-bold text-secondary">Deposits</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              onPress={() => router.push('/projects/create')}
              className="w-10 h-10 bg-primary/10 rounded-full items-center justify-center"
            >
              <MaterialIcons name="add" size={24} color={Colors.primary} />
            </TouchableOpacity>
          </View>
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
                        <Text className="text-[13px] font-semibold text-primary">
                          {project.category} • {project.difficulty} • {project.project_duration || 'Flexible'}
                        </Text>
                      </View>
                      <View
                        className={`px-3 py-1.5 rounded-full ${
                          project.deposit_required && (project.commitment_deposit_amount || 0) > 0
                            ? 'bg-warning/15 border border-warning/30'
                            : 'bg-success/15 border border-success/30'
                        }`}
                      >
                        <Text
                          className={`text-[11px] font-bold ${
                            project.deposit_required && (project.commitment_deposit_amount || 0) > 0
                              ? 'text-warning'
                              : 'text-success'
                          }`}
                        >
                          {project.deposit_required && (project.commitment_deposit_amount || 0) > 0
                            ? `₹${project.commitment_deposit_amount} Refundable`
                            : 'Free (₹0)'}
                        </Text>
                      </View>
                    </View>
                    
                    <Text className="text-[14px] text-on-surface-variant mb-4 leading-relaxed" numberOfLines={3}>
                      {project.description}
                    </Text>

                    <View className="flex-row flex-wrap gap-2 mb-4">
                      {project.roles?.map(role => (
                        <View
                          key={role.id}
                          className={`px-3 py-1.5 rounded-lg border ${
                            role.is_filled ? 'bg-surface border-outline-variant/20 opacity-60' : 'bg-primary/5 border-primary/25'
                          }`}
                        >
                          <Text className="text-[11px] font-bold text-on-surface">
                            {role.title}{!role.is_filled ? ' (Open)' : ' (Filled)'}
                          </Text>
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
                        className="flex-row items-center bg-primary px-4 py-2 rounded-full"
                      >
                        <Text className="text-white font-bold text-[13px] mr-1">Join Project</Text>
                        <MaterialIcons name="arrow-forward" size={14} color="#ffffff" />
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
