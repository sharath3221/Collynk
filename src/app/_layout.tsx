import '../global.css';
import { useEffect, useState } from 'react';
import { DarkTheme, DefaultTheme, ThemeProvider, Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { View, ActivityIndicator, Image, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useColorScheme } from 'nativewind';
import { useAuthStore } from '../store/useAuthStore';
import { useProfileStore } from '../store/useProfileStore';
import { registerGlobals } from '@livekit/react-native';
import { LogBox } from 'react-native';
import { Brand, Colors } from '../constants/design-tokens';
import { supabase } from '../lib/supabase';

registerGlobals();
LogBox.ignoreLogs([
  'could not determine track dimensions',
  'NegotiationError: PC manager is closed'
]);

SplashScreen.preventAutoHideAsync();

function AuthGuard({ children }: { children: React.ReactNode }) {
  const { session, loading: authLoading, initializeAuthListener } = useAuthStore();
  const { profile, loading: profileLoading, fetchProfile, clearProfile } = useProfileStore();
  const [isReady, setIsReady] = useState(false);
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    const unsubscribe = initializeAuthListener();
    return () => { if (typeof unsubscribe === 'function') unsubscribe(); };
  }, [initializeAuthListener]);

  useEffect(() => {
    if (session?.user.id) {
      fetchProfile(session.user.id).then(() => {
        setIsReady(true);
      });
    } else if (!authLoading) {
      clearProfile();
      setIsReady(true);
    }
  }, [session, authLoading, fetchProfile, clearProfile]);

  useEffect(() => {
    if (!isReady || authLoading) return;
    const inAuthGroup = segments[0] === '(auth)';
    const isCreateProfile = segments[1] === 'create-profile';

    if (!session && !inAuthGroup) {
      router.replace('/login');
    } else if (session) {
      if (!profile && !profileLoading && !isCreateProfile) {
        router.replace('/create-profile');
      } else if (profile && (inAuthGroup || (segments as string[]).length === 0)) {
        router.replace('/(tabs)/home');
      }
    }
    
    if (isReady && !authLoading && !profileLoading) {
      SplashScreen.hideAsync();
    }
  }, [session, profile, authLoading, profileLoading, isReady, segments, router]);

  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  if (authLoading || !isReady) {
    return (
      <View style={{ flex: 1, backgroundColor: '#f9f9f9', alignItems: 'center', justifyContent: 'center' }}>
        <Image 
          source={require('../../assets/images/logo.png')} 
          style={{ width: 120, height: 120, resizeMode: 'contain', marginBottom: 24 }} 
        />
        <Text style={{ fontSize: 32, fontWeight: '800', color: Colors.primary, marginBottom: 8 }}>
          {Brand.name}
        </Text>
        <Text style={{ fontSize: 16, fontWeight: '600', color: Colors.outline, letterSpacing: 1 }}>
          {Brand.tagline}
        </Text>
        <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 48 }} />
      </View>
    );
  }

  return children;
}

export default function RootLayout() {
  const { colorScheme, setColorScheme } = useColorScheme();
  const theme = colorScheme === 'dark' ? DarkTheme : DefaultTheme;

  useEffect(() => {
    AsyncStorage.getItem('collynk_theme_preference')
      .then((savedTheme) => {
        if (savedTheme === 'dark' || savedTheme === 'light') {
          setColorScheme(savedTheme);
        }
      })
      .catch(() => {});
  }, [setColorScheme]);
  
  return (
    <ThemeProvider value={theme}>
      <AuthGuard>
        <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="(auth)/login" />
          <Stack.Screen name="(auth)/signup" />
          <Stack.Screen name="(auth)/create-profile" />
          <Stack.Screen name="story-viewer" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        </Stack>
      </AuthGuard>
    </ThemeProvider>
  );
}
