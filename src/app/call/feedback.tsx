import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  withDelay,
  withSequence,
  useReducedMotion,
  runOnJS
} from 'react-native-reanimated';
import { useMatchStore } from '../../store/useMatchStore';
import { useAuthStore } from '../../store/useAuthStore';
import { supabase } from '../../lib/supabase';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Colors } from '../../constants/design-tokens';

const AnimatedText = Animated.createAnimatedComponent(Text);
const AnimatedView = Animated.createAnimatedComponent(View);

export default function FeedbackScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { matchId, partnerId, resetMatch, gamificationResult } = useMatchStore();
  const { session } = useAuthStore();
  
  const [rating, setRating] = useState<'UP' | 'DOWN' | null>(null);
  const [feedbackText, setFeedbackText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Animations
  const xpScale = useSharedValue(0);
  const badgeOpacity = useSharedValue(0);
  const badgeTranslateY = useSharedValue(20);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!shouldReduceMotion && gamificationResult) {
      xpScale.value = withDelay(300, withSpring(1, { damping: 12, stiffness: 200 }));
      if (gamificationResult.newBadges?.length > 0) {
        badgeOpacity.value = withDelay(800, withTiming(1, { duration: 400 }));
        badgeTranslateY.value = withDelay(800, withSpring(0));
      }
    } else {
      xpScale.value = 1;
      badgeOpacity.value = 1;
      badgeTranslateY.value = 0;
    }
  }, [gamificationResult, shouldReduceMotion]);

  const xpStyle = useAnimatedStyle(() => ({ transform: [{ scale: xpScale.value }] }));
  const badgeStyle = useAnimatedStyle(() => ({
    opacity: badgeOpacity.value,
    transform: [{ translateY: badgeTranslateY.value }]
  }));

  const finishAndGoHome = () => {
    resetMatch();
    router.replace('/(tabs)/home');
  };

  const handleSubmit = async () => {
    if (!session?.user?.id || !partnerId || !rating) {
      finishAndGoHome();
      return;
    }
    setIsSubmitting(true);
    try {
      await supabase.from('feedback').insert({
        reporter_id: session.user.id,
        target_id: partnerId,
        rating: rating === 'UP' ? 5 : 1,
        comments: feedbackText
      });
    } catch (error) {
      console.error("Error submitting feedback:", error);
    } finally {
      setIsSubmitting(false);
      finishAndGoHome();
    }
  };

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="flex-1 px-6 pt-10">
        
        {/* Celebration Header */}
        <View className="items-center mb-10">
          <Text className="text-[32px] mb-2">🎉</Text>
          <Text className="text-[28px] font-extrabold text-on-surface mb-2 text-center">Conversation Complete</Text>
          
          {gamificationResult ? (
            <AnimatedView style={xpStyle} className="bg-primary/10 px-5 py-2 rounded-full border border-primary/20 mt-2 flex-row items-center gap-2">
              <MaterialIcons name="stars" size={20} color={Colors.primary} />
              <Text className="text-[18px] font-bold text-primary">+{gamificationResult.xpAwarded} XP Earned!</Text>
            </AnimatedView>
          ) : (
            <Text className="text-[15px] text-outline text-center mt-1">Thanks for chatting!</Text>
          )}

          {gamificationResult?.newBadges?.length > 0 && (
            <AnimatedView style={badgeStyle} className="bg-secondary/10 px-4 py-2 rounded-xl mt-4 flex-row items-center gap-2">
              <Text className="text-[16px]">🏅</Text>
              <Text className="text-[14px] font-bold text-secondary">Unlocked: {gamificationResult.newBadges[0].name}</Text>
            </AnimatedView>
          )}
        </View>

        {/* Rating Section */}
        <Card variant="default" padding="lg" className="mb-6">
          <Text className="text-[18px] font-bold text-on-surface text-center mb-6">How was your chat?</Text>
          
          <View className="flex-row justify-center gap-6 mb-4">
            <TouchableOpacity 
              className={`w-20 h-20 rounded-[28px] items-center justify-center border-2 ${rating === 'DOWN' ? 'bg-error/10 border-error' : 'bg-surface-variant border-transparent'}`}
              onPress={() => setRating('DOWN')}
              activeOpacity={0.7}
            >
              <Text style={{ fontSize: 32 }}>👎</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              className={`w-20 h-20 rounded-[28px] items-center justify-center border-2 ${rating === 'UP' ? 'bg-success/10 border-success' : 'bg-surface-variant border-transparent'}`}
              onPress={() => setRating('UP')}
              activeOpacity={0.7}
            >
              <Text style={{ fontSize: 32 }}>👍</Text>
            </TouchableOpacity>
          </View>

          {rating === 'DOWN' && (
            <View className="mt-4 pt-4 border-t border-outline-variant/20">
               <Text className="text-[13px] font-semibold text-on-surface-variant mb-2 px-1">What went wrong? (Optional)</Text>
               <TextInput 
                className="w-full h-24 p-4 rounded-xl bg-surface-container-low border border-outline-variant/30 text-[15px] text-on-surface"
                placeholder="Inappropriate behavior, bad connection..."
                placeholderTextColor={Colors.outline}
                multiline
                value={feedbackText}
                onChangeText={setFeedbackText}
                textAlignVertical="top"
              />
            </View>
          )}
        </Card>

        {/* Actions */}
        <View className="flex-1 justify-end pb-10 gap-3">
          <Button 
            title={isSubmitting ? "Submitting..." : "Done"} 
            onPress={handleSubmit}
            disabled={!rating || isSubmitting}
            size="lg"
            fullWidth
          />
          <TouchableOpacity 
            className="w-full h-14 items-center justify-center rounded-2xl active:bg-surface-variant"
            onPress={finishAndGoHome}
          >
            <Text className="text-on-surface-variant font-bold text-[15px]">Skip</Text>
          </TouchableOpacity>
        </View>

      </View>
    </View>
  );
}
