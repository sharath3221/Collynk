import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, Image, ActivityIndicator, Alert } from 'react-native';
import { Svg, Path } from 'react-native-svg';
import { AuthService } from '../../services/auth.service';
import { LoginSchema, OtpSchema } from '../../core/validation/auth';
import { z } from 'zod';

function GoogleIcon() {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
      <Path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <Path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05" />
      <Path d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 12-4.53z" fill="#EA4335" />
    </Svg>
  );
}

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLogin = async () => {
    setErrorMsg(null);
    try {
      setLoading(true);
      await AuthService.signInWithPassword(email, password);
      // On success, Root Layout AuthGuard will automatically redirect
    } catch (error) {
      if (error instanceof z.ZodError) {
        setErrorMsg(error.issues[0].message);
      } else if (error instanceof Error) {
        setErrorMsg(error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View className="flex-1 items-center justify-center px-5 py-6 bg-surface">
      {/* Visual Atmosphere Elements */}
      <View pointerEvents="none" className="absolute top-0 right-0 -z-10 w-1/3 h-1/3 opacity-10 bg-primary rounded-full" />
      <View pointerEvents="none" className="absolute bottom-0 left-0 -z-10 w-1/4 h-1/4 opacity-10 bg-secondary rounded-full" />

      {/* Branding & Header Section */}
      <View className="items-center w-full max-w-md mb-6">
        <View className="w-16 h-16 rounded-2xl bg-white flex items-center justify-center p-2 mb-2 shadow-sm">
          <Image 
            source={{ uri: "https://lh3.googleusercontent.com/aida-public/AB6AXuCm8CS1C-Nea9gOOFRta7RYIfjmpXmaLKkh35JKldhZ1mYQoNR7zSd3W1KREXQpL8KncCYB6uySmqJ_BdxTbutcAooPLRRk0qWjO0cAtZjHvvBP-vbVpPtYkwjoIuZl4JmUiBckjjZgWMuA6KL2S_Fc1KEck_FTpmyCe-oFttpthVuAw_7X8_jcbja6zyvljoE1U9RN20XFKmXmYUVXrTseX-3IaXcpvJhjMGN4ZQceA59VwvG6TxSHrrJ6Jslq4k4QRVQ69x-j2Fg" }}
            className="w-full h-full"
            resizeMode="contain"
          />
        </View>
        <Text className="text-[26px] font-bold text-on-surface text-center mb-2">
          Join Campus Connect
        </Text>
        <Text className="text-[16px] text-outline text-center">
          The smart-social ecosystem for students to network, study, and thrive together.
        </Text>
      </View>

      {/* Authentication Card */}
      <View className="w-full max-w-md bg-white/60 border border-white/20 rounded-[32px] p-8 mb-6 shadow-sm">
        
        <View>
          <View className="mb-4">
            <Text className="text-[14px] font-semibold text-outline mb-2 px-1">University Email</Text>
            <TextInput 
              className={`w-full h-14 pl-4 pr-4 rounded-xl bg-white border ${errorMsg ? 'border-error' : 'border-surface-variant'} text-[16px]`}
              placeholder="you@university.edu"
              placeholderTextColor="#767586"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                setErrorMsg(null);
              }}
            />
          </View>

          <View className="mb-4">
            <Text className="text-[14px] font-semibold text-outline mb-2 px-1">Password</Text>
            <TextInput 
              className={`w-full h-14 pl-4 pr-4 rounded-xl bg-white border ${errorMsg ? 'border-error' : 'border-surface-variant'} text-[16px]`}
              placeholder="Enter your password"
              placeholderTextColor="#767586"
              secureTextEntry
              autoCapitalize="none"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                setErrorMsg(null);
              }}
            />
            {errorMsg && <Text className="text-[12px] text-error mt-1 px-1">{errorMsg}</Text>}
          </View>

          <View className="mt-2 space-y-4">
            <Pressable 
              className="w-full h-14 bg-primary items-center justify-center rounded-xl disabled:opacity-50 active:opacity-80"
              onPress={handleLogin}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text className="text-white font-bold text-[16px]">Log In</Text>
              )}
            </Pressable>

            <View className="flex-row items-center gap-4 py-2">
              <View className="h-[1px] flex-1 bg-outline-variant/30" />
              <Text className="text-[12px] text-outline uppercase tracking-widest">or</Text>
              <View className="h-[1px] flex-1 bg-outline-variant/30" />
            </View>

            <Pressable className="w-full h-14 bg-white border border-outline-variant/30 items-center justify-center flex-row gap-3 rounded-xl active:opacity-80">
              <GoogleIcon />
              <Text className="text-on-surface-variant font-bold text-[16px]">Continue with Google</Text>
            </Pressable>
          </View>
        </View>

        {/* Security Note */}
        <View className="bg-primary/5 rounded-2xl p-4 flex-row gap-4 items-start mt-6 border border-primary/10">
          <View className="flex-1 space-y-1">
            <Text className="text-[14px] font-bold text-primary mb-1">Student ID Verification</Text>
            <Text className="text-[12px] text-on-surface-variant leading-relaxed">
              To maintain a secure campus environment, all members must verify their status via institutional credentials.
            </Text>
          </View>
        </View>
      </View>

      {/* Footer Links */}
      <View className="w-full max-w-md items-center space-y-4">
        <Text className="text-[16px] text-outline mb-4">
          Already have an account? <Text className="text-primary font-bold">Log In</Text>
        </Text>
        <View className="flex-row gap-6">
          <Text className="text-[12px] text-outline-variant">Terms of Service</Text>
          <Text className="text-[12px] text-outline-variant">•</Text>
          <Text className="text-[12px] text-outline-variant">Privacy Policy</Text>
        </View>
      </View>
    </View>
  );
}
