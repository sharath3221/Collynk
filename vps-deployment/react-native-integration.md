# React Native Integration Guide

This guide explains how to implement direct calling (incoming/outgoing) and LiveKit integration in your React Native (Expo) app using the latest `@livekit/react-native` SDK.

## 1. Firebase Cloud Messaging (FCM) Setup

To wake up devices when they receive a call, install the React Native Firebase Messaging SDK:

```bash
npx expo install @react-native-firebase/app @react-native-firebase/messaging
```

### Background Message Handler (`index.js` or `app.js`)
You must register the background handler early in your app lifecycle so it can receive calls even when the app is killed.

```javascript
import messaging from '@react-native-firebase/messaging';
import { router } from 'expo-router';

messaging().setBackgroundMessageHandler(async remoteMessage => {
  if (remoteMessage.data.type === 'incoming_call') {
    // Navigate to an Incoming Call screen
    router.push({
      pathname: '/call/incoming',
      params: { 
        roomName: remoteMessage.data.roomName,
        callerId: remoteMessage.data.callerId 
      }
    });
  }
});
```

## 2. Direct Calling Flow (React Native)

When User A wants to call User B, User A hits the backend to create the room, which triggers the FCM push to User B.

```javascript
// Function called when User A presses "Call User B"
const initiateCall = async (targetUserId) => {
  const roomName = `call_${Date.now()}`;
  
  // 1. Tell backend to create the room and send Push Notification
  await fetch('https://api.campusconnect.in/api/livekit/create-room', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${supabaseJwtToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      roomName,
      targetUserId,
      targetFcmToken: targetUserFcmToken // Fetched from Supabase profiles
    })
  });

  // 2. Fetch connection token for User A
  const res = await fetch('https://api.campusconnect.in/api/livekit/token', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${supabaseJwtToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ roomName })
  });
  const { token, wsUrl } = await res.json();

  // 3. Navigate to Video Room
  router.push(`/call/video?token=${token}&wsUrl=${wsUrl}`);
};
```

## 3. LiveKit Room Integration (`video.tsx`)

Wrap your UI in `<LiveKitRoom>` to handle connection and reconnection automatically.

```javascript
import { LiveKitRoom, useRoomContext } from '@livekit/react-native';

export default function VideoCallScreen({ token, wsUrl }) {
  return (
    <LiveKitRoom
      serverUrl={wsUrl}
      token={token}
      connect={true}
      audio={true}
      video={true}
    >
      <CallControls />
    </LiveKitRoom>
  );
}
```

## 4. Call Controls (Mute, Camera, Flip, Speaker)

Inside the `CallControls` component (a child of `LiveKitRoom`), you can manage hardware states.

```javascript
import { useRoomContext, VideoView } from '@livekit/react-native';
import { Track } from 'livekit-client';

function CallControls() {
  const room = useRoomContext();
  const localParticipant = room.localParticipant;
  
  // Mute / Unmute
  const toggleMute = async () => {
    const isMuted = !localParticipant.isMicrophoneEnabled;
    await localParticipant.setMicrophoneEnabled(isMuted);
  };

  // Enable / Disable Camera
  const toggleCamera = async () => {
    const isEnabled = localParticipant.isCameraEnabled;
    await localParticipant.setCameraEnabled(!isEnabled);
  };

  // Switch / Flip Camera (Front/Back)
  const flipCamera = async () => {
    const pub = localParticipant.getTrackPublication(Track.Source.Camera);
    const track = pub?.videoTrack;
    if (track) {
      await track.restartTrack({
        facingMode: track.getSettings().facingMode === 'user' ? 'environment' : 'user'
      });
    }
  };

  // Leave Room / End Call
  const endCall = async () => {
    await room.disconnect();
    
    // Optional: Tell backend to destroy the room immediately
    await fetch('https://api.campusconnect.in/api/livekit/end-call', {
       method: 'POST',
       // ... headers
       body: JSON.stringify({ roomName: room.name })
    });
    
    router.replace('/');
  };
  
  return (
    // Your UI Buttons mapping to these functions
  );
}
```
