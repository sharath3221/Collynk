import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withDelay,
  withSequence,
  withTiming,
  useReducedMotion,
} from 'react-native-reanimated';
import { useMatchStore } from '../../store/useMatchStore';
import { Colors } from '../../constants/design-tokens';

export default function MatchFoundScreen() {
  const router = useRouter();
  const { matchId, callType } = useMatchStore();

  // Animations
  const iconScale = useSharedValue(0);
  const iconOpacity = useSharedValue(0);
  const textOpacity = useSharedValue(0);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!shouldReduceMotion) {
      // Icon entrance: pop in with spring
      iconScale.value = withSpring(1, { damping: 12, stiffness: 200 });
      iconOpacity.value = withTiming(1, { duration: 300 });
      // Text fade in after icon
      textOpacity.value = withDelay(400, withTiming(1, { duration: 400 }));
    } else {
      iconScale.value = 1;
      iconOpacity.value = 1;
      textOpacity.value = 1;
    }
  }, [shouldReduceMotion]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const type = callType || 'audio';
      router.replace(`/call/${type}`);
    }, 2200);

    return () => clearTimeout(timer);
  }, []);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: iconScale.value }],
    opacity: iconOpacity.value,
  }));

  const textStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
  }));

  return (
    <View className="flex-1 bg-primary items-center justify-center">
      {/* Subtle background circles */}
      <View
        className="absolute w-[300px] h-[300px] rounded-full"
        style={{ backgroundColor: 'rgba(255,255,255,0.05)' }}
      />
      <View
        className="absolute w-[200px] h-[200px] rounded-full"
        style={{ backgroundColor: 'rgba(255,255,255,0.05)' }}
      />

      <View className="items-center px-6">
        <Animated.View
          style={[iconStyle]}
          className="w-32 h-32 bg-white rounded-full items-center justify-center mb-8"
        >
          <Text style={{ fontSize: 56 }}>🤝</Text>
        </Animated.View>

        <Animated.View style={textStyle} className="items-center">
          <Text className="text-[32px] font-bold text-white mb-3 text-center">
            Match Found!
          </Text>
          <Text className="text-[17px] text-white/80 text-center font-medium leading-relaxed">
            Connecting you now...
          </Text>
        </Animated.View>
      </View>
    </View>
  );
}
