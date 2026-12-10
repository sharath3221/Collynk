import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, ScrollView, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { NotificationService, AppNotification } from '../services/notification.service';
import { useAuthStore } from '../store/useAuthStore';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { SkeletonMessageRow } from '../components/ui/SkeletonLoader';
import { Colors } from '../constants/design-tokens';

export default function NotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuthStore();
  
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadNotifications = useCallback(async () => {
    if (!session?.user?.id) return;
    try {
      const data = await NotificationService.getNotifications(session.user.id);
      setNotifications(data);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, [session?.user?.id]);

  useEffect(() => { loadNotifications(); }, [loadNotifications]);

  const onRefresh = () => {
    setRefreshing(true);
    loadNotifications();
  };

  const handleNotificationPress = async (notification: AppNotification) => {
    if (!notification.is_read) {
      setNotifications(prev => prev.map(n => n.id === notification.id ? { ...n, is_read: true } : n));
      try {
        await NotificationService.markAsRead(notification.id);
      } catch (err) {
        console.error(err);
      }
    }
    if (notification.type === 'team_invite' && notification.reference_id) {
      router.push(`/campus/team/invite/${notification.reference_id}` as any);
    } else if (notification.type === 'project_invite' && notification.reference_id) {
      router.push(`/project/join/${notification.reference_id}` as any);
    } else if (
      ['completion_submitted', 'completion_verified'].includes(notification.type) &&
      notification.reference_id
    ) {
      router.push(`/project/${notification.reference_id}/completion` as any);
    } else if (
      ['refund_initiated', 'refund_success', 'refund_failed'].includes(notification.type)
    ) {
      router.push('/commitments/refunds' as any);
    } else if (
      ['agreement_accepted', 'deposit_confirmed', 'task_deadline', 'missed_deadline', 'exit_requested', 'exit_approved', 'dispute_update'].includes(
        notification.type
      ) &&
      notification.reference_id
    ) {
      router.push(`/project/${notification.reference_id}` as any);
    }
  };

  const getIconConfig = (type: string) => {
    switch(type) {
      case 'team_invite':
      case 'project_invite':
        return { icon: 'group-add' as const, color: Colors.secondary, bg: 'bg-secondary/10' };
      case 'agreement_accepted':
        return { icon: 'gavel' as const, color: Colors.primary, bg: 'bg-primary/10' };
      case 'deposit_confirmed':
      case 'refund_success':
        return { icon: 'verified' as const, color: Colors.success, bg: 'bg-success/10' };
      case 'refund_initiated':
        return { icon: 'savings' as const, color: Colors.primary, bg: 'bg-primary/10' };
      case 'refund_failed':
      case 'missed_deadline':
        return { icon: 'error-outline' as const, color: Colors.error, bg: 'bg-error/10' };
      case 'task_deadline':
      case 'exit_requested':
        return { icon: 'schedule' as const, color: Colors.warning, bg: 'bg-warning/10' };
      case 'completion_submitted':
      case 'completion_verified':
        return { icon: 'fact-check' as const, color: Colors.success, bg: 'bg-success/10' };
      case 'exit_approved':
        return { icon: 'exit-to-app' as const, color: Colors.primary, bg: 'bg-primary/10' };
      case 'dispute_update':
        return { icon: 'report-problem' as const, color: Colors.warning, bg: 'bg-warning/10' };
      case 'project_update':
        return { icon: 'rocket-launch' as const, color: Colors.warning, bg: 'bg-warning/10' };
      case 'event_reminder':
        return { icon: 'event' as const, color: Colors.success, bg: 'bg-success/10' };
      default:
        return { icon: 'notifications' as const, color: Colors.primary, bg: 'bg-primary/10' };
    }
  };

  const getRelativeTime = (dateString: string) => {
    const d = new Date(dateString);
    const diff = Math.floor((Date.now() - d.getTime()) / 1000);
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
    return `${Math.floor(diff / 86400)}d`;
  };

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <ScreenHeader title="Notifications" showBack onBack={() => router.back()} />

      <ScrollView 
        className="flex-1"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      >
        <View className="p-4 gap-2">
          {isLoading && !refreshing ? (
            <>
              <SkeletonMessageRow />
              <SkeletonMessageRow />
              <SkeletonMessageRow />
            </>
          ) : notifications.length === 0 ? (
            <EmptyState
              emoji="📭"
              title="You're all caught up"
              description="No new notifications at the moment."
            />
          ) : (
            notifications.map((notif) => {
              const config = getIconConfig(notif.type);
              return (
                <TouchableOpacity 
                  key={notif.id}
                  onPress={() => handleNotificationPress(notif)}
                  activeOpacity={0.7}
                >
                  <Card 
                    variant={notif.is_read ? 'default' : 'elevated'} 
                    padding="md"
                    className={`flex-row gap-4 items-start ${notif.is_read ? 'opacity-70 bg-surface-container-low' : 'bg-surface-container-lowest border-primary/20'}`}
                  >
                    <View className={`w-12 h-12 rounded-2xl items-center justify-center ${notif.is_read ? 'bg-surface-variant' : config.bg}`}>
                      <MaterialIcons 
                        name={config.icon} 
                        size={24} 
                        color={notif.is_read ? Colors.outline : config.color} 
                      />
                    </View>
                    <View className="flex-1">
                      <View className="flex-row justify-between items-start mb-1">
                        <Text className={`text-[15px] flex-1 mr-2 ${notif.is_read ? 'font-semibold text-on-surface' : 'font-bold text-on-surface'}`}>
                          {notif.title}
                        </Text>
                        <Text className="text-[12px] font-medium text-outline">
                          {getRelativeTime(notif.created_at)}
                        </Text>
                      </View>
                      <Text className={`text-[13px] leading-snug ${notif.is_read ? 'text-outline' : 'text-on-surface-variant'}`}>
                        {notif.message}
                      </Text>
                    </View>
                    {!notif.is_read && (
                      <View className="w-2.5 h-2.5 rounded-full bg-primary mt-1.5" />
                    )}
                  </Card>
                </TouchableOpacity>
              );
            })
          )}
        </View>
      </ScrollView>
    </View>
  );
}
