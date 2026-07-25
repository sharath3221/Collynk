import { View, Text, TouchableOpacity, Switch } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colorScheme, setColorScheme } = useColorScheme();
  
  const isDarkMode = colorScheme === 'dark';

  const toggleDarkMode = () => {
    setColorScheme(isDarkMode ? 'light' : 'dark');
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    // AuthGuard will handle routing to login automatically
  };

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {/* Top Bar */}
      <View className="flex-row items-center px-4 w-full h-16 bg-surface/80 border-b border-surface-variant">
        <TouchableOpacity 
          className="w-10 h-10 items-center justify-center rounded-full bg-surface-container"
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.push('/(tabs)/profile');
            }
          }}
        >
          <MaterialIcons name="arrow-back" size={24} color="#767586" />
        </TouchableOpacity>
        <Text className="text-[20px] font-bold text-primary ml-4">Settings</Text>
      </View>

      <View className="p-5 space-y-6">
        
        {/* Account Section */}
        <View className="space-y-4">
          <Text className="text-[14px] font-semibold text-outline-variant uppercase tracking-widest px-2">Account</Text>
          <View className="bg-surface-container-low rounded-[20px] overflow-hidden border border-surface-variant shadow-sm">
            <TouchableOpacity 
              className="flex-row items-center justify-between p-4"
              onPress={() => router.push('/profile/edit')}
            >
              <View className="flex-row items-center gap-3">
                <MaterialIcons name="person" size={24} color="#4648d4" />
                <Text className="text-[16px] font-semibold text-on-surface">Edit Profile</Text>
              </View>
              <MaterialIcons name="chevron-right" size={24} color="#767586" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Preferences Section */}
        <View className="space-y-4 pt-4">
          <Text className="text-[14px] font-semibold text-outline-variant uppercase tracking-widest px-2">Preferences</Text>
          <View className="bg-surface-container-low rounded-[20px] overflow-hidden border border-surface-variant shadow-sm">
            <View className="flex-row items-center justify-between p-4">
              <View className="flex-row items-center gap-3">
                <MaterialIcons name="dark-mode" size={24} color="#4648d4" />
                <Text className="text-[16px] font-semibold text-on-surface">Dark Mode</Text>
              </View>
              <Switch 
                value={isDarkMode} 
                onValueChange={toggleDarkMode} 
                trackColor={{ false: "#767586", true: "#4648d4" }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>
        </View>

        {/* Danger Zone */}
        <View className="space-y-4 pt-8">
          <Text className="text-[14px] font-semibold text-outline-variant uppercase tracking-widest px-2 text-error">Account Actions</Text>
          <View className="bg-surface-container-low rounded-[20px] overflow-hidden border border-error/20 shadow-sm">
            <TouchableOpacity 
              className="flex-row items-center justify-between p-4 bg-error/5"
              onPress={handleSignOut}
            >
              <View className="flex-row items-center gap-3">
                <MaterialIcons name="logout" size={24} color="#ba1a1a" />
                <Text className="text-[16px] font-semibold text-error">Sign Out</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>

      </View>
    </View>
  );
}
