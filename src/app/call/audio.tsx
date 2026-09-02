import { MaterialIcons } from '@expo/vector-icons';
import { AudioSession, LiveKitRoom, useRoomContext } from '@livekit/react-native';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View, PermissionsAndroid, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming, withSequence, useReducedMotion } from 'react-native-reanimated';
import { CallService } from '../../services/call.service';
import { GamificationService } from '../../services/gamification.service';
import { useAuthStore } from '../../store/useAuthStore';
import { useMatchStore } from '../../store/useMatchStore';
import { Colors } from '../../constants/design-tokens';

const CALL_DURATION_SECONDS = 300;

function PulsingAvatar() {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(0.4);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (shouldReduceMotion) return;
    scale.value = withRepeat(withTiming(1.3, { duration: 1500 }), -1, true);
    opacity.value = withRepeat(withTiming(0.1, { duration: 1500 }), -1, true);
  }, [shouldReduceMotion]);

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <View className="relative items-center justify-center">
      <Animated.View
        className="absolute w-40 h-40 rounded-full"
        style={[ringStyle, { backgroundColor: Colors.primary }]}
      />
      <View className="absolute w-48 h-48 rounded-full bg-primary/10" />
      <View className="w-32 h-32 bg-surface-container-lowest rounded-full items-center justify-center border-4 border-primary shadow-xl">
        <MaterialIcons name="person" size={64} color={Colors.primary} />
      </View>
    </View>
  );
}

export default function VoiceCallScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { matchId, setGamificationResult } = useMatchStore();
  const { session } = useAuthStore();

  const [token, setToken] = useState<string | null>(null);
  const [wsUrl, setWsUrl] = useState<string | null>(null);
  const [icebreaker, setIcebreaker] = useState<string>('What is your major?');
  const [timeLeft, setTimeLeft] = useState(CALL_DURATION_SECONDS);

  useEffect(() => {
    async function setupCall() {
      if (!matchId || !session?.user.id) return;
      try {
        if (Platform.OS === 'android') await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
        await AudioSession.startAudioSession();
        const { token: fetchedToken, wsUrl: fetchedWsUrl } = await CallService.fetchCallToken(matchId, session.user.id);
        setToken(fetchedToken);
        setWsUrl(fetchedWsUrl);
        const prompt = await CallService.getRandomIcebreaker();
        setIcebreaker(prompt);
      } catch (error) {
        console.error("Failed to setup call", error);
      }
    }
    setupCall();
    return () => { AudioSession.stopAudioSession(); };
  }, [matchId, session?.user.id]);

  useEffect(() => {
    if (!token) return;
    const timerInterval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) { clearInterval(timerInterval); handleEndCall(); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timerInterval);
  }, [token]);

  const handleEndCall = async () => {
    router.replace('/call/feedback');
    if (matchId) {
      try {
        const result = await GamificationService.completeConversation(matchId);
        if (result.gamification) setGamificationResult(result.gamification);
      } catch (e) {
        console.error('Failed to complete conversation:', e);
      }
    }
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  if (!token || !wsUrl) {
    return (
      <View className="flex-1 bg-background items-center justify-center" style={{ paddingTop: insets.top }}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text className="text-[15px] font-medium text-on-surface-variant mt-4">Connecting to secure room...</Text>
      </View>
    );
  }

  return (
    <LiveKitRoom serverUrl={wsUrl} token={token} connect={true} audio={true} video={false}>
      <CallUI timeLeft={timeLeft} formattedTime={formatTime(timeLeft)} icebreaker={icebreaker} onEndCall={handleEndCall} topInset={insets.top} />
    </LiveKitRoom>
  );
}

function CallUI({ timeLeft, formattedTime, icebreaker, onEndCall, topInset }: any) {
  const room = useRoomContext();
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaker, setIsSpeaker] = useState(false);

  useEffect(() => {
    const handleParticipantDisconnected = () => onEndCall();
    room.on('participantDisconnected', handleParticipantDisconnected);
    return () => { room.off('participantDisconnected', handleParticipantDisconnected); };
  }, [room, onEndCall]);

  const toggleMute = async () => {
    if (room.localParticipant) {
      const newMutedState = !isMuted;
      await room.localParticipant.setMicrophoneEnabled(!newMutedState);
      setIsMuted(newMutedState);
    }
  };

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: topInset }}>
      <View className="px-6 py-6 items-center">
        <View className={`px-5 py-2 rounded-full mb-3 ${timeLeft < 60 ? 'bg-error/20' : 'bg-surface-variant'}`}>
          <Text className={`font-extrabold text-[22px] tracking-wider ${timeLeft < 60 ? 'text-error' : 'text-on-surface'}`}>
            {formattedTime}
          </Text>
        </View>
        <View className="flex-row items-center gap-1.5">
          <View className="w-2 h-2 rounded-full bg-success" />
          <Text className="text-[13px] text-success font-bold tracking-widest uppercase">Anonymous Audio</Text>
        </View>
      </View>

      <View className="flex-1 items-center justify-center">
        <PulsingAvatar />
      </View>

      <View className="px-6 mb-10">
        <View className="bg-surface-container-lowest p-5 rounded-3xl border border-outline-variant/20 shadow-sm relative overflow-hidden">
          <View className="absolute top-0 left-0 right-0 h-1 bg-primary/20" />
          <View className="flex-row items-center gap-2 mb-3">
            <MaterialIcons name="lightbulb" size={20} color={Colors.warning} />
            <Text className="text-[12px] font-bold text-outline uppercase tracking-widest">Icebreaker</Text>
          </View>
          <Text className="text-[20px] font-bold text-on-surface leading-tight">{icebreaker}</Text>
        </View>
      </View>

      <View className="px-8 pb-12 flex-row justify-between items-center w-full max-w-[320px] self-center">
        <TouchableOpacity
          className={`w-14 h-14 rounded-full items-center justify-center ${isSpeaker ? 'bg-primary/20' : 'bg-surface-variant'}`}
          onPress={() => setIsSpeaker(!isSpeaker)}
        >
          <MaterialIcons name={isSpeaker ? "volume-up" : "volume-down"} size={28} color={isSpeaker ? Colors.primary : Colors.onSurfaceVariant} />
        </TouchableOpacity>

        <TouchableOpacity
          className="w-20 h-20 bg-error rounded-[32px] items-center justify-center shadow-lg"
          onPress={onEndCall}
        >
          <MaterialIcons name="call-end" size={36} color="#ffffff" />
        </TouchableOpacity>

        <TouchableOpacity
          className={`w-14 h-14 rounded-full items-center justify-center ${isMuted ? 'bg-error/20' : 'bg-surface-variant'}`}
          onPress={toggleMute}
        >
          <MaterialIcons name={isMuted ? "mic-off" : "mic"} size={28} color={isMuted ? Colors.error : Colors.onSurfaceVariant} />
        </TouchableOpacity>
      </View>
    </View>
  );
}
