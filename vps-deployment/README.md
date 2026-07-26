# Campus Connect — Production LiveKit VPS Setup

> **Stack**: LiveKit · Redis · Coturn · Nginx · Let's Encrypt · Docker Compose · PM2 · Prometheus · Grafana  
> **Server**: Ubuntu 24.04 LTS · 4 vCPU · 8GB RAM · 160GB SSD  
> **Domain**: `voice.campusconnect.in`

---

## Folder Structure

```
vps-deployment/
├── docker-compose.yml          # All Docker services
├── livekit.yaml                # LiveKit server configuration
├── .env.example                # Environment variable template
├── nginx/
│   └── livekit.conf            # Nginx HTTPS + WebSocket config
├── coturn/
│   └── turnserver.conf         # TURN server config
├── prometheus/
│   └── prometheus.yml          # Metrics scraping config
├── grafana/
│   └── provisioning/
│       └── datasources/
│           └── prometheus.yml  # Auto-connect Prometheus to Grafana
├── backend/
│   ├── server.js               # Node.js Express backend
│   ├── package.json
│   └── ecosystem.config.js     # PM2 process manager config
└── scripts/
    ├── deploy.sh               # One-command full deployment
    ├── update.sh               # Zero-downtime updates
    └── backup.sh               # Automated daily backups
```

---

## Prerequisites

Before running the deployment:

1. **VPS with Ubuntu 24.04 LTS**
2. **Domain DNS** — Point `voice.campusconnect.in` A record to your VPS IP
3. **SSH key access** (password auth will be disabled by the script)
4. **Your credentials ready** (see Step 1 below)

---

## Step-by-Step Deployment

### Step 1 — Prepare Your `.env` Files

**Docker services `.env`** (in `vps-deployment/`):
```bash
cp .env.example .env
nano .env
```

Fill in:
```env
LIVEKIT_API_KEY=APIxxxxxxxxxxxxxxx       # Generate: openssl rand -hex 8
LIVEKIT_API_SECRET=xxxxxxxxxxxxxxxxxx   # Generate: openssl rand -hex 32
TURN_SECRET=xxxxxxxxxxxxxxxxxx          # Generate: openssl rand -hex 32
TURN_DOMAIN=voice.campusconnect.in
REDIS_PASSWORD=xxxxxxxxxxxxxxxxxx       # Generate: openssl rand -hex 16
GF_SECURITY_ADMIN_PASSWORD=StrongPass!
DOMAIN=voice.campusconnect.in
```

**Backend `.env`** (in `vps-deployment/backend/`):
```bash
cp backend/.env.example backend/.env
nano backend/.env
```

Fill in:
```env
PORT=3000
NODE_ENV=production
LIVEKIT_API_KEY=APIxxxxxxxxxxxxxxx      # Same as above
LIVEKIT_API_SECRET=xxxxxxxxxxxxxxxxxx  # Same as above
LIVEKIT_URL=wss://voice.campusconnect.in
LIVEKIT_FRONTEND_URL=wss://voice.campusconnect.in
SUPABASE_JWT_SECRET=your_supabase_jwt_secret  # From Supabase Dashboard → Settings → API → JWT Secret
LOG_LEVEL=info
```

### Step 2 — Edit Coturn Config

In `coturn/turnserver.conf`, replace the placeholder values:
```bash
nano coturn/turnserver.conf
```
Replace:
- `YOUR_VPS_PUBLIC_IP` → your actual VPS IP (e.g., `203.0.113.42`)
- `YOUR_TURN_SECRET` → same value as `TURN_SECRET` in `.env`

### Step 3 — Copy Files to VPS

From your **local machine**:
```bash
# Copy the entire vps-deployment folder to your VPS
scp -r vps-deployment/ ubuntu@<YOUR_VPS_IP>:/tmp/deploy

# SSH into VPS
ssh ubuntu@<YOUR_VPS_IP>

# Move to deployment location
sudo mv /tmp/deploy /opt/campus-connect
cd /opt/campus-connect
```

### Step 4 — Run Deployment Script

```bash
# Make scripts executable
chmod +x scripts/*.sh

# Run the full deployment (takes ~5 minutes)
sudo bash scripts/deploy.sh
```

The script will:
1. ✅ Update system packages
2. ✅ Install Docker + Docker Compose
3. ✅ Install Node.js 22 LTS
4. ✅ Install PM2
5. ✅ Install Node Exporter (system metrics)
6. ✅ Configure UFW firewall
7. ✅ Configure Fail2Ban (brute force protection)
8. ✅ Harden SSH (disable root login, password auth)
9. ✅ Start Docker services (LiveKit, Redis, Coturn, Nginx, Prometheus, Grafana)
10. ✅ Obtain Let's Encrypt SSL certificate
11. ✅ Deploy Node.js backend with PM2
12. ✅ Run health checks

---

## Firewall Ports Reference

| Port | Protocol | Purpose |
|------|----------|---------|
| 22 | TCP | SSH |
| 80 | TCP | HTTP (Let's Encrypt renewal) |
| 443 | TCP | HTTPS (LiveKit WebSocket via Nginx) |
| 3478 | UDP/TCP | STUN/TURN |
| 5349 | TCP | TURNS (TURN over TLS) |
| 7881 | TCP | LiveKit WebRTC TCP fallback |
| 50000–60000 | UDP | LiveKit RTP media |
| 49152–65535 | UDP | Coturn relay |

---

## API Endpoints

All endpoints require Supabase JWT in `Authorization: Bearer <token>` header.

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/livekit/health` | Health check (no auth required) |
| `POST` | `/api/livekit/token` | Get token for a room |
| `POST` | `/api/livekit/create-room` | Caller creates room + notifies callee |
| `POST` | `/api/livekit/join-room` | Callee joins after accepting call |
| `POST` | `/api/livekit/delete-room` | Delete a room |
| `POST` | `/api/livekit/end-call` | Kick all participants + delete room |
| `POST` | `/api/livekit/webhook` | LiveKit server events (internal) |

---

## Call Flow

```
Student A (Caller)
  ↓ POST /api/livekit/create-room { targetUserId, targetFcmToken }
  ↓ Backend creates LiveKit room
  ↓ Backend generates caller token
  ↓ Backend sends FCM push to Student B
  ↓ Student A connects to LiveKit with token

Student B (Callee)
  ↓ Receives FCM push notification
  ↓ Accepts call → POST /api/livekit/join-room { roomName }
  ↓ Backend validates room exists + not full
  ↓ Backend generates callee token
  ↓ Student B connects to LiveKit with token

Both Students
  ↓ Audio/Video starts streaming
  ↓ Timer runs for 5 minutes
  ↓ Either participant can end call
  ↓ POST /api/livekit/end-call { roomName }
  ↓ Room deleted, call ends
```

---

## React Native Integration

### Install Dependencies
```bash
npm install @livekit/react-native livekit-client @livekit/react-native-expo-plugin
```

### Complete Call Screen Pattern
```tsx
import {
  LiveKitRoom,
  useLocalParticipant,
  useTracks,
  VideoTrack,
  isTrackReference,
  useConnectionState,
  AudioSession,
} from '@livekit/react-native';
import { Track, ConnectionState } from 'livekit-client';

// 1. Start audio session before connecting (iOS required)
await AudioSession.startAudioSession();

// 2. Fetch token from your backend
const { token, wsUrl } = await fetch('/api/livekit/join-room', {
  method: 'POST',
  headers: { Authorization: `Bearer ${supabaseJWT}` },
  body: JSON.stringify({ roomName }),
}).then(r => r.json());

// 3. Render the room
<LiveKitRoom
  serverUrl={wsUrl}
  token={token}
  connect={true}
  audio={true}
  video={true}
  options={{ adaptiveStream: false, dynacast: false }}
>
  <CallUI />
</LiveKitRoom>

// 4. Inside CallUI component
function CallUI() {
  const connectionState = useConnectionState();
  const isConnected = connectionState === ConnectionState.Connected;
  const { localParticipant, isCameraEnabled, isMicrophoneEnabled } = useLocalParticipant();

  const cameraTracks = useTracks(
    [{ source: Track.Source.Camera, withPlaceholder: true }],
    { onlySubscribed: false }
  );

  const localTrack = cameraTracks.find(t => t.participant.isLocal);
  const remoteTrack = cameraTracks.find(t => !t.participant.isLocal);

  // Toggle camera
  const toggleCamera = () => localParticipant?.setCameraEnabled(!isCameraEnabled);
  // Toggle mic
  const toggleMic = () => localParticipant?.setMicrophoneEnabled(!isMicrophoneEnabled);
  // Switch camera (front/back)
  const switchCamera = () => localParticipant?.switchActiveDevice('videoinput');
  // End call
  const endCall = async () => {
    await fetch('/api/livekit/end-call', { method: 'POST', body: JSON.stringify({ roomName }) });
    router.replace('/feedback');
  };

  return (
    <>
      {isConnected && remoteTrack && isTrackReference(remoteTrack) && (
        <VideoTrack trackRef={remoteTrack} style={{ flex: 1 }} />
      )}
      {isConnected && localTrack && isTrackReference(localTrack) && (
        <VideoTrack trackRef={localTrack} style={{ flex: 1 }} mirror />
      )}
    </>
  );
}
```

### Handle Reconnection
LiveKit automatically reconnects. Listen for state changes:
```tsx
import { useConnectionState } from '@livekit/react-native';
import { ConnectionState } from 'livekit-client';

const state = useConnectionState();
// ConnectionState.Connected | Connecting | Reconnecting | Disconnected
if (state === ConnectionState.Reconnecting) {
  // Show "Reconnecting..." UI
}
```

---

## Operations

### Daily Commands

```bash
# Check all service status
docker compose ps
pm2 status

# View LiveKit logs
docker compose logs -f livekit

# View backend logs
pm2 logs campus-livekit-backend

# View Nginx logs
docker compose logs -f nginx

# Restart all services
docker compose restart
pm2 restart all

# Update to latest versions (zero downtime)
bash scripts/update.sh

# Run daily backup manually
bash scripts/backup.sh
```

### Auto-Restart on Reboot

All services are configured to auto-restart:
- **Docker services**: `restart: unless-stopped` in docker-compose.yml
- **Node.js backend**: PM2 startup script runs `pm2 save`
- **Node Exporter**: systemd service with `WantedBy=multi-user.target`

To verify on reboot:
```bash
systemctl status docker
pm2 status
```

### SSL Certificate Renewal

Certbot renewal runs automatically via cron at 3 AM daily:
```bash
# Check renewal status
certbot certificates

# Manual renewal test
certbot renew --dry-run
```

---

## Monitoring

### Access Dashboards

| Service | URL |
|---------|-----|
| Grafana | `http://<VPS_IP>:3001` (admin / your password) |
| Prometheus | `http://localhost:9090` (SSH tunnel) |

### Recommended Grafana Dashboards

Import these dashboard IDs in Grafana:
- **Node Exporter Full**: `1860` (CPU, RAM, Disk, Network)
- **LiveKit**: Search "livekit" in Grafana community dashboards

### Key Metrics to Monitor

| Metric | Alert Threshold |
|--------|----------------|
| CPU Usage | > 80% |
| RAM Usage | > 85% |
| Disk Usage | > 80% |
| Active Rooms | Based on capacity |
| Packet Loss | > 2% |

---

## Security Checklist

- [x] UFW firewall configured with minimal open ports
- [x] SSH hardening (no root login, no password auth)
- [x] Fail2Ban installed and configured
- [x] Rate limiting on all API endpoints
- [x] Supabase JWT validation on every endpoint
- [x] HTTPS with TLS 1.2/1.3 only
- [x] HSTS, X-Frame-Options, CSP security headers
- [x] TURN server denies relay to private IP ranges (prevents SSRF)
- [x] Redis password protected
- [x] Grafana external access blocked by UFW (use SSH tunnel)
- [x] Docker containers on isolated bridge network
- [x] Environment variables in `.env` (never committed to git)

---

## Backend `.env` Full Example

```env
PORT=3000
NODE_ENV=production
LIVEKIT_API_KEY=APIxxxxxxxxxxxxxxx
LIVEKIT_API_SECRET=your_64_char_secret_here
LIVEKIT_URL=wss://voice.campusconnect.in
LIVEKIT_FRONTEND_URL=wss://voice.campusconnect.in
SUPABASE_JWT_SECRET=your_supabase_jwt_secret
LOG_LEVEL=info
ALLOWED_ORIGINS=https://campusconnect.in,https://app.campusconnect.in
```

---

## Troubleshooting

### LiveKit not connecting
```bash
# Check LiveKit is running
docker compose ps livekit
docker compose logs livekit | tail -50

# Test WebSocket manually
curl -v https://voice.campusconnect.in/
```

### Camera/Audio not working
1. Verify device permissions (camera + mic granted in iOS/Android settings)
2. Check TURN server is reachable: `curl -v https://voice.campusconnect.in:5349`
3. Verify Coturn logs: `docker compose logs coturn`

### Backend 403 errors
- Verify Supabase JWT Secret matches exactly (no trailing spaces)
- Check token hasn't expired

### SSL certificate issues
```bash
certbot certificates
certbot renew --force-renewal
docker compose restart nginx
```
