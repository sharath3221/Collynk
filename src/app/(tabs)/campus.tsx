import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, Image, Alert, Platform } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { SkeletonEventCard, SkeletonFeed } from '../../components/ui/SkeletonLoader';
import { CampusService, CampusEvent, Club } from '../../services/campus.service';
import { useAuthStore } from '../../store/useAuthStore';
import { supabase } from '../../lib/supabase';
import { Colors } from '../../constants/design-tokens';

const DEFAULT_EVENT_IMAGE = "https://lh3.googleusercontent.com/aida-public/AB6AXuDTaS22IwKysbpZgBeqgfY5u8NjtJSpf0zq8THSr_zPWK9zly6gNSbvOY6nJVOpq4b9HvOC-AOh6BTLBvk_Flj2WCMUTOyUQG-lVzcEzYH9KZZ20s6844GmLJgf9GoYJsOE_k-JJMZRw-5SbVUSZahgkXZy20hSVd7210f2FiaBMzJJlN-FY36Y2R3ZBUJfcc_DNFGAHH3lxdVCV2SHmRpqk-UJ3RjJ9dyJfJanBG7G7QpXHZaByKKVQN2u-olG3XWQRdlqf6YQsrw";

type TabType = 'all' | 'my_rsvps_clubs' | 'free_events';

export default function CampusScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session } = useAuthStore();

  const [clubs, setClubs] = useState<Club[]>([]);
  const [events, setEvents] = useState<CampusEvent[]>([]);
  const [userApprovedClubs, setUserApprovedClubs] = useState<Club[]>([]);
  const [rsvpdEventIds, setRsvpdEventIds] = useState<Set<string>>(new Set());
  const [joinedClubIds, setJoinedClubIds] = useState<Set<string>>(new Set());
  const [activeTab, setActiveTab] = useState<TabType>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isFabMenuOpen, setIsFabMenuOpen] = useState(false);

  const loadData = useCallback(async () => {
    if (!session?.user?.id) {
      setIsLoading(false);
      return;
    }
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('college_name')
        .eq('id', session.user.id)
        .single();

      const collegeName = profile?.college_name;
      if (!collegeName) {
        setIsLoading(false);
        return;
      }

      const [fetchedClubs, fetchedEvents] = await Promise.all([
        CampusService.getApprovedClubs(collegeName),
        CampusService.getUpcomingEvents(),
      ]);
      setClubs(fetchedClubs);
      setEvents(fetchedEvents);

      const [myClubs, myJoinedClubs, rsvps] = await Promise.all([
        CampusService.getUserApprovedClubs(session.user.id),
        CampusService.getJoinedClubs(session.user.id),
        CampusService.getUserRSVPs(session.user.id),
      ]);

      setUserApprovedClubs(myClubs);
      setJoinedClubIds(myJoinedClubs);
      setRsvpdEventIds(rsvps);
    } catch (error) {
      console.error('Error loading campus data:', error);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, [session?.user?.id]);

  useFocusEffect(
    useCallback(() => {
      loadData();
      setIsFabMenuOpen(false);
    }, [loadData])
  );

  useEffect(() => {
    if (session?.user?.id) {
      loadData();
    }
  }, [session?.user?.id, loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
  }, [loadData]);

  const handleRSVP = async (eventId: string, price?: number, title?: string) => {
    if (!session?.user?.id) return;
    const isCurrentlyRsvpd = rsvpdEventIds.has(eventId);

    if (isCurrentlyRsvpd) {
      Alert.alert('Already Going', 'You are already registered for this event!');
      return;
    }

    if (price && price > 0) {
      router.push({
        pathname: '/campus/checkout',
        params: { eventId, title, price },
      });
      return;
    }

    // Optimistic UI update
    setRsvpdEventIds((prev) => {
      const newSet = new Set(prev);
      newSet.add(eventId);
      return newSet;
    });

    try {
      await CampusService.toggleRSVP(eventId, session.user.id, false);
      loadData();
    } catch (error) {
      setRsvpdEventIds((prev) => {
        const newSet = new Set(prev);
        newSet.delete(eventId);
        return newSet;
      });
      Alert.alert('Error', 'Could not update RSVP status.');
    }
  };

  const handleToggleJoinClub = async (clubId: string, clubName: string) => {
    if (!session?.user?.id) return;
    const isJoined = joinedClubIds.has(clubId);

    try {
      if (isJoined) {
        await CampusService.leaveClub(clubId, session.user.id);
        setJoinedClubIds((prev) => {
          const next = new Set(prev);
          next.delete(clubId);
          return next;
        });
      } else {
        await CampusService.joinClub(clubId, session.user.id);
        setJoinedClubIds((prev) => {
          const next = new Set(prev);
          next.add(clubId);
          return next;
        });
        Alert.alert('Success', `You have successfully joined ${clubName}!`);
      }
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Failed to update club membership.');
    }
  };

  const handleFabPress = () => {
    if (userApprovedClubs.length > 0) {
      setIsFabMenuOpen(!isFabMenuOpen);
    } else {
      router.push('/campus/create-club');
    }
  };

  const formatDate = (dateString: string) => {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return '';
    const datePart = d.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
    const timePart = d.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
    return `${datePart} at ${timePart}`;
  };

  const filteredEvents = React.useMemo(() => {
    if (activeTab === 'all') return events;
    if (activeTab === 'my_rsvps_clubs') {
      return events.filter((e) => rsvpdEventIds.has(e.id));
    }
    if (activeTab === 'free_events') {
      return events.filter((e) => !e.price || e.price === 0);
    }
    return events;
  }, [events, activeTab, rsvpdEventIds]);

  const filteredClubs = React.useMemo(() => {
    if (activeTab === 'my_rsvps_clubs') {
      return clubs.filter((c) => joinedClubIds.has(c.id));
    }
    return clubs;
  }, [clubs, activeTab, joinedClubIds]);

  // Floating Action Button positioning: float comfortably 16px above the floating tab bar
  const tabBarHeight = 64;
  const tabBarBottom = Platform.OS === 'ios' ? 20 : 16;
  const safeBottom = insets.bottom > 0 ? insets.bottom : 0;
  const fabBottom = safeBottom + tabBarBottom + tabBarHeight + 16;
  const menuBottom = fabBottom + 64;

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <ScreenHeader
        title="Collynk"
        onNotificationPress={() => router.push('/notifications')}
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: fabBottom + 70 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.primary}
            colors={[Colors.primary]}
          />
        }
      >
        <View className="px-5 pt-4 pb-2">
          {/* Filter Pills: All Discoveries | My RSVPs & Clubs | Free Events */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="-mx-5 px-5 mb-6"
          >
            <View className="flex-row gap-2.5">
              <TouchableOpacity
                className={`px-5 py-2.5 rounded-full shadow-sm border ${
                  activeTab === 'all'
                    ? 'bg-primary border-primary'
                    : 'bg-surface border-outline-variant/30'
                }`}
                onPress={() => setActiveTab('all')}
              >
                <Text
                  className={`font-bold text-[14px] ${
                    activeTab === 'all' ? 'text-white' : 'text-on-surface-variant'
                  }`}
                >
                  All Discoveries
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                className={`px-5 py-2.5 rounded-full shadow-sm border ${
                  activeTab === 'my_rsvps_clubs'
                    ? 'bg-primary border-primary'
                    : 'bg-surface border-outline-variant/30'
                }`}
                onPress={() => setActiveTab('my_rsvps_clubs')}
              >
                <Text
                  className={`font-bold text-[14px] ${
                    activeTab === 'my_rsvps_clubs' ? 'text-white' : 'text-on-surface-variant'
                  }`}
                >
                  My RSVPs & Clubs
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                className={`px-5 py-2.5 rounded-full shadow-sm border ${
                  activeTab === 'free_events'
                    ? 'bg-primary border-primary'
                    : 'bg-surface border-outline-variant/30'
                }`}
                onPress={() => setActiveTab('free_events')}
              >
                <Text
                  className={`font-bold text-[14px] ${
                    activeTab === 'free_events' ? 'text-white' : 'text-on-surface-variant'
                  }`}
                >
                  Free Events
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>

          {/* Upcoming Events Section */}
          <SectionHeader
            title="Upcoming Events"
            actionLabel={filteredEvents.length > 0 ? `${filteredEvents.length} events` : undefined}
          />

          {isLoading ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5 px-5 mb-8">
              <View className="flex-row gap-4 pb-2">
                <SkeletonEventCard />
                <SkeletonEventCard />
              </View>
            </ScrollView>
          ) : filteredEvents.length === 0 ? (
            <View className="mb-8">
              <EmptyState
                emoji={activeTab === 'my_rsvps_clubs' ? '🎟️' : '📅'}
                title={
                  activeTab === 'my_rsvps_clubs'
                    ? 'No RSVPs yet'
                    : activeTab === 'free_events'
                    ? 'No free events right now'
                    : 'No upcoming events'
                }
                description={
                  activeTab === 'my_rsvps_clubs'
                    ? 'Browse upcoming events and RSVP to see them listed here!'
                    : activeTab === 'free_events'
                    ? 'Check back soon or explore all discoveries!'
                    : 'Be the first to create a club and host an event!'
                }
              />
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="-mx-5 px-5 mb-8"
              snapToInterval={296}
              decelerationRate="fast"
            >
              <View className="flex-row gap-4 pb-2">
                {filteredEvents.map((event) => {
                  const isRsvpd = rsvpdEventIds.has(event.id);
                  const rsvpCount = event.event_rsvps?.[0]?.count || 0;
                  const isClubAdmin = userApprovedClubs.some((club) => club.id === event.club_id);

                  return (
                    <Card key={event.id} variant="elevated" padding="none" className="w-[280px]">
                      {/* Image header */}
                      <View className="h-[145px] w-full bg-surface-variant relative overflow-hidden">
                        <Image
                          source={{ uri: event.image_url || DEFAULT_EVENT_IMAGE }}
                          className="w-full h-full"
                          resizeMode="cover"
                        />
                      </View>

                      {/* Content */}
                      <View className="p-4 flex-1 justify-between">
                        <View>
                          <View className="flex-row gap-2 mb-1.5">
                            <View className="px-2 py-0.5 rounded-md bg-primary/10">
                              <Text className="text-[10px] font-bold text-primary tracking-wider uppercase" numberOfLines={1}>
                                {event.clubs?.name || 'Club Event'}
                              </Text>
                            </View>
                          </View>

                          <Text className="text-[18px] font-bold text-on-surface mb-1" numberOfLines={1}>
                            {event.title}
                          </Text>

                          {event.description ? (
                            <Text className="text-[13px] text-on-surface-variant mb-2 leading-snug" numberOfLines={2}>
                              {event.description}
                            </Text>
                          ) : null}

                          <View className="flex-row items-center gap-1.5 mb-1">
                            <MaterialIcons name="event" size={16} color={Colors.outline} />
                            <Text className="text-[12px] text-on-surface-variant">
                              {formatDate(event.event_date)}
                            </Text>
                          </View>

                          <View className="flex-row items-center gap-1.5 mb-3">
                            <MaterialIcons name="location-on" size={16} color={Colors.outline} />
                            <Text className="text-[12px] text-on-surface-variant" numberOfLines={1}>
                              {event.location}
                            </Text>
                          </View>
                        </View>

                        {/* Bottom Actions Row */}
                        <View className="flex-row items-center justify-between pt-3 border-t border-outline-variant/15">
                          <Text className="text-[12px] font-bold text-outline">
                            {rsvpCount} going
                          </Text>
                          <View className="flex-row gap-2">
                            {isClubAdmin && (
                              <TouchableOpacity
                                className="px-4 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 active:opacity-75"
                                onPress={() => router.push(`/campus/event-admin/${event.id}` as any)}
                              >
                                <Text className="font-bold text-[12px] text-on-surface">Admin</Text>
                              </TouchableOpacity>
                            )}

                            <TouchableOpacity
                              className={`px-4 py-2 rounded-xl active:opacity-80 ${
                                isRsvpd ? 'bg-secondary' : 'bg-primary'
                              }`}
                              onPress={() => handleRSVP(event.id, event.price, event.title)}
                            >
                              <Text className="text-white font-bold text-[12px]">
                                {isRsvpd
                                  ? 'Going'
                                  : event.price && event.price > 0
                                  ? `RSVP - ₹${event.price}`
                                  : 'RSVP'}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      </View>
                    </Card>
                  );
                })}
              </View>
            </ScrollView>
          )}

          {/* Club Directory Section */}
          <View>
            <SectionHeader
              title={activeTab === 'my_rsvps_clubs' ? 'My Joined Clubs' : 'Club Directory'}
              actionLabel={filteredClubs.length > 0 ? `${filteredClubs.length} clubs` : undefined}
            />

            {isLoading ? (
              <SkeletonFeed count={3} />
            ) : filteredClubs.length === 0 ? (
              <EmptyState
                emoji="🏛️"
                title={activeTab === 'my_rsvps_clubs' ? 'No joined clubs yet' : 'No approved clubs yet'}
                description={
                  activeTab === 'my_rsvps_clubs'
                    ? 'Explore and join clubs from All Discoveries!'
                    : 'Be the first student to register a club for your campus!'
                }
                actionLabel={activeTab === 'all' ? 'Register a Club' : undefined}
                onAction={activeTab === 'all' ? () => router.push('/campus/create-club') : undefined}
              />
            ) : (
              <View className="gap-3">
                {filteredClubs.map((club) => {
                  const isJoined = joinedClubIds.has(club.id);
                  return (
                    <Card key={club.id} variant="default" padding="md">
                      <View className="flex-row items-center gap-4">
                        <View className="w-14 h-14 rounded-2xl bg-primary items-center justify-center overflow-hidden">
                          {club.logo_url ? (
                            <Image source={{ uri: club.logo_url }} className="w-full h-full" resizeMode="cover" />
                          ) : (
                            <MaterialIcons name="groups" size={32} color="#ffffff" />
                          )}
                        </View>
                        <View className="flex-1">
                          <Text className="text-[16px] font-bold text-on-surface mb-0.5">{club.name}</Text>
                          <Text className="text-[12px] text-on-surface-variant" numberOfLines={1}>
                            {club.description || 'No description provided.'}
                          </Text>
                        </View>
                        <TouchableOpacity
                          className={`px-4 py-2 rounded-xl active:opacity-80 ${
                            isJoined
                              ? 'bg-surface-container-high border border-outline-variant/30'
                              : 'bg-primary'
                          }`}
                          onPress={() => handleToggleJoinClub(club.id, club.name)}
                        >
                          <Text
                            className={`font-bold text-[12px] ${
                              isJoined ? 'text-on-surface' : 'text-white'
                            }`}
                          >
                            {isJoined ? 'Joined' : 'Join'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </Card>
                  );
                })}
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      {/* FAB Overlay backdrop */}
      {isFabMenuOpen && (
        <TouchableOpacity
          className="absolute inset-0 bg-black/40 z-40"
          activeOpacity={1}
          onPress={() => setIsFabMenuOpen(false)}
        />
      )}

      {/* FAB Popup Menu */}
      {isFabMenuOpen && (
        <View 
          className="absolute right-6 items-end gap-3 z-50"
          style={{ bottom: menuBottom }}
        >
          <TouchableOpacity
            className="flex-row items-center gap-3 bg-surface-container-highest px-4 py-3 rounded-full shadow-lg border border-outline-variant/20"
            onPress={() => {
              setIsFabMenuOpen(false);
              router.push('/campus/create-event');
            }}
          >
            <Text className="font-bold text-on-surface text-[14px]">Create Event</Text>
            <View className="w-8 h-8 rounded-full bg-primary items-center justify-center">
              <MaterialIcons name="event" size={18} color="#fff" />
            </View>
          </TouchableOpacity>
          <TouchableOpacity
            className="flex-row items-center gap-3 bg-surface-container-highest px-4 py-3 rounded-full shadow-lg border border-outline-variant/20"
            onPress={() => {
              setIsFabMenuOpen(false);
              router.push('/campus/create-club');
            }}
          >
            <Text className="font-bold text-on-surface text-[14px]">Create Club</Text>
            <View className="w-8 h-8 rounded-full bg-primary items-center justify-center">
              <MaterialIcons name="groups" size={18} color="#fff" />
            </View>
          </TouchableOpacity>
        </View>
      )}

      {/* Floating Action Button */}
      <TouchableOpacity
        className="absolute right-6 w-14 h-14 rounded-2xl bg-primary items-center justify-center shadow-xl z-50 active:opacity-90"
        style={{
          bottom: fabBottom,
          shadowColor: Colors.primary,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.35,
          shadowRadius: 8,
          elevation: 6,
        }}
        onPress={handleFabPress}
        activeOpacity={0.8}
        accessibilityLabel="Create or register"
      >
        <MaterialIcons
          name={isFabMenuOpen ? 'close' : 'add'}
          size={28}
          color="#ffffff"
        />
      </TouchableOpacity>
    </View>
  );
}
