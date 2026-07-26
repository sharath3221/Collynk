/**
 * useLiveKitCall — Campus Connect
 *
 * Manages the full call lifecycle:
 *   Outgoing call → create room → send FCM → wait for callee
 *   Incoming call → receive FCM → accept/reject → join room
 *   Call state:    idle → ringing → in-call → ended
 *
 * Usage:
 *   const call = useLiveKitCall();
 *   call.startCall({ targetUserId, targetFcmToken, callerName, callType });
 *   call.acceptCall({ roomName });
 *   call.rejectCall();
 *   call.endCall();
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import messaging from '@react-native-firebase/messaging';
import { useAuthStore } from '../store/useAuthStore';
import { CallService } from '../services/call.service';

// ─── Types ───────────────────────────────────────
export type CallType = 'audio' | 'video';

export type CallState =
  | 'idle'
  | 'outgoing_ringing'   // Caller is waiting for callee to pick up
  | 'incoming_ringing'   // Callee received push, showing accept/reject UI
  | 'in_call'
  | 'ended'
  | 'missed'
  | 'rejected';

export interface CallInfo {
  roomName: string;
  token: string;
  wsUrl: string;
  callType: CallType;
  callerId?: string;
  callerName?: string;
  startedAt?: number;
}

// ─── Hook ─────────────────────────────────────────
export function useLiveKitCall() {
  const { session } = useAuthStore();
  const [callState, setCallState] = useState<CallState>('idle');
  const [callInfo, setCallInfo] = useState<CallInfo | null>(null);
  const [callDuration, setCallDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Ringing timeout — auto-reject after 45 seconds
  const ringTimeoutRef = useRef<ReturnType<typeof setTimeout>>();

  const clearRingTimeout = () => {
    if (ringTimeoutRef.current) {
      clearTimeout(ringTimeoutRef.current);
      ringTimeoutRef.current = undefined;
    }
  };

  // ── Start ring timeout (outgoing) ──
  const startOutgoingTimeout = useCallback(() => {
    ringTimeoutRef.current = setTimeout(() => {
      setCallState('missed');
      setCallInfo(null);
    }, 45_000);
  }, []);

  // ── FCM: Listen for incoming call push notifications ──
  useEffect(() => {
    // App is open (foreground message)
    const unsubFg = messaging().onMessage(async (remoteMessage) => {
      if (remoteMessage.data?.type === 'incoming_call') {
        handleIncomingCallData(remoteMessage.data);
      }
    });

    // App opened FROM push (background/quit)
    messaging()
      .getInitialNotification()
      .then((remoteMessage) => {
        if (remoteMessage?.data?.type === 'incoming_call') {
          handleIncomingCallData(remoteMessage.data);
        }
      });

    return () => {
      unsubFg();
      clearRingTimeout();
    };
  }, []);

  function handleIncomingCallData(data: Record<string, string>) {
    clearRingTimeout();
    setCallInfo({
      roomName: data.roomName,
      token: '',  // Token fetched on accept
      wsUrl: '',
      callType: (data.callType as CallType) || 'video',
      callerId: data.callerId,
      callerName: data.callerName,
    });
    setCallState('incoming_ringing');

    // Auto-miss if not answered in 45s
    ringTimeoutRef.current = setTimeout(() => {
      setCallState('missed');
      setCallInfo(null);
    }, 45_000);
  }

  // ── Start an outgoing call ──
  const startCall = useCallback(async ({
    targetUserId,
    targetFcmToken,
    callerName,
    callType = 'video',
  }: {
    targetUserId: string;
    targetFcmToken?: string;
    callerName?: string;
    callType?: CallType;
  }) => {
    if (!session?.user?.id) return;
    setError(null);

    try {
      setCallState('outgoing_ringing');

      const { roomName, token, wsUrl } = await CallService.createRoom({
        targetUserId,
        targetFcmToken,
        callerName,
        callType,
      });

      setCallInfo({
        roomName,
        token,
        wsUrl,
        callType,
        startedAt: Date.now(),
      });

      startOutgoingTimeout();
    } catch (e: any) {
      setError(e?.message || 'Failed to start call');
      setCallState('idle');
    }
  }, [session, startOutgoingTimeout]);

  // ── Accept an incoming call ──
  const acceptCall = useCallback(async () => {
    if (!callInfo?.roomName || !session?.user?.id) return;
    clearRingTimeout();

    try {
      const { token, wsUrl } = await CallService.joinRoom({
        roomName: callInfo.roomName,
      });

      setCallInfo((prev) => prev ? { ...prev, token, wsUrl, startedAt: Date.now() } : null);
      setCallState('in_call');
    } catch (e: any) {
      setError(e?.message || 'Failed to join call');
      setCallState('idle');
    }
  }, [callInfo, session]);

  // ── Reject incoming call ──
  const rejectCall = useCallback(() => {
    clearRingTimeout();
    setCallState('rejected');
    setCallInfo(null);
    // Optionally: notify backend so caller knows
  }, []);

  // ── End ongoing call ──
  const endCall = useCallback(async (duration: number) => {
    clearRingTimeout();
    setCallDuration(duration);

    if (callInfo?.roomName) {
      try {
        await CallService.endCall({ roomName: callInfo.roomName });
      } catch (e) {
        // Best effort — room may already be deleted
      }
    }

    setCallState('ended');
    setCallInfo(null);
  }, [callInfo]);

  // ── Reset to idle (after showing ended/missed UI) ──
  const reset = useCallback(() => {
    setCallState('idle');
    setCallInfo(null);
    setCallDuration(0);
    setError(null);
  }, []);

  return {
    callState,
    callInfo,
    callDuration,
    error,
    startCall,
    acceptCall,
    rejectCall,
    endCall,
    reset,
  };
}
