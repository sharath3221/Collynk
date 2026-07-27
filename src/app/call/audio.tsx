import { MaterialIcons } from '@expo/vector-icons';
import { AudioSession, LiveKitRoom, useRoomContext } from '@livekit/react-native';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View, PermissionsAndroid, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CallService } from '../../services/call.service';
import { GamificationService } from '../../services/gamification.service';
import { useAuthStore } from '../../store/useAuthStore';
import { useMatchStore } from '../../store/useMatchStore';

const CALL_DURATION_SECONDS = 300; // 5 minutes

export default function VoiceCallScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { matchId, setGamificationResult } = useMatchStore();
  const { session } = useAuthStore();

  const [token, setToken] = useState<string | null>(null);
  const [wsUrl, setWsUrl] = useState<string | null>(null);
  const [icebreaker, setIcebreaker] = useState<string>('What is your major?');
  const [timeLeft, setTimeLeft] = useState(CALL_DURATION_SECONDS);

  // Initialize Call
  useEffect(() => {
    async function setupCall() {
      if (!matchId || !session?.user.id) return;

      try {
        if (Platform.OS === 'android') {
          await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
          );
        }
        
        await AudioSession.startAudioSession();
        
        // Fetch Token & WS URL
        const { token: fetchedToken, wsUrl: fetchedWsUrl } = await CallService.fetchCallToken(matchId, session.user.id);
        setToken(fetchedToken);
        setWsUrl(fetchedWsUrl);

        // Fetch Icebreaker
        const prompt = await CallService.getRandomIcebreaker();
        setIcebreaker(prompt);
      } catch (error) {
        console.error("Failed to setup call", error);
      }
    }
    setupCall();

    return () => {
      AudioSession.stopAudioSession();
    };
  }, [matchId, session?.user.id]);

  // Timer logic
  useEffect(() => {
    // Only start timer when connected (token available)
    if (!token) return;

    const timerInterval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timerInterval);
          handleEndCall();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timerInterval);
  }, [token]);

  const handleEndCall = async () => {
    // Navigate to feedback immediately so UI doesn't hang
    router.replace('/call/feedback');
    
    // In background, complete conversation for gamification XP
    if (matchId) {
      try {
        const result = await GamificationService.completeConversation(matchId);
        if (result.gamification) {
          setGamificationResult(result.gamification);
        }
      } catch (e) {
        console.error('Failed to complete conversation for Gamification:', e);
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
      <View className="flex-1 bg-surface items-center justify-center" style={{ paddingTop: insets.top }}>
        <ActivityIndicator size="large" color="#4648d4" />
        <Text className="text-[16px] text-outline mt-4">Connecting to secure room...</Text>
      </View>
    );
  }

  // LiveKit requires AudioSession configuration on native
  return (
    <LiveKitRoom
      serverUrl={wsUrl}
      token={token}
      connect={true}
      audio={true}
      video={false}
    >
      <CallUI
        timeLeft={timeLeft}
        formattedTime={formatTime(timeLeft)}
        icebreaker={icebreaker}
        onEndCall={handleEndCall}
        topInset={insets.top}
      />
    </LiveKitRoom>
  );
}

// Inner Component that has access to LiveKit hooks
function CallUI({ timeLeft, formattedTime, icebreaker, onEndCall, topInset }: { timeLeft: number, formattedTime: string, icebreaker: string, onEndCall: () => void, topInset: number }) {
  const room = useRoomContext();
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaker, setIsSpeaker] = useState(false); // Simulated state for MVP

  // End call if the other participant leaves
  useEffect(() => {
    const handleParticipantDisconnected = () => {
      onEndCall();
    };
    room.on('participantDisconnected', handleParticipantDisconnected);
    
    return () => {
      room.off('participantDisconnected', handleParticipantDisconnected);
    };
  }, [room, onEndCall]);

  const toggleMute = async () => {
    if (room.localParticipant) {
      const newMutedState = !isMuted;
      await room.localParticipant.setMicrophoneEnabled(!newMutedState);
      setIsMuted(newMutedState);
    }
  };

  const toggleSpeaker = () => {
    setIsSpeaker(!isSpeaker);
    // In a real implementation, you'd use react-native-incall-manager or Expo Audio to route audio
  };

  return (
    <View className="flex-1 bg-surface-variant" style={{ paddingTop: topInset }}>
      {/* Header */}
      <View className="px-6 py-4 items-center">
        <View className="px-4 py-1.5 rounded-full bg-error/10 mb-2">
          <Text className={`font-bold text-[18px] ${timeLeft < 60 ? 'text-error' : 'text-on-surface'}`}>
            {formattedTime}
          </Text>
        </View>
        <Text className="text-[14px] text-outline tracking-widest uppercase font-semibold">Anonymous Call</Text>
      </View>

      {/* Visualizer / Avatar Area */}
      <View className="flex-1 items-center justify-center relative">
        {/* Pulsing rings */}
        <View className="absolute w-64 h-64 bg-primary/5 rounded-full" />
        <View className="absolute w-48 h-48 bg-primary/10 rounded-full" />
        <View className="w-32 h-32 bg-primary rounded-full items-center justify-center shadow-xl border-4 border-white/20">
          <MaterialIcons name="person" size={64} color="#ffffff" />
        </View>

        {/* Connection Status */}
        <View className="mt-8 px-4 py-2 bg-white/50 rounded-full">
          <Text className="text-[14px] font-bold text-primary">Connected</Text>
        </View>
      </View>

      {/* Icebreaker Card */}
      <View className="px-6 mb-8">
        <View className="bg-white p-5 rounded-[24px] shadow-sm border border-white/40">
          <View className="flex-row items-center gap-2 mb-2">
            <MaterialIcons name="lightbulb" size={20} color="#f59e0b" />
            <Text className="text-[12px] font-bold text-outline uppercase tracking-widest">Icebreaker</Text>
          </View>
          <Text className="text-[18px] font-bold text-on-surface-variant leading-relaxed">
            {icebreaker}
          </Text>
        </View>
      </View>

      {/* Controls */}
      <View className="px-8 pb-10 flex-row justify-between items-center w-full max-w-sm self-center">

        <TouchableOpacity
          className={`w-14 h-14 rounded-full items-center justify-center ${isSpeaker ? 'bg-primary/20' : 'bg-surface'}`}
          onPress={toggleSpeaker}
        >
          <MaterialIcons name={isSpeaker ? "volume-up" : "volume-down"} size={28} color={isSpeaker ? "#4648d4" : "#464554"} />
        </TouchableOpacity>

        <TouchableOpacity
          className="w-20 h-20 bg-error rounded-[32px] items-center justify-center shadow-xl"
          onPress={onEndCall}
        >
          <MaterialIcons name="call-end" size={36} color="#ffffff" />
        </TouchableOpacity>

        <TouchableOpacity
          className={`w-14 h-14 rounded-full items-center justify-center ${isMuted ? 'bg-error/20' : 'bg-surface'}`}
          onPress={toggleMute}
        >
          <MaterialIcons name={isMuted ? "mic-off" : "mic"} size={28} color={isMuted ? "#ba1a1a" : "#464554"} />
        </TouchableOpacity>

      </View>
    </View>
  );
}
