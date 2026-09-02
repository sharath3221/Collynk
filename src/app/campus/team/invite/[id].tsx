import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Alert, ScrollView } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { supabase } from '../../../../lib/supabase';
import { CampusService } from '../../../../services/campus.service';
import { useAuthStore } from '../../../../store/useAuthStore';

export default function AcceptInviteScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuthStore();
  
  const [team, setTeam] = useState<any>(null);
  const [event, setEvent] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);

  const loadData = useCallback(async () => {
    if (!session?.user.id) return;
    try {
      // Fetch Team
      const { data: teamData, error: teamError } = await supabase
        .from('event_teams')
        .select('*')
        .eq('id', id)
        .single();
        
      if (teamError) throw teamError;
      setTeam(teamData);

      // Fetch Event
      const { data: eventData, error: eventError } = await supabase
        .from('events')
        .select('title, description, image_url, event_date')
        .eq('id', teamData.event_id)
        .single();
        
      if (eventError) throw eventError;
      setEvent(eventData);

    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Failed to load invitation details.');
    } finally {
      setIsLoading(false);
    }
  }, [id, session?.user.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleResponse = async (accept: boolean) => {
    setIsProcessing(true);
    try {
      if (accept) {
        await CampusService.acceptTeamInvitation(id as string, session!.user.id);
        Alert.alert('Success', 'You have joined the team!', [
          { text: 'OK', onPress: () => router.replace(`/campus/team/${id}` as any) }
        ]);
      } else {
        const { data: profile } = await supabase.from('profiles').select('college_email').eq('id', session!.user.id).single();
        await CampusService.rejectTeamInvitation(id as string, session!.user.id, profile?.college_email || '');
        Alert.alert('Rejected', 'You have declined the invitation.', [
          { text: 'OK', onPress: () => router.replace('/campus') }
        ]);
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to process invitation.');
    } finally {
      setIsProcessing(false);
    }
  };

  if (isLoading) {
    return (
      <View className="flex-1 bg-surface items-center justify-center">
        <ActivityIndicator size="large" color="#4648d4" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-surface" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center justify-between px-5 py-4 border-b border-surface-variant">
        <TouchableOpacity onPress={() => router.back()} className="p-2 -ml-2 rounded-full">
          <MaterialIcons name="close" size={24} color="#1b1b1f" />
        </TouchableOpacity>
        <Text className="text-[18px] font-bold text-on-surface">Team Invitation</Text>
        <View className="w-10" />
      </View>

      <ScrollView className="flex-1 px-5 pt-8">
        <View className="items-center mb-8">
          <View className="w-20 h-20 rounded-full bg-primary/20 items-center justify-center mb-4">
            <MaterialIcons name="group-add" size={40} color="#4648d4" />
          </View>
          <Text className="text-[24px] font-bold text-on-surface text-center mb-2">
            You've been invited!
          </Text>
          <Text className="text-[16px] text-on-surface-variant text-center">
            You are invited to join the team <Text className="font-bold text-primary">{team?.name}</Text>
          </Text>
        </View>

        <View className="bg-surface-variant rounded-2xl p-6 mb-8">
          <Text className="text-[14px] text-on-surface-variant font-bold uppercase mb-2">For Event</Text>
          <Text className="text-[20px] font-bold text-on-surface mb-2">{event?.title}</Text>
          {event?.description && (
            <Text className="text-[14px] text-on-surface-variant mb-4" numberOfLines={3}>
              {event?.description}
            </Text>
          )}
          <View className="flex-row items-center gap-1">
            <MaterialIcons name="event" size={16} color="#767586" />
            <Text className="text-on-surface-variant text-[14px]">
              {new Date(event?.event_date).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
            </Text>
          </View>
        </View>

        <View className="gap-4">
          <TouchableOpacity 
            className="w-full bg-primary py-4 rounded-xl items-center flex-row justify-center gap-2"
            onPress={() => handleResponse(true)}
            disabled={isProcessing}
          >
            {isProcessing ? (
              <ActivityIndicator color="#1b1b1f" />
            ) : (
              <Text className="text-[#1b1b1f] font-bold text-[16px]">Accept Invitation</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity 
            className="w-full bg-surface-variant py-4 rounded-xl items-center flex-row justify-center gap-2 border border-outline-variant/30"
            onPress={() => handleResponse(false)}
            disabled={isProcessing}
          >
            <Text className="text-on-surface font-bold text-[16px]">Decline</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </View>
  );
}
