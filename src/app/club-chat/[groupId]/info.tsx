import React, { useEffect, useState } from 'react';
import { View, Text, Image, TouchableOpacity, ActivityIndicator, Alert, ScrollView } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../../../lib/supabase';
import { useAuthStore } from '../../../store/useAuthStore';
import { CampusService } from '../../../services/campus.service';
import { useColorScheme } from 'react-native';

export default function GroupInfoScreen() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const router = useRouter();
  const session = useAuthStore(state => state.session);
  const userId = session?.user.id;
  
  const [groupInfo, setGroupInfo] = useState<any>(null);
  const [ownerProfile, setOwnerProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isOwner, setIsOwner] = useState(false);
  
  const colorScheme = useColorScheme();
  const iconColor = colorScheme === 'dark' ? '#E6E1E5' : '#1C1B1F';

  useEffect(() => {
    if (!groupId || !userId) return;
    fetchGroupDetails();
  }, [groupId]);

  const fetchGroupDetails = async () => {
    try {
      setLoading(true);
      
      const { data: groupData, error: groupError } = await supabase
        .from('club_groups')
        .select(`
          id,
          clubs (
            id,
            owner_id,
            name,
            description,
            logo_url
          )
        `)
        .eq('id', groupId)
        .single();

      if (groupData) {
        setGroupInfo(groupData);
        setIsOwner(groupData.clubs?.owner_id === userId);
        
        // Fetch owner details
        if (groupData.clubs?.owner_id) {
          const { data: profileData } = await supabase
            .from('profiles')
            .select('id, name, avatar_url')
            .eq('id', groupData.clubs.owner_id)
            .single();
            
          if (profileData) {
            setOwnerProfile(profileData);
          }
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateLogo = async () => {
    if (!isOwner || !groupInfo?.clubs?.id) return;

    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (permissionResult.granted === false) {
        Alert.alert('Permission required', 'You need to allow access to your photos to update the logo.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
        base64: true,
      });

      if (!result.canceled && result.assets[0].base64) {
        setLoading(true);
        const newLogoUrl = await CampusService.updateClubLogo(groupInfo.clubs.id, result.assets[0].base64, userId!);
        
        setGroupInfo((prev: any) => ({
          ...prev,
          clubs: {
            ...prev.clubs,
            logo_url: newLogoUrl
          }
        }));
        Alert.alert('Success', 'Group icon updated successfully!');
      }
    } catch (error) {
      console.error('Error updating club logo:', error);
      Alert.alert('Error', 'Failed to update group icon');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" style={{ flex: 1 }}>
      {/* Top App Bar */}
      <View className="flex-row items-center px-4 w-full h-14 bg-surface/80 border-b border-surface-variant z-50">
        <TouchableOpacity onPress={() => router.back()} className="p-2 -ml-2 mr-2">
          <MaterialIcons name="arrow-back" size={24} color={iconColor} />
        </TouchableOpacity>
        <Text className="text-[18px] font-bold text-on-surface">Group Info</Text>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#4648d4" />
        </View>
      ) : (
        <ScrollView className="flex-1">
          <View className="items-center px-6 pt-8 pb-6 border-b border-surface-variant">
            <TouchableOpacity 
              className="w-28 h-28 rounded-full overflow-hidden bg-surface-variant items-center justify-center mb-4 border-2 border-surface-container-high"
              onPress={handleUpdateLogo}
              disabled={!isOwner}
            >
              {groupInfo?.clubs?.logo_url ? (
                <Image source={{ uri: groupInfo.clubs.logo_url }} className="w-full h-full" />
              ) : (
                <MaterialIcons name="groups" size={48} color="#767586" />
              )}
              {isOwner && (
                <View className="absolute bottom-0 w-full h-8 bg-black/50 items-center justify-center">
                  <Text className="text-white text-[10px] font-bold">EDIT</Text>
                </View>
              )}
            </TouchableOpacity>
            
            <Text className="text-[24px] font-bold text-on-surface text-center mb-2">
              {groupInfo?.clubs?.name}
            </Text>
            <Text className="text-[14px] text-on-surface-variant text-center">
              {groupInfo?.clubs?.description}
            </Text>
          </View>

          {/* Admin Section */}
          <View className="px-6 py-6">
            <Text className="text-[14px] font-bold text-primary mb-4">GROUP ADMIN</Text>
            
            {ownerProfile ? (
              <TouchableOpacity 
                className="flex-row items-center bg-surface-container p-4 rounded-2xl"
                onPress={() => router.push(`/user/${ownerProfile.id}`)}
              >
                <View className="w-12 h-12 rounded-full overflow-hidden bg-surface-variant items-center justify-center mr-4">
                  {ownerProfile.avatar_url ? (
                    <Image source={{ uri: ownerProfile.avatar_url }} className="w-full h-full" />
                  ) : (
                    <MaterialIcons name="person" size={24} color="#767586" />
                  )}
                </View>
                <View className="flex-1">
                  <Text className="text-[16px] font-bold text-on-surface">{ownerProfile.name}</Text>
                  <Text className="text-[12px] text-on-surface-variant">Group Creator</Text>
                </View>
                <MaterialIcons name="chevron-right" size={24} color="#767586" />
              </TouchableOpacity>
            ) : (
              <Text className="text-on-surface-variant">Admin details unavailable</Text>
            )}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
