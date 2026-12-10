import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, Switch, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';
import { DepositService } from '../services/deposit.service';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { Card } from '../components/ui/Card';
import { Brand, Colors } from '../constants/design-tokens';

interface SettingRowProps {
  icon: keyof typeof MaterialIcons.glyphMap;
  title: string;
  onPress?: () => void;
  rightElement?: React.ReactNode;
  danger?: boolean;
}

function SettingRow({ icon, title, onPress, rightElement, danger }: SettingRowProps) {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const content = (
    <View className="flex-row items-center justify-between py-3">
      <View className="flex-row items-center gap-4">
        <View className={`w-10 h-10 rounded-full items-center justify-center ${danger ? 'bg-error/10' : (isDark ? 'bg-primary/20' : 'bg-surface-variant')}`}>
          <MaterialIcons name={icon} size={20} color={danger ? Colors.error : (isDark ? '#bec2ff' : Colors.primary)} />
        </View>
        <Text className={`text-[16px] font-semibold ${danger ? 'text-error' : 'text-on-surface'}`}>{title}</Text>
      </View>
      {rightElement || (
        <MaterialIcons name="chevron-right" size={24} color={isDark ? '#8e8a97' : Colors.outlineVariant} />
      )}
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
        {content}
      </TouchableOpacity>
    );
  }
  return <View>{content}</View>;
}

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colorScheme, setColorScheme } = useColorScheme();
  const isDarkMode = colorScheme === 'dark';
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    DepositService.checkIsAdmin().then(setIsAdmin).catch(() => {});
  }, []);

  const toggleDarkMode = (val: boolean) => {
    const nextScheme = val ? 'dark' : 'light';
    setColorScheme(nextScheme);
    AsyncStorage.setItem('collynk_theme_preference', nextScheme).catch(() => {});
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <ScreenHeader title="Settings" showBack onBack={() => router.back()} />

      <ScrollView className="flex-1" contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
        
        <Text className="text-[13px] font-bold text-outline-variant uppercase tracking-widest mb-3 ml-2">Account</Text>
        <Card variant="default" padding="md" className="mb-8">
          <SettingRow icon="person" title="Edit Profile" onPress={() => router.push('/profile/edit')} />
          <View className="h-[1px] bg-outline-variant/15 ml-14 my-1" />
          <SettingRow icon="account-balance-wallet" title="My Commitments & Deposits" onPress={() => router.push('/commitments' as any)} />
          <View className="h-[1px] bg-outline-variant/15 ml-14 my-1" />
          <SettingRow icon="receipt-long" title="Refund Status & History" onPress={() => router.push('/commitments/refunds' as any)} />
          {isAdmin && (
            <>
              <View className="h-[1px] bg-outline-variant/15 ml-14 my-1" />
              <SettingRow icon="admin-panel-settings" title="Admin Verification & Disputes" onPress={() => router.push('/admin' as any)} />
            </>
          )}
          <View className="h-[1px] bg-outline-variant/15 ml-14 my-1" />
          <SettingRow icon="notifications" title="Notifications" onPress={() => router.push('/notifications' as any)} />
          <View className="h-[1px] bg-outline-variant/15 ml-14 my-1" />
          <SettingRow icon="lock" title="Privacy & Safety" onPress={() => {}} />
        </Card>

        <Text className="text-[13px] font-bold text-outline-variant uppercase tracking-widest mb-3 ml-2">Preferences</Text>
        <Card variant="default" padding="md" className="mb-8">
          <SettingRow 
            icon={isDarkMode ? "dark-mode" : "light-mode"} 
            title="Dark Mode" 
            rightElement={
              <Switch 
                value={isDarkMode} 
                onValueChange={toggleDarkMode} 
                trackColor={{ false: Colors.outlineVariant, true: Colors.primary }}
                thumbColor="#FFFFFF"
              />
            }
          />
          <View className="h-[1px] bg-outline-variant/15 ml-14 my-1" />
          <SettingRow icon="language" title="Language" onPress={() => {}} />
        </Card>

        <Text className="text-[13px] font-bold text-outline-variant uppercase tracking-widest mb-3 ml-2">About</Text>
        <Card variant="default" padding="md" className="mb-8">
          <SettingRow icon="info" title={`About ${Brand.name}`} onPress={() => {}} />
          <View className="h-[1px] bg-outline-variant/15 ml-14 my-1" />
          <SettingRow icon="help" title="Help Center" onPress={() => {}} />
        </Card>

        <Text className="text-[13px] font-bold text-error uppercase tracking-widest mb-3 ml-2">Danger Zone</Text>
        <Card variant="default" padding="md" className="border-error/20">
          <SettingRow icon="logout" title="Sign Out" danger onPress={handleSignOut} />
          <View className="h-[1px] bg-outline-variant/15 ml-14 my-1" />
          <SettingRow icon="delete-forever" title="Delete Account" danger onPress={() => {}} />
        </Card>

        <View className="items-center mt-8 mb-4">
          <Text className="text-[12px] text-outline font-medium">{Brand.name} v1.0.0</Text>
        </View>

      </ScrollView>
    </View>
  );
}
