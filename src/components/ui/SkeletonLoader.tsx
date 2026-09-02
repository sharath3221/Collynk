import React, { useEffect } from 'react';
import { View, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  withDelay,
  useReducedMotion,
  interpolate,
} from 'react-native-reanimated';

interface SkeletonProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
}

function SkeletonItem({ width = '100%', height = 16, borderRadius = 8, style }: SkeletonProps) {
  const shimmer = useSharedValue(0);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!shouldReduceMotion) {
      shimmer.value = withRepeat(
        withTiming(1, { duration: 1200 }),
        -1,
        true
      );
    }
  }, [shouldReduceMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: shouldReduceMotion ? 0.3 : interpolate(shimmer.value, [0, 1], [0.3, 0.7]),
  }));

  return (
    <Animated.View
      className="bg-surface-container-high"
      style={[
        {
          width: width as any,
          height,
          borderRadius,
        },
        animatedStyle,
        style,
      ]}
    />
  );
}

/** Pre-composed skeleton layouts */

export function SkeletonCard() {
  return (
    <View className="rounded-3xl border border-outline-variant/10 bg-surface-container-lowest p-5 gap-3">
      <View className="flex-row items-center gap-3">
        <SkeletonItem width={40} height={40} borderRadius={20} />
        <View className="flex-1 gap-2">
          <SkeletonItem width="60%" height={14} />
          <SkeletonItem width="40%" height={10} />
        </View>
      </View>
      <SkeletonItem width="100%" height={12} />
      <SkeletonItem width="80%" height={12} />
      <SkeletonItem width="100%" height={160} borderRadius={16} />
    </View>
  );
}

export function SkeletonProfile() {
  return (
    <View className="items-center gap-4 py-6">
      <SkeletonItem width={96} height={96} borderRadius={48} />
      <SkeletonItem width={160} height={22} />
      <SkeletonItem width={120} height={14} />
      <View className="flex-row gap-4 mt-4">
        <SkeletonItem width={80} height={60} borderRadius={16} />
        <SkeletonItem width={80} height={60} borderRadius={16} />
        <SkeletonItem width={80} height={60} borderRadius={16} />
      </View>
    </View>
  );
}

export function SkeletonEventCard() {
  return (
    <View className="w-[280px] rounded-3xl border border-outline-variant/10 bg-surface-container-lowest overflow-hidden">
      <SkeletonItem width="100%" height={140} borderRadius={0} />
      <View className="p-5 gap-2">
        <SkeletonItem width="50%" height={10} />
        <SkeletonItem width="80%" height={16} />
        <SkeletonItem width="60%" height={12} />
        <SkeletonItem width="70%" height={12} />
      </View>
    </View>
  );
}

export function SkeletonProjectCard() {
  return (
    <View className="rounded-3xl border border-outline-variant/10 bg-surface-container-lowest p-5 gap-3">
      <SkeletonItem width="70%" height={18} />
      <SkeletonItem width="40%" height={12} />
      <SkeletonItem width="100%" height={14} />
      <SkeletonItem width="90%" height={14} />
      <View className="flex-row gap-2 mt-2">
        <SkeletonItem width={60} height={28} borderRadius={6} />
        <SkeletonItem width={60} height={28} borderRadius={6} />
        <SkeletonItem width={60} height={28} borderRadius={6} />
      </View>
    </View>
  );
}

export function SkeletonMessageRow() {
  return (
    <View className="flex-row items-center gap-4 p-4">
      <SkeletonItem width={48} height={48} borderRadius={24} />
      <View className="flex-1 gap-2">
        <SkeletonItem width="60%" height={14} />
        <SkeletonItem width="80%" height={12} />
      </View>
      <SkeletonItem width={40} height={10} />
    </View>
  );
}

export function SkeletonFeed({ count = 3 }: { count?: number }) {
  return (
    <View className="gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </View>
  );
}

export { SkeletonItem };
