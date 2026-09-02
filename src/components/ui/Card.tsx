import React from 'react';
import { TouchableOpacity, View, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, useReducedMotion } from 'react-native-reanimated';
import { Animation, Shadows } from '../../constants/design-tokens';

const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);

interface CardProps {
  children: React.ReactNode;
  onPress?: () => void;
  variant?: 'default' | 'elevated' | 'outlined' | 'gradient';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  className?: string;
  style?: ViewStyle;
}

const paddingMap = {
  none: '',
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-5',
};

const variantMap = {
  default: 'bg-surface-container-lowest border border-outline-variant/20',
  elevated: 'bg-surface-container-lowest border border-outline-variant/10',
  outlined: 'bg-transparent border border-outline-variant/30',
  gradient: 'bg-primary-container border border-primary/20',
};

export function Card({
  children,
  onPress,
  variant = 'default',
  padding = 'md',
  className = '',
  style,
}: CardProps) {
  const scale = useSharedValue(1);
  const shouldReduceMotion = useReducedMotion();

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    if (onPress && !shouldReduceMotion) {
      scale.value = withSpring(Animation.cardPressScale, Animation.spring);
    }
  };

  const handlePressOut = () => {
    if (onPress && !shouldReduceMotion) {
      scale.value = withSpring(1, Animation.spring);
    }
  };

  const shadowStyle = variant === 'elevated' ? Shadows.md : Shadows.sm;
  const baseClass = `rounded-3xl overflow-hidden ${variantMap[variant]} ${paddingMap[padding]} ${className}`;

  if (onPress) {
    return (
      <AnimatedTouchable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={0.9}
        style={[animatedStyle, shadowStyle, style]}
        className={baseClass}
      >
        {children}
      </AnimatedTouchable>
    );
  }

  return (
    <Animated.View style={[shadowStyle, style, animatedStyle]} className={baseClass}>
      {children}
    </Animated.View>
  );
}
