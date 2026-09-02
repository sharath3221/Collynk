import React from 'react';
import { TouchableOpacity, Text, ActivityIndicator, ViewStyle, TextStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, useReducedMotion } from 'react-native-reanimated';
import { MaterialIcons } from '@expo/vector-icons';
import { Animation } from '../../constants/design-tokens';

const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: keyof typeof MaterialIcons.glyphMap;
  iconPosition?: 'left' | 'right';
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: ViewStyle;
}

const variantStyles: Record<ButtonVariant, { container: string; text: string; iconColor: string }> = {
  primary: {
    container: 'bg-primary',
    text: 'text-on-primary font-bold',
    iconColor: '#ffffff',
  },
  secondary: {
    container: 'bg-secondary',
    text: 'text-on-secondary font-bold',
    iconColor: '#ffffff',
  },
  outline: {
    container: 'bg-transparent border-2 border-outline-variant',
    text: 'text-on-surface font-bold',
    iconColor: '#464554',
  },
  ghost: {
    container: 'bg-transparent',
    text: 'text-primary font-bold',
    iconColor: '#4648d4',
  },
  danger: {
    container: 'bg-error',
    text: 'text-on-error font-bold',
    iconColor: '#ffffff',
  },
};

const sizeStyles: Record<ButtonSize, { container: string; text: string; iconSize: number }> = {
  sm: { container: 'px-4 py-2 rounded-xl', text: 'text-[13px]', iconSize: 16 },
  md: { container: 'px-6 py-3 rounded-2xl', text: 'text-[15px]', iconSize: 18 },
  lg: { container: 'px-8 py-4 rounded-2xl', text: 'text-[16px]', iconSize: 20 },
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  iconPosition = 'left',
  loading = false,
  disabled = false,
  fullWidth = false,
  style,
}: ButtonProps) {
  const scale = useSharedValue(1);
  const shouldReduceMotion = useReducedMotion();

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    if (!shouldReduceMotion) {
      scale.value = withSpring(Animation.pressScale, Animation.spring);
    }
  };

  const handlePressOut = () => {
    if (!shouldReduceMotion) {
      scale.value = withSpring(1, Animation.spring);
    }
  };

  const v = variantStyles[variant];
  const s = sizeStyles[size];
  const isDisabled = disabled || loading;

  return (
    <AnimatedTouchable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={isDisabled}
      activeOpacity={0.8}
      style={[animatedStyle, style]}
      className={`flex-row items-center justify-center gap-2 ${v.container} ${s.container} ${fullWidth ? 'w-full' : ''} ${isDisabled ? 'opacity-50' : ''}`}
    >
      {loading ? (
        <ActivityIndicator size="small" color={v.iconColor} />
      ) : (
        <>
          {icon && iconPosition === 'left' && (
            <MaterialIcons name={icon} size={s.iconSize} color={v.iconColor} />
          )}
          <Text className={`${v.text} ${s.text}`}>{title}</Text>
          {icon && iconPosition === 'right' && (
            <MaterialIcons name={icon} size={s.iconSize} color={v.iconColor} />
          )}
        </>
      )}
    </AnimatedTouchable>
  );
}
