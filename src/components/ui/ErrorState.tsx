import React from 'react';
import { View, Text } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Button } from './Button';
import { Colors } from '../../constants/design-tokens';

interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Something went wrong',
  description = "We couldn't load this right now. Please try again.",
  onRetry,
}: ErrorStateProps) {
  return (
    <View className="items-center justify-center py-12 px-8">
      <View className="w-20 h-20 rounded-full bg-error/10 items-center justify-center mb-4">
        <MaterialIcons name="error-outline" size={40} color={Colors.error} />
      </View>
      <Text className="text-[18px] font-bold text-on-surface text-center mb-2">
        {title}
      </Text>
      <Text className="text-[14px] text-outline text-center leading-relaxed max-w-[280px] mb-6">
        {description}
      </Text>
      {onRetry && (
        <Button title="Try Again" onPress={onRetry} variant="outline" icon="refresh" />
      )}
    </View>
  );
}
