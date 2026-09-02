import React, { useEffect } from 'react';
import { View, Text, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, useReducedMotion } from 'react-native-reanimated';
import { Colors } from '../../constants/design-tokens';

interface ProgressBarProps {
  progress: number; // 0 to 1
  label?: string;
  showPercentage?: boolean;
  height?: number;
  color?: 'primary' | 'secondary' | 'success' | 'warning' | 'error';
  style?: ViewStyle;
}

const colorMap = {
  primary: 'bg-primary',
  secondary: 'bg-secondary',
  success: 'bg-success',
  warning: 'bg-warning',
  error: 'bg-error',
};

const trackColorMap = {
  primary: 'bg-primary/15',
  secondary: 'bg-secondary/15',
  success: 'bg-success/15',
  warning: 'bg-warning/15',
  error: 'bg-error/15',
};

export function ProgressBar({
  progress,
  label,
  showPercentage = false,
  height = 8,
  color = 'primary',
  style,
}: ProgressBarProps) {
  const animatedWidth = useSharedValue(0);
  const shouldReduceMotion = useReducedMotion();
  const clampedProgress = Math.min(Math.max(progress, 0), 1);

  useEffect(() => {
    animatedWidth.value = withTiming(clampedProgress, {
      duration: shouldReduceMotion ? 0 : 600,
    });
  }, [clampedProgress, shouldReduceMotion]);

  const barStyle = useAnimatedStyle(() => ({
    width: `${animatedWidth.value * 100}%`,
  }));

  return (
    <View style={style}>
      {(label || showPercentage) && (
        <View className="flex-row justify-between items-center mb-1.5">
          {label && (
            <Text className="text-[12px] font-semibold text-on-surface-variant">{label}</Text>
          )}
          {showPercentage && (
            <Text className="text-[12px] font-bold text-primary">
              {Math.round(clampedProgress * 100)}%
            </Text>
          )}
        </View>
      )}
      <View
        className={`w-full rounded-full overflow-hidden ${trackColorMap[color]}`}
        style={{ height }}
      >
        <Animated.View
          className={`h-full rounded-full ${colorMap[color]}`}
          style={barStyle}
        />
      </View>
    </View>
  );
}
