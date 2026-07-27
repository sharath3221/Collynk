import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, TextInput, Animated } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMatchStore } from '../../store/useMatchStore';
import { useAuthStore } from '../../store/useAuthStore';
import { supabase } from '../../lib/supabase';

export default function FeedbackScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { matchId, partnerId, resetMatch, gamificationResult } = useMatchStore();
  const { session } = useAuthStore();
  const [rating, setRating] = useState<'UP' | 'DOWN' | null>(null);
  const [feedbackText, setFeedbackText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  // Trigger XP Animation when result arrives
  useEffect(() => {
    if (gamificationResult && gamificationResult.xpAwarded > 0 && !gamificationResult.wasDuplicate) {
      Animated.sequence([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.delay(2500),
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [gamificationResult, fadeAnim]);

  const handleSubmit = async () => {
    if (!session?.user?.id || !matchId || !partnerId || !rating) {
      resetMatch();
      router.replace('/(tabs)/home');
      return;
    }

    setIsSubmitting(true);
    
    try {
      // 1. Insert feedback record
      await supabase.from('feedback').insert({
        call_id: matchId,
        reporter_id: session.user.id,
        target_id: partnerId,
        rating: rating === 'UP' ? 5 : 1,
        comments: feedbackText
      });

      // 2. The database trigger (on_feedback_inserted) securely handles
      // incrementing the target user's total_likes or total_dislikes
      // automatically, bypassing Row Level Security restrictions!
    } catch (error) {
      console.error("Error submitting feedback:", error);
    } finally {
      setIsSubmitting(false);
      resetMatch();
      router.replace('/(tabs)/home');
    }
  };

  return (
    <View className="flex-1 bg-surface" style={{ paddingTop: insets.top }}>
      
      {/* Gamification XP Popup */}
      <Animated.View 
        style={{ opacity: fadeAnim }}
        className="absolute top-16 left-0 right-0 z-50 items-center justify-center pointer-events-none"
      >
        <View className="bg-primary px-6 py-3 rounded-full shadow-lg flex-row items-center gap-2">
          <Text className="text-white font-bold text-[18px]">🎉 +{gamificationResult?.xpAwarded} XP Earned!</Text>
        </View>
        {gamificationResult?.newBadges?.length > 0 && (
          <View className="bg-secondary px-6 py-3 rounded-full shadow-lg flex-row items-center gap-2 mt-2">
            <Text className="text-white font-bold text-[16px]">🏅 Badge Unlocked: {gamificationResult.newBadges[0].name}</Text>
          </View>
        )}
      </Animated.View>

      <View className="flex-1 px-6 pt-12 items-center">
        
        <Text className="text-[28px] font-bold text-on-surface mb-2">How was your chat?</Text>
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
            disabled={!rating || isSubmitting}
            onPress={handleSubmit}
          >
            <Text className="text-white font-bold text-[16px]">
              {isSubmitting ? 'Submitting...' : 'Done'}
            </Text>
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
