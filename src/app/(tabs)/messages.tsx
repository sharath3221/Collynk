import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, TextInput, RefreshControl, TouchableOpacity } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { useRouter, useFocusEffect } from 'expo-router';
import { CampusService } from '../../services/campus.service';
import { useAuthStore } from '../../store/useAuthStore';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Avatar } from '../../components/ui/Avatar';
import { Chip } from '../../components/ui/Chip';
import { EmptyState } from '../../components/ui/EmptyState';
import { SkeletonMessageRow } from '../../components/ui/SkeletonLoader';
import { Colors } from '../../constants/design-tokens';

export default function MessagesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session } = useAuthStore();

  const [groups, setGroups] = useState<any[]>([]);
  const [clubGroups, setClubGroups] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'all' | 'clubs' | 'events'>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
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
    const eventChannel = supabase
      .channel('public:event_groups')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'event_groups' }, fetchEventGroups)
      .subscribe();

    const clubChannel = supabase
      .channel('public:club_groups')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'club_groups' }, fetchClubGroups)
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
        .select(`id, club_id, clubs (id, name, logo_url, description)`);

      if (!error && data && session?.user.id) {
        const myJoinedClubs = await CampusService.getJoinedClubs(session.user.id);
        setClubGroups(data.filter((g: any) => g.club_id && myJoinedClubs.has(g.club_id)));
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
        .select(`id, events (title, image_url, event_date, clubs (name))`);

      if (!error && data) {
        const activeGroups = data.filter((g: any) => {
          if (!g.events?.event_date) return false;
          return (new Date(g.events.event_date).getTime() + 86400000) > Date.now();
        });
        setGroups(activeGroups);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const itemsToRender = (() => {
    const allClubs = clubGroups.map(g => ({ ...g, type: 'club' }));
    const allEvents = groups.map(g => ({ ...g, type: 'event' }));
    if (activeTab === 'clubs') return allClubs;
    if (activeTab === 'events') return allEvents;
    return [...allClubs, ...allEvents];
  })();

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <ScreenHeader title="Messages" />

      <ScrollView 
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 100 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      >
        <View className="px-5 py-4 gap-4">
          
          {/* Search */}
          <View className="relative w-full">
            <View className="absolute inset-y-0 left-4 justify-center z-10">
              <MaterialIcons name="search" size={22} color={Colors.outline} />
            </View>
            <TextInput 
              className="w-full h-12 pl-12 pr-4 rounded-2xl bg-surface-container-low text-[15px] border border-outline-variant/20"
              placeholder="Search conversations..."
              placeholderTextColor={Colors.outline}
            />
          </View>

          {/* Filter Chips */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5 px-5">
            <View className="flex-row gap-2">
              <Chip label="All Chats" selected={activeTab === 'all'} onPress={() => setActiveTab('all')} variant={activeTab === 'all' ? 'filled' : 'outlined'} />
              <Chip label="Club Groups" selected={activeTab === 'clubs'} onPress={() => setActiveTab('clubs')} variant={activeTab === 'clubs' ? 'filled' : 'outlined'} />
              <Chip label="Event Groups" selected={activeTab === 'events'} onPress={() => setActiveTab('events')} variant={activeTab === 'events' ? 'filled' : 'outlined'} />
            </View>
          </ScrollView>

          {/* Conversations List */}
          <View className="gap-2 mt-2">
            {loading && !refreshing ? (
              <>
                <SkeletonMessageRow />
                <SkeletonMessageRow />
                <SkeletonMessageRow />
              </>
            ) : itemsToRender.length === 0 ? (
              <EmptyState 
                emoji="💬"
                title="No active chats"
                description="Join clubs and events to start chatting with other students!"
                actionLabel="Explore Campus"
                onAction={() => router.push('/(tabs)/campus')}
              />
            ) : (
              itemsToRender.map((item) => {
                const isEvent = item.type === 'event';
                const title = isEvent ? item.events?.title : item.clubs?.name;
                const subtitle = isEvent ? item.events?.clubs?.name || 'Event Group' : 'Club Group';
                const img = isEvent ? item.events?.image_url : item.clubs?.logo_url;
                
                return (
                  <TouchableOpacity 
                    key={item.id}
                    onPress={() => router.push(isEvent ? `/chat/${item.id}` : `/club-chat/${item.id}`)}
                    activeOpacity={0.7}
                    className="flex-row items-center gap-4 py-3 px-4 rounded-2xl bg-surface-container-lowest border border-outline-variant/15"
                  >
                    <Avatar uri={img} name={title} size="md" />
                    <View className="flex-1">
                      <Text className="text-[16px] font-bold text-on-surface mb-0.5" numberOfLines={1}>{title}</Text>
                      <Text className="text-[13px] text-on-surface-variant" numberOfLines={1}>
                        Tap to {isEvent ? 'view announcements' : 'chat'} in {subtitle}
                      </Text>
                    </View>
                    <MaterialIcons name="chevron-right" size={20} color={Colors.outlineVariant} />
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
