import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, Image, TouchableOpacity, TextInput, ActivityIndicator, RefreshControl } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { useRouter, useFocusEffect } from 'expo-router';
import { CampusService } from '../../services/campus.service';
import { useAuthStore } from '../../store/useAuthStore';

export default function MessagesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [groups, setGroups] = useState<any[]>([]);
  const [clubGroups, setClubGroups] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'all' | 'clubs' | 'events' | 'dms'>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { session } = useAuthStore();

  useFocusEffect(
    React.useCallback(() => {
      fetchEventGroups();
      fetchClubGroups();
    }, [session?.user?.id])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([fetchEventGroups(), fetchClubGroups()]);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    // Subscribe to new event groups
    const eventChannel = supabase
      .channel('public:event_groups')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'event_groups' }, () => {
        fetchEventGroups();
      })
      .subscribe();

    // Subscribe to new club groups
    const clubChannel = supabase
      .channel('public:club_groups')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'club_groups' }, () => {
        fetchClubGroups();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(eventChannel);
      supabase.removeChannel(clubChannel);
    };
  }, []);

  const fetchClubGroups = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('club_groups')
        .select(`
          id,
          club_id,
          clubs (
            id,
            name,
            logo_url,
            description
          )
        `);

      if (error) {
        console.error('Error fetching club groups:', error);
      } else if (data && session?.user.id) {
        // Only show club groups for clubs the user has joined
        const myJoinedClubs = await CampusService.getJoinedClubs(session.user.id);
        const filteredGroups = data.filter((group: any) => group.club_id && myJoinedClubs.has(group.club_id));
        setClubGroups(filteredGroups);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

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
          <Image 
            source={require('../../../assets/images/logo.png')} 
            style={{ width: 32, height: 32, borderRadius: 16 }}
            resizeMode="contain"
          />
          <Text className="text-[22px] font-bold text-primary">Messages</Text>
        </View>
        <TouchableOpacity>
          <MaterialIcons name="notifications" size={24} color="#767586" />
        </TouchableOpacity>
      </View>

      <ScrollView 
        className="flex-1"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#4648d4" colors={['#4648d4']} />
        }
      >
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
              <TouchableOpacity 
                className={`px-4 py-1.5 rounded-full ${activeTab === 'all' ? 'bg-primary' : 'bg-surface-container'}`}
                onPress={() => setActiveTab('all')}
              >
                <Text className={`font-bold text-[12px] ${activeTab === 'all' ? 'text-on-primary' : 'text-on-surface-variant'}`}>All Chats</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                className={`px-4 py-1.5 rounded-full ${activeTab === 'clubs' ? 'bg-primary' : 'bg-surface-container'}`}
                onPress={() => setActiveTab('clubs')}
              >
                <Text className={`font-bold text-[12px] ${activeTab === 'clubs' ? 'text-on-primary' : 'text-on-surface-variant'}`}>Club Groups</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                className={`px-4 py-1.5 rounded-full ${activeTab === 'events' ? 'bg-primary' : 'bg-surface-container'}`}
                onPress={() => setActiveTab('events')}
              >
                <Text className={`font-bold text-[12px] ${activeTab === 'events' ? 'text-on-primary' : 'text-on-surface-variant'}`}>Event Groups</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>

          {/* Conversations List */}
          <View className="space-y-4 mt-2">
            
            {(() => {
              let itemsToRender: any[] = [];
              if (activeTab === 'all') {
                itemsToRender = [
                  ...clubGroups.map(g => ({ ...g, type: 'club' })),
                  ...groups.map(g => ({ ...g, type: 'event' }))
                ];
              } else if (activeTab === 'clubs') {
                itemsToRender = clubGroups.map(g => ({ ...g, type: 'club' }));
              } else if (activeTab === 'events') {
                itemsToRender = groups.map(g => ({ ...g, type: 'event' }));
              }

              if (loading) return <ActivityIndicator size="large" color="#4648d4" className="mt-10" />;
              
              if (itemsToRender.length === 0) {
                return (
                  <View className="items-center justify-center py-10 opacity-60">
                    <MaterialIcons name="event-busy" size={48} color="#767586" />
                    <Text className="text-on-surface-variant mt-4 text-[16px]">No active chats found.</Text>
                  </View>
                );
              }

              return itemsToRender.map((item) => (
                <TouchableOpacity 
                  key={item.id}
                  onPress={() => router.push(item.type === 'event' ? `/chat/${item.id}` : `/club-chat/${item.id}`)}
                  className="bg-surface-container/40 p-4 rounded-2xl flex-row items-center gap-4 border border-outline-variant/20 mb-3"
                >
                  <View className="relative flex-shrink-0">
                    <View className="w-14 h-14 rounded-full overflow-hidden border border-white/40 bg-surface-variant items-center justify-center">
                      {item.type === 'event' && item.events?.image_url ? (
                        <Image source={{ uri: item.events.image_url }} className="w-full h-full" />
                      ) : item.type === 'club' && item.clubs?.logo_url ? (
                        <Image source={{ uri: item.clubs.logo_url }} className="w-full h-full" />
                      ) : (
                        <MaterialIcons name="groups" size={28} color="#767586" />
                      )}
                    </View>
                  </View>
                  <View className="flex-1 min-w-0">
                    <View className="flex-row justify-between items-baseline mb-0.5">
                      <Text className="text-[18px] font-bold text-on-surface" numberOfLines={1}>
                        {item.type === 'event' ? (item.events?.title || 'Unknown Event') : (item.clubs?.name || 'Unknown Club')}
                      </Text>
                      {item.type === 'event' && item.events?.event_date && (
                        <Text className="text-[12px] text-outline">
                          {new Date(item.events?.event_date).toLocaleDateString()}
                        </Text>
                      )}
                    </View>
                    <Text className="text-[12px] text-primary mb-1">
                      {item.type === 'event' ? (item.events?.clubs?.name || 'Club') : 'Club Group'}
                    </Text>
                    <View className="flex-row justify-between items-center gap-2">
                      <Text className="text-[14px] text-on-surface-variant flex-1" numberOfLines={1}>
                        Tap to {item.type === 'event' ? 'view announcements' : 'chat'}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ));
            })()}

          </View>
        </View>
      </ScrollView>
    </View>
  );
}
