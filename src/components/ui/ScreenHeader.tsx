import React from 'react';
import { View, Text, TouchableOpacity, Image } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Brand, Colors } from '../../constants/design-tokens';

interface ScreenHeaderProps {
  /** Override the default "Campus Connect" title */
  title?: string;
  /** Show the Campus Connect logo */
  showLogo?: boolean;
  /** Show back arrow (for non-tab screens) */
  showBack?: boolean;
  onBack?: () => void;
  /** Right-side actions */
  rightActions?: React.ReactNode;
  /** Show notification bell with optional unread count */
  notificationCount?: number;
  onNotificationPress?: () => void;
  /** Transparent background (for overlay headers) */
  transparent?: boolean;
}

export function ScreenHeader({
  title,
  showLogo = true,
  showBack = false,
  onBack,
  rightActions,
  notificationCount,
  onNotificationPress,
  transparent = false,
}: ScreenHeaderProps) {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  return (
    <View
      className={`flex-row justify-between items-center px-5 w-full h-14 z-50 ${
        transparent ? '' : 'bg-surface/95 border-b border-outline-variant/15'
      }`}
    >
      {/* Left Side */}
      <View className="flex-row items-center gap-3">
        {showBack && (
          <TouchableOpacity
            onPress={onBack}
            className="w-9 h-9 items-center justify-center rounded-full bg-surface-container-low -ml-1 mr-1"
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <MaterialIcons name="arrow-back" size={22} color={isDark ? '#e2e2e8' : Colors.onSurfaceVariant} />
          </TouchableOpacity>
        )}
        {showLogo && (
          <Image
            source={require('../../../assets/images/logo.png')}
            style={{ width: 30, height: 30, borderRadius: 15 }}
            resizeMode="contain"
          />
        )}
        <Text className="text-[20px] font-bold text-primary">
          {title || Brand.name}
        </Text>
      </View>

      {/* Right Side */}
      <View className="flex-row items-center gap-2">
        {rightActions}

        {onNotificationPress && (
          <TouchableOpacity
            onPress={onNotificationPress}
            className="w-10 h-10 items-center justify-center rounded-full bg-surface-container-low"
            accessibilityRole="button"
            accessibilityLabel={`Notifications${notificationCount ? `, ${notificationCount} unread` : ''}`}
          >
            <MaterialIcons name="notifications-none" size={22} color={Colors.primary} />
            {notificationCount != null && notificationCount > 0 && (
              <View className="absolute top-1.5 right-1.5 min-w-[16px] h-4 rounded-full bg-error items-center justify-center px-1">
                <Text className="text-[10px] font-bold text-white">
                  {notificationCount > 99 ? '99+' : notificationCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}
