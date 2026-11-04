import React, { useEffect, useState, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator, Keyboard, Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { supabase } from '../../../lib/supabase';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { ZoomMeetingModal } from '../../../components/project/ZoomMeetingModal';

export default function ProjectChatScreen() {
  const { id } = useLocalSearchParams();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  
  const [messages, setMessages] = useState<any[]>([]);
  const [inputText, setInputText] = useState('');
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentUserName, setCurrentUserName] = useState<string>('You');
  const [zoomModalVisible, setZoomModalVisible] = useState(false);
  
  const scrollViewRef = useRef<any>(null);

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

  useEffect(() => {
    const eventName = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const showSub = Keyboard.addListener(eventName, () => {
      setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 50);
    });
    return () => showSub.remove();
  }, []);

  const fetchInitialData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setCurrentUserId(user.id);
        const { data: profile } = await supabase.from('profiles').select('name').eq('id', user.id).single();
        if (profile?.name) setCurrentUserName(profile.name);
      }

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
        setMessages(prev => {
          if (prev.some(m => m.id === newMessage.id)) return prev;
          const cleaned = prev.filter(m => !(typeof m.id === 'string' && m.id.startsWith('temp_') && m.user_id === newMessage.user_id && m.message === newMessage.message));
          return [...cleaned, { ...newMessage, user: data }];
        });
        setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 50);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const sendMessage = async () => {
    if (!inputText.trim() || !currentUserId) return;
    
    const text = inputText.trim();
    setInputText('');
    
    // Instant optimistic update
    const tempId = `temp_${Date.now()}`;
    const tempMessage = {
      id: tempId,
      project_id: id,
      user_id: currentUserId,
      message: text,
      created_at: new Date().toISOString(),
      user: { name: currentUserName }
    };

    setMessages(prev => [...prev, tempMessage]);
    setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 10);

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
        // Rollback optimistic update
        setMessages(prev => prev.filter(m => m.id !== tempId));
        import('react-native').then(({ Alert }) => {
          Alert.alert('Send Failed', error.message || 'Could not send message');
        });
        setInputText(text);
      }
    } catch (error: any) {
      console.error('Error sending message:', error);
      setMessages(prev => prev.filter(m => m.id !== tempId));
      import('react-native').then(({ Alert }) => {
        Alert.alert('Error', error?.message || 'Something went wrong');
      });
    }
  };

  const renderMessage = ({ item }: { item: any }) => {
    const isMe = item.user_id === currentUserId;
    const urlRegex = /(https?:\/\/[^\s]+|zoomus:\/\/[^\s]+)/g;
    const parts = (item.message || '').split(urlRegex);
    
    return (
      <View className={`mb-4 max-w-[85%] ${isMe ? 'self-end' : 'self-start'}`}>
        {!isMe && (
          <Text className="text-[10px] text-on-surface-variant mb-1 ml-1">{item.user?.name}</Text>
        )}
        <View className={`p-3 rounded-2xl ${isMe ? 'bg-primary rounded-br-sm' : 'bg-surface rounded-bl-sm border border-outline/20'}`}>
          <Text className={isMe ? (isDark ? 'text-[#1a1a1a]' : 'text-white') : 'text-on-surface'}>
            {parts.map((part: string, i: number) => {
              if (part.match(urlRegex)) {
                return (
                  <Text
                    key={i}
                    onPress={() => Linking.openURL(part)}
                    className="underline font-bold"
                    style={{ color: isMe ? (isDark ? '#000' : '#fff') : '#2D8CFF' }}
                  >
                    {part}
                  </Text>
                );
              }
              return part;
            })}
          </Text>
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
      behavior="padding"
      style={{ flex: 1 }}
      className="flex-1"
      keyboardVerticalOffset={Platform.OS === 'ios' ? 190 : 170}
    >
      <ScrollView
        ref={scrollViewRef}
        style={{ flex: 1 }}
        className="flex-1 px-4"
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingBottom: 20 }}
        onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: false })}
      >
        {messages.length === 0 ? (
          <View className="items-center justify-center py-20 flex-1">
            <Text className="text-on-surface-variant">No messages yet. Start the conversation!</Text>
          </View>
        ) : (
          messages.map((item) => <React.Fragment key={item.id}>{renderMessage({ item })}</React.Fragment>)
        )}
      </ScrollView>
      
      <View 
        className="p-4 border-t border-outline/20 bg-surface flex-row items-center"
        style={{ paddingBottom: Math.max(insets.bottom, 16) }}
      >
        <TouchableOpacity
          onPress={() => setZoomModalVisible(true)}
          className="mr-2.5 w-11 h-11 rounded-full bg-[#2D8CFF]/15 items-center justify-center"
        >
          <MaterialIcons name="videocam" size={22} color="#2D8CFF" />
        </TouchableOpacity>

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
          className={`w-11 h-11 rounded-full items-center justify-center ${inputText.trim() ? 'bg-primary' : 'bg-surface-variant'}`}
        >
          <MaterialIcons name="send" size={20} color={inputText.trim() ? '#fff' : (isDark ? '#666' : '#999')} />
        </TouchableOpacity>
      </View>

      <ZoomMeetingModal
        visible={zoomModalVisible}
        onClose={() => setZoomModalVisible(false)}
        projectId={id as string}
        projectTitle="Project"
      />
    </KeyboardAvoidingView>
  );
}
