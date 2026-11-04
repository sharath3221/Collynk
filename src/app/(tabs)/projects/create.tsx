import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Switch, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { supabase } from '../../../lib/supabase';

export default function CreateProjectScreen() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Web');
  const [difficulty, setDifficulty] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Intermediate');
  const [maxMembers, setMaxMembers] = useState(5);
  const [remoteOnly, setRemoteOnly] = useState(true);
  const [notionUrl, setNotionUrl] = useState('');
  const [zoomUrl, setZoomUrl] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCreate = async (status: 'Recruiting' | 'Draft' = 'Recruiting') => {
    if (!title.trim() || !description.trim()) {
      Alert.alert('Missing Fields', 'Please enter a project title and description.');
      return;
    }

    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .from('projects')
        .insert({
          title,
          description,
          category,
          difficulty,
          max_members: maxMembers,
          remote_only: remoteOnly,
          creator_id: user.id,
          status,
          visibility: 'Public',
          ...(notionUrl.trim() ? { notion_url: notionUrl.trim() } : {}),
          ...(zoomUrl.trim() ? { zoom_meeting_url: zoomUrl.trim() } : {}),
        })
        .select()
        .single();

      if (error) throw error;

      // Automatically add the creator as an admin member
      await supabase.from('project_members').insert({
        project_id: data.id,
        user_id: user.id,
        role: 'Admin'
      });

      Alert.alert('Success', 'Project created successfully!');
      router.back();
    } catch (error: any) {
      console.error(error);
      Alert.alert('Error', error.message || 'Failed to create project');
    } finally {
      setLoading(false);
    }
  };

  const categories = ['Web', 'Mobile', 'AI', 'Game Dev', 'IoT', 'Startup'];
  const difficulties = ['Beginner', 'Intermediate', 'Advanced'] as const;

  return (
    <KeyboardAvoidingView 
      style={{ flex: 1 }} 
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View className="flex-1 bg-surface" style={{ paddingTop: insets.top }}>
        {/* Header */}
        <View className="flex-row items-center justify-between px-5 py-4 border-b border-surface-variant">
          <View className="flex-row items-center">
            <TouchableOpacity onPress={() => router.back()} className="p-2 -ml-2 rounded-full">
              <MaterialIcons name="close" size={24} color={isDark ? '#fff' : '#000'} />
            </TouchableOpacity>
            <Text className="text-[18px] font-bold text-on-surface ml-2">Create Project</Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 100 }}>
          
          <View className="mb-6 rounded-2xl overflow-hidden bg-surface-variant/10">
            <BlurView intensity={isDark ? 20 : 50} tint={isDark ? 'dark' : 'light'} className="p-5">
              
              <Text className="text-on-surface font-semibold mb-2">Project Name</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="E.g., AI Resume Analyzer"
                placeholderTextColor={isDark ? '#908fa0' : '#888'}
                className={`bg-surface-variant/50 text-on-surface px-4 py-3 rounded-lg border mb-5 ${isDark ? 'border-[#333333]' : 'border-[#e0e0e0]'}`}
              />

              <Text className="text-on-surface font-semibold mb-2">Description</Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="What is this project about?"
                placeholderTextColor={isDark ? '#908fa0' : '#888'}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                className={`bg-surface-variant/50 text-on-surface px-4 py-3 rounded-lg border mb-5 min-h-[100px] ${isDark ? 'border-[#333333]' : 'border-[#e0e0e0]'}`}
              />

              <Text className="text-on-surface font-semibold mb-2">Category</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-5">
                {categories.map(c => (
                  <TouchableOpacity
                    key={c}
                    onPress={() => setCategory(c)}
                    className={`px-4 py-2 rounded-full mr-2 border ${category === c ? 'bg-primary border-primary' : `bg-surface ${isDark ? 'border-[#333333]' : 'border-[#e0e0e0]'}`}`}
                  >
                    <Text className={`font-medium ${category === c ? (isDark ? 'text-[#1a1a1a]' : 'text-white') : 'text-on-surface-variant'}`}>{c}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text className="text-on-surface font-semibold mb-2">Difficulty</Text>
              <View className={`flex-row bg-surface-variant/50 p-1 rounded-lg border mb-5 ${isDark ? 'border-[#333333]' : 'border-[#e0e0e0]'}`}>
                {difficulties.map(d => (
                  <TouchableOpacity
                    key={d}
                    onPress={() => setDifficulty(d)}
                    className={`flex-1 py-2 items-center rounded-md ${difficulty === d ? 'bg-primary' : 'bg-transparent'}`}
                  >
                    <Text className={`font-medium ${difficulty === d ? (isDark ? 'text-[#1a1a1a]' : 'text-white') : 'text-on-surface'}`}>{d}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View className={`flex-row items-center justify-between mb-5 bg-surface-variant/30 p-4 rounded-lg border ${isDark ? 'border-[#333333]' : 'border-[#e0e0e0]'}`}>
                <Text className="text-on-surface font-semibold">Maximum Members</Text>
                <View className="flex-row items-center">
                  <TouchableOpacity 
                    onPress={() => setMaxMembers(m => Math.max(1, m - 1))}
                    className="w-8 h-8 rounded-full bg-surface items-center justify-center border border-outline/20"
                  >
                    <MaterialIcons name="remove" size={16} color={isDark ? '#fff' : '#000'} />
                  </TouchableOpacity>
                  <Text className="text-on-surface font-bold text-lg mx-4">{maxMembers}</Text>
                  <TouchableOpacity 
                    onPress={() => setMaxMembers(m => Math.min(20, m + 1))}
                    className="w-8 h-8 rounded-full bg-surface items-center justify-center border border-outline/20"
                  >
                    <MaterialIcons name="add" size={16} color={isDark ? '#fff' : '#000'} />
                  </TouchableOpacity>
                </View>
              </View>

              <View className={`flex-row items-center justify-between bg-surface-variant/30 p-4 rounded-lg border mb-5 ${isDark ? 'border-[#333333]' : 'border-[#e0e0e0]'}`}>
                <View>
                  <Text className="text-on-surface font-semibold">Remote Only</Text>
                  <Text className="text-on-surface-variant text-xs">Is this an online-only project?</Text>
                </View>
                <Switch 
                  value={remoteOnly} 
                  onValueChange={setRemoteOnly}
                  trackColor={{ false: '#464554', true: '#4648d4' }}
                  thumbColor={'#fff'}
                />
              </View>

              {/* Notion Workspace URL (Optional) */}
              <View className="mb-5">
                <View className="flex-row items-center mb-1.5">
                  <View 
                    className="w-5 h-5 rounded-md items-center justify-center mr-2 border"
                    style={{
                      backgroundColor: isDark ? '#26262b' : '#000000',
                      borderColor: isDark ? '#444' : '#222',
                    }}
                  >
                    <Text className="text-white font-extrabold text-[10px]" style={{ fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif' }}>
                      N
                    </Text>
                  </View>
                  <Text className="text-on-surface font-semibold">Notion Workspace URL</Text>
                  <Text className="text-on-surface-variant text-xs ml-1">(Optional)</Text>
                </View>
                <TextInput
                  value={notionUrl}
                  onChangeText={setNotionUrl}
                  placeholder="https://www.notion.so/my-workspace/..."
                  placeholderTextColor={isDark ? '#908fa0' : '#888'}
                  autoCapitalize="none"
                  className={`bg-surface-variant/50 text-on-surface px-4 py-3 rounded-lg border ${isDark ? 'border-[#333333]' : 'border-[#e0e0e0]'}`}
                />
              </View>

              {/* Zoom Meeting URL (Optional) */}
              <View className="mb-2">
                <View className="flex-row items-center mb-1.5">
                  <View className="w-5 h-5 rounded-md bg-[#2D8CFF] items-center justify-center mr-2">
                    <MaterialIcons name="videocam" size={14} color="#fff" />
                  </View>
                  <Text className="text-on-surface font-semibold">Default Zoom Meeting Link</Text>
                  <Text className="text-on-surface-variant text-xs ml-1">(Optional)</Text>
                </View>
                <TextInput
                  value={zoomUrl}
                  onChangeText={setZoomUrl}
                  placeholder="https://zoom.us/j/1234567890"
                  placeholderTextColor={isDark ? '#908fa0' : '#888'}
                  autoCapitalize="none"
                  className={`bg-surface-variant/50 text-on-surface px-4 py-3 rounded-lg border ${isDark ? 'border-[#333333]' : 'border-[#e0e0e0]'}`}
                />
              </View>

            </BlurView>
          </View>
        </ScrollView>

        {/* Bottom Actions */}
        <View className="px-5 py-4 border-t border-surface-variant flex-row" style={{ paddingBottom: Platform.OS === 'android' ? 80 : 16 }}>
          <TouchableOpacity 
            className="flex-1 py-3 rounded-full border border-primary mr-2 items-center justify-center"
          >
            <Text className="text-primary font-bold">Save Draft</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            onPress={() => handleCreate('Recruiting')}
            disabled={loading}
            className="flex-1 py-3 rounded-full bg-primary ml-2 items-center justify-center"
          >
            {loading ? (
              <Text className={`${isDark ? 'text-[#1a1a1a]' : 'text-white'} font-bold`}>Publishing...</Text>
            ) : (
              <Text className={`${isDark ? 'text-[#1a1a1a]' : 'text-white'} font-bold`}>Publish Project</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
