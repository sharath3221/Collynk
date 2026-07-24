import React, { useState } from 'react';
import { View, Text, TouchableOpacity, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMatchStore } from '../../store/useMatchStore';

export default function FeedbackScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { matchId, resetMatch } = useMatchStore();
  const [rating, setRating] = useState<'UP' | 'DOWN' | null>(null);
  const [feedbackText, setFeedbackText] = useState('');

  const handleSubmit = async () => {
    // In a full implementation, you would save this to the `feedback` table
    // using a FeedbackService.
    /*
    await supabase.from('feedback').insert({
      match_id: matchId,
      reporter_id: session.user.id,
      rating: rating === 'UP' ? 5 : 1,
      comments: feedbackText
    });
    */

    // Clean up state and return home
    resetMatch();
    router.replace('/(tabs)/home');
  };

  return (
    <View className="flex-1 bg-surface" style={{ paddingTop: insets.top }}>
      <View className="flex-1 px-6 pt-12 items-center">
        
        <Text className="text-[28px] font-bold text-primary mb-2">How was your chat?</Text>
        <Text className="text-[16px] text-outline text-center mb-10 px-4">
          Your feedback helps us match you with better partners and keeps the campus safe.
        </Text>

        <View className="flex-row gap-6 mb-12">
          <TouchableOpacity 
            className={`w-24 h-24 rounded-[32px] items-center justify-center border-4 ${rating === 'DOWN' ? 'bg-error/10 border-error' : 'bg-surface-variant border-transparent'}`}
            onPress={() => setRating('DOWN')}
          >
            <MaterialIcons name="thumb-down" size={40} color={rating === 'DOWN' ? '#ba1a1a' : '#767586'} />
          </TouchableOpacity>

          <TouchableOpacity 
            className={`w-24 h-24 rounded-[32px] items-center justify-center border-4 ${rating === 'UP' ? 'bg-primary/10 border-primary' : 'bg-surface-variant border-transparent'}`}
            onPress={() => setRating('UP')}
          >
            <MaterialIcons name="thumb-up" size={40} color={rating === 'UP' ? '#4648d4' : '#767586'} />
          </TouchableOpacity>
        </View>

        {rating === 'DOWN' && (
          <View className="w-full mb-8">
             <Text className="text-[14px] font-semibold text-outline mb-2 px-1">What went wrong? (Optional)</Text>
             <TextInput 
              className="w-full h-24 p-4 rounded-xl bg-white border border-surface-variant text-[16px]"
              placeholder="Inappropriate behavior, bad connection, etc."
              placeholderTextColor="#767586"
              multiline
              value={feedbackText}
              onChangeText={setFeedbackText}
              textAlignVertical="top"
            />
          </View>
        )}

        <View className="flex-1 justify-end w-full pb-10">
          <TouchableOpacity 
            className="w-full h-14 bg-primary items-center justify-center rounded-xl disabled:opacity-50"
            disabled={!rating}
            onPress={handleSubmit}
          >
            <Text className="text-white font-bold text-[16px]">Done</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            className="w-full h-14 items-center justify-center mt-2"
            onPress={handleSubmit}
          >
            <Text className="text-on-surface-variant font-bold text-[16px]">Skip</Text>
          </TouchableOpacity>
        </View>

      </View>
    </View>
  );
}
