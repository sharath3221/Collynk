import { MaterialIcons } from '@expo/vector-icons';
import { AudioSession, LiveKitRoom, useRoomContext, VideoView } from '@livekit/react-native';
import { Track } from 'livekit-client';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View, PermissionsAndroid, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CallService } from '../../services/call.service';
import { useAuthStore } from '../../store/useAuthStore';
import { useMatchStore } from '../../store/useMatchStore';

const CALL_DURATION_SECONDS = 300; // 5 minutes

export default function VideoCallScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { matchId } = useMatchStore();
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
          await PermissionsAndroid.requestMultiple([
            PermissionsAndroid.PERMISSIONS.CAMERA,
            PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
          ]);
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

  const handleEndCall = () => {
    // Navigate to feedback
    router.replace('/call/feedback');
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
        <Text className="text-[16px] text-outline mt-4">Connecting to secure video room...</Text>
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
      video={true}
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
  const [isToggling, setIsToggling] = useState(false);
  const [tracksUpdated, setTracksUpdated] = useState(0);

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

  // Force re-renders when tracks change so VideoView actually displays them
  const [tracksUpdated, setTracksUpdated] = useState(0);

  useEffect(() => {
    const triggerRender = () => setTracksUpdated((prev) => prev + 1);
    
    room.on('localTrackPublished', triggerRender);
    room.on('localTrackUnpublished', triggerRender);
    room.on('trackSubscribed', triggerRender);
    room.on('trackUnsubscribed', triggerRender);
    room.on('participantConnected', triggerRender);
    
    room.localParticipant.on('trackMuted', triggerRender);
    room.localParticipant.on('trackUnmuted', triggerRender);
    room.localParticipant.on('localTrackPublished', triggerRender);
    room.localParticipant.on('localTrackUnpublished', triggerRender);
    
    // Explicitly try to turn on camera if it's missing (helps on Android)
    if (!room.localParticipant.isCameraEnabled) {
      room.localParticipant.setCameraEnabled(true).catch(e => console.log('Auto camera err:', e));
    }
    
    return () => {
      room.off('localTrackPublished', triggerRender);
      room.off('localTrackUnpublished', triggerRender);
      room.off('trackSubscribed', triggerRender);
      room.off('trackUnsubscribed', triggerRender);
      room.off('participantConnected', triggerRender);
      
      room.localParticipant.off('trackMuted', triggerRender);
      room.localParticipant.off('trackUnmuted', triggerRender);
      room.localParticipant.off('localTrackPublished', triggerRender);
      room.localParticipant.off('localTrackUnpublished', triggerRender);
    };
  }, [room]);

  // Remote Participant Video Track
  const participants = Array.from(room.remoteParticipants.values());
  const remoteParticipant = participants[0];
  const remoteVideoPub = remoteParticipant?.getTrackPublication(Track.Source.Camera);
  const remoteVideoTrack = remoteVideoPub?.videoTrack;

  // Local Participant Video Track
  const localParticipant = room.localParticipant;
  const localVideoPub = localParticipant?.getTrackPublication(Track.Source.Camera);
  const localVideoTrack = localVideoPub?.videoTrack;
  
  // Always derive exact true state from LiveKit, NEVER use React state that can go out of sync
  const isVideoEnabled = localParticipant?.isCameraEnabled ?? false;
  const isMuted = !localParticipant?.isMicrophoneEnabled ?? true;

  const toggleMute = async () => {
    if (localParticipant && !isToggling) {
      setIsToggling(true);
      try {
        const newMutedState = !isMuted;
        await localParticipant.setMicrophoneEnabled(!newMutedState);
      } catch (error) {
        console.log("Failed to toggle mute:", error);
      } finally {
        setIsToggling(false);
      }
    }
  };

  const toggleVideo = async () => {
    if (localParticipant && !isToggling) {
      setIsToggling(true);
      try {
        const newVideoState = !isVideoEnabled;
        await localParticipant.setCameraEnabled(newVideoState);
      } catch (error) {
        console.log("Failed to toggle video:", error);
      } finally {
        setIsToggling(false);
      }
    }
  };

  return (
    <View className="flex-1 bg-[#1a1b1e]">
      
      {/* Remote Video (Top Half) */}
      <View className="flex-1 bg-black relative" style={{ paddingTop: topInset }}>
        {remoteVideoTrack ? (
          <VideoView videoTrack={remoteVideoTrack} style={{ flex: 1 }} objectFit="cover" />
        ) : (
          <View className="flex-1 items-center justify-center bg-[#1a1b1e]">
            <View className="w-24 h-24 bg-surface rounded-full items-center justify-center opacity-50">
              <MaterialIcons name="person" size={48} color="#ffffff" />
            </View>
            <Text className="text-white mt-4 opacity-50">Waiting for partner...</Text>
          </View>
        )}

        {/* Header Info Over Remote Video */}
        <View className="absolute w-full px-6 flex-row justify-between items-start z-10 pointer-events-none" style={{ top: topInset + 16 }}>
          <View className="px-4 py-1.5 rounded-full bg-black/50 backdrop-blur-md self-start">
            <Text className={`font-bold text-[16px] ${timeLeft < 60 ? 'text-error' : 'text-white'}`}>
              {formattedTime}
            </Text>
          </View>
        </View>
      </View>

      {/* Divider */}
      <View className="h-1 w-full bg-black z-20 shadow-xl" />

      {/* Local Video (Bottom Half) */}
      <View className="flex-1 bg-black relative">
        {localVideoTrack && isVideoEnabled ? (
          <VideoView videoTrack={localVideoTrack} style={{ flex: 1 }} objectFit="cover" />
        ) : (
          <View className="flex-1 items-center justify-center bg-[#1a1b1e]">
            <MaterialIcons name="videocam-off" size={64} color="#ffffff" opacity={0.5} />
          </View>
        )}

        {/* Icebreaker Card */}
        <View className="absolute top-4 left-0 right-0 px-6 z-10 pointer-events-none">
          <View className="bg-black/40 backdrop-blur-md p-4 rounded-3xl border border-white/20">
            <View className="flex-row items-center gap-2 mb-1">
              <MaterialIcons name="lightbulb" size={16} color="#f59e0b" />
              <Text className="text-[12px] font-bold text-white/70 uppercase tracking-widest">Icebreaker</Text>
            </View>
            <Text className="text-[16px] font-bold text-white leading-relaxed drop-shadow-md">
              {icebreaker}
            </Text>
          </View>
        </View>

        {/* Controls Area */}
        <View className="absolute bottom-10 w-full px-8 flex-row justify-between items-center z-10">
          <TouchableOpacity
            className={`w-14 h-14 rounded-full items-center justify-center backdrop-blur-md ${!isVideoEnabled ? 'bg-error' : 'bg-white/20'}`}
            onPress={toggleVideo}
          >
            <MaterialIcons name={isVideoEnabled ? "videocam" : "videocam-off"} size={28} color="#ffffff" />
          </TouchableOpacity>

          <TouchableOpacity
            className="w-20 h-20 bg-error rounded-[32px] items-center justify-center shadow-xl"
            onPress={onEndCall}
          >
            <MaterialIcons name="call-end" size={36} color="#ffffff" />
          </TouchableOpacity>

          <TouchableOpacity
            className={`w-14 h-14 rounded-full items-center justify-center backdrop-blur-md ${isMuted ? 'bg-error' : 'bg-white/20'}`}
            onPress={toggleMute}
          >
            <MaterialIcons name={isMuted ? "mic-off" : "mic"} size={28} color="#ffffff" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}
