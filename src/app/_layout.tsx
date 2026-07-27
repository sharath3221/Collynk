import '../global.css';
import { useEffect, useState } from 'react';
import { DarkTheme, DefaultTheme, ThemeProvider, Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { View, ActivityIndicator, Image, Text } from 'react-native';
import { useColorScheme } from 'nativewind';
import { useAuthStore } from '../store/useAuthStore';
import { useProfileStore } from '../store/useProfileStore';

import { registerGlobals } from '@livekit/react-native';
import { LogBox } from 'react-native';

// Initialize WebRTC globals for LiveKit
registerGlobals();

// Ignore harmless LiveKit warnings
LogBox.ignoreLogs([
  'could not determine track dimensions',
  'NegotiationError: PC manager is closed'
]);

// Hide splash screen when ready
SplashScreen.preventAutoHideAsync();

function AuthGuard({ children }: { children: React.ReactNode }) {
  const { session, loading: authLoading, initializeAuthListener } = useAuthStore();
  const { profile, loading: profileLoading, fetchProfile, clearProfile } = useProfileStore();
  const [isReady, setIsReady] = useState(false);
  
  const segments = useSegments();
  const router = useRouter();

  // Initialize the Supabase auth listener once when the app mounts
  useEffect(() => {
    const unsubscribe = initializeAuthListener();
    return () => {
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, [initializeAuthListener]);

  // Fetch profile when session changes
  useEffect(() => {
    if (session?.user.id) {
      fetchProfile(session.user.id).then(() => setIsReady(true));
    } else if (!authLoading) {
      clearProfile();
      setIsReady(true);
    }
  }, [session, authLoading]);

  // Routing logic
  useEffect(() => {
    if (!isReady || authLoading) return;

    const inAuthGroup = segments[0] === '(auth)';
    const isCreateProfile = segments[1] === 'create-profile';

    if (!session && !inAuthGroup) {
      // Not authenticated -> Login
      router.replace('/login');
    } else if (session) {
      if (!profile && !profileLoading && !isCreateProfile) {
        // Authenticated but no profile -> Create Profile
        router.replace('/create-profile');
      } else if (profile && (inAuthGroup || (segments as string[]).length === 0)) {
        // Authenticated with profile trying to access auth/root -> Home
        router.replace('/(tabs)/home');
      }
    }
    
    if (isReady && !authLoading && !profileLoading) {
      SplashScreen.hideAsync();
    }
  }, [session, profile, authLoading, profileLoading, isReady, segments, router]);

  // Hide native splash immediately so our custom one shows
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  if (authLoading || !isReady || (session && profileLoading)) {
    return (
      <View style={{ flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
        <Image 
          source={require('../../assets/images/logo.png')} 
          style={{ width: 200, height: 200, resizeMode: 'contain' }} 
        />
        <Text style={{ marginTop: 24, fontSize: 18, fontWeight: 'bold', color: '#4648d4', letterSpacing: 2 }}>
          talk .connect .grow
        </Text>
        <ActivityIndicator size="small" color="#4648d4" style={{ marginTop: 24 }} />
      </View>
    );
  }

  return children;
}

export default function RootLayout() {
  const { colorScheme } = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : DefaultTheme;
  
  return (
    <ThemeProvider value={theme}>
      <AuthGuard>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="story-viewer" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        </Stack>
      </AuthGuard>
    </ThemeProvider>
  );
}
