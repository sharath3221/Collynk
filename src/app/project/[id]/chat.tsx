import React, { useEffect, useState, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { supabase } from '../../../lib/supabase';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';

export default function ProjectChatScreen() {
  const { id } = useLocalSearchParams();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  
  const [messages, setMessages] = useState<any[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    fetchInitialData();
    
    // Subscribe to new messages
    const channel = supabase
      .channel(`project_chat_${id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'project_chat',
        filter: `project_id=eq.${id}`
      }, (payload) => {
        // Fetch the user details for the new message
        fetchUserDetailsForMessage(payload.new);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [id]);

  const fetchInitialData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUserId(user?.id || null);

      const { data, error } = await supabase
        .from('project_chat')
        .select(`
          *,
          user:user_id (name)
        `)
        .eq('project_id', id)
        .order('created_at', { ascending: true });
        
      if (error) throw error;
      setMessages(data || []);
    } catch (error) {
      console.error('Error fetching chat:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchUserDetailsForMessage = async (newMessage: any) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('name')
        .eq('id', newMessage.user_id)
        .single();
        
      if (!error && data) {
        setMessages(prev => [...prev, { ...newMessage, user: data }]);
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const sendMessage = async () => {
    if (!inputText.trim() || !currentUserId) return;
    
    const text = inputText.trim();
    setInputText('');
    
    try {
      const { error } = await supabase
        .from('project_chat')
        .insert({
          project_id: id,
          user_id: currentUserId,
          message: text
        });
        
      if (error) {
        console.error('Failed to send message:', error);
        // Put the text back if it failed
        setInputText(text);
      }
    } catch (error) {
      console.error('Error sending message:', error);
    }
  };

  const renderMessage = ({ item }: { item: any }) => {
    const isMe = item.user_id === currentUserId;
    
    return (
      <View className={`mb-4 max-w-[80%] ${isMe ? 'self-end' : 'self-start'}`}>
        {!isMe && (
          <Text className="text-[10px] text-on-surface-variant mb-1 ml-1">{item.user?.name}</Text>
        )}
        <View className={`max-w-[80%] p-3 rounded-2xl ${isMe ? 'bg-primary rounded-br-sm' : 'bg-surface rounded-bl-sm border border-outline/20'}`}>
          <Text className={isMe ? (isDark ? 'text-[#1a1a1a]' : 'text-white') : 'text-on-surface'}>{item.message}</Text>
          <Text className={`text-[10px] mt-1 ${isMe ? (isDark ? 'text-[#333]' : 'text-white/70') : 'text-on-surface-variant'}`}>
            {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color={isDark ? '#bec2ff' : '#4648d4'} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView 
      className="flex-1" 
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 140 : 0}
    >
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id}
        renderItem={renderMessage}
        contentContainerStyle={{ padding: 16, paddingBottom: 20 }}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
        ListEmptyComponent={
          <View className="items-center justify-center py-20">
            <Text className="text-on-surface-variant">No messages yet. Start the conversation!</Text>
          </View>
        }
      />
      
      <View className="p-4 border-t border-outline/20 bg-surface flex-row items-center">
        <TextInput
          className="flex-1 bg-surface-variant/50 text-on-surface rounded-full px-4 py-3 mr-3 border border-outline/10"
          placeholder="Type a message..."
          placeholderTextColor={isDark ? '#888' : '#aaa'}
          value={inputText}
          onChangeText={setInputText}
          multiline
          maxLength={500}
        />
        <TouchableOpacity 
          onPress={sendMessage}
          disabled={!inputText.trim()}
          className={`w-12 h-12 rounded-full items-center justify-center ${inputText.trim() ? 'bg-primary' : 'bg-surface-variant'}`}
        >
          <MaterialIcons name="send" size={20} color={inputText.trim() ? '#fff' : (isDark ? '#666' : '#999')} />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}
