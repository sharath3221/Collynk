import React, { useState } from 'react';
import { View, Text, TouchableOpacity, KeyboardAvoidingView, Platform } from 'react-native';
import { Slot, useLocalSearchParams, useRouter, useSegments } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { BlurView } from 'expo-blur';

export default function ProjectWorkspaceLayout() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const segments = useSegments();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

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
        <Text className="text-xl font-bold text-on-surface flex-1">Project Workspace</Text>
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
              onPress={() => router.replace(`/project/${id}/${tab.route === 'index' ? '' : tab.route}`)}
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
    </SafeAreaView>
  );
}
