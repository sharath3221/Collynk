import { MaterialIcons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  withDelay,
  withSequence,
  useReducedMotion,
  interpolate,
} from 'react-native-reanimated';
import { useAuthStore } from '../../store/useAuthStore';
import { useMatchStore } from '../../store/useMatchStore';
import { Button } from '../../components/ui/Button';
import { Colors, Brand } from '../../constants/design-tokens';

function PulsingRing({ delay, size }: { delay: number; size: number }) {
  const scale = useSharedValue(0.6);
  const opacity = useSharedValue(0.6);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (shouldReduceMotion) return;
    scale.value = withDelay(
      delay,
      withRepeat(withTiming(1.3, { duration: 2000 }), -1, true)
    );
    opacity.value = withDelay(
      delay,
      withRepeat(withTiming(0, { duration: 2000 }), -1, true)
    );
  }, [shouldReduceMotion]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        animStyle,
        {
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 2,
          borderColor: Colors.primary,
        },
      ]}
    />
  );
}

export default function SearchingScreen() {
  const router = useRouter();
  const { type } = useLocalSearchParams<{ type: 'audio' | 'video' }>();
  const callType = type || 'audio';
  
  const { session } = useAuthStore();
  const { status, startSearch, cancelSearch, error } = useMatchStore();

  useEffect(() => {
    if (session?.user.id) {
      startSearch(session.user.id, callType);
    }

    return () => {
      if (useMatchStore.getState().status === 'SEARCHING' && session?.user.id) {
        cancelSearch(session.user.id);
      }
    };
  }, [session?.user.id, callType]);

  useEffect(() => {
    if (status === 'MATCHED') {
      router.replace('/match/found');
    }
  }, [status]);

  const handleCancel = async () => {
    if (session?.user.id) {
      await cancelSearch(session.user.id);
    }
    router.back();
  };

  // Dot animation
  const dotAnim = useSharedValue(0);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (shouldReduceMotion) return;
    dotAnim.value = withRepeat(withTiming(1, { duration: 1500 }), -1, false);
  }, [shouldReduceMotion]);

  const dot1Style = useAnimatedStyle(() => ({
    opacity: interpolate(dotAnim.value, [0, 0.33, 0.66, 1], [0.3, 1, 0.3, 0.3]),
  }));
  const dot2Style = useAnimatedStyle(() => ({
    opacity: interpolate(dotAnim.value, [0, 0.33, 0.66, 1], [0.3, 0.3, 1, 0.3]),
  }));
  const dot3Style = useAnimatedStyle(() => ({
    opacity: interpolate(dotAnim.value, [0, 0.33, 0.66, 1], [0.3, 0.3, 0.3, 1]),
  }));

  return (
    <View className="flex-1 bg-background items-center justify-center">
      <View className="items-center max-w-sm px-6">

        {/* Animated Radar */}
        <View className="relative w-52 h-52 items-center justify-center mb-12">
          <PulsingRing delay={0} size={200} />
          <PulsingRing delay={500} size={160} />
          <PulsingRing delay={1000} size={120} />
          <View
            className="w-20 h-20 bg-primary rounded-full items-center justify-center"
            style={{
              shadowColor: Colors.primary,
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.3,
              shadowRadius: 16,
              elevation: 8,
            }}
          >
            <MaterialIcons
              name={callType === 'video' ? 'videocam' : 'headset'}
              size={36}
              color="#ffffff"
            />
          </View>
        </View>

        <Text className="text-[24px] font-bold text-on-surface mb-2 text-center">
          Finding a great{'\n'}conversation partner...
        </Text>
        <Text className="text-[15px] text-outline text-center mb-8 leading-relaxed">
          We're matching you with someone from your college with similar interests.
        </Text>

        {error ? (
          <View className="bg-error/10 px-5 py-3 rounded-2xl mb-6">
            <Text className="text-[14px] text-error font-semibold text-center">{error}</Text>
          </View>
        ) : (
          <View className="flex-row items-center gap-1.5 mb-8">
            <Text className="text-[14px] font-semibold text-primary">Searching campus network</Text>
            <View className="flex-row gap-0.5 ml-1">
              <Animated.Text style={dot1Style} className="text-primary font-bold">.</Animated.Text>
              <Animated.Text style={dot2Style} className="text-primary font-bold">.</Animated.Text>
              <Animated.Text style={dot3Style} className="text-primary font-bold">.</Animated.Text>
            </View>
          </View>
        )}

        <Button
          title="Cancel"
          onPress={handleCancel}
          variant="outline"
          size="sm"
          style={{ minWidth: 140, borderRadius: 9999, borderWidth: 1.5 }}
        />
      </View>
    </View>
  );
}
