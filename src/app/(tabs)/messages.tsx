import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Image, TouchableOpacity, TextInput, ActivityIndicator } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { useRouter } from 'expo-router';

export default function MessagesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [groups, setGroups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchEventGroups();

    // Subscribe to new groups
    const channel = supabase
      .channel('public:event_groups')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'event_groups' }, () => {
        fetchEventGroups();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchEventGroups = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('event_groups')
        .select(`
          id,
          events (
            title,
            image_url,
            event_date,
            clubs (
              name
            )
          )
        `);

      if (error) {
        console.error('Error fetching event groups:', error);
      } else if (data) {
        // Keep groups active until 24 hours after the event date
        const activeGroups = data.filter((group: any) => {
          if (!group.events?.event_date) return false;
          const eventDate = new Date(group.events.event_date).getTime();
          const twentyFourHours = 24 * 60 * 60 * 1000;
          return (eventDate + twentyFourHours) > new Date().getTime();
        });
        setGroups(activeGroups);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View className="flex-1 bg-surface" style={{ paddingTop: insets.top }}>
      {/* Top App Bar */}
      <View className="flex-row justify-between items-center px-5 w-full h-16 bg-surface/80 border-b border-surface-variant z-50">
        <View className="flex-row items-center gap-3">
          <View className="w-10 h-10 rounded-full overflow-hidden border-2 border-primary/20 bg-surface-variant items-center justify-center">
            <MaterialIcons name="person" size={24} color="#767586" />
          </View>
          <Text className="text-[22px] font-bold text-primary">Messages</Text>
        </View>
        <TouchableOpacity>
          <MaterialIcons name="notifications" size={24} color="#767586" />
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 100 }}>
        <View className="px-5 py-4 space-y-4">
          
          {/* Search Section */}
          <View className="relative w-full mb-2">
            <View className="absolute inset-y-0 left-4 justify-center z-10">
              <MaterialIcons name="search" size={24} color="#767586" />
            </View>
            <TextInput 
              className="w-full h-12 pl-12 pr-4 rounded-xl bg-surface-container-low text-[16px]"
              placeholder="Search students or groups..."
              placeholderTextColor="#767586"
            />
          </View>

          {/* Filter Chips */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="pb-2">
            <View className="flex-row gap-2">
              <TouchableOpacity className="px-4 py-1.5 rounded-full bg-primary">
                <Text className="text-white font-bold text-[12px]">All Chats</Text>
              </TouchableOpacity>
              <TouchableOpacity className="px-4 py-1.5 rounded-full bg-surface-container">
                <Text className="text-on-surface-variant font-bold text-[12px]">Event Groups</Text>
              </TouchableOpacity>
              <TouchableOpacity className="px-4 py-1.5 rounded-full bg-surface-container">
                <Text className="text-on-surface-variant font-bold text-[12px]">Direct Messages</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>

          {/* Conversations List */}
          <View className="space-y-4 mt-2">
            
            {loading ? (
              <ActivityIndicator size="large" color="#0000ff" className="mt-10" />
            ) : groups.length === 0 ? (
              <View className="items-center justify-center py-10 opacity-60">
                <MaterialIcons name="event-busy" size={48} color="#767586" />
                <Text className="text-on-surface-variant mt-4 text-[16px]">No active event groups found.</Text>
              </View>
            ) : (
              groups.map((group) => (
                <TouchableOpacity 
                  key={group.id}
                  onPress={() => router.push(`/chat/${group.id}`)}
                  className="bg-white/40 p-4 rounded-2xl flex-row items-center gap-4 border border-white/20 mb-3"
                >
                  <View className="relative flex-shrink-0">
                    <View className="w-14 h-14 rounded-full overflow-hidden border border-white/40 bg-surface-variant items-center justify-center">
                      {group.events?.image_url ? (
                        <Image source={{ uri: group.events.image_url }} className="w-full h-full" />
                      ) : (
                        <MaterialIcons name="groups" size={28} color="#767586" />
                      )}
                    </View>
                  </View>
                  <View className="flex-1 min-w-0">
                    <View className="flex-row justify-between items-baseline mb-0.5">
                      <Text className="text-[18px] font-bold text-on-surface" numberOfLines={1}>
                        {group.events?.title || 'Unknown Event'}
                      </Text>
                      <Text className="text-[12px] text-outline">
                        {new Date(group.events?.event_date).toLocaleDateString()}
                      </Text>
                    </View>
                    <Text className="text-[12px] text-primary mb-1">
                      {group.events?.clubs?.name || 'Club'}
                    </Text>
                    <View className="flex-row justify-between items-center gap-2">
                      <Text className="text-[14px] text-on-surface-variant flex-1" numberOfLines={1}>
                        Tap to view announcements
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))
            )}

          </View>
        </View>
      </ScrollView>

      {/* FAB */}
      <TouchableOpacity className="absolute bottom-24 right-6 w-14 h-14 rounded-full bg-primary items-center justify-center shadow-lg z-50">
        <MaterialIcons name="chat-bubble" size={24} color="#ffffff" />
      </TouchableOpacity>
    </View>
  );
}
