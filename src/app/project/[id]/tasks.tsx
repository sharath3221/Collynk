import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Alert, TextInput, Platform } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { supabase } from '../../../lib/supabase';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { ProjectService } from '../../../services/project.service';
import { ZoomMeetingModal } from '../../../components/project/ZoomMeetingModal';
import { NotionIntegrationModal } from '../../../components/project/NotionIntegrationModal';
import { ProjectMeeting } from '../../../types/project';

type TaskStatus = 'To Do' | 'In Progress' | 'Review' | 'Completed';

export default function ProjectTasksScreen() {
  const { id } = useLocalSearchParams();
  const projectId = Array.isArray(id) ? id[0] : (id as string);

  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [project, setProject] = useState<any>(null);
  const [meetings, setMeetings] = useState<ProjectMeeting[]>([]);
  
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [isAddingTask, setIsAddingTask] = useState(false);

  // Modals
  const [zoomModalVisible, setZoomModalVisible] = useState(false);
  const [notionModalVisible, setNotionModalVisible] = useState(false);

  const statuses: TaskStatus[] = ['To Do', 'In Progress', 'Review', 'Completed'];

  useEffect(() => {
    fetchInitialData();
  }, [projectId]);

  const fetchInitialData = async () => {
    try {
      await Promise.all([fetchTasks(), fetchProjectDetails(), fetchMeetings()]);
    } catch (e) {
      console.error('Error fetching tasks data:', e);
    } finally {
      setLoading(false);
    }
  };

  const fetchProjectDetails = async () => {
    try {
      const { data, error } = await supabase
        .from('projects')
        .select('id, title, description, notion_url, zoom_meeting_url')
        .eq('id', projectId)
        .single();
      if (!error && data) {
        setProject(data);
      }
    } catch (err) {
      console.error('Error fetching project details for tasks:', err);
    }
  };

  const fetchMeetings = async () => {
    try {
      const data = await ProjectService.getMeetings(projectId);
      setMeetings(data);
    } catch (err) {
      console.error('Error fetching meetings:', err);
    }
  };

  const fetchTasks = async () => {
    try {
      const { data, error } = await supabase
        .from('project_tasks')
        .select(`
          *,
          assignee:assignee_id (name)
        `)
        .eq('project_id', projectId)
        .order('created_at', { ascending: false });
        
      if (error) throw error;
      setTasks(data || []);
    } catch (error) {
      console.error('Error fetching tasks:', error);
    }
  };

  const addTask = async () => {
    if (!newTaskTitle.trim()) {
      setIsAddingTask(false);
      return;
    }
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase
        .from('project_tasks')
        .insert({
          project_id: projectId,
          title: newTaskTitle.trim(),
          status: 'To Do',
          priority: 'Medium',
          creator_id: user?.id || null,
        });
        
      if (error) throw error;
      setNewTaskTitle('');
      setIsAddingTask(false);
      fetchTasks();
    } catch (error) {
      console.error('Error adding task:', error);
      Alert.alert('Error', 'Failed to add task.');
    }
  };

  const cycleStatus = async (task: any) => {
    const currentIndex = statuses.indexOf(task.status);
    const nextIndex = (currentIndex + 1) % statuses.length;
    const nextStatus = statuses[nextIndex];

    // Optimistic update
    setTasks(prev => prev.map(t => t.id === task.id ? { ...t, status: nextStatus } : t));

    try {
      const { error } = await supabase
        .from('project_tasks')
        .update({ status: nextStatus })
        .eq('id', task.id);
        
      if (error) throw error;
    } catch (error) {
      console.error('Error updating status:', error);
      // Revert if failed
      fetchTasks();
    }
  };

  const getStatusColor = (status: TaskStatus) => {
    switch (status) {
      case 'To Do': return isDark ? '#666' : '#9E9E9E';
      case 'In Progress': return '#2196F3';
      case 'Review': return '#FF9800';
      case 'Completed': return '#4CAF50';
      default: return '#999';
    }
  };

  // Find next upcoming meeting
  const upcomingMeeting = meetings.find(m => new Date(m.scheduled_at).getTime() > Date.now() - 1000 * 60 * 60 * 2) || meetings[0];

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color={isDark ? '#bec2ff' : '#4648d4'} />
      </View>
    );
  }

  return (
    <View className="flex-1" style={{ backgroundColor: isDark ? '#121212' : '#f9f9f9' }}>
      
      {/* Integrations Header Bar: Zoom & Notion */}
      <View className="px-4 pt-3 pb-2 flex-row items-center justify-between">
        
        {/* Zoom Sync Card */}
        <TouchableOpacity
          onPress={() => setZoomModalVisible(true)}
          className="flex-1 mr-2 p-3 rounded-2xl flex-row items-center border border-outline/15 shadow-sm"
          style={{ backgroundColor: isDark ? '#1b1b22' : '#ffffff' }}
          activeOpacity={0.8}
        >
          <View className="w-8 h-8 rounded-xl bg-[#2D8CFF]/15 items-center justify-center mr-2.5">
            <MaterialIcons name="videocam" size={20} color="#2D8CFF" />
          </View>
          <View className="flex-1">
            <View className="flex-row items-center">
              <Text className="text-xs font-bold text-on-surface">Zoom Sync</Text>
              {upcomingMeeting && (
                <View className="w-2 h-2 rounded-full bg-[#2D8CFF] ml-1.5" />
              )}
            </View>
            <Text className="text-[10px] text-on-surface-variant" numberOfLines={1}>
              {upcomingMeeting ? upcomingMeeting.title : 'Schedule or meet'}
            </Text>
          </View>
          
          {upcomingMeeting ? (
            <TouchableOpacity
              onPress={(e) => {
                e.stopPropagation();
                ProjectService.openZoom(upcomingMeeting.meeting_url);
              }}
              className="bg-[#2D8CFF] px-2.5 py-1 rounded-lg shadow-sm"
            >
              <Text className="text-white text-[10px] font-bold">Join</Text>
            </TouchableOpacity>
          ) : (
            <View className="p-1 rounded-full bg-surface-variant/40">
              <MaterialIcons name="add" size={14} color={isDark ? '#aaa' : '#666'} />
            </View>
          )}
        </TouchableOpacity>

        {/* Notion Tracker Card */}
        <TouchableOpacity
          onPress={() => setNotionModalVisible(true)}
          className="flex-1 ml-2 p-3 rounded-2xl flex-row items-center border border-outline/15 shadow-sm"
          style={{ backgroundColor: isDark ? '#1b1b22' : '#ffffff' }}
          activeOpacity={0.8}
        >
          <View 
            className="w-8 h-8 rounded-xl items-center justify-center mr-2.5 border"
            style={{
              backgroundColor: isDark ? '#26262b' : '#000000',
              borderColor: isDark ? '#444' : '#222',
            }}
          >
            <Text 
              className="text-white font-extrabold text-sm"
              style={{ fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif' }}
            >
              N
            </Text>
          </View>
          <View className="flex-1">
            <View className="flex-row items-center">
              <Text className="text-xs font-bold text-on-surface">Notion</Text>
              {project?.notion_url && (
                <View className="w-2 h-2 rounded-full bg-[#4CAF50] ml-1.5" />
              )}
            </View>
            <Text className="text-[10px] text-on-surface-variant" numberOfLines={1}>
              {project?.notion_url ? 'Process Tracker' : 'To-Dos & roadmap'}
            </Text>
          </View>

          {project?.notion_url ? (
            <TouchableOpacity
              onPress={(e) => {
                e.stopPropagation();
                ProjectService.openNotion(project.notion_url);
              }}
              className="px-2 py-1 rounded-lg border border-outline/25 bg-surface-variant/30"
            >
              <Text className="text-primary text-[10px] font-bold">Open</Text>
            </TouchableOpacity>
          ) : (
            <View className="p-1 rounded-full bg-surface-variant/40">
              <MaterialIcons name="tune" size={14} color={isDark ? '#aaa' : '#666'} />
            </View>
          )}
        </TouchableOpacity>

      </View>

      {/* Quick Action Sub-bar */}
      <View className="px-4 py-1.5 flex-row items-center justify-between">
        <Text className="text-xs font-semibold text-on-surface-variant">
          Sprint Board • {tasks.length} total tasks
        </Text>
        
        <View className="flex-row items-center">
          <TouchableOpacity
            onPress={() => setNotionModalVisible(true)}
            className="flex-row items-center mr-3 py-1 px-2.5 rounded-lg bg-surface-variant/40"
          >
            <MaterialIcons name="swap-vert" size={14} color={isDark ? '#bec2ff' : '#4648d4'} />
            <Text className="text-[11px] font-bold text-primary ml-1">Notion Sync</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setZoomModalVisible(true)}
            className="flex-row items-center py-1 px-2.5 rounded-lg bg-[#2D8CFF]/15"
          >
            <MaterialIcons name="videocam" size={14} color="#2D8CFF" />
            <Text className="text-[11px] font-bold text-[#2D8CFF] ml-1">Zoom</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Horizontal Kanban Columns */}
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false}
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
      >
        {statuses.map(status => (
          <View key={status} className="w-72 mr-5 bg-surface-variant/30 rounded-2xl p-4 border border-outline/10">
            
            {/* Column Header */}
            <View className="flex-row justify-between items-center mb-4">
              <View className="flex-row items-center">
                <View className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: getStatusColor(status) }} />
                <Text className="text-lg font-bold text-on-surface">{status}</Text>
              </View>
              <View className="bg-surface-variant px-2.5 py-0.5 rounded-full">
                <Text className="text-xs font-bold text-on-surface-variant">
                  {tasks.filter(t => t.status === status).length}
                </Text>
              </View>
            </View>

            {/* To Do Column Actions */}
            {status === 'To Do' && (
              <View className="mb-4">
                {isAddingTask ? (
                  <View className="bg-surface rounded-xl p-3 border border-primary shadow-sm">
                    <TextInput
                      className="text-on-surface mb-2"
                      placeholder="Task title..."
                      placeholderTextColor={isDark ? '#888' : '#aaa'}
                      value={newTaskTitle}
                      onChangeText={setNewTaskTitle}
                      autoFocus
                      onSubmitEditing={addTask}
                    />
                    <View className="flex-row justify-end items-center">
                      <TouchableOpacity onPress={() => setIsAddingTask(false)} className="mr-3">
                        <Text className="text-on-surface-variant text-xs">Cancel</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={addTask} className="bg-primary px-3 py-1 rounded-lg">
                        <Text className={`font-bold text-xs ${isDark ? 'text-[#1a1a1a]' : 'text-white'}`}>Add</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <View className="gap-2">
                    <TouchableOpacity 
                      onPress={() => setIsAddingTask(true)}
                      className="flex-row items-center justify-center bg-surface-variant/50 p-3 rounded-xl border border-dashed border-outline/30"
                    >
                      <MaterialIcons name="add" size={20} color={isDark ? '#aaa' : '#666'} />
                      <Text className="text-on-surface-variant ml-2 font-medium text-sm">Add Task</Text>
                    </TouchableOpacity>

                    {/* Quick Button to Import from Notion */}
                    <TouchableOpacity
                      onPress={() => setNotionModalVisible(true)}
                      className="flex-row items-center justify-center py-2 px-3 rounded-xl bg-surface-variant/30 border border-outline/10"
                    >
                      <MaterialIcons name="playlist-add" size={16} color={isDark ? '#bec2ff' : '#4648d4'} />
                      <Text className="text-primary ml-1.5 font-semibold text-xs">
                        + Import Checklist from Notion
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}

            {/* Task Cards */}
            <ScrollView showsVerticalScrollIndicator={false}>
              {tasks.filter(t => t.status === status).map(task => (
                <View key={task.id} className="bg-surface p-4 rounded-xl mb-3 border border-outline/20 shadow-sm">
                  <Text className="text-on-surface font-semibold mb-2">{task.title}</Text>
                  
                  <View className="flex-row justify-between items-center mt-2 pt-2 border-t border-outline/10">
                    <View className="flex-row items-center">
                      <MaterialIcons name="person" size={14} color={isDark ? '#888' : '#aaa'} />
                      <Text className="text-xs text-on-surface-variant ml-1">
                        {task.assignee?.name || 'Unassigned'}
                      </Text>
                    </View>
                    
                    <TouchableOpacity 
                      onPress={() => cycleStatus(task)}
                      className="bg-primary/10 px-2.5 py-1.5 rounded-md flex-row items-center"
                    >
                      <Text className="text-[10px] text-primary font-bold mr-1">Move</Text>
                      <MaterialIcons name="arrow-forward" size={12} color={isDark ? '#bec2ff' : '#4648d4'} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}

              {tasks.filter(t => t.status === status).length === 0 && (
                <View className="py-8 items-center justify-center">
                  <Text className="text-xs text-on-surface-variant italic">No {status} tasks</Text>
                </View>
              )}
            </ScrollView>

          </View>
        ))}
      </ScrollView>

      {/* Zoom Modal */}
      <ZoomMeetingModal
        visible={zoomModalVisible}
        onClose={() => setZoomModalVisible(false)}
        projectId={projectId}
        projectTitle={project?.title || 'Project'}
        onMeetingScheduled={() => {
          fetchMeetings();
        }}
      />

      {/* Notion Modal */}
      <NotionIntegrationModal
        visible={notionModalVisible}
        onClose={() => setNotionModalVisible(false)}
        projectId={projectId}
        projectTitle={project?.title || 'Project'}
        projectDescription={project?.description}
        notionUrl={project?.notion_url}
        tasks={tasks}
        onNotionUrlUpdated={(url) => {
          setProject((prev: any) => ({ ...prev, notion_url: url }));
        }}
        onTasksImported={() => {
          fetchTasks();
        }}
      />

    </View>
  );
}
