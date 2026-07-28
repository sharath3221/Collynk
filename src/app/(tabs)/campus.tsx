import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, Image, TouchableOpacity, TextInput, ActivityIndicator, Alert, RefreshControl } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { CampusService, Club, CampusEvent } from '../../services/campus.service';
import { useAuthStore } from '../../store/useAuthStore';
import { supabase } from '../../lib/supabase';

// Default Placeholders (as requested by user)
const DEFAULT_CLUB_LOGO = "https://lh3.googleusercontent.com/aida-public/AB6AXuCnkI8jBs0Y3VVgFU658YXs73cIgHGb0nvCLL7UwO_9iykO1ecTY79V-zfGZCWrlXaUpHkjkvpU48I5flN_C9EC3hknpsrdRscAFXNIbJmmytayXObK0litAFp183DMXGVsBVWKS97BpuS8C1rqAmZrBfiNM1sQAt7_2XCFgCi33Q0KkG-FvCCffI8tf73xNk6Bnz0lgLCES_i8OT5wH2wKhu1ZhLfuPf8GCDovz-RfcoNnVSkfDrAp7kmPkpIWBKnt6to0nwbL0-g";
const DEFAULT_EVENT_IMAGE = "https://lh3.googleusercontent.com/aida-public/AB6AXuDTaS22IwKysbpZgBeqgfY5u8NjtJSpf0zq8THSr_zPWK9zly6gNSbvOY6nJVOpq4b9HvOC-AOh6BTLBvk_Flj2WCMUTOyUQG-lVzcEzYH9KZZ20s6844GmLJgf9GoYJsOE_k-JJMZRw-5SbVUSZahgkXZy20hSVd7210f2FiaBMzJJlN-FY36Y2R3ZBUJfcc_DNFGAHH3lxdVCV2SHmRpqk-UJ3RjJ9dyJfJanBG7G7QpXHZaByKKVQN2u-olG3XWQRdlqf6YQsrw";

export default function CampusScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { session } = useAuthStore();

  const [clubs, setClubs] = useState<Club[]>([]);
  const [events, setEvents] = useState<CampusEvent[]>([]);
  const [userApprovedClubs, setUserApprovedClubs] = useState<Club[]>([]);
  const [rsvpdEventIds, setRsvpdEventIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [isFabMenuOpen, setIsFabMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'rsvps'>('all');
  const [joinedClubIds, setJoinedClubIds] = useState<Set<string>>(new Set());
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    if (!session?.user.id) {
      setIsLoading(false);
      return;
    }
    try {
      // Fetch profile to get college name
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

      // Load public data
      const [fetchedClubs, fetchedEvents] = await Promise.all([
        CampusService.getApprovedClubs(collegeName),
        CampusService.getUpcomingEvents()
      ]);
      setClubs(fetchedClubs);
      setEvents(fetchedEvents);

      // Load user specific data
      const myClubs = await CampusService.getUserApprovedClubs(session.user.id);
      setUserApprovedClubs(myClubs);

      const myJoinedClubs = await CampusService.getJoinedClubs(session.user.id);
      setJoinedClubIds(myJoinedClubs);

      // Load RSVPs (single query instead of N+1)
      const rsvps = await CampusService.getUserRSVPs(session.user.id);
      setRsvpdEventIds(rsvps);

    } catch (error) {
      console.error('Error loading campus data:', error);
    } finally {
      setIsLoading(false);
    }
  }, [session?.user.id]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  useFocusEffect(
    useCallback(() => {
      setIsLoading(true);
      loadData();
      setIsFabMenuOpen(false); // reset fab
    }, [loadData])
  );

  // Watch for session loading after mount
  React.useEffect(() => {
    if (session?.user.id) {
      loadData();
    }
  }, [session?.user.id, loadData]);

  const handleRSVP = async (eventId: string, price?: number, title?: string) => {
    if (!session?.user.id) return;
    const isCurrentlyRsvpd = rsvpdEventIds.has(eventId);
    
    // Prevent un-RSVPing (especially for paid events)
    if (isCurrentlyRsvpd) {
      Alert.alert('Already Going', 'You are already registered for this event!');
      return;
    }
    
    // If it's a paid event and they aren't RSVP'd yet, route to checkout
    if (price && price > 0) {
      router.push({
        pathname: '/campus/checkout',
        params: { eventId, title, price }
      });
      return;
    }
    
    // Optimistic UI Update
    setRsvpdEventIds(prev => {
      const newSet = new Set(prev);
      if (isCurrentlyRsvpd) newSet.delete(eventId);
      else newSet.add(eventId);
      return newSet;
    });

    try {
      await CampusService.toggleRSVP(eventId, session.user.id, isCurrentlyRsvpd);
      // Reload silently to get fresh counts
      loadData();
    } catch (error) {
      // Revert on error
      setRsvpdEventIds(prev => {
        const newSet = new Set(prev);
        if (isCurrentlyRsvpd) newSet.add(eventId);
        else newSet.delete(eventId);
        return newSet;
      });
      Alert.alert('Error', 'Could not update RSVP status.');
    }
  };

  const handleFabPress = () => {
    if (userApprovedClubs.length > 0) {
      // They are a club admin, show options
      setIsFabMenuOpen(!isFabMenuOpen);
    } else {
      // Standard user, go to create club
      router.push('/campus/create-club');
    }
  };

  const handleToggleJoinClub = async (clubId: string, clubName: string) => {
    if (!session?.user.id) return;
    const isJoined = joinedClubIds.has(clubId);

    try {
      if (isJoined) {
        await CampusService.leaveClub(clubId, session.user.id);
        const newSet = new Set(joinedClubIds);
        newSet.delete(clubId);
        setJoinedClubIds(newSet);
      } else {
        await CampusService.joinClub(clubId, session.user.id);
        const newSet = new Set(joinedClubIds);
        newSet.add(clubId);
        setJoinedClubIds(newSet);
        Alert.alert('Success', `You have successfully joined ${clubName}!`);
      }
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Failed to join/leave club');
    }
  };

  const formatDate = (dateString: string) => {
    const d = new Date(dateString);
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  };

  const filteredEvents = React.useMemo(() => {
    if (activeTab === 'all') return events;
    return events.filter(event => rsvpdEventIds.has(event.id));
  }, [events, activeTab, rsvpdEventIds]);

  return (
    <View className="flex-1 bg-surface" style={{ paddingTop: insets.top }}>
      {/* TopAppBar */}
      <View className="flex-row justify-between items-center px-5 w-full h-16 bg-surface/80 border-b border-surface-variant z-40">
        <View className="flex-row items-center gap-3">
          <Image 
            source={require('../../../assets/images/logo.png')} 
            style={{ width: 32, height: 32, borderRadius: 16 }}
            resizeMode="contain"
          />
          <Text className="text-[22px] font-bold text-primary">Campus Connect</Text>
        </View>
        <TouchableOpacity className="w-10 h-10 items-center justify-center rounded-full bg-surface-container-high text-primary">
          <MaterialIcons name="notifications" size={24} color="#4648d4" />
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#4648d4" />
        </View>
      ) : (
        <ScrollView 
          className="flex-1"
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#4648d4" colors={['#4648d4']} />
          }
        >
          <View className="pt-6 px-5 max-w-2xl mx-auto space-y-6 pb-24">
            
            {/* Quick Filters */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-2 py-1 -mx-5 px-5">
              <View className="flex-row gap-2">
                <TouchableOpacity 
                  className={`px-5 py-2 rounded-full shadow-sm ${activeTab === 'all' ? 'bg-primary' : 'bg-surface border border-outline-variant/30'}`}
                  onPress={() => setActiveTab('all')}
                >
                  <Text className={`font-bold text-[14px] ${activeTab === 'all' ? 'text-[#1b1b1f]' : 'text-on-surface-variant'}`}>All Discoveries</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  className={`px-5 py-2 rounded-full shadow-sm ${activeTab === 'rsvps' ? 'bg-primary' : 'bg-surface border border-outline-variant/30'}`}
                  onPress={() => setActiveTab('rsvps')}
                >
                  <Text className={`font-bold text-[14px] ${activeTab === 'rsvps' ? 'text-[#1b1b1f]' : 'text-on-surface-variant'}`}>My RSVPs</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>

            {/* Upcoming Events Section */}
            <View className="mb-6">
              <View className="flex-row justify-between items-end mb-4">
                <Text className="text-[22px] font-bold text-on-surface">Upcoming Events</Text>
              </View>
              
              {filteredEvents.length === 0 ? (
                <View className="p-6 bg-surface-variant rounded-2xl items-center border border-outline-variant/30">
                  <MaterialIcons name="event-busy" size={48} color="#767586" />
                  <Text className="text-[16px] text-on-surface-variant mt-2 font-bold">
                    {activeTab === 'all' ? 'No upcoming events.' : 'No RSVPs yet.'}
                  </Text>
                  <Text className="text-[14px] text-outline text-center mt-1">
                    {activeTab === 'all' ? 'Be the first to create a club and host an event!' : 'Find an event you like and RSVP to see it here!'}
                  </Text>
                </View>
              ) : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5 px-5 pb-4">
                  <View className="flex-row gap-4">
                    {filteredEvents.map((event) => {
                      const isRsvpd = rsvpdEventIds.has(event.id);
                      const rsvpCount = event.event_rsvps?.[0]?.count || 0;
                      const isClubAdmin = userApprovedClubs.some(club => club.id === event.club_id);

                      return (
                        <TouchableOpacity key={event.id} className="w-[280px] bg-surface-container-lowest rounded-3xl overflow-hidden shadow-sm border border-surface-variant">
                          <View className="h-40 relative">
                            <Image source={{ uri: event.image_url || DEFAULT_EVENT_IMAGE }} className="w-full h-full" />
                          </View>
                          <View className="p-5">
                            <View className="flex-row gap-2 mb-2">
                              <View className="px-2 py-0.5 rounded bg-primary/20">
                                <Text className="text-[10px] font-bold text-primary tracking-wider uppercase">
                                  {event.clubs?.name || 'Club Event'}
                                </Text>
                              </View>
                            </View>
                            <Text className="text-[18px] font-bold text-on-surface mb-1" numberOfLines={1}>{event.title}</Text>
                            {event.description ? (
                              <Text className="text-[13px] text-on-surface-variant mb-2 leading-snug" numberOfLines={2}>
                                {event.description}
                              </Text>
                            ) : null}
                            <View className="flex-row items-center gap-1 mb-1">
                              <MaterialIcons name="event" size={16} color="#767586" />
                              <Text className="text-on-surface-variant text-[12px]">{formatDate(event.event_date)}</Text>
                            </View>
                            <View className="flex-row items-center gap-1 mb-4">
                              <MaterialIcons name="location-on" size={16} color="#767586" />
                              <Text className="text-on-surface-variant text-[12px]" numberOfLines={1}>{event.location}</Text>
                            </View>
                            
                            <View className="flex-row items-center justify-between mt-auto pt-2 border-t border-surface-variant">
                              <Text className="text-[12px] font-bold text-outline">{rsvpCount} going</Text>
                              <View className="flex-row gap-2">
                                {isClubAdmin && (
                                  <TouchableOpacity 
                                    className="px-4 py-2 rounded-xl bg-surface-variant border border-outline-variant/30"
                                    onPress={() => router.push(`/campus/event-admin/${event.id}` as any)}
                                  >
                                    <Text className="font-bold text-[12px] text-on-surface-variant">Admin</Text>
                                  </TouchableOpacity>
                                )}
                                <TouchableOpacity 
                                  className={`px-4 py-2 rounded-xl ${isRsvpd ? 'bg-secondary' : 'bg-primary'}`}
                                  onPress={() => handleRSVP(event.id, event.price, event.title)}
                                >
                                  <Text className="text-[#1b1b1f] font-bold text-[12px]">
                                    {isRsvpd ? 'Going' : (event.price && event.price > 0 ? `RSVP - ₹${event.price}` : 'RSVP')}
                                  </Text>
                                </TouchableOpacity>
                              </View>
                            </View>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>
              )}
            </View>

            {/* Club Directory Section */}
            {activeTab === 'all' && (
              <View>
                <View className="flex-row justify-between items-end mb-4">
                <Text className="text-[22px] font-bold text-on-surface">Club Directory</Text>
              </View>

              {clubs.length === 0 ? (
                 <Text className="text-[14px] text-outline">No approved clubs yet.</Text>
              ) : (
                <View className="space-y-4 gap-4">
                  {clubs.map((club) => {
                      const isJoined = joinedClubIds.has(club.id);
                      return (
                        <View key={club.id} className="flex-row items-center gap-4 p-4 bg-surface-container-lowest rounded-2xl shadow-sm border border-surface-variant">
                          <View className="w-14 h-14 rounded-2xl bg-[#4648d4] items-center justify-center overflow-hidden">
                            {club.logo_url ? (
                              <Image source={{ uri: club.logo_url }} className="w-full h-full" />
                            ) : (
                              <MaterialIcons name="groups" size={32} color="#ffffff" />
                            )}
                          </View>
                          <View className="flex-1">
                            <Text className="font-bold text-[16px] text-on-surface">{club.name}</Text>
                            <Text className="text-[12px] text-on-surface-variant" numberOfLines={1}>{club.description}</Text>
                          </View>
                          <TouchableOpacity 
                            className={`px-4 py-2 rounded-xl ${isJoined ? 'bg-surface-variant' : 'bg-primary'}`}
                            onPress={() => handleToggleJoinClub(club.id, club.name)}
                          >
                            <Text className={`font-bold text-[12px] ${isJoined ? 'text-on-surface-variant' : 'text-on-primary'}`}>
                              {isJoined ? 'Joined' : 'Join'}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      );
                    })}
                </View>
              )}
            </View>
            )}
            
            {/* Empty space for FAB */}
          </View>
        </ScrollView>
      )}

      {/* FAB Menu */}
      {isFabMenuOpen && (
        <View className="absolute bottom-48 right-6 items-end space-y-3 z-50">
          <TouchableOpacity 
            className="flex-row items-center gap-3 bg-surface-container-highest px-4 py-3 rounded-full shadow-lg border border-surface-variant mb-2"
            onPress={() => {
              setIsFabMenuOpen(false);
              router.push('/campus/create-event');
            }}
          >
            <Text className="font-bold text-on-surface">Create Event</Text>
            <View className="w-8 h-8 rounded-full bg-[#4648d4] items-center justify-center">
              <MaterialIcons name="event" size={16} color="#fff" />
            </View>
          </TouchableOpacity>
          <TouchableOpacity 
            className="flex-row items-center gap-3 bg-surface-container-highest px-4 py-3 rounded-full shadow-lg border border-surface-variant"
            onPress={() => {
              setIsFabMenuOpen(false);
              router.push('/campus/create-club');
            }}
          >
            <Text className="font-bold text-on-surface">Create Club</Text>
            <View className="w-8 h-8 rounded-full bg-[#4648d4] items-center justify-center">
              <MaterialIcons name="groups" size={16} color="#fff" />
            </View>
          </TouchableOpacity>
        </View>
      )}

      {/* Primary FAB */}
      <TouchableOpacity 
        className="absolute bottom-28 right-6 w-14 h-14 rounded-2xl bg-[#4648d4] items-center justify-center shadow-xl z-50"
        onPress={handleFabPress}
      >
        <MaterialIcons name={isFabMenuOpen ? "close" : "add"} size={28} color="#ffffff" />
      </TouchableOpacity>

      {/* Overlay when FAB menu is open */}
      {isFabMenuOpen && (
        <TouchableOpacity 
          className="absolute inset-0 bg-black/20 z-40" 
          activeOpacity={1} 
          onPress={() => setIsFabMenuOpen(false)} 
        />
      )}
    </View>
  );
}
