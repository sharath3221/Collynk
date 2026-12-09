import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, KeyboardAvoidingView, Platform } from 'react-native';
import { Slot, useLocalSearchParams, useRouter, useSegments } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { supabase } from '../../../lib/supabase';
import { ZoomMeetingModal } from '../../../components/project/ZoomMeetingModal';
import { ContinuityDashboardModal } from '../../../components/continuity/ContinuityDashboardModal';

export default function ProjectWorkspaceLayout() {
  const { id } = useLocalSearchParams();
  const projectId = Array.isArray(id) ? id[0] : (id as string);
  const router = useRouter();
  const segments = useSegments();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [zoomModalVisible, setZoomModalVisible] = useState(false);
  const [continuityModalVisible, setContinuityModalVisible] = useState(false);
  const [projectTitle, setProjectTitle] = useState('Project');

  useEffect(() => {
    async function loadTitle() {
      if (!projectId) return;
      try {
        const { data } = await supabase
          .from('projects')
          .select('title')
          .eq('id', projectId)
          .single();
        if (data?.title) setProjectTitle(data.title);
      } catch (e) {
        // ignore
      }
    }
    loadTitle();
  }, [projectId]);

  // Determine current active tab from URL segments
  // Typical segments: ['project', '[id]', 'index'] or ['project', '[id]', 'chat']
  const currentRoute = segments[segments.length - 1];
  
  const tabs = [
    { name: 'Overview', route: 'index', icon: 'dashboard' },
    { name: 'Chat', route: 'chat', icon: 'chat' },
    { name: 'Tasks', route: 'tasks', icon: 'check-circle' },
    { name: 'Teammates', route: 'teammates', icon: 'people' },
  ];

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: isDark ? '#121212' : '#f9f9f9' }} edges={['top']}>
      {/* Header */}
      <View className="px-4 py-3 flex-row items-center border-b border-outline/20">
        <TouchableOpacity onPress={() => router.back()} className="mr-4">
          <MaterialIcons name="arrow-back" size={24} color={isDark ? '#fff' : '#000'} />
        </TouchableOpacity>
        <Text className="text-xl font-bold text-on-surface flex-1" numberOfLines={1}>Project Workspace</Text>
        
        {/* Quick Continuity Health Button in Header */}
        <TouchableOpacity 
          onPress={() => setContinuityModalVisible(true)}
          className="mr-2 p-1.5 rounded-xl bg-[#4CAF50]/15 flex-row items-center"
          activeOpacity={0.7}
        >
          <MaterialIcons name="shield" size={20} color="#4CAF50" />
        </TouchableOpacity>

        {/* Quick Zoom Meeting Button in Header */}
        <TouchableOpacity 
          onPress={() => setZoomModalVisible(true)}
          className="mr-3 p-1.5 rounded-xl bg-[#2D8CFF]/15 flex-row items-center"
          activeOpacity={0.7}
        >
          <MaterialIcons name="videocam" size={20} color="#2D8CFF" />
        </TouchableOpacity>

        <TouchableOpacity>
          <MaterialIcons name="settings" size={24} color={isDark ? '#aaa' : '#555'} />
        </TouchableOpacity>
      </View>

      {/* Custom Top Tabs */}
      <View className="flex-row items-center justify-around bg-surface border-b border-outline/20">
        {tabs.map((tab) => {
          const isActive = currentRoute === tab.route || (currentRoute === '[id]' && tab.route === 'index');
          
          return (
            <TouchableOpacity 
              key={tab.name}
              onPress={() => router.replace(`/project/${projectId}/${tab.route === 'index' ? '' : tab.route}`)}
              className={`flex-1 items-center justify-center py-4 border-b-2 ${isActive ? 'border-primary' : 'border-transparent'}`}
            >
              <MaterialIcons 
                name={tab.icon as any} 
                size={20} 
                color={isActive ? (isDark ? '#bec2ff' : '#4648d4') : (isDark ? '#888' : '#666')} 
              />
              <Text 
                className={`text-xs mt-1 font-semibold ${isActive ? 'text-primary' : 'text-on-surface-variant'}`}
              >
                {tab.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Content Area */}
      <View className="flex-1">
        <Slot />
      </View>

      {/* Header Zoom Modal */}
      {zoomModalVisible && (
        <ZoomMeetingModal
          visible={zoomModalVisible}
          onClose={() => setZoomModalVisible(false)}
          projectId={projectId}
          projectTitle={projectTitle}
        />
      )}

      {/* Continuity Dashboard Modal */}
      {continuityModalVisible && (
        <ContinuityDashboardModal
          visible={continuityModalVisible}
          onClose={() => setContinuityModalVisible(false)}
          projectId={projectId}
          projectTitle={projectTitle}
          isOwnerOrLeader={true}
        />
      )}
    </SafeAreaView>
  );
}
