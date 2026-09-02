import React from 'react';
import { View, Text } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Button } from './Button';
import { Colors } from '../../constants/design-tokens';

interface EmptyStateProps {
  icon?: keyof typeof MaterialIcons.glyphMap;
  emoji?: string;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon = 'inbox',
  emoji,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <View className="items-center justify-center py-12 px-8">
      {emoji ? (
        <Text style={{ fontSize: 56, marginBottom: 16 }}>{emoji}</Text>
      ) : (
        <View className="w-20 h-20 rounded-full bg-surface-variant items-center justify-center mb-4">
          <MaterialIcons name={icon} size={40} color={Colors.outline} />
        </View>
      )}
      <Text className="text-[18px] font-bold text-on-surface text-center mb-2">
        {title}
      </Text>
      {description && (
        <Text className="text-[14px] text-outline text-center leading-relaxed max-w-[280px] mb-6">
          {description}
        </Text>
      )}
      {actionLabel && onAction && (
        <Button title={actionLabel} onPress={onAction} size="md" />
      )}
    </View>
  );
}
