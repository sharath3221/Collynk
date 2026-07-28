import React, { useState } from 'react';
import { View, Text, TextInput, ScrollView, Pressable, ActivityIndicator, Alert, SafeAreaView } from 'react-native';
import { useRouter } from 'expo-router';
import { z } from 'zod';
import { ProfileSchema, ProfileFormData } from '../../core/validation/profile';
import { ProfileService } from '../../services/profile.service';
import { useAuthStore } from '../../store/useAuthStore';
import { useProfileStore } from '../../store/useProfileStore';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Removed manual COLLEGES array because we auto-extract from email

const COMMUNICATION_LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

export default function CreateProfileScreen() {
  const router = useRouter();
  const { session } = useAuthStore();
  const { setProfile } = useProfileStore();
  const insets = useSafeAreaInsets();

  const [formData, setFormData] = useState<Partial<ProfileFormData>>({
    name: '',
    department: '',
    year: 1,
    preferred_language: 'English',
    communication_level: 'Intermediate',
    interests: [],
    skills: [],
  });

  const [interestsInput, setInterestsInput] = useState('');
  const [skillsInput, setSkillsInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = async () => {
    setErrors({});
    if (!session?.user.id || !session?.user.email) return;

    try {
      // Process interests
      const interestsArray = interestsInput
        .split(',')
        .map(i => i.trim())
        .filter(i => i.length > 0);
      
      // Process skills
      const skillsArray = skillsInput
        .split(',')
        .map(s => s.trim())
        .filter(s => s.length > 0);
        
      const dataToValidate = {
        ...formData,
        interests: interestsArray,
        skills: skillsArray,
      };

      // Validate
      const validData = ProfileSchema.parse(dataToValidate);

      // Auto-extract college from email domain
      const emailParts = session.user.email.split('@');
      const collegeName = emailParts.length === 2 ? emailParts[1] : 'Unknown College';

      setLoading(true);
      const newProfile = await ProfileService.createProfile(session.user.id, session.user.email, collegeName, validData);
      
      setProfile(newProfile);
      router.replace('/(tabs)/home');

    } catch (error) {
      if (error instanceof z.ZodError) {
        const formattedErrors: Record<string, string> = {};
        error.issues.forEach((err: any) => {
          if (err.path[0]) {
            formattedErrors[err.path[0] as string] = err.message;
          }
        });
        setErrors(formattedErrors);
      } else if (error instanceof Error) {
        Alert.alert('Error', error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View className="flex-1 bg-surface" style={{ paddingTop: insets.top }}>
      <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingVertical: 40 }}>
        
        <View className="mb-8">
          <Text className="text-[28px] font-bold text-primary mb-2">Create Profile</Text>
          <Text className="text-[16px] text-outline">Let's get to know you before you connect with others.</Text>
        </View>

        <View className="space-y-6">
          
          {/* Name */}
          <View>
            <Text className="text-[14px] font-semibold text-outline mb-2 px-1">Full Name</Text>
            <TextInput 
              className={`w-full h-14 pl-4 pr-4 rounded-xl bg-white border ${errors.name ? 'border-error' : 'border-surface-variant'} text-[16px]`}
              placeholder="Alex Rivera"
              placeholderTextColor="#767586"
              value={formData.name}
              onChangeText={(text) => setFormData({ ...formData, name: text })}
            />
            {errors.name && <Text className="text-[12px] text-error mt-1 px-1">{errors.name}</Text>}
          </View>

          {/* Department */}
          <View>
            <Text className="text-[14px] font-semibold text-outline mb-2 px-1">Major / Department</Text>
            <TextInput 
              className={`w-full h-14 pl-4 pr-4 rounded-xl bg-white border ${errors.department ? 'border-error' : 'border-surface-variant'} text-[16px]`}
              placeholder="Computer Science"
              placeholderTextColor="#767586"
              value={formData.department}
              onChangeText={(text) => setFormData({ ...formData, department: text })}
            />
            {errors.department && <Text className="text-[12px] text-error mt-1 px-1">{errors.department}</Text>}
          </View>

          {/* Year */}
          <View>
            <Text className="text-[14px] font-semibold text-outline mb-2 px-1">Year of Study</Text>
            <TextInput 
              className={`w-full h-14 pl-4 pr-4 rounded-xl bg-white border ${errors.year ? 'border-error' : 'border-surface-variant'} text-[16px]`}
              placeholder="1, 2, 3, 4..."
              placeholderTextColor="#767586"
              keyboardType="number-pad"
              value={formData.year?.toString() || ''}
              onChangeText={(text) => setFormData({ ...formData, year: parseInt(text) || 1 })}
            />
            {errors.year && <Text className="text-[12px] text-error mt-1 px-1">{errors.year}</Text>}
          </View>

          {/* Communication Level */}
          <View>
            <Text className="text-[14px] font-semibold text-outline mb-2 px-1">Communication Level</Text>
            <View className="flex-row gap-2">
              {COMMUNICATION_LEVELS.map((level) => (
                <Pressable 
                  key={level}
                  onPress={() => setFormData({ ...formData, communication_level: level as any })}
                  className={`flex-1 items-center justify-center py-3 rounded-xl border ${formData.communication_level === level ? 'bg-secondary border-secondary' : 'bg-white border-surface-variant'}`}
                >
                  <Text className={`text-[12px] ${formData.communication_level === level ? 'text-white font-bold' : 'text-on-surface'}`}>{level}</Text>
                </Pressable>
              ))}
            </View>
            {errors.communication_level && <Text className="text-[12px] text-error mt-1 px-1">{errors.communication_level}</Text>}
          </View>

          {/* Interests */}
          <View>
            <Text className="text-[14px] font-semibold text-outline mb-2 px-1">Interests (Comma separated)</Text>
            <TextInput 
              className={`w-full h-14 pl-4 pr-4 rounded-xl bg-white border ${errors.interests ? 'border-error' : 'border-surface-variant'} text-[16px]`}
              placeholder="AI, Web3, Music, Hiking..."
              placeholderTextColor="#767586"
              value={interestsInput}
              onChangeText={setInterestsInput}
            />
            {errors.interests && <Text className="text-[12px] text-error mt-1 px-1">{errors.interests}</Text>}
          </View>

          {/* Skills */}
          <View>
            <Text className="text-[14px] font-semibold text-outline mb-2 px-1">Skills (Comma separated)</Text>
            <TextInput
              className={`w-full h-14 pl-4 pr-4 rounded-xl bg-white border border-surface-variant text-[16px]`}
              placeholder="e.g. React Native, Node.js, Figma"
              value={skillsInput}
              onChangeText={setSkillsInput}
            />
          </View>

          {/* Submit Button */}
          <Pressable 
            className="w-full h-14 bg-primary items-center justify-center rounded-xl disabled:opacity-50 mt-6"
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text className="text-white font-bold text-[16px]">Complete Profile</Text>
            )}
          </Pressable>

        </View>
      </ScrollView>
    </View>
  );
}
