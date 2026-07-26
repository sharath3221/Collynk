import {
  LiveKitRoom,
  useLocalParticipant,
  useTracks,
  VideoTrack,
  isTrackReference,
  useConnectionState,
  AudioSession,
  useRoomContext,
  useParticipants,
} from '@livekit/react-native';
import { Track, ConnectionState, RoomEvent } from 'livekit-client';
import { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Platform,
  PermissionsAndroid,
  AppState,
  StyleSheet,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

// ═══════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════
type CallType = 'audio' | 'video';
type CallStatus = 'connecting' | 'connected' | 'reconnecting' | 'ended' | 'failed';

interface CallScreenProps {
  roomName: string;
  token: string;
  wsUrl: string;
  callType?: CallType;
  callDurationSeconds?: number;
  onCallEnd: (durationSeconds: number) => void;
}

// ═══════════════════════════════════════════════════
// MAIN CALL SCREEN
// Wrap this with your LiveKitRoom provider
// ═══════════════════════════════════════════════════
export function CallScreen({
  roomName,
  token,
  wsUrl,
  callType = 'video',
  callDurationSeconds = 300,
  onCallEnd,
}: CallScreenProps) {
  const [isReady, setIsReady] = useState(false);
  const [callStatus, setCallStatus] = useState<CallStatus>('connecting');

  // Step 1: Request permissions and start audio session
  useEffect(() => {
    (async () => {
      try {
        if (Platform.OS === 'android') {
          const grants = await PermissionsAndroid.requestMultiple([
            PermissionsAndroid.PERMISSIONS.CAMERA,
            PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
          ]);
          const allGranted = Object.values(grants).every(
            (v) => v === PermissionsAndroid.RESULTS.GRANTED
          );
          if (!allGranted) {
            console.warn('[Call] Required permissions not granted');
          }
        }
        await AudioSession.startAudioSession();
        setIsReady(true);
      } catch (e) {
        console.error('[Call] Setup error:', e);
        setCallStatus('failed');
      }
    })();

    return () => {
      AudioSession.stopAudioSession();
    };
  }, []);

  if (!isReady) {
    return (
      <View style={styles.centered}>
        <Text style={styles.statusText}>Preparing call...</Text>
      </View>
    );
  }

  if (callStatus === 'failed') {
    return (
      <View style={styles.centered}>
        <MaterialIcons name="error-outline" size={48} color="#ef4444" />
        <Text style={styles.errorText}>Could not connect. Please try again.</Text>
        <TouchableOpacity style={styles.endButton} onPress={() => onCallEnd(0)}>
          <Text style={{ color: '#fff' }}>Dismiss</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <LiveKitRoom
      serverUrl={wsUrl}
      token={token}
      connect={true}
      audio={true}
      video={callType === 'video'}
      options={{
        adaptiveStream: false,   // Prevents iOS dimension warning
        dynacast: false,         // Stable codec negotiation
        // ICE servers: LiveKit + Coturn provide these via token
      }}
    >
      <CallUI
        roomName={roomName}
        callType={callType}
        callDurationSeconds={callDurationSeconds}
        callStatus={callStatus}
        setCallStatus={setCallStatus}
        onCallEnd={onCallEnd}
      />
    </LiveKitRoom>
  );
}

// ═══════════════════════════════════════════════════
// CALL UI (runs inside LiveKitRoom context)
// ═══════════════════════════════════════════════════
function CallUI({
  roomName,
  callType,
  callDurationSeconds,
  callStatus,
  setCallStatus,
  onCallEnd,
}: {
  roomName: string;
  callType: CallType;
  callDurationSeconds: number;
  callStatus: CallStatus;
  setCallStatus: (s: CallStatus) => void;
  onCallEnd: (duration: number) => void;
}) {
  const room = useRoomContext();
  const connectionState = useConnectionState();
  const { localParticipant, isCameraEnabled, isMicrophoneEnabled } = useLocalParticipant();
  const participants = useParticipants();

  const [isSpeakerOn, setIsSpeakerOn] = useState(true);
  const [isTogglingCamera, setIsTogglingCamera] = useState(false);
  const [isTogglingMic, setIsTogglingMic] = useState(false);
  const [isFrontCamera, setIsFrontCamera] = useState(true);
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [timeLeft, setTimeLeft] = useState(callDurationSeconds);

  const callStartRef = useRef<number | null>(null);
  const hasEndedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setInterval>>();

  // All camera tracks (local + remote)
  const cameraTracks = useTracks(
    [{ source: Track.Source.Camera, withPlaceholder: true }],
    { onlySubscribed: false }
  );
  const localCameraTrack = cameraTracks.find((t) => t.participant.isLocal);
  const remoteCameraTrack = cameraTracks.find((t) => !t.participant.isLocal);

  // ── Connection state tracking ──
  useEffect(() => {
    switch (connectionState) {
      case ConnectionState.Connecting:
        setCallStatus('connecting');
        break;
      case ConnectionState.Connected:
        setCallStatus('connected');
        if (!callStartRef.current) {
          callStartRef.current = Date.now();
        }
        break;
      case ConnectionState.Reconnecting:
        setCallStatus('reconnecting');
        break;
      case ConnectionState.Disconnected:
        endCall();
        break;
    }
  }, [connectionState]);

  // ── Timer: count elapsed + count down ──
  useEffect(() => {
    if (connectionState !== ConnectionState.Connected) return;

    timerRef.current = setInterval(() => {
      setTimeElapsed((prev) => prev + 1);
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          endCall();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timerRef.current);
  }, [connectionState]);

  // ── Handle other participant leaving ──
  useEffect(() => {
    const handleLeft = () => {
      // Give 20s for reconnection before ending
      setTimeout(() => {
        if (participants.filter((p) => !p.isLocal).length === 0) {
          endCall();
        }
      }, 20_000);
    };

    room.on(RoomEvent.ParticipantDisconnected, handleLeft);
    return () => { room.off(RoomEvent.ParticipantDisconnected, handleLeft); };
  }, [room, participants]);

  // ── Handle app going to background ──
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        // Disable camera in background (iOS requirement)
        localParticipant?.setCameraEnabled(false).catch(() => {});
      } else if (state === 'active') {
        // Re-enable camera when returning
        if (callType === 'video' && isCameraEnabled !== false) {
          localParticipant?.setCameraEnabled(true).catch(() => {});
        }
      }
    });
    return () => sub.remove();
  }, [localParticipant, callType]);

  // ── End call ──
  const endCall = useCallback(() => {
    if (hasEndedRef.current) return;
    hasEndedRef.current = true;
    clearInterval(timerRef.current);
    const duration = callStartRef.current
      ? Math.round((Date.now() - callStartRef.current) / 1000)
      : 0;
    room.disconnect();
    onCallEnd(duration);
  }, [room, onCallEnd]);

  // ── Toggle Camera ──
  const toggleCamera = async () => {
    if (isTogglingCamera || !localParticipant) return;
    setIsTogglingCamera(true);
    try {
      await localParticipant.setCameraEnabled(!isCameraEnabled);
    } catch (e) {
      console.error('[Call] Camera toggle failed:', e);
    } finally {
      setIsTogglingCamera(false);
    }
  };

  // ── Toggle Microphone ──
  const toggleMic = async () => {
    if (isTogglingMic || !localParticipant) return;
    setIsTogglingMic(true);
    try {
      await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
    } catch (e) {
      console.error('[Call] Mic toggle failed:', e);
    } finally {
      setIsTogglingMic(false);
    }
  };

  // ── Switch Camera (front ↔ back) ──
  const switchCamera = async () => {
    if (!localParticipant) return;
    try {
      await localParticipant.switchActiveDevice('videoinput');
      setIsFrontCamera((prev) => !prev);
    } catch (e) {
      console.error('[Call] Camera switch failed:', e);
    }
  };

  // ── Toggle Speaker ──
  const toggleSpeaker = async () => {
    try {
      if (Platform.OS === 'ios') {
        if (isSpeakerOn) {
          await AudioSession.configureAudio({ iosCategory: 'PlayAndRecord', iosMode: 'VoiceChat' });
        } else {
          await AudioSession.configureAudio({ iosCategory: 'PlayAndRecord', iosMode: 'VideoChat' });
        }
      }
      setIsSpeakerOn((prev) => !prev);
    } catch (e) {
      console.error('[Call] Speaker toggle failed:', e);
    }
  };

  const formatTime = (s: number) =>
    `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

  const isConnected = connectionState === ConnectionState.Connected;
  const isMuted = !isMicrophoneEnabled;

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {/* ── Status Banner ── */}
      {!isConnected && (
        <View style={styles.statusBanner}>
          <Text style={styles.statusBannerText}>
            {callStatus === 'reconnecting' ? '⚡ Reconnecting...' : '🔄 Connecting...'}
          </Text>
        </View>
      )}

      {/* ── Remote Video (top half) ── */}
      <View style={{ flex: 1 }}>
        {isConnected && remoteCameraTrack && isTrackReference(remoteCameraTrack) ? (
          <VideoTrack trackRef={remoteCameraTrack} style={{ flex: 1 }} />
        ) : (
          <View style={[styles.centered, { flex: 1, backgroundColor: '#1a1b1e' }]}>
            <View style={styles.avatarCircle}>
              <MaterialIcons name="person" size={48} color="#fff" />
            </View>
            <Text style={styles.waitingText}>
              {isConnected ? 'Partner camera is off' : 'Waiting for partner...'}
            </Text>
          </View>
        )}

        {/* Timer overlay */}
        <View style={styles.timerOverlay}>
          <Text style={[styles.timerText, { color: timeLeft < 60 ? '#ef4444' : '#fff' }]}>
            {formatTime(timeLeft)}
          </Text>
          <Text style={styles.elapsedText}>Call time: {formatTime(timeElapsed)}</Text>
        </View>
      </View>

      {/* ── Divider ── */}
      <View style={{ height: 2, backgroundColor: '#000' }} />

      {/* ── Local Video (bottom half) ── */}
      <View style={{ flex: 1 }}>
        {isConnected && localCameraTrack && isTrackReference(localCameraTrack) && isCameraEnabled ? (
          <VideoTrack trackRef={localCameraTrack} style={{ flex: 1 }} mirror={isFrontCamera} />
        ) : (
          <View style={[styles.centered, { flex: 1, backgroundColor: '#111' }]}>
            <MaterialIcons name="videocam-off" size={48} color="#444" />
            <Text style={{ color: '#555', marginTop: 8 }}>Your camera is off</Text>
          </View>
        )}

        {/* Controls */}
        <View style={styles.controls}>
          {/* Switch Camera */}
          <TouchableOpacity style={styles.controlBtn} onPress={switchCamera}>
            <MaterialIcons name="flip-camera-ios" size={26} color="#fff" />
          </TouchableOpacity>

          {/* Toggle Camera */}
          <TouchableOpacity
            style={[styles.controlBtn, !isCameraEnabled && styles.controlBtnActive]}
            onPress={toggleCamera}
          >
            <MaterialIcons
              name={isCameraEnabled ? 'videocam' : 'videocam-off'}
              size={26}
              color="#fff"
            />
          </TouchableOpacity>

          {/* END CALL */}
          <TouchableOpacity style={styles.endButton} onPress={endCall}>
            <MaterialIcons name="call-end" size={34} color="#fff" />
          </TouchableOpacity>

          {/* Toggle Mic */}
          <TouchableOpacity
            style={[styles.controlBtn, isMuted && styles.controlBtnActive]}
            onPress={toggleMic}
          >
            <MaterialIcons name={isMuted ? 'mic-off' : 'mic'} size={26} color="#fff" />
          </TouchableOpacity>

          {/* Speaker */}
          <TouchableOpacity
            style={[styles.controlBtn, isSpeakerOn && styles.controlBtnSpeakerOn]}
            onPress={toggleSpeaker}
          >
            <MaterialIcons name={isSpeakerOn ? 'volume-up' : 'volume-off'} size={26} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

// ═══════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════
const styles = StyleSheet.create({
  centered: { alignItems: 'center', justifyContent: 'center' },
  statusText: { color: '#888', fontSize: 16, marginTop: 12 },
  errorText: { color: '#ef4444', fontSize: 16, marginTop: 12, textAlign: 'center', paddingHorizontal: 24 },
  waitingText: { color: '#fff', marginTop: 12, opacity: 0.5 },

  statusBanner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 99,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingVertical: 8,
    alignItems: 'center',
  },
  statusBannerText: { color: '#fff', fontSize: 14, fontWeight: '600' },

  avatarCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#2a2b2e',
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.6,
  },

  timerOverlay: {
    position: 'absolute',
    top: 20,
    left: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  timerText: { fontWeight: 'bold', fontSize: 18 },
  elapsedText: { color: 'rgba(255,255,255,0.6)', fontSize: 11, marginTop: 1 },

  controls: {
    position: 'absolute',
    bottom: 32,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  controlBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlBtnActive: { backgroundColor: '#ef4444' },
  controlBtnSpeakerOn: { backgroundColor: 'rgba(70,72,212,0.7)' },
  endButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#ef4444',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#ef4444',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 8,
  },
});
