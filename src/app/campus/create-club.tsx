import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, Alert, Image, useColorScheme } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CampusService } from '../../services/campus.service';
import { useAuthStore } from '../../store/useAuthStore';
import { supabase } from '../../lib/supabase';

export default function CreateClubScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuthStore();
  const colorScheme = useColorScheme();
  const iconColor = colorScheme === 'dark' ? '#E6E1E5' : '#1b1b1f';
  
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [logoUri, setLogoUri] = useState<string | null>(null);
  const [logoBase64, setLogoBase64] = useState<string | null>(null);

  const pickImage = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (permissionResult.granted === false) {
        Alert.alert('Permission required', 'You need to allow access to your photos to upload a club logo.');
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
        setLogoUri(result.assets[0].uri);
        setLogoBase64(result.assets[0].base64);
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick an image');
    }
  };

  const handleSubmit = async () => {
    if (!name.trim()) {
      Alert.alert('Error', 'Please provide a club name.');
      return;
    }

    if (!session?.user.id) {
      Alert.alert('Error', 'You must be logged in to create a club.');
      return;
    }

    setIsSubmitting(true);
    try {
      // Fetch college_name
      const { data: profile } = await supabase
        .from('profiles')
        .select('college_name')
        .eq('id', session.user.id)
        .single();
        
      if (!profile?.college_name) {
        throw new Error('College name not found in profile');
      }

      await CampusService.createClub(name, description, profile.college_name, session.user.id, logoBase64 || undefined);
      Alert.alert(
        'Club Submitted!',
        'Your club has been submitted for approval. An admin will review it shortly.',
        [{ text: 'OK', onPress: () => router.back() }]
      );
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Failed to create club. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View className="flex-1 bg-surface" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center justify-between px-5 py-4 border-b border-surface-variant">
        <TouchableOpacity onPress={() => router.back()} className="p-2 -ml-2 rounded-full">
          <MaterialIcons name="close" size={24} color={iconColor} />
        </TouchableOpacity>
        <Text className="text-[18px] font-bold text-on-surface">Start a Club</Text>
        <View className="w-10" />
      </View>

      <View className="px-5 py-6 space-y-6">
        <View className="items-center mb-2">
          <TouchableOpacity 
            onPress={pickImage}
            className="w-24 h-24 rounded-full bg-surface-variant items-center justify-center overflow-hidden border-2 border-outline-variant/30"
          >
            {logoUri ? (
              <Image source={{ uri: logoUri }} className="w-full h-full" />
            ) : (
              <MaterialIcons name="add-photo-alternate" size={32} color="#767586" />
            )}
          </TouchableOpacity>
          <Text className="text-[14px] text-on-surface-variant mt-2 font-medium">Upload Club Logo</Text>
        </View>

        <View>
          <Text className="text-[14px] font-bold text-on-surface mb-2">Club Name *</Text>
          <TextInput
            className="w-full bg-surface-variant rounded-xl p-4 text-[16px] text-on-surface"
            placeholder="e.g. Robotics Club"
            placeholderTextColor="#767586"
            value={name}
            onChangeText={setName}
          />
        </View>

        <View>
          <Text className="text-[14px] font-bold text-on-surface mb-2">Description</Text>
          <TextInput
            className="w-full bg-surface-variant rounded-xl p-4 text-[16px] text-on-surface"
            placeholder="What is this club about?"
            placeholderTextColor="#767586"
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            value={description}
            onChangeText={setDescription}
          />
        </View>

        <View className="bg-primary-container p-4 rounded-xl mt-4">
          <View className="flex-row items-center gap-2 mb-1">
            <MaterialIcons name="info-outline" size={20} color="#001d35" />
            <Text className="text-[14px] font-bold text-on-primary-container">Approval Required</Text>
          </View>
          <Text className="text-[14px] text-on-primary-container">
            To prevent spam on the campus feed, new clubs require admin approval before you can post events.
          </Text>
        </View>

        <TouchableOpacity 
          className={`w-full py-4 rounded-xl items-center mt-6 ${!name.trim() ? 'bg-surface-variant' : 'bg-primary'}`}
          onPress={handleSubmit}
          disabled={!name.trim() || isSubmitting}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text className={`text-[16px] font-bold ${!name.trim() ? 'text-outline' : 'text-white'}`}>
              Submit Club
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}
