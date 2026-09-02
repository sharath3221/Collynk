import React from 'react';
import { View, Text } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/design-tokens';

interface BadgeProps {
  name: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  emoji?: string;
  earned?: boolean;
  size?: 'sm' | 'md';
}

export function Badge({
  name,
  icon,
  emoji,
  earned = false,
  size = 'md',
}: BadgeProps) {
  const isSm = size === 'sm';
  const containerSize = isSm ? 'w-[80px]' : 'w-[100px]';
  const iconContainerSize = isSm ? 'w-10 h-10' : 'w-14 h-14';
  const iconSize = isSm ? 20 : 28;

  return (
    <View
      className={`${containerSize} items-center p-3 rounded-3xl border ${
        earned
          ? 'bg-primary/10 border-primary/20'
          : 'bg-surface-variant/50 border-transparent opacity-50'
      }`}
    >
      <View
        className={`${iconContainerSize} rounded-full items-center justify-center mb-2 ${
          earned ? 'bg-primary' : 'bg-outline-variant/50'
        }`}
      >
        {emoji && earned ? (
          <Text style={{ fontSize: iconSize }}>{emoji}</Text>
        ) : (
          <MaterialIcons
            name={icon}
            size={iconSize}
            color={earned ? '#ffffff' : Colors.outline}
          />
        )}
      </View>
      <Text
        className={`text-[11px] font-bold text-center leading-tight ${
          earned ? 'text-primary' : 'text-outline'
        }`}
        numberOfLines={2}
      >
        {name}
      </Text>
    </View>
  );
}
