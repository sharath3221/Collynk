import React, { useEffect, useState, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator, Image, Keyboard } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets, SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../../lib/supabase';
import { useAuthStore } from '../../../store/useAuthStore';
import { CampusService } from '../../../services/campus.service';
import { useColorScheme } from 'react-native';

export default function ClubChatScreen() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const session = useAuthStore(state => state.session);
  
  const [messages, setMessages] = useState<any[]>([]);
  const [groupInfo, setGroupInfo] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);
  
  const colorScheme = useColorScheme();
  const iconColor = colorScheme === 'dark' ? '#E6E1E5' : '#1C1B1F';

  const userId = session?.user.id;

  useEffect(() => {
    if (!groupId || !userId) return;

    fetchGroupInfoAndMessages();

    // Subscribe to new messages in this group
    const channel = supabase
      .channel(`public:club_messages:group_id=eq.${groupId}`)
      .on('postgres_changes', { 
        event: 'INSERT', 
        schema: 'public', 
        table: 'club_messages',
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
      
      // Fetch group info
      const { data: groupData, error: groupError } = await supabase
        .from('club_groups')
        .select(`
          id,
          clubs (
            owner_id,
            name,
            logo_url
          )
        `)
        .eq('id', groupId);

      if (groupError) {
        console.error('Error fetching group:', groupError);
      } else if (!groupData || groupData.length === 0) {
        console.error(`Group not found for ID: ${groupId}. Maybe RLS or deleted?`);
        Alert.alert('Error', 'Club chat not found. It may have been deleted.');
        router.back();
        return;
      } else {
        setGroupInfo(groupData[0]);
        setIsOwner(groupData[0].clubs?.owner_id === userId);
      }

      // Fetch messages
      const { data: messagesData, error: messagesError } = await supabase
        .from('club_messages')
        .select('*, profiles(name)')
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
    if (!inputText.trim()) return;

    const textToSend = inputText.trim();
    setInputText(''); // Optimistically clear input
    setSending(true);
    
    try {
      const { data, error } = await supabase
        .from('club_messages')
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
        // Only append if it's not already handled by subscription
        setMessages((prev) => {
          if (prev.find(m => m.id === data.id)) return prev;
          return [...prev, data];
        });
        setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100);
      }
    } catch (err) {
      console.error(err);
      setInputText(textToSend);
    } finally {
      setSending(false);
    }
  };



  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1 }} className="bg-surface">
      {/* Top App Bar - Keep OUTSIDE KeyboardAvoidingView so it stays fixed */}
      <View className="flex-row items-center px-4 w-full h-14 bg-surface/80 border-b border-surface-variant z-50">
        <TouchableOpacity onPress={() => router.back()} className="p-2 -ml-2 mr-2">
          <MaterialIcons name="arrow-back" size={24} color={iconColor} />
        </TouchableOpacity>
        
        <TouchableOpacity 
          className="flex-1 flex-row items-center"
          onPress={() => router.push(`/club-chat/${groupId}/info`)}
        >
          {/* Club Logo/Avatar */}
          <View className="w-10 h-10 rounded-full overflow-hidden bg-surface-variant items-center justify-center mr-3 border border-surface-container-high">
            {groupInfo?.clubs?.logo_url ? (
              <Image source={{ uri: groupInfo.clubs.logo_url }} className="w-full h-full" />
            ) : (
              <MaterialIcons name="groups" size={20} color="#767586" />
            )}
          </View>

          <View className="flex-1 justify-center">
            <Text className="text-[18px] font-bold text-on-surface" numberOfLines={1}>
              {groupInfo ? groupInfo.clubs?.name : 'Loading...'}
            </Text>
            <Text className="text-[12px] text-on-surface-variant mt-0.5">
              tap here for group info
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
        style={{ flex: 1 }}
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
              <MaterialIcons name="chat" size={48} color="#767586" />
              <Text className="text-on-surface-variant mt-4 text-[16px]">No messages yet.</Text>
            </View>
          ) : (
            messages.map((msg) => {
              const isMe = msg.sender_id === userId;
              const isAdmin = msg.sender_id === groupInfo?.clubs?.owner_id;
              const senderName = msg.profiles?.name || 'Unknown User';
              
              return (
                <View 
                  key={msg.id} 
                  className={`max-w-[80%] rounded-2xl p-3 mb-3 ${isMe ? 'bg-[#4648d4] self-end rounded-br-sm' : 'bg-surface-container self-start rounded-bl-sm'}`}
                >
                  {!isMe && (
                    <View className="flex-row items-center flex-wrap gap-2 mb-1">
                      <Text className="text-[12px] font-bold text-primary">{senderName}</Text>
                      {isAdmin && (
                        <View className="bg-primary/20 px-1.5 py-0.5 rounded">
                          <Text className="text-[9px] font-bold text-primary">Admin</Text>
                        </View>
                      )}
                    </View>
                  )}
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

        {/* Input Area (Everyone in the club can chat) */}
        <View className="p-4 bg-surface border-t border-surface-variant flex-row items-center gap-2" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
          <TextInput 
            value={inputText}
            onChangeText={setInputText}
            placeholder="Type a message..."
            placeholderTextColor="#888888"
            className="flex-1 min-h-[44px] max-h-[120px] bg-surface-container-low rounded-3xl px-4 py-3 text-[16px] text-on-surface"
            multiline
          />
          <TouchableOpacity 
            onPress={sendMessage}
            disabled={!inputText.trim() || sending}
            className={`w-11 h-11 rounded-full items-center justify-center ${!inputText.trim() ? 'bg-surface-variant' : 'bg-[#4648d4]'}`}
          >
            {sending ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <MaterialIcons name="send" size={20} color={!inputText.trim() ? '#767586' : '#fff'} />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
