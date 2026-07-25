import { MaterialIcons } from '@expo/vector-icons';
import {
  AudioSession,
  LiveKitRoom,
  useRoomContext,
  useLocalParticipant,
  useTracks,
  VideoTrack,
  isTrackReference,
  useConnectionState,
} from '@livekit/react-native';
import { Track, ConnectionState } from 'livekit-client';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Text,
  TouchableOpacity,
  View,
  PermissionsAndroid,
  Platform,
} from 'react-native';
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
  const hasNavigated = useRef(false);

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
        const { token: fetchedToken, wsUrl: fetchedWsUrl } = await CallService.fetchCallToken(matchId, session.user.id);
        setToken(fetchedToken);
        setWsUrl(fetchedWsUrl);
        const prompt = await CallService.getRandomIcebreaker();
        setIcebreaker(prompt);
      } catch (error) {
        console.error('Failed to setup call', error);
      }
    }
    setupCall();
    return () => { AudioSession.stopAudioSession(); };
  }, [matchId, session?.user.id]);

  const handleEndCall = () => {
    if (hasNavigated.current) return;
    hasNavigated.current = true;
    router.replace('/call/feedback');
  };

  // Timer — navigate via separate effect, never inside state updater
  useEffect(() => {
    if (!token) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [token]);

  useEffect(() => {
    if (timeLeft === 0) handleEndCall();
  }, [timeLeft]);

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

  if (!token || !wsUrl) {
    return (
      <View style={{ flex: 1, backgroundColor: '#1a1b1e', alignItems: 'center', justifyContent: 'center', paddingTop: insets.top }}>
        <ActivityIndicator size="large" color="#4648d4" />
        <Text style={{ color: '#888', marginTop: 16, fontSize: 16 }}>Connecting to secure video room...</Text>
      </View>
    );
  }

  return (
    <LiveKitRoom
      serverUrl={wsUrl}
      token={token}
      connect={true}
      audio={true}
      video={true}
      options={{
        adaptiveStream: false, // Prevents "could not determine track dimensions" warning on iOS
        dynacast: false,       // Disable dynamic codec switching to keep video stable
      }}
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

function CallUI({
  timeLeft,
  formattedTime,
  icebreaker,
  onEndCall,
  topInset,
}: {
  timeLeft: number;
  formattedTime: string;
  icebreaker: string;
  onEndCall: () => void;
  topInset: number;
}) {
  const room = useRoomContext();
  const connectionState = useConnectionState();
  const isConnected = connectionState === ConnectionState.Connected;
  const { localParticipant, isCameraEnabled, isMicrophoneEnabled } = useLocalParticipant();

  // Get ALL camera tracks including local unpublished placeholders
  const cameraTracks = useTracks(
    [{ source: Track.Source.Camera, withPlaceholder: true }],
    { onlySubscribed: false }
  );

  const localTrackRef = cameraTracks.find((t) => t.participant.isLocal);
  const remoteTrackRef = cameraTracks.find((t) => !t.participant.isLocal);

  const isVideoEnabled = isCameraEnabled;
  const isMuted = !isMicrophoneEnabled;
  const [isToggling, setIsToggling] = useState(false);

  useEffect(() => {
    room.on('participantDisconnected', onEndCall);
    return () => { room.off('participantDisconnected', onEndCall); };
  }, [room, onEndCall]);

  const toggleMute = async () => {
    if (!localParticipant || isToggling) return;
    setIsToggling(true);
    try { await localParticipant.setMicrophoneEnabled(isMuted); }
    catch (e) { console.log('Mute toggle error:', e); }
    finally { setIsToggling(false); }
  };

  const toggleVideo = async () => {
    if (!localParticipant || isToggling) return;
    setIsToggling(true);
    try { await localParticipant.setCameraEnabled(!isVideoEnabled); }
    catch (e) { console.log('Video toggle error:', e); }
    finally { setIsToggling(false); }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#1a1b1e' }}>

      {/* ── Remote Video (Top Half) ── */}
      <View style={{ flex: 1, backgroundColor: '#000', paddingTop: topInset }}>
        {isConnected && remoteTrackRef && isTrackReference(remoteTrackRef) ? (
          <VideoTrack trackRef={remoteTrackRef} style={{ flex: 1 }} />
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1a1b1e' }}>
            <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: '#2a2b2e', alignItems: 'center', justifyContent: 'center', opacity: 0.5 }}>
              <MaterialIcons name="person" size={48} color="#fff" />
            </View>
            <Text style={{ color: '#fff', marginTop: 16, opacity: 0.5 }}>Waiting for partner...</Text>
          </View>
        )}
        {/* Timer overlay */}
        <View style={{ position: 'absolute', top: topInset + 16, left: 24 }}>
          <View style={{ paddingHorizontal: 16, paddingVertical: 6, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.5)' }}>
            <Text style={{ fontWeight: 'bold', fontSize: 16, color: timeLeft < 60 ? '#ef4444' : '#fff' }}>
              {formattedTime}
            </Text>
          </View>
        </View>
      </View>

      {/* ── Divider ── */}
      <View style={{ height: 2, backgroundColor: '#000' }} />

      {/* ── Local Video (Bottom Half) ── */}
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        {isConnected && localTrackRef && isTrackReference(localTrackRef) ? (
          <VideoTrack trackRef={localTrackRef} style={{ flex: 1 }} mirror={true} />
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1a1b1e' }}>
            <MaterialIcons name="videocam-off" size={64} color="#ffffff" style={{ opacity: 0.5 }} />
          </View>
        )}

        {/* Icebreaker Card */}
        <View style={{ position: 'absolute', top: 16, left: 24, right: 24 }} pointerEvents="none">
          <View style={{ backgroundColor: 'rgba(0,0,0,0.5)', padding: 16, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <MaterialIcons name="lightbulb" size={16} color="#f59e0b" />
              <Text style={{ fontSize: 11, fontWeight: 'bold', color: 'rgba(255,255,255,0.6)', letterSpacing: 2 }}>ICEBREAKER</Text>
            </View>
            <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#fff', lineHeight: 24 }}>{icebreaker}</Text>
          </View>
        </View>

        {/* Controls */}
        <View style={{ position: 'absolute', bottom: 40, left: 0, right: 0, paddingHorizontal: 32, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <TouchableOpacity
            style={{ width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: !isVideoEnabled ? '#ef4444' : 'rgba(255,255,255,0.2)' }}
            onPress={toggleVideo}
          >
            <MaterialIcons name={isVideoEnabled ? 'videocam' : 'videocam-off'} size={28} color="#fff" />
          </TouchableOpacity>

          <TouchableOpacity
            style={{ width: 80, height: 80, borderRadius: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ef4444' }}
            onPress={onEndCall}
          >
            <MaterialIcons name="call-end" size={36} color="#fff" />
          </TouchableOpacity>

          <TouchableOpacity
            style={{ width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: isMuted ? '#ef4444' : 'rgba(255,255,255,0.2)' }}
            onPress={toggleMute}
          >
            <MaterialIcons name={isMuted ? 'mic-off' : 'mic'} size={28} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}
