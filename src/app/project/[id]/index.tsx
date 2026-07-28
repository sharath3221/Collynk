import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, Alert, TouchableOpacity } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { supabase } from '../../../lib/supabase';
import { MaterialIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useColorScheme } from 'nativewind';

export default function ProjectOverviewScreen() {
  const { id } = useLocalSearchParams();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  
  const [project, setProject] = useState<any>(null);
  const [progress, setProgress] = useState({ completed: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  useEffect(() => {
    fetchInitialData();
  }, [id]);

  const fetchInitialData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUserId(user?.id || null);
      
      await Promise.all([fetchProjectDetails(), fetchProgress()]);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const fetchProjectDetails = async () => {
    try {
      const { data, error } = await supabase
        .from('projects')
        .select(`
          *,
          creator:creator_id (name, college_name),
          members:project_members (id, user_id, role, profiles (name))
        `)
        .eq('id', id)
        .single();
      
      if (error) throw error;
      setProject(data);
    } catch (error) {
      console.error('Error fetching project details:', error);
    }
  };

  const fetchProgress = async () => {
    try {
      const { data, error } = await supabase
        .from('project_tasks')
        .select('status')
        .eq('project_id', id);

      if (error) throw error;
      
      const total = data.length;
      const completed = data.filter(t => t.status === 'Completed').length;
      setProgress({ total, completed });
    } catch (error) {
      console.error('Error fetching progress:', error);
    }
  };

  const handleCompleteProject = async () => {
    if (!currentUserId) return;
    
    try {
      // 1. Update project status
      const { error: updateError } = await supabase
        .from('projects')
        .update({ status: 'Completed' })
        .eq('id', id);
        
      if (updateError) throw updateError;

      // 2. Add to portfolio for the creator
      const { error: portfolioError } = await supabase
        .from('project_portfolio')
        .insert({
          project_id: id,
          user_id: currentUserId,
          custom_role: 'Creator & Lead',
          custom_description: 'Led the successful completion of this project from end to end.',
        });

      if (portfolioError && portfolioError.code !== '23505') { // Ignore unique violation if already added
        console.error('Error adding to portfolio:', portfolioError);
      }

      Alert.alert('Success', 'Project completed and added to your Portfolio!');
      
      // Refresh
      fetchProjectDetails();
    } catch (error) {
      console.error('Error completing project:', error);
      Alert.alert('Error', 'Failed to complete project.');
    }
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color={isDark ? '#bec2ff' : '#4648d4'} />
      </View>
    );
  }

  if (!project) {
    return (
      <View className="flex-1 items-center justify-center">
        <Text className="text-on-surface">Project not found.</Text>
      </View>
    );
  }

  const percentComplete = progress.total === 0 ? 0 : Math.round((progress.completed / progress.total) * 100);

  return (
    <ScrollView className="flex-1 px-4 py-6" showsVerticalScrollIndicator={false}>
      {/* Title & Status */}
      <View className="mb-6">
        <Text className="text-3xl font-bold text-on-surface mb-2">{project.title}</Text>
        <View className="flex-row items-center">
          <View className={`px-3 py-1 rounded-full ${project.status === 'Completed' ? 'bg-[#4CAF50]/20' : 'bg-primary/20'}`}>
            <Text className={`text-xs font-bold ${project.status === 'Completed' ? 'text-[#4CAF50]' : 'text-primary'}`}>{project.status}</Text>
          </View>
          <Text className="text-on-surface-variant text-sm ml-3">Created by {project.creator?.name}</Text>
        </View>
      </View>

      {/* Progress Tracker */}
      <View className="mb-8 bg-surface rounded-3xl p-5 border border-outline/20">
        <View className="flex-row justify-between items-end mb-2">
          <Text className="text-lg font-bold text-on-surface">Overall Progress</Text>
          <Text className="text-sm font-bold text-primary">{percentComplete}%</Text>
        </View>
        <View className="h-3 bg-surface-variant rounded-full overflow-hidden">
          <View 
            className="h-full bg-primary rounded-full" 
            style={{ width: `${percentComplete}%` }} 
          />
        </View>
        <Text className="text-xs text-on-surface-variant mt-2 text-right">
          {progress.completed} of {progress.total} tasks completed
        </Text>
      </View>

      {/* Description */}
      <View className="mb-8">
        <Text className="text-lg font-bold text-on-surface mb-2">Description</Text>
        <Text className="text-base text-on-surface-variant leading-6">{project.description}</Text>
      </View>

      {/* Details Grid */}
      <View className="flex-row flex-wrap justify-between mb-8">
        <View className="w-[48%] bg-surface rounded-2xl p-4 mb-4 border border-outline/20">
          <MaterialIcons name="category" size={24} color={isDark ? '#bec2ff' : '#4648d4'} className="mb-2" />
          <Text className="text-xs text-on-surface-variant mb-1">Category</Text>
          <Text className="font-bold text-on-surface">{project.category}</Text>
        </View>
        <View className="w-[48%] bg-surface rounded-2xl p-4 mb-4 border border-outline/20">
          <MaterialIcons name="fitness-center" size={24} color={isDark ? '#bec2ff' : '#4648d4'} className="mb-2" />
          <Text className="text-xs text-on-surface-variant mb-1">Difficulty</Text>
          <Text className="font-bold text-on-surface">{project.difficulty}</Text>
        </View>

        <View className="w-[48%] bg-surface rounded-2xl p-4 mb-4 border border-outline/20">
          <MaterialIcons name="groups" size={24} color={isDark ? '#bec2ff' : '#4648d4'} className="mb-2" />
          <Text className="text-xs text-on-surface-variant mb-1">Members</Text>
          <Text className="font-bold text-on-surface">{project.members?.length} / {project.max_members || '∞'}</Text>
        </View>
      </View>
      
      {currentUserId === project.creator_id && project.status !== 'Completed' && (
        <TouchableOpacity 
          onPress={handleCompleteProject}
          className="bg-primary rounded-full py-4 mt-8 items-center"
        >
          <Text className={`${isDark ? 'text-[#1a1a1a]' : 'text-white'} font-bold text-lg`}>Complete & Publish to Portfolio</Text>
        </TouchableOpacity>
      )}
      
      <View className="h-20" />
    </ScrollView>
  );
}
