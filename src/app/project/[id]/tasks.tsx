import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Alert, TextInput } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { supabase } from '../../../lib/supabase';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';

type TaskStatus = 'To Do' | 'In Progress' | 'Review' | 'Completed';

export default function ProjectTasksScreen() {
  const { id } = useLocalSearchParams();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [isAddingTask, setIsAddingTask] = useState(false);

  const statuses: TaskStatus[] = ['To Do', 'In Progress', 'Review', 'Completed'];

  useEffect(() => {
    fetchTasks();
  }, [id]);

  const fetchTasks = async () => {
    try {
      const { data, error } = await supabase
        .from('project_tasks')
        .select(`
          *,
          assignee:assignee_id (name)
        `)
        .eq('project_id', id)
        .order('created_at', { ascending: false });
        
      if (error) throw error;
      setTasks(data || []);
    } catch (error) {
      console.error('Error fetching tasks:', error);
    } finally {
      setLoading(false);
    }
  };

  const addTask = async () => {
    if (!newTaskTitle.trim()) {
      setIsAddingTask(false);
      return;
    }
    
    try {
      const { error } = await supabase
        .from('project_tasks')
        .insert({
          project_id: id,
          title: newTaskTitle.trim(),
          status: 'To Do',
          priority: 'Medium'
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
      case 'To Do': return isDark ? '#444' : '#E0E0E0';
      case 'In Progress': return '#2196F3';
      case 'Review': return '#FF9800';
      case 'Completed': return '#4CAF50';
      default: return '#999';
    }
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color={isDark ? '#bec2ff' : '#4648d4'} />
      </View>
    );
  }

  return (
    <View className="flex-1">
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false}
        className="flex-1"
        contentContainerStyle={{ padding: 16 }}
      >
        {statuses.map(status => (
          <View key={status} className="w-72 mr-6 bg-surface-variant/30 rounded-2xl p-4 border border-outline/10">
            <View className="flex-row justify-between items-center mb-4">
              <View className="flex-row items-center">
                <View className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: getStatusColor(status) }} />
                <Text className="text-lg font-bold text-on-surface">{status}</Text>
              </View>
              <View className="bg-surface-variant px-2 py-1 rounded-full">
                <Text className="text-xs font-bold text-on-surface-variant">
                  {tasks.filter(t => t.status === status).length}
                </Text>
              </View>
            </View>

            {status === 'To Do' && (
              <View className="mb-4">
                {isAddingTask ? (
                  <View className="bg-surface rounded-xl p-3 border border-primary">
                    <TextInput
                      className="text-on-surface mb-2"
                      placeholder="Task title..."
                      placeholderTextColor={isDark ? '#888' : '#aaa'}
                      value={newTaskTitle}
                      onChangeText={setNewTaskTitle}
                      autoFocus
                      onSubmitEditing={addTask}
                    />
                    <View className="flex-row justify-end">
                      <TouchableOpacity onPress={() => setIsAddingTask(false)} className="mr-3">
                        <Text className="text-on-surface-variant text-xs">Cancel</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={addTask}>
                        <Text className="text-primary font-bold text-xs">Add</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <TouchableOpacity 
                    onPress={() => setIsAddingTask(true)}
                    className="flex-row items-center bg-surface-variant/50 p-3 rounded-xl border border-dashed border-outline/30"
                  >
                    <MaterialIcons name="add" size={20} color={isDark ? '#aaa' : '#666'} />
                    <Text className="text-on-surface-variant ml-2 font-medium">Add Task</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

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
                      className="bg-primary/10 p-1.5 rounded-md flex-row items-center"
                    >
                      <Text className="text-[10px] text-primary font-bold mr-1">Move</Text>
                      <MaterialIcons name="arrow-forward" size={12} color={isDark ? '#bec2ff' : '#4648d4'} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
