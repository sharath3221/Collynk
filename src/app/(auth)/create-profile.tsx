import React, { useState } from 'react';
import { View, Text, TextInput, ScrollView, Pressable, ActivityIndicator, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { z } from 'zod';
import { ProfileSchema, ProfileFormData } from '../../core/validation/profile';
import { ProfileService } from '../../services/profile.service';
import { useAuthStore } from '../../store/useAuthStore';
import { useProfileStore } from '../../store/useProfileStore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../constants/design-tokens';

const COMMUNICATION_LEVELS = ['Beginner', 'Intermediate', 'Advanced'] as const;

export default function CreateProfileScreen() {
  const router = useRouter();
  const { session } = useAuthStore();
  const { setProfile } = useProfileStore();
  const insets = useSafeAreaInsets();

  const [formData, setFormData] = useState<Partial<ProfileFormData>>({
    name: '',
    college_name: '',
    usn: '',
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
    if (!session?.user?.id || !session?.user?.email) return;

    try {
      const interestsArray = interestsInput
        .split(',')
        .map(i => i.trim())
        .filter(i => i.length > 0);
      
      const skillsArray = skillsInput
        .split(',')
        .map(s => s.trim())
        .filter(s => s.length > 0);
        
      const dataToValidate = {
        ...formData,
        interests: interestsArray,
        skills: skillsArray,
      };

      // Validate with Zod
      const validData = ProfileSchema.parse(dataToValidate);

      setLoading(true);
      const newProfile = await ProfileService.createProfile(session.user.id, session.user.email, validData);
      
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
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingVertical: 24, paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
        
        <View className="mb-6">
          <Text className="text-[28px] font-bold text-primary mb-1">Create Profile</Text>
          <Text className="text-[15px] text-on-surface-variant">Let's get to know you before you connect with others on campus.</Text>
        </View>

        <View className="gap-5">
          
          {/* Full Name */}
          <View>
            <Text className="text-[14px] font-semibold text-on-surface mb-1.5 px-1">Full Name</Text>
            <TextInput 
              className={`w-full h-14 px-4 rounded-2xl bg-surface-container-low border ${errors.name ? 'border-error' : 'border-outline-variant/20'} text-[16px] text-on-surface`}
              placeholder="e.g. Alex Rivera"
              placeholderTextColor={Colors.outline}
              value={formData.name}
              onChangeText={(text) => setFormData({ ...formData, name: text })}
            />
            {errors.name && <Text className="text-[12px] text-error mt-1 px-1">{errors.name}</Text>}
          </View>

          {/* College Name */}
          <View>
            <Text className="text-[14px] font-semibold text-on-surface mb-1.5 px-1">College / University Name</Text>
            <TextInput 
              className={`w-full h-14 px-4 rounded-2xl bg-surface-container-low border ${errors.college_name ? 'border-error' : 'border-outline-variant/20'} text-[16px] text-on-surface`}
              placeholder="e.g. RV College of Engineering"
              placeholderTextColor={Colors.outline}
              value={formData.college_name}
              onChangeText={(text) => setFormData({ ...formData, college_name: text })}
            />
            {errors.college_name && <Text className="text-[12px] text-error mt-1 px-1">{errors.college_name}</Text>}
          </View>

          {/* USN / Student ID */}
          <View>
            <Text className="text-[14px] font-semibold text-on-surface mb-1.5 px-1">USN / Student ID</Text>
            <TextInput 
              className={`w-full h-14 px-4 rounded-2xl bg-surface-container-low border ${errors.usn ? 'border-error' : 'border-outline-variant/20'} text-[16px] text-on-surface`}
              placeholder="e.g. 1RV21CS001"
              placeholderTextColor={Colors.outline}
              autoCapitalize="characters"
              value={formData.usn}
              onChangeText={(text) => setFormData({ ...formData, usn: text.toUpperCase() })}
            />
            {errors.usn && <Text className="text-[12px] text-error mt-1 px-1">{errors.usn}</Text>}
          </View>

          {/* Department */}
          <View>
            <Text className="text-[14px] font-semibold text-on-surface mb-1.5 px-1">Major / Department</Text>
            <TextInput 
              className={`w-full h-14 px-4 rounded-2xl bg-surface-container-low border ${errors.department ? 'border-error' : 'border-outline-variant/20'} text-[16px] text-on-surface`}
              placeholder="e.g. Computer Science"
              placeholderTextColor={Colors.outline}
              value={formData.department}
              onChangeText={(text) => setFormData({ ...formData, department: text })}
            />
            {errors.department && <Text className="text-[12px] text-error mt-1 px-1">{errors.department}</Text>}
          </View>

          {/* Year */}
          <View>
            <Text className="text-[14px] font-semibold text-on-surface mb-1.5 px-1">Year of Study</Text>
            <TextInput 
              className={`w-full h-14 px-4 rounded-2xl bg-surface-container-low border ${errors.year ? 'border-error' : 'border-outline-variant/20'} text-[16px] text-on-surface`}
              placeholder="1, 2, 3, 4..."
              placeholderTextColor={Colors.outline}
              keyboardType="number-pad"
              value={formData.year?.toString() || ''}
              onChangeText={(text) => setFormData({ ...formData, year: parseInt(text) || 1 })}
            />
            {errors.year && <Text className="text-[12px] text-error mt-1 px-1">{errors.year}</Text>}
          </View>

          {/* Communication Level */}
          <View>
            <Text className="text-[14px] font-semibold text-on-surface mb-1.5 px-1">Communication Level</Text>
            <View className="flex-row gap-2">
              {COMMUNICATION_LEVELS.map((level) => (
                <Pressable 
                  key={level}
                  onPress={() => setFormData({ ...formData, communication_level: level })}
                  className={`flex-1 items-center justify-center py-3.5 rounded-2xl border ${
                    formData.communication_level === level 
                      ? 'bg-primary border-primary' 
                      : 'bg-surface-container-low border-outline-variant/20'
                  }`}
                >
                  <Text className={`text-[13px] font-bold ${
                    formData.communication_level === level ? 'text-white' : 'text-on-surface'
                  }`}>
                    {level}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Interests */}
          <View>
            <Text className="text-[14px] font-semibold text-on-surface mb-1.5 px-1">Interests (Comma separated, 1-5)</Text>
            <TextInput 
              className={`w-full h-14 px-4 rounded-2xl bg-surface-container-low border ${errors.interests ? 'border-error' : 'border-outline-variant/20'} text-[16px] text-on-surface`}
              placeholder="AI, Web3, Music, Photography..."
              placeholderTextColor={Colors.outline}
              value={interestsInput}
              onChangeText={setInterestsInput}
            />
            {errors.interests && <Text className="text-[12px] text-error mt-1 px-1">{errors.interests}</Text>}
          </View>

          {/* Skills */}
          <View>
            <Text className="text-[14px] font-semibold text-on-surface mb-1.5 px-1">Skills (Optional, comma separated)</Text>
            <TextInput
              className="w-full h-14 px-4 rounded-2xl bg-surface-container-low border border-outline-variant/20 text-[16px] text-on-surface"
              placeholder="e.g. React Native, Python, Figma"
              placeholderTextColor={Colors.outline}
              value={skillsInput}
              onChangeText={setSkillsInput}
            />
          </View>

          {/* Submit Button */}
          <Pressable 
            className="w-full h-14 bg-primary items-center justify-center rounded-2xl active:opacity-80 mt-4 shadow-md"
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
