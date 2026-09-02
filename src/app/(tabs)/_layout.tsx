import { Tabs } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { View, Platform } from 'react-native';
import { useColorScheme } from 'nativewind';
import { BlurView } from 'expo-blur';
import { Colors } from '../../constants/design-tokens';

export default function TabLayout() {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          position: 'absolute',
          bottom: Platform.OS === 'ios' ? 20 : 16,
          left: 16,
          right: 16,
          height: 64,
          borderRadius: 24,
          backgroundColor: isDark ? 'rgba(30, 30, 30, 0.92)' : 'rgba(255, 255, 255, 0.92)',
          borderTopWidth: 0,
          borderWidth: 1,
          borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
          paddingBottom: 0,
          paddingTop: 0,
          elevation: 12,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: isDark ? 0.3 : 0.12,
          shadowRadius: 24,
        },
        tabBarItemStyle: {
          paddingVertical: 8,
        },
        tabBarActiveTintColor: isDark ? '#6063ee' : Colors.primary,
        tabBarInactiveTintColor: isDark ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.35)',
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <View className={`items-center justify-center ${focused ? 'opacity-100' : 'opacity-70'}`}>
              <MaterialIcons name={focused ? 'home' : 'home'} size={26} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="campus"
        options={{
          title: 'Campus',
          tabBarIcon: ({ color, focused }) => (
            <View className={`items-center justify-center ${focused ? 'opacity-100' : 'opacity-70'}`}>
              <MaterialIcons name="school" size={26} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="projects"
        options={{
          title: 'Projects',
          tabBarIcon: ({ color, focused }) => (
            <View className={`items-center justify-center ${focused ? 'opacity-100' : 'opacity-70'}`}>
              <MaterialIcons name="rocket-launch" size={26} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: 'Messages',
          tabBarIcon: ({ color, focused }) => (
            <View className={`items-center justify-center ${focused ? 'opacity-100' : 'opacity-70'}`}>
              <MaterialIcons name={focused ? 'chat-bubble' : 'chat-bubble-outline'} size={26} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <View className={`items-center justify-center ${focused ? 'opacity-100' : 'opacity-70'}`}>
              <MaterialIcons name={focused ? 'person' : 'person-outline'} size={26} color={color} />
            </View>
          ),
        }}
      />
      {/* Gamification hidden from tabs — accessible from Profile */}
      <Tabs.Screen
        name="gamification"
        options={{
          href: null, // Hide from tab bar
        }}
      />
    </Tabs>
  );
}
