import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  withDelay,
  runOnJS,
  useReducedMotion,
} from 'react-native-reanimated';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/design-tokens';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type ToastType = 'success' | 'error' | 'info' | 'warning';

interface ToastProps {
  visible: boolean;
  message: string;
  type?: ToastType;
  duration?: number;
  onDismiss: () => void;
}

const typeConfig: Record<ToastType, { bg: string; icon: keyof typeof MaterialIcons.glyphMap; iconColor: string }> = {
  success: { bg: 'bg-success', icon: 'check-circle', iconColor: '#ffffff' },
  error: { bg: 'bg-error', icon: 'error', iconColor: '#ffffff' },
  info: { bg: 'bg-primary', icon: 'info', iconColor: '#ffffff' },
  warning: { bg: 'bg-warning', icon: 'warning', iconColor: '#ffffff' },
};

export function Toast({
  visible,
  message,
  type = 'info',
  duration = 3000,
  onDismiss,
}: ToastProps) {
  const translateY = useSharedValue(-100);
  const opacity = useSharedValue(0);
  const insets = useSafeAreaInsets();
  const shouldReduceMotion = useReducedMotion();
  const config = typeConfig[type];

  useEffect(() => {
    if (visible) {
      const animDuration = shouldReduceMotion ? 0 : 300;
      translateY.value = withTiming(0, { duration: animDuration });
      opacity.value = withTiming(1, { duration: animDuration });

      // Auto dismiss
      translateY.value = withDelay(
        duration,
        withTiming(-100, { duration: animDuration }, () => {
          runOnJS(onDismiss)();
        })
      );
      opacity.value = withDelay(duration, withTiming(0, { duration: animDuration }));
    } else {
      translateY.value = -100;
      opacity.value = 0;
    }
  }, [visible, duration, shouldReduceMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  if (!visible) return null;

  return (
    <Animated.View
      style={[animatedStyle, { top: insets.top + 8 }]}
      className="absolute left-4 right-4 z-[100]"
    >
      <View className={`flex-row items-center gap-3 px-4 py-3.5 rounded-2xl ${config.bg}`}
        style={{
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.15,
          shadowRadius: 12,
          elevation: 8,
        }}
      >
        <MaterialIcons name={config.icon} size={22} color={config.iconColor} />
        <Text className="flex-1 text-[14px] font-semibold text-white" numberOfLines={2}>
          {message}
        </Text>
        <TouchableOpacity onPress={onDismiss} activeOpacity={0.7}>
          <MaterialIcons name="close" size={18} color="rgba(255,255,255,0.7)" />
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}
