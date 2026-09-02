import React from 'react';
import { TouchableOpacity, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: keyof typeof MaterialIcons.glyphMap;
  variant?: 'filled' | 'outlined' | 'tonal';
  color?: 'primary' | 'secondary' | 'accent' | 'success' | 'warning' | 'error';
  size?: 'sm' | 'md';
}

const colorMap = {
  primary: {
    bg: 'bg-primary/10',
    bgSelected: 'bg-primary',
    border: 'border-primary/20',
    text: 'text-primary',
    textSelected: 'text-on-primary',
    iconColor: '#4648d4',
    iconColorSelected: '#ffffff',
  },
  secondary: {
    bg: 'bg-secondary/10',
    bgSelected: 'bg-secondary',
    border: 'border-secondary/20',
    text: 'text-secondary',
    textSelected: 'text-on-secondary',
    iconColor: '#6b38d4',
    iconColorSelected: '#ffffff',
  },
  accent: {
    bg: 'bg-accent/15',
    bgSelected: 'bg-accent',
    border: 'border-accent/20',
    text: 'text-accent',
    textSelected: 'text-white',
    iconColor: '#00628d',
    iconColorSelected: '#ffffff',
  },
  success: {
    bg: 'bg-success/10',
    bgSelected: 'bg-success',
    border: 'border-success/20',
    text: 'text-success',
    textSelected: 'text-on-success',
    iconColor: '#22c55e',
    iconColorSelected: '#ffffff',
  },
  warning: {
    bg: 'bg-warning/10',
    bgSelected: 'bg-warning',
    border: 'border-warning/20',
    text: 'text-warning',
    textSelected: 'text-on-warning',
    iconColor: '#f59e0b',
    iconColorSelected: '#ffffff',
  },
  error: {
    bg: 'bg-error/10',
    bgSelected: 'bg-error',
    border: 'border-error/20',
    text: 'text-error',
    textSelected: 'text-on-error',
    iconColor: '#ba1a1a',
    iconColorSelected: '#ffffff',
  },
};

export function Chip({
  label,
  selected = false,
  onPress,
  icon,
  variant = 'tonal',
  color = 'primary',
  size = 'md',
}: ChipProps) {
  const c = colorMap[color];
  const isSm = size === 'sm';

  const bgClass = selected ? c.bgSelected : c.bg;
  const textClass = selected ? c.textSelected : c.text;
  const iconColor = selected ? c.iconColorSelected : c.iconColor;

  const containerClass = `
    flex-row items-center gap-1.5 rounded-full border
    ${bgClass}
    ${variant === 'outlined' ? c.border : 'border-transparent'}
    ${isSm ? 'px-3 py-1' : 'px-4 py-2'}
  `;

  const textSizeClass = isSm ? 'text-[12px]' : 'text-[13px]';

  const content = (
    <>
      {icon && <MaterialIcons name={icon} size={isSm ? 14 : 16} color={iconColor} />}
      <Text className={`font-semibold ${textSizeClass} ${textClass}`}>
        {label}
      </Text>
    </>
  );

  if (onPress) {
    return (
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.7}
        className={containerClass}
      >
        {content}
      </TouchableOpacity>
    );
  }

  return <View className={containerClass}>{content}</View>;
}
