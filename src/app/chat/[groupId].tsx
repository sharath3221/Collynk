import React, { useEffect, useState, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform, SafeAreaView, Image, useColorScheme } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../store/useAuthStore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function EventGroupChatScreen() {
  const { groupId } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuthStore();
  const userId = session?.user?.id;

  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [inputText, setInputText] = useState('');
  const [isOwner, setIsOwner] = useState(false);
  const [groupInfo, setGroupInfo] = useState<any>(null);

  const scrollViewRef = useRef<ScrollView>(null);
  const colorScheme = useColorScheme();
  const iconColor = colorScheme === 'dark' ? '#E6E1E5' : '#1C1B1F';

  useEffect(() => {
    if (!groupId) return;
    
    fetchGroupInfoAndMessages();

    // Subscribe to new messages
    const channel = supabase
      .channel(`public:event_messages:group_id=eq.${groupId}`)
      .on('postgres_changes', { 
        event: 'INSERT', 
        schema: 'public', 
        table: 'event_messages',
        filter: `group_id=eq.${groupId}` 
      }, (payload) => {
        setMessages((prev) => [...prev, payload.new]);
        setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [groupId]);

  const fetchGroupInfoAndMessages = async () => {
    try {
      setLoading(true);
      
      // Fetch group info to check ownership and get title
      const { data: groupData, error: groupError } = await supabase
        .from('event_groups')
        .select(`
          id,
          events (
            title,
            image_url,
            clubs (
              owner_id,
              name
            )
          )
        `)
        .eq('id', groupId)
        .single();

      if (groupError) {
        console.error('Error fetching group:', groupError);
      } else if (groupData) {
        setGroupInfo(groupData);
        // Check if current user is the club owner
        setIsOwner((groupData.events as any)?.clubs?.owner_id === userId);
      }

      // Fetch messages
      const { data: messagesData, error: messagesError } = await supabase
        .from('event_messages')
        .select('*')
        .eq('group_id', groupId)
        .order('created_at', { ascending: true });

      if (messagesError) {
        console.error('Error fetching messages:', messagesError);
      } else if (messagesData) {
        setMessages(messagesData);
        setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: false }), 100);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const sendMessage = async () => {
    if (!inputText.trim() || !isOwner) return;

    const textToSend = inputText.trim();
    setInputText(''); // Optimistically clear input

    const { data, error } = await supabase
      .from('event_messages')
      .insert({
        group_id: groupId,
        sender_id: userId,
        text: textToSend
      })
      .select()
      .single();

    if (error) {
      console.error('Error sending message:', error);
      setInputText(textToSend); // Restore if failed
    } else if (data) {
      // Manually append the message so it shows up instantly
      setMessages((prev) => {
        // Prevent duplicates if Realtime happens to catch it too
        if (prev.find(m => m.id === data.id)) return prev;
        return [...prev, data];
      });
      setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" style={{ flex: 1 }}>
      {/* Top App Bar */}
      <View className="flex-row items-center px-4 w-full h-14 bg-surface/80 border-b border-surface-variant z-50">
        <TouchableOpacity onPress={() => router.back()} className="p-2 -ml-2 mr-2">
          <MaterialIcons name="arrow-back" size={24} color={iconColor} />
        </TouchableOpacity>
        
        {/* Event Logo/Avatar */}
        <View className="w-10 h-10 rounded-full overflow-hidden bg-surface-variant items-center justify-center mr-3 border border-surface-container-high">
          {groupInfo?.events?.image_url ? (
            <Image source={{ uri: (groupInfo.events as any).image_url }} className="w-full h-full" />
          ) : (
            <MaterialIcons name="event" size={20} color="#767586" />
          )}
        </View>

        <View className="flex-1 justify-center">
          <Text className="text-[18px] font-bold text-on-surface" numberOfLines={1}>
            {groupInfo ? (groupInfo.events as any)?.title : 'Loading...'}
          </Text>
          <Text className="text-[12px] text-on-surface-variant mt-0.5">
            {groupInfo ? `Announcements by ${(groupInfo.events as any)?.clubs?.name}` : ''}
          </Text>
        </View>
      </View>

      <KeyboardAvoidingView 
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
        className="flex-1"
        keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
      >
        <ScrollView 
          ref={scrollViewRef}
          style={{ flex: 1 }}
          className="flex-1 px-4 py-4"
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingBottom: 20, minHeight: '100%' }}
        >
          {loading ? (
            <ActivityIndicator size="large" color="#0000ff" className="mt-10" />
          ) : messages.length === 0 ? (
            <View className="items-center justify-center py-10 opacity-60">
              <MaterialIcons name="campaign" size={48} color="#767586" />
              <Text className="text-on-surface-variant mt-4 text-[16px]">No announcements yet.</Text>
            </View>
          ) : (
            messages.map((msg) => {
              const isMe = msg.sender_id === userId;
              return (
                <View 
                  key={msg.id} 
                  className={`max-w-[80%] rounded-2xl p-3 mb-3 ${isMe ? 'bg-[#4648d4] self-end rounded-br-sm' : 'bg-surface-container self-start rounded-bl-sm'}`}
                >
                  <Text className={`text-[15px] ${isMe ? 'text-white' : 'text-on-surface'}`}>
                    {msg.text}
                  </Text>
                  <Text className={`text-[10px] mt-1 text-right ${isMe ? 'text-white opacity-80' : 'text-on-surface-variant'}`}>
                    {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                </View>
              );
            })
          )}
        </ScrollView>

        {/* Input Area (Only for Event Admin) */}
        {isOwner ? (
          <View className="p-4 bg-surface border-t border-surface-variant flex-row items-center gap-2" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
            <TextInput 
              value={inputText}
              onChangeText={setInputText}
              placeholder="Send an announcement..."
              placeholderTextColor="#888888"
              style={{ color: '#000000' }}
              className="flex-1 min-h-[48px] bg-surface-container-low rounded-3xl px-4 py-2 text-[16px]"
              multiline
            />
            <TouchableOpacity 
              onPress={sendMessage}
              disabled={!inputText.trim()}
              className={`w-12 h-12 rounded-full items-center justify-center ${inputText.trim() ? 'bg-[#4648d4]' : 'bg-surface-variant'}`}
            >
              <MaterialIcons name="send" size={20} color={inputText.trim() ? '#ffffff' : '#767586'} />
            </TouchableOpacity>
          </View>
        ) : (
          <View className="p-4 bg-surface border-t border-surface-variant items-center" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
            <Text className="text-on-surface-variant text-[14px]">
              Only event admins can send messages.
            </Text>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
