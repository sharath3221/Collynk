import React from 'react';
import { View, Text, Image, ViewStyle } from 'react-native';
import { Colors } from '../../constants/design-tokens';

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
type StatusType = 'online' | 'offline' | 'in-call' | 'none';

interface AvatarProps {
  uri?: string | null;
  name?: string;
  size?: AvatarSize;
  status?: StatusType;
  showRing?: boolean;
  style?: ViewStyle;
}

const sizeMap: Record<AvatarSize, { container: number; text: number; statusDot: number; ringWidth: number }> = {
  xs: { container: 28, text: 11, statusDot: 8, ringWidth: 2 },
  sm: { container: 36, text: 14, statusDot: 10, ringWidth: 2 },
  md: { container: 44, text: 16, statusDot: 12, ringWidth: 2 },
  lg: { container: 56, text: 20, statusDot: 14, ringWidth: 3 },
  xl: { container: 72, text: 26, statusDot: 16, ringWidth: 3 },
  '2xl': { container: 96, text: 34, statusDot: 18, ringWidth: 4 },
};

const statusColors: Record<StatusType, string> = {
  online: '#22c55e',
  offline: '#9ca3af',
  'in-call': Colors.primary,
  none: 'transparent',
};

function getInitials(name?: string): string {
  if (!name) return '?';
  const parts = name.trim().split(' ');
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.charAt(0).toUpperCase();
}

export function Avatar({
  uri,
  name,
  size = 'md',
  status = 'none',
  showRing = false,
  style,
}: AvatarProps) {
  const s = sizeMap[size];
  const hasStatus = status !== 'none';
  const ringPadding = showRing ? s.ringWidth + 2 : 0;
  const totalSize = s.container + ringPadding * 2;

  return (
    <View
      style={[
        {
          width: totalSize,
          height: totalSize,
          borderRadius: totalSize / 2,
          borderWidth: showRing ? s.ringWidth : 0,
          borderColor: hasStatus ? statusColors[status] : Colors.outlineVariant,
          padding: showRing ? 2 : 0,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      <View
        style={{
          width: s.container,
          height: s.container,
          borderRadius: s.container / 2,
          overflow: 'hidden',
          backgroundColor: '#e8e8e8',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {uri ? (
          <Image
            source={{ uri }}
            style={{ width: '100%', height: '100%' }}
            resizeMode="cover"
          />
        ) : (
          <Text
            style={{
              fontSize: s.text,
              fontWeight: '700',
              color: Colors.onSurfaceVariant,
            }}
          >
            {getInitials(name)}
          </Text>
        )}
      </View>

      {/* Status dot */}
      {hasStatus && (
        <View
          style={{
            position: 'absolute',
            bottom: showRing ? 1 : 0,
            right: showRing ? 1 : 0,
            width: s.statusDot,
            height: s.statusDot,
            borderRadius: s.statusDot / 2,
            backgroundColor: statusColors[status],
            borderWidth: 2.5,
            borderColor: '#ffffff',
          }}
        />
      )}
    </View>
  );
}
