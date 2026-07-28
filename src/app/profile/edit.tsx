import React, { useState } from 'react';
import { View, Text, TextInput, ScrollView, Pressable, ActivityIndicator, Alert, Image, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';

import { useProfileStore } from '../../store/useProfileStore';
import { useAuthStore } from '../../store/useAuthStore';
import { ProfileService } from '../../services/profile.service';

const COMMUNICATION_LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

export default function EditProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuthStore();
  const { profile, setProfile } = useProfileStore();

  const [formData, setFormData] = useState({
    name: profile?.name || '',
    department: profile?.department || '',
    year: profile?.year?.toString() || '1',
    communication_level: profile?.communication_level || 'Intermediate',
  });

  const [interestsInput, setInterestsInput] = useState(profile?.interests?.join(', ') || '');
  const [skillsInput, setSkillsInput] = useState(profile?.skills?.join(', ') || '');
  const [avatarUri, setAvatarUri] = useState<string | null>(profile?.avatar_url || null);
  
  const [loading, setLoading] = useState(false);

  const handlePickAvatar = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (!result.canceled && result.assets && result.assets[0]) {
      setAvatarUri(result.assets[0].uri);
    }
  };

  const handleSave = async () => {
    if (!session?.user?.id || !profile) return;
    
    if (!formData.name.trim() || !formData.department.trim()) {
      Alert.alert('Validation Error', 'Name and Department are required.');
      return;
    }

    setLoading(true);
    try {
      // 1. Upload Avatar if changed and it's a local file (not a supabase url)
      let newAvatarUrl = profile.avatar_url;
      if (avatarUri && avatarUri !== profile.avatar_url) {
        newAvatarUrl = await ProfileService.uploadAvatar(avatarUri, session.user.id);
      }

      // 2. Update Profile data
      const interestsArray = interestsInput
        .split(',')
        .map(i => i.trim())
        .filter(i => i.length > 0);

      const skillsArray = skillsInput
        .split(',')
        .map(s => s.trim())
        .filter(s => s.length > 0);

      const updates = {
        name: formData.name,
        department: formData.department,
        year: parseInt(formData.year) || 1,
        communication_level: formData.communication_level as 'Beginner' | 'Intermediate' | 'Advanced',
        interests: interestsArray,
        skills: skillsArray,
      };

      const updatedProfile = await ProfileService.updateProfile(session.user.id, updates);
      
      // Update local store (make sure to preserve the avatar_url we just got or already had)
      setProfile({ ...updatedProfile, avatar_url: newAvatarUrl });
      
      Alert.alert('Success', 'Profile updated successfully!', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Failed to update profile.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View className="flex-1 bg-surface" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="flex-row items-center justify-between px-5 h-14 border-b border-surface-variant">
        <TouchableOpacity onPress={() => router.back()} className="w-10 h-10 items-center justify-center">
          <MaterialIcons name="close" size={24} color="#ffffff" />
        </TouchableOpacity>
        <Text className="text-[18px] font-bold text-on-surface">Edit Profile</Text>
        <TouchableOpacity onPress={handleSave} disabled={loading} className="w-10 h-10 items-center justify-center">
          {loading ? (
             <ActivityIndicator size="small" color="#4648d4" />
          ) : (
             <MaterialIcons name="check" size={24} color="#4648d4" />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingVertical: 24 }}>
        
        {/* Avatar Editor */}
        <View className="items-center mb-8">
          <TouchableOpacity onPress={handlePickAvatar} className="relative">
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} className="w-28 h-28 rounded-full border-4 border-surface-variant bg-surface-variant" />
            ) : (
              <View className="w-28 h-28 rounded-full border-4 border-surface-variant bg-surface-variant items-center justify-center">
                <MaterialIcons name="person" size={48} color="#767586" />
              </View>
            )}
            <View className="absolute bottom-0 right-0 bg-primary w-8 h-8 rounded-full items-center justify-center border-2 border-white">
              <MaterialIcons name="camera-alt" size={16} color="#fff" />
            </View>
          </TouchableOpacity>
        </View>

        <View className="space-y-6">
          <View>
            <Text className="text-[14px] font-semibold text-outline mb-2 px-1">Full Name</Text>
            <TextInput 
              className="w-full h-14 pl-4 pr-4 rounded-xl bg-surface-container border border-surface-variant text-[16px] text-on-surface"
              value={formData.name}
              onChangeText={(text) => setFormData({ ...formData, name: text })}
              placeholderTextColor="#767586"
            />
          </View>

          <View>
            <Text className="text-[14px] font-semibold text-outline mb-2 px-1">Major / Department</Text>
            <TextInput 
              className="w-full h-14 pl-4 pr-4 rounded-xl bg-surface-container border border-surface-variant text-[16px] text-on-surface"
              value={formData.department}
              onChangeText={(text) => setFormData({ ...formData, department: text })}
              placeholderTextColor="#767586"
            />
          </View>

          <View>
            <Text className="text-[14px] font-semibold text-outline mb-2 px-1">Year of Study</Text>
            <TextInput 
              className="w-full h-14 pl-4 pr-4 rounded-xl bg-surface-container border border-surface-variant text-[16px] text-on-surface"
              keyboardType="number-pad"
              value={formData.year}
              onChangeText={(text) => setFormData({ ...formData, year: text })}
              placeholderTextColor="#767586"
            />
          </View>

          <View>
            <Text className="text-[14px] font-semibold text-outline mb-2 px-1">Communication Level</Text>
            <View className="flex-row flex-wrap gap-2">
              {COMMUNICATION_LEVELS.map((level) => (
                <Pressable 
                  key={level}
                  onPress={() => setFormData({ ...formData, communication_level: level })}
                  className={`px-4 py-2 rounded-full border ${formData.communication_level === level ? 'bg-primary border-primary' : 'bg-surface-container border-surface-variant'}`}
                >
                  <Text className={`text-[14px] ${formData.communication_level === level ? 'text-on-primary font-bold' : 'text-on-surface'}`}>{level}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View>
            <Text className="text-[14px] font-semibold text-outline mb-2 px-1">Interests (Comma separated)</Text>
            <TextInput 
              className="w-full min-h-[100px] p-4 rounded-xl bg-surface-container border border-surface-variant text-[16px] text-on-surface"
              multiline
              textAlignVertical="top"
              value={interestsInput}
              onChangeText={setInterestsInput}
              placeholderTextColor="#767586"
            />
          </View>

          <View>
            <Text className="text-[14px] font-semibold text-outline mb-2 px-1">Skills (Comma separated)</Text>
            <TextInput 
              className="w-full min-h-[100px] p-4 rounded-xl bg-surface-container border border-surface-variant text-[16px] text-on-surface"
              multiline
              textAlignVertical="top"
              value={skillsInput}
              onChangeText={setSkillsInput}
              placeholderTextColor="#767586"
            />
          </View>
          
        </View>
      </ScrollView>
    </View>
  );
}
