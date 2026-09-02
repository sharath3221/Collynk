import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Alert, TextInput, ScrollView, RefreshControl } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { supabase } from '../../../lib/supabase';
import { CampusService } from '../../../services/campus.service';
import { useAuthStore } from '../../../store/useAuthStore';

export default function TeamManagementScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuthStore();
  
  const [team, setTeam] = useState<any>(null);
  const [event, setEvent] = useState<any>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [inviteEmail, setInviteEmail] = useState('');
  const [isInviting, setIsInviting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const isLead = team?.lead_user_id === session?.user?.id;

  const loadData = useCallback(async () => {
    try {
      // Fetch Team
      const { data: teamData, error: teamError } = await supabase
        .from('event_teams')
        .select('*')
        .eq('id', id)
        .single();
        
      if (teamError) throw teamError;
      setTeam(teamData);

      // Fetch Event constraints
      const { data: eventData, error: eventError } = await supabase
        .from('events')
        .select('id, title, min_team_size, max_team_size')
        .eq('id', teamData.event_id)
        .single();
        
      if (eventError) throw eventError;
      setEvent(eventData);

      // Fetch Members
      const membersData = await CampusService.getTeamMembers(id as string);
      setMembers(membersData);

    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Failed to load team data.');
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleInvite = async () => {
    if (!inviteEmail.trim()) {
      Alert.alert('Required', 'Please enter an email address.');
      return;
    }

    if (members.length + 1 >= (event?.max_team_size || 999)) {
      Alert.alert('Limit Reached', 'You have reached the maximum team size.');
      return;
    }

    if (members.some(m => m.invite_email?.toLowerCase() === inviteEmail.toLowerCase() || m.profiles?.college_email?.toLowerCase() === inviteEmail.toLowerCase())) {
      Alert.alert('Duplicate', 'This user is already invited or in the team.');
      return;
    }

    setIsInviting(true);
    try {
      await CampusService.inviteTeamMember(id as string, inviteEmail.trim());
      Alert.alert('Success', 'Invitation sent!');
      setInviteEmail('');
      loadData();
    } catch (error: any) {
      console.error(error);
      Alert.alert('Error', error.message || 'Failed to send invite.');
    } finally {
      setIsInviting(false);
    }
  };

  const handleRemove = (memberId: string, email: string) => {
    Alert.alert('Remove Member', `Are you sure you want to remove ${email}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: async () => {
        try {
          await CampusService.removeTeamMember(memberId);
          loadData();
        } catch (err) {
          Alert.alert('Error', 'Failed to remove member.');
        }
      }}
    ]);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'accepted': return 'text-green-500';
      case 'rejected': return 'text-red-500';
      default: return 'text-orange-400';
    }
  };

  const acceptedCount = members.filter(m => m.status === 'accepted').length + 1; // +1 for Lead

  if (isLoading) {
    return (
      <View className="flex-1 bg-surface items-center justify-center">
        <ActivityIndicator size="large" color="#4648d4" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-surface" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center px-5 py-4 border-b border-surface-variant">
        <TouchableOpacity onPress={() => router.back()} className="p-2 -ml-2 rounded-full">
          <MaterialIcons name="arrow-back" size={24} color="#ffffff" />
        </TouchableOpacity>
        <Text className="text-[18px] font-bold text-on-surface ml-2">Team Details</Text>
      </View>

      <ScrollView 
        className="flex-1 px-5 pt-6"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#4648d4" />}
      >
        <View className="bg-surface-variant p-6 rounded-2xl mb-6">
          <Text className="text-[24px] font-bold text-primary mb-1">{team?.name}</Text>
          <Text className="text-[14px] text-on-surface-variant mb-4">Event: {event?.title}</Text>
          
          <View className="flex-row justify-between items-center bg-surface-container-lowest p-4 rounded-xl">
            <View>
              <Text className="text-[12px] text-on-surface-variant uppercase font-bold">Team Size</Text>
              <Text className="text-[18px] font-bold text-on-surface">
                {acceptedCount} <Text className="text-[14px] text-outline font-normal">/ {event?.max_team_size}</Text>
              </Text>
            </View>
            <View className="items-end">
              <Text className="text-[12px] text-on-surface-variant uppercase font-bold">Status</Text>
              <Text className={`text-[16px] font-bold ${acceptedCount >= event?.min_team_size ? 'text-green-500' : 'text-orange-400'}`}>
                {acceptedCount >= event?.min_team_size ? 'Qualified' : 'Incomplete'}
              </Text>
            </View>
          </View>
          {acceptedCount < event?.min_team_size && (
            <Text className="text-[12px] text-orange-400 mt-2">
              You need at least {event?.min_team_size} members (including you) to participate.
            </Text>
          )}
        </View>

        {isLead && acceptedCount < event?.max_team_size && (
          <View className="mb-8">
            <Text className="text-[16px] font-bold text-on-surface mb-3">Invite Members</Text>
            <View className="flex-row gap-2">
              <TextInput
                className="flex-1 bg-surface-variant rounded-xl px-4 py-3 text-on-surface"
                placeholder="Enter college email"
                placeholderTextColor="#767586"
                value={inviteEmail}
                onChangeText={setInviteEmail}
                autoCapitalize="none"
                keyboardType="email-address"
              />
              <TouchableOpacity 
                className="bg-primary px-4 rounded-xl items-center justify-center"
                onPress={handleInvite}
                disabled={isInviting}
              >
                {isInviting ? <ActivityIndicator size="small" color="#1b1b1f" /> : <Text className="text-[#1b1b1f] font-bold">Send</Text>}
              </TouchableOpacity>
            </View>
          </View>
        )}

        <Text className="text-[18px] font-bold text-on-surface mb-4">Team Roster</Text>
        
        <View className="bg-surface-variant rounded-2xl overflow-hidden mb-8">
          {/* Team Lead Item */}
          <View className="p-4 border-b border-surface-container-lowest flex-row items-center gap-3">
            <View className="w-10 h-10 rounded-full bg-primary/20 items-center justify-center">
              <MaterialIcons name="star" size={20} color="#4648d4" />
            </View>
            <View className="flex-1">
              <Text className="text-[16px] font-bold text-on-surface">You (Team Lead)</Text>
              <Text className="text-[12px] text-on-surface-variant">Registered & Paid</Text>
            </View>
          </View>

          {members.length === 0 ? (
            <View className="p-6 items-center justify-center">
              <Text className="text-on-surface-variant text-[14px]">No members invited yet.</Text>
            </View>
          ) : (
            members.map((member) => (
              <View key={member.id} className="p-4 border-b border-surface-container-lowest flex-row items-center gap-3">
                <View className="w-10 h-10 rounded-full bg-surface-container-highest items-center justify-center">
                  <MaterialIcons name="person" size={20} color="#767586" />
                </View>
                <View className="flex-1">
                  <Text className="text-[16px] font-bold text-on-surface">
                    {member.profiles?.name || member.invite_email}
                  </Text>
                  <Text className={`text-[12px] font-medium capitalize ${getStatusColor(member.status)}`}>
                    {member.status}
                  </Text>
                </View>
                {isLead && member.status !== 'accepted' && (
                  <TouchableOpacity onPress={() => handleRemove(member.id, member.invite_email)}>
                    <MaterialIcons name="cancel" size={20} color="#767586" />
                  </TouchableOpacity>
                )}
              </View>
            ))
          )}
        </View>

      </ScrollView>
    </View>
  );
}
