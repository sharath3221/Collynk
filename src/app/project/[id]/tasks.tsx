import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Alert, TextInput, Platform } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { supabase } from '../../../lib/supabase';
import { MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { ProjectService } from '../../../services/project.service';
import { ZoomMeetingModal } from '../../../components/project/ZoomMeetingModal';
import { NotionIntegrationModal } from '../../../components/project/NotionIntegrationModal';
import { GitHubIntegrationModal } from '../../../components/continuity/GitHubIntegrationModal';
import { TaskDetailModal } from '../../../components/continuity/TaskDetailModal';
import { ProjectMeeting, TaskStatus } from '../../../types/project';

type TaskViewMode = 'kanban' | 'list' | 'member';
type TaskFilter = 'all' | 'spof' | 'blocked' | 'my_tasks';

export default function ProjectTasksScreen() {
  const { id } = useLocalSearchParams();
  const projectId = Array.isArray(id) ? id[0] : (id as string);

  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  
  const [tasks, setTasks] = useState<any[]>([]);
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [project, setProject] = useState<any>(null);
  const [meetings, setMeetings] = useState<ProjectMeeting[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [isAddingTask, setIsAddingTask] = useState(false);

  // View & Filter States
  const [viewMode, setViewMode] = useState<TaskViewMode>('kanban');
  const [filter, setFilter] = useState<TaskFilter>('all');

  // Modals
  const [zoomModalVisible, setZoomModalVisible] = useState(false);
  const [notionModalVisible, setNotionModalVisible] = useState(false);
  const [githubModalVisible, setGithubModalVisible] = useState(false);
  const [selectedTask, setSelectedTask] = useState<any | null>(null);
  const [taskDetailVisible, setTaskDetailVisible] = useState(false);

  const statuses: TaskStatus[] = ['To Do', 'In Progress', 'Review', 'Completed', 'Blocked'];

  useEffect(() => {
    fetchInitialData();
  }, [projectId]);

  const fetchInitialData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUserId(user?.id || null);

      await Promise.all([
        fetchTasks(),
        fetchProjectDetails(),
        fetchMeetings(),
        fetchTeamMembers(),
      ]);
    } catch (e) {
      console.error('Error fetching tasks data:', e);
    } finally {
      setLoading(false);
    }
  };

  const fetchTeamMembers = async () => {
    try {
      const { data } = await supabase
        .from('project_members')
        .select(`
          id, user_id, role, membership_status,
          profiles:user_id (id, name, avatar_url, college_name)
        `)
        .eq('project_id', projectId);
      setTeamMembers(data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchProjectDetails = async () => {
    try {
      const { data, error } = await supabase
        .from('projects')
        .select('id, title, description, notion_url, zoom_meeting_url, github_url')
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
          assignee:assignee_id (id, name, avatar_url),
          backup_member:backup_member_id (id, name, avatar_url)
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
          estimated_effort_hours: 2,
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
    const cycleList: TaskStatus[] = ['To Do', 'In Progress', 'Review', 'Completed'];
    const currentIndex = cycleList.indexOf(task.status);
    const nextIndex = (currentIndex + 1) % cycleList.length;
    const nextStatus = cycleList[nextIndex];

    setTasks(prev => prev.map(t => t.id === task.id ? { ...t, status: nextStatus } : t));

    try {
      const { error } = await supabase
        .from('project_tasks')
        .update({ status: nextStatus })
        .eq('id', task.id);
        
      if (error) throw error;
    } catch (error) {
      console.error('Error updating status:', error);
      fetchTasks();
    }
  };

  const getStatusColor = (status: TaskStatus) => {
    switch (status) {
      case 'To Do': return isDark ? '#666' : '#9E9E9E';
      case 'In Progress': return '#2196F3';
      case 'Review': return '#FF9800';
      case 'Completed': return '#4CAF50';
      case 'Blocked': return '#ba1a1a';
      default: return '#999';
    }
  };

  // Filter tasks based on current filter
  const filteredTasks = tasks.filter((t) => {
    if (filter === 'blocked') return t.status === 'Blocked';
    if (filter === 'spof') return t.status !== 'Completed' && t.assignee_id && !t.backup_member_id;
    if (filter === 'my_tasks') return t.assignee_id === currentUserId || t.backup_member_id === currentUserId;
    return true;
  });

  const spofCount = tasks.filter(t => t.status !== 'Completed' && t.assignee_id && !t.backup_member_id).length;
  const blockedCount = tasks.filter(t => t.status === 'Blocked').length;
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
      
      {/* Integrations Header Bar: Zoom, Notion & GitHub */}
      <View className="px-4 pt-3 pb-2 flex-row items-center justify-between">
        {/* Zoom Sync Card */}
        <TouchableOpacity
          onPress={() => setZoomModalVisible(true)}
          className="flex-1 mr-1.5 p-2.5 rounded-2xl flex-row items-center border border-outline/15 shadow-sm"
          style={{ backgroundColor: isDark ? '#1b1b22' : '#ffffff' }}
          activeOpacity={0.8}
        >
          <View className="w-7 h-7 rounded-lg bg-[#2D8CFF]/15 items-center justify-center mr-2">
            <MaterialIcons name="videocam" size={17} color="#2D8CFF" />
          </View>
          <View className="flex-1">
            <Text className="text-[11px] font-bold text-on-surface">Zoom</Text>
            <Text className="text-[9px] text-on-surface-variant" numberOfLines={1}>
              {upcomingMeeting ? 'Sync ready' : 'Meet'}
            </Text>
          </View>
        </TouchableOpacity>

        {/* Notion Tracker Card */}
        <TouchableOpacity
          onPress={() => setNotionModalVisible(true)}
          className="flex-1 mx-1 p-2.5 rounded-2xl flex-row items-center border border-outline/15 shadow-sm"
          style={{ backgroundColor: isDark ? '#1b1b22' : '#ffffff' }}
          activeOpacity={0.8}
        >
          <View 
            className="w-7 h-7 rounded-lg items-center justify-center mr-2 border"
            style={{
              backgroundColor: isDark ? '#26262b' : '#000000',
              borderColor: isDark ? '#444' : '#222',
            }}
          >
            <Text className="text-white font-extrabold text-xs" style={{ fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif' }}>N</Text>
          </View>
          <View className="flex-1">
            <Text className="text-[11px] font-bold text-on-surface">Notion</Text>
            <Text className="text-[9px] text-on-surface-variant" numberOfLines={1}>
              {project?.notion_url ? 'Connected' : 'Docs'}
            </Text>
          </View>
        </TouchableOpacity>

        {/* GitHub Integration Card */}
        <TouchableOpacity
          onPress={() => setGithubModalVisible(true)}
          className="flex-1 ml-1.5 p-2.5 rounded-2xl flex-row items-center border border-outline/15 shadow-sm"
          style={{ backgroundColor: isDark ? '#1b1b22' : '#ffffff' }}
          activeOpacity={0.8}
        >
          <View className="w-7 h-7 rounded-lg bg-[#24292e] items-center justify-center mr-2 border border-[#444]">
            <FontAwesome5 name="github" size={14} color="#fff" />
          </View>
          <View className="flex-1">
            <Text className="text-[11px] font-bold text-on-surface">GitHub</Text>
            <Text className="text-[9px] text-on-surface-variant" numberOfLines={1}>
              {project?.github_url ? 'Repo linked' : 'Connect'}
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Control Bar: View Mode & Continuity Filters */}
      <View className="px-4 py-1.5 flex-row items-center justify-between border-b border-outline/10">
        {/* View Mode Switcher */}
        <View className="flex-row items-center bg-surface-variant/30 rounded-xl p-1">
          <TouchableOpacity
            onPress={() => setViewMode('kanban')}
            className={`px-2.5 py-1 rounded-lg ${viewMode === 'kanban' ? 'bg-primary' : ''}`}
          >
            <Text className={`text-[11px] font-bold ${viewMode === 'kanban' ? (isDark ? 'text-[#1a1a1a]' : 'text-white') : 'text-on-surface-variant'}`}>
              Kanban
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setViewMode('list')}
            className={`px-2.5 py-1 rounded-lg ${viewMode === 'list' ? 'bg-primary' : ''}`}
          >
            <Text className={`text-[11px] font-bold ${viewMode === 'list' ? (isDark ? 'text-[#1a1a1a]' : 'text-white') : 'text-on-surface-variant'}`}>
              List
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setViewMode('member')}
            className={`px-2.5 py-1 rounded-lg ${viewMode === 'member' ? 'bg-primary' : ''}`}
          >
            <Text className={`text-[11px] font-bold ${viewMode === 'member' ? (isDark ? 'text-[#1a1a1a]' : 'text-white') : 'text-on-surface-variant'}`}>
              By Member
            </Text>
          </TouchableOpacity>
        </View>

        {/* Filter Pills */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row ml-2">
          <TouchableOpacity
            onPress={() => setFilter(filter === 'all' ? 'all' : 'all')}
            className={`mr-1 px-2.5 py-1 rounded-lg border ${filter === 'all' ? 'bg-primary/15 border-primary' : 'border-outline/15'}`}
          >
            <Text className={`text-[10px] font-bold ${filter === 'all' ? 'text-primary' : 'text-on-surface-variant'}`}>
              All ({tasks.length})
            </Text>
          </TouchableOpacity>

          {spofCount > 0 && (
            <TouchableOpacity
              onPress={() => setFilter(filter === 'spof' ? 'all' : 'spof')}
              className={`mr-1 px-2.5 py-1 rounded-lg border ${filter === 'spof' ? 'bg-[#FF9800] border-[#FF9800]' : 'bg-[#FF9800]/10 border-[#FF9800]/30'}`}
            >
              <Text className={`text-[10px] font-bold ${filter === 'spof' ? 'text-white' : 'text-[#FF9800]'}`}>
                Needs Backup ({spofCount})
              </Text>
            </TouchableOpacity>
          )}

          {blockedCount > 0 && (
            <TouchableOpacity
              onPress={() => setFilter(filter === 'blocked' ? 'all' : 'blocked')}
              className={`mr-1 px-2.5 py-1 rounded-lg border ${filter === 'blocked' ? 'bg-[#ba1a1a] border-[#ba1a1a]' : 'bg-[#ba1a1a]/10 border-[#ba1a1a]/30'}`}
            >
              <Text className={`text-[10px] font-bold ${filter === 'blocked' ? 'text-white' : 'text-[#ba1a1a]'}`}>
                Blocked ({blockedCount})
              </Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </View>

      {/* VIEW MODES */}
      {viewMode === 'kanban' ? (
        /* 1. KANBAN VIEW */
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 12 }}
        >
          {statuses.map(status => {
            const columnTasks = filteredTasks.filter(t => t.status === status);
            return (
              <View key={status} className="w-72 mr-4 bg-surface-variant/30 rounded-2xl p-3.5 border border-outline/10">
                {/* Column Header */}
                <View className="flex-row justify-between items-center mb-3">
                  <View className="flex-row items-center">
                    <View className="w-2.5 h-2.5 rounded-full mr-2" style={{ backgroundColor: getStatusColor(status) }} />
                    <Text className="text-sm font-bold text-on-surface">{status}</Text>
                  </View>
                  <View className="bg-surface-variant px-2 py-0.5 rounded-full">
                    <Text className="text-[10px] font-bold text-on-surface-variant">{columnTasks.length}</Text>
                  </View>
                </View>

                {/* To Do: Add Task & Notion Import */}
                {status === 'To Do' && (
                  <View className="mb-3">
                    {isAddingTask ? (
                      <View className="bg-surface rounded-xl p-3 border border-primary shadow-sm">
                        <TextInput
                          className="text-on-surface text-xs mb-2"
                          placeholder="Task title..."
                          placeholderTextColor="#888"
                          value={newTaskTitle}
                          onChangeText={setNewTaskTitle}
                          autoFocus
                          onSubmitEditing={addTask}
                        />
                        <View className="flex-row justify-end items-center">
                          <TouchableOpacity onPress={() => setIsAddingTask(false)} className="mr-3">
                            <Text className="text-on-surface-variant text-[11px]">Cancel</Text>
                          </TouchableOpacity>
                          <TouchableOpacity onPress={addTask} className="bg-primary px-3 py-1 rounded-lg">
                            <Text className={`font-bold text-[11px] ${isDark ? 'text-[#1a1a1a]' : 'text-white'}`}>Add</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ) : (
                      <TouchableOpacity 
                        onPress={() => setIsAddingTask(true)}
                        className="flex-row items-center justify-center bg-surface-variant/50 p-2.5 rounded-xl border border-dashed border-outline/30"
                      >
                        <MaterialIcons name="add" size={16} color={isDark ? '#aaa' : '#666'} />
                        <Text className="text-on-surface-variant ml-1 font-semibold text-xs">Add Task</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}

                {/* Task Cards */}
                <ScrollView showsVerticalScrollIndicator={false}>
                  {columnTasks.map(task => {
                    const isSPOF = task.status !== 'Completed' && task.assignee_id && !task.backup_member_id;
                    return (
                      <TouchableOpacity
                        key={task.id}
                        onPress={() => {
                          setSelectedTask(task);
                          setTaskDetailVisible(true);
                        }}
                        activeOpacity={0.8}
                        className="bg-surface p-3 rounded-xl mb-2.5 border border-outline/15 shadow-sm"
                      >
                        <Text className="text-xs font-bold text-on-surface mb-1.5">{task.title}</Text>

                        {/* Continuity & Backup Indicator */}
                        <View className="flex-row items-center justify-between mb-2">
                          <View className="flex-row items-center flex-1 mr-1">
                            <MaterialIcons name="person" size={13} color="#888" />
                            <Text className="text-[10px] text-on-surface-variant ml-1" numberOfLines={1}>
                              {task.assignee?.name || 'Unassigned'}
                            </Text>
                          </View>

                          {isSPOF ? (
                            <View className="flex-row items-center bg-[#FF9800]/15 px-1.5 py-0.5 rounded">
                              <MaterialIcons name="warning" size={11} color="#FF9800" />
                              <Text className="text-[9px] font-bold text-[#FF9800] ml-0.5">No Backup</Text>
                            </View>
                          ) : task.backup_member ? (
                            <View className="flex-row items-center bg-[#4CAF50]/15 px-1.5 py-0.5 rounded">
                              <MaterialIcons name="shield" size={11} color="#4CAF50" />
                              <Text className="text-[9px] font-bold text-[#4CAF50] ml-0.5">Covered</Text>
                            </View>
                          ) : null}
                        </View>

                        {/* Card Footer: Effort & Move Action */}
                        <View className="flex-row justify-between items-center pt-2 border-t border-outline/10">
                          <View className="flex-row items-center">
                            <MaterialIcons name="timer" size={12} color="#888" />
                            <Text className="text-[10px] text-on-surface-variant ml-1">
                              {task.estimated_effort_hours || 2}h
                            </Text>
                          </View>
                          
                          <TouchableOpacity 
                            onPress={(e) => {
                              e.stopPropagation();
                              cycleStatus(task);
                            }}
                            className="bg-primary/10 px-2 py-1 rounded-md flex-row items-center"
                          >
                            <Text className="text-[10px] text-primary font-bold mr-0.5">Move</Text>
                            <MaterialIcons name="arrow-forward" size={11} color={isDark ? '#bec2ff' : '#4648d4'} />
                          </TouchableOpacity>
                        </View>
                      </TouchableOpacity>
                    );
                  })}

                  {columnTasks.length === 0 && (
                    <View className="py-6 items-center justify-center">
                      <Text className="text-[11px] text-on-surface-variant italic">No {status} tasks</Text>
                    </View>
                  )}
                </ScrollView>
              </View>
            );
          })}
        </ScrollView>
      ) : viewMode === 'list' ? (
        /* 2. LIST VIEW */
        <ScrollView className="flex-1 px-4 py-2" showsVerticalScrollIndicator={false}>
          {filteredTasks.map((task) => (
            <TouchableOpacity
              key={task.id}
              onPress={() => {
                setSelectedTask(task);
                setTaskDetailVisible(true);
              }}
              className="p-3 mb-2 rounded-xl bg-surface border border-outline/15 shadow-sm flex-row items-center justify-between"
            >
              <View className="flex-1 mr-2">
                <View className="flex-row items-center mb-1">
                  <View className="w-2 h-2 rounded-full mr-2" style={{ backgroundColor: getStatusColor(task.status) }} />
                  <Text className="text-xs font-bold text-on-surface flex-1" numberOfLines={1}>{task.title}</Text>
                </View>
                <View className="flex-row items-center gap-3">
                  <Text className="text-[10px] text-on-surface-variant">
                    Lead: <Text className="font-semibold">{task.assignee?.name || 'Unassigned'}</Text>
                  </Text>
                  <Text className="text-[10px] text-on-surface-variant">
                    Backup: <Text className="font-semibold">{task.backup_member?.name || 'None'}</Text>
                  </Text>
                </View>
              </View>
              <View className="items-end">
                <View className="px-2 py-0.5 rounded-full bg-surface-variant/50 mb-1">
                  <Text className="text-[9px] font-bold text-on-surface">{task.status}</Text>
                </View>
                <Text className="text-[9px] text-on-surface-variant">{task.estimated_effort_hours || 2}h</Text>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      ) : (
        /* 3. MEMBER-WISE TASK VIEW */
        <ScrollView className="flex-1 px-4 py-2" showsVerticalScrollIndicator={false}>
          {teamMembers.map((member) => {
            const memberTasks = filteredTasks.filter(t => t.assignee_id === member.user_id);
            const memberBackupTasks = filteredTasks.filter(t => t.backup_member_id === member.user_id);
            return (
              <View key={member.user_id} className="mb-4 p-3.5 rounded-2xl bg-surface border border-outline/15 shadow-sm">
                <View className="flex-row items-center justify-between mb-2.5 pb-2 border-b border-outline/10">
                  <View>
                    <Text className="text-xs font-bold text-on-surface">{member.profiles?.name || 'Teammate'}</Text>
                    <Text className="text-[10px] text-on-surface-variant">{member.role}</Text>
                  </View>
                  <View className="flex-row gap-1.5">
                    <View className="bg-primary/10 px-2 py-0.5 rounded-md">
                      <Text className="text-[10px] font-bold text-primary">{memberTasks.length} Lead</Text>
                    </View>
                    <View className="bg-[#FF9800]/15 px-2 py-0.5 rounded-md">
                      <Text className="text-[10px] font-bold text-[#FF9800]">{memberBackupTasks.length} Backup</Text>
                    </View>
                  </View>
                </View>

                {memberTasks.map((t) => (
                  <TouchableOpacity
                    key={t.id}
                    onPress={() => {
                      setSelectedTask(t);
                      setTaskDetailVisible(true);
                    }}
                    className="p-2.5 rounded-xl bg-surface-variant/30 mb-1.5 flex-row items-center justify-between"
                  >
                    <Text className="text-xs text-on-surface flex-1 mr-2" numberOfLines={1}>{t.title}</Text>
                    <View className="px-2 py-0.5 rounded-md bg-surface border border-outline/15">
                      <Text className="text-[9px] font-semibold text-on-surface-variant">{t.status}</Text>
                    </View>
                  </TouchableOpacity>
                ))}

                {memberTasks.length === 0 && (
                  <Text className="text-[10px] text-on-surface-variant italic py-1">No lead tasks assigned.</Text>
                )}
              </View>
            );
          })}
        </ScrollView>
      )}

      {/* Modals */}
      {zoomModalVisible && (
        <ZoomMeetingModal
          visible={zoomModalVisible}
          onClose={() => setZoomModalVisible(false)}
          projectId={projectId}
          projectTitle={project?.title || 'Project'}
          onMeetingScheduled={fetchMeetings}
        />
      )}

      {notionModalVisible && (
        <NotionIntegrationModal
          visible={notionModalVisible}
          onClose={() => setNotionModalVisible(false)}
          projectId={projectId}
          projectTitle={project?.title || 'Project'}
          projectDescription={project?.description}
          notionUrl={project?.notion_url}
          tasks={tasks}
          onNotionUrlUpdated={(url) => setProject((prev: any) => ({ ...prev, notion_url: url }))}
          onTasksImported={fetchTasks}
        />
      )}

      {githubModalVisible && (
        <GitHubIntegrationModal
          visible={githubModalVisible}
          onClose={() => setGithubModalVisible(false)}
          projectId={projectId}
          projectTitle={project?.title || 'Project'}
        />
      )}

      {taskDetailVisible && (
        <TaskDetailModal
          visible={taskDetailVisible}
          onClose={() => setTaskDetailVisible(false)}
          task={selectedTask}
          projectId={projectId}
          teamMembers={teamMembers}
          onTaskUpdated={fetchTasks}
          onTaskDeleted={fetchTasks}
        />
      )}

    </View>
  );
}
