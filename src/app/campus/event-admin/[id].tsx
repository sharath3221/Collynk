import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, Image, TouchableOpacity } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CampusService } from '../../../services/campus.service';

export default function EventAdminScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [rsvps, setRsvps] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadRSVPs = async () => {
      try {
        const data = await CampusService.getEventRSVPs(id as string);
        setRsvps(data);
      } catch (error) {
        console.error('Failed to load RSVPs:', error);
      } finally {
        setIsLoading(false);
      }
    };
    
    if (id) {
      loadRSVPs();
    }
  }, [id]);

  return (
    <View className="flex-1 bg-surface" style={{ paddingTop: insets.top }}>
      {/* App Bar */}
      <View className="flex-row items-center px-5 w-full h-16 bg-surface/80 border-b border-surface-variant z-50">
        <TouchableOpacity onPress={() => router.back()} className="mr-4 w-10 h-10 items-center justify-center rounded-full bg-surface-container">
          <MaterialIcons name="arrow-back" size={24} color="#ffffff" />
        </TouchableOpacity>
        <Text className="text-[20px] font-bold text-on-surface">Registered Students</Text>
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#4648d4" />
        </View>
      ) : (
        <ScrollView className="flex-1 px-5 pt-4">
          <Text className="text-on-surface-variant mb-4 font-bold">Total Registered: {rsvps.length}</Text>
          
          {rsvps.length === 0 ? (
            <View className="p-6 bg-surface-variant rounded-2xl items-center border border-outline-variant/30">
              <MaterialIcons name="people-outline" size={48} color="#767586" />
              <Text className="text-[16px] text-on-surface-variant mt-2 font-bold">No students registered yet.</Text>
            </View>
          ) : (
            <View className="space-y-3 pb-10">
              {rsvps.map((rsvp) => (
                <View key={rsvp.id} className="flex-row items-center gap-4 p-4 bg-surface-container-low rounded-2xl border border-surface-variant">
                  {rsvp.profiles?.avatar_url ? (
                    <Image source={{ uri: rsvp.profiles.avatar_url }} className="w-12 h-12 rounded-full" />
                  ) : (
                    <View className="w-12 h-12 rounded-full bg-surface-variant items-center justify-center">
                      <Text className="text-lg font-bold text-on-surface-variant">
                        {rsvp.profiles?.name?.charAt(0)?.toUpperCase() || '?'}
                      </Text>
                    </View>
                  )}
                  <View className="flex-1">
                    <Text className="font-bold text-on-surface text-[16px]">{rsvp.profiles?.name || 'Unknown'}</Text>
                    <Text className="text-on-surface-variant text-[12px]">{rsvp.profiles?.department} • Year {rsvp.profiles?.year}</Text>
                    <Text className="text-primary text-[12px] mt-0.5">{rsvp.profiles?.college_email?.split('@')[0]?.toUpperCase()}</Text>
                  </View>
                  <View className="items-end gap-2">
                    <View className="px-2 py-1 bg-secondary/10 rounded">
                      <Text className="text-[10px] font-bold text-secondary uppercase">
                        {rsvp.payment_status || 'Free'}
                      </Text>
                    </View>
                    <TouchableOpacity 
                      className="px-3 py-1.5 bg-primary rounded-lg"
                      onPress={() => {
                        if (rsvp.profiles?.id) {
                          router.push(`/user/${rsvp.profiles.id}` as any);
                        }
                      }}
                    >
                      <Text className="text-[10px] font-bold text-[#1b1b1f] uppercase tracking-wider">Profile</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}
