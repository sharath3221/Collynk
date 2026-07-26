#!/bin/bash
# ================================================
# Campus Connect - Full VPS Deployment Script
# Run as root on a fresh Ubuntu 24.04 LTS server
# ================================================
set -euo pipefail

DOMAIN="voice.campusconnect.in"
EMAIL="admin@campusconnect.in"    # Your email for Let's Encrypt
DEPLOY_DIR="/opt/campus-connect"
BACKEND_DIR="/opt/campus-backend"
LOG_DIR="/var/log/campus-backend"

# ── Colors ──
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; NC='\033[0m'
log()     { echo -e "${GREEN}[$(date +'%H:%M:%S')] $1${NC}"; }
warn()    { echo -e "${YELLOW}[WARN] $1${NC}"; }
error()   { echo -e "${RED}[ERROR] $1${NC}"; exit 1; }

# ── Verify root ──
[[ "$EUID" -ne 0 ]] && error "Run as root: sudo bash deploy.sh"

# ═════════════════════════════════════════
# STEP 1: System Updates
# ═════════════════════════════════════════
log "Updating system packages..."
apt-get update -qq && apt-get upgrade -y -qq
apt-get install -y -qq curl wget git unzip software-properties-common \
  ufw fail2ban certbot nginx net-tools htop jq

# ═════════════════════════════════════════
# STEP 2: Install Docker + Docker Compose
# ═════════════════════════════════════════
log "Installing Docker..."
if ! command -v docker &>/dev/null; then
  curl -fsSL https://get.docker.com | bash
  usermod -aG docker "${SUDO_USER:-ubuntu}"
fi

log "Installing Docker Compose plugin..."
apt-get install -y docker-compose-plugin
docker compose version

# Enable Docker to start on boot
systemctl enable docker
systemctl start docker

# ═════════════════════════════════════════
# STEP 3: Install Node.js 22 LTS
# ═════════════════════════════════════════
log "Installing Node.js 22 LTS..."
if ! command -v node &>/dev/null; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
node --version; npm --version

# ═════════════════════════════════════════
# STEP 4: Install PM2
# ═════════════════════════════════════════
log "Installing PM2..."
npm install -g pm2
pm2 startup systemd -u "${SUDO_USER:-ubuntu}" --hp "/home/${SUDO_USER:-ubuntu}"

# ═════════════════════════════════════════
# STEP 5: Install Node Exporter (for Prometheus)
# ═════════════════════════════════════════
log "Installing Node Exporter..."
NODE_EXPORTER_VERSION="1.8.2"
wget -q "https://github.com/prometheus/node_exporter/releases/download/v${NODE_EXPORTER_VERSION}/node_exporter-${NODE_EXPORTER_VERSION}.linux-amd64.tar.gz"
tar xzf "node_exporter-${NODE_EXPORTER_VERSION}.linux-amd64.tar.gz"
cp "node_exporter-${NODE_EXPORTER_VERSION}.linux-amd64/node_exporter" /usr/local/bin/
rm -rf "node_exporter-${NODE_EXPORTER_VERSION}.linux-amd64"*

# Create systemd service for node_exporter
cat > /etc/systemd/system/node_exporter.service <<EOF
[Unit]
Description=Node Exporter
After=network.target

[Service]
User=nobody
ExecStart=/usr/local/bin/node_exporter
Restart=always

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable --now node_exporter

# ═════════════════════════════════════════
# STEP 6: Configure UFW Firewall
# ═════════════════════════════════════════
log "Configuring UFW firewall..."
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp      comment "SSH"
ufw allow 80/tcp      comment "HTTP (Let's Encrypt)"
ufw allow 443/tcp     comment "HTTPS (Nginx → LiveKit)"
ufw allow 3478/udp    comment "STUN/TURN UDP"
ufw allow 3478/tcp    comment "STUN/TURN TCP"
ufw allow 5349/tcp    comment "TURNS (TLS)"
ufw allow 7881/tcp    comment "LiveKit WebRTC TCP fallback"
ufw allow 50000:60000/udp comment "LiveKit RTP media ports"
ufw allow 49152:65535/udp comment "Coturn relay ports"
# Block external access to internal ports
ufw deny 6789         comment "Block external Prometheus access"
ufw deny 3001         comment "Block external Grafana access"
echo "y" | ufw enable
ufw status verbose

# ═════════════════════════════════════════
# STEP 7: Configure Fail2Ban
# ═════════════════════════════════════════
log "Configuring Fail2Ban..."
cat > /etc/fail2ban/jail.local <<EOF
[DEFAULT]
bantime  = 3600
findtime = 600
maxretry = 5
destemail = admin@campusconnect.in
action = %(action_mwl)s

[sshd]
enabled = true
port = ssh

[nginx-http-auth]
enabled = true

[nginx-botsearch]
enabled = true
EOF
systemctl enable fail2ban
systemctl restart fail2ban

# ═════════════════════════════════════════
# STEP 8: SSH Hardening
# ═════════════════════════════════════════
log "Hardening SSH..."
sed -i 's/#PermitRootLogin yes/PermitRootLogin no/' /etc/ssh/sshd_config
sed -i 's/#PasswordAuthentication yes/PasswordAuthentication no/' /etc/ssh/sshd_config
sed -i 's/#MaxAuthTries 6/MaxAuthTries 3/' /etc/ssh/sshd_config
systemctl restart sshd
warn "SSH root login and password auth DISABLED. Ensure your SSH key is added before disconnecting!"

# ═════════════════════════════════════════
# STEP 9: Deploy LiveKit + Services
# ═════════════════════════════════════════
log "Deploying LiveKit stack..."
mkdir -p "$DEPLOY_DIR"
cp -r . "$DEPLOY_DIR/"
cd "$DEPLOY_DIR"

# Check .env exists
[[ ! -f .env ]] && error ".env file not found in $DEPLOY_DIR — copy .env.example and fill in values"

# Create coturn log directory
mkdir -p /var/log/coturn

# Pull images and start services
docker compose pull
docker compose up -d

# ═════════════════════════════════════════
# STEP 10: SSL Certificate (Let's Encrypt)
# ═════════════════════════════════════════
log "Obtaining SSL certificate for $DOMAIN..."
# Stop nginx temporarily so Certbot can bind to port 80
docker compose stop nginx

certbot certonly \
  --standalone \
  --agree-tos \
  --non-interactive \
  --email "$EMAIL" \
  -d "$DOMAIN"

# Restart Nginx with SSL
docker compose start nginx

# Auto-renewal cron
cat > /etc/cron.d/certbot-renewal <<EOF
0 3 * * * root certbot renew --quiet --pre-hook "docker compose -f $DEPLOY_DIR/docker-compose.yml stop nginx" --post-hook "docker compose -f $DEPLOY_DIR/docker-compose.yml start nginx"
EOF

# ═════════════════════════════════════════
# STEP 11: Deploy Node.js Backend with PM2
# ═════════════════════════════════════════
log "Deploying Node.js backend with PM2..."
mkdir -p "$BACKEND_DIR" "$LOG_DIR"
cp -r backend/* "$BACKEND_DIR/"
cd "$BACKEND_DIR"

# Check backend .env exists
[[ ! -f .env ]] && error "Backend .env not found in $BACKEND_DIR"

npm install --production

# Start with PM2
pm2 start ecosystem.config.js
pm2 save   # Persist across reboots

# ═════════════════════════════════════════
# STEP 12: Health Check
# ═════════════════════════════════════════
log "Running health checks..."
sleep 10

# LiveKit
if curl -sf "https://$DOMAIN/health" &>/dev/null; then
  log "✅ LiveKit HTTPS: PASSING"
else
  warn "⚠️ LiveKit HTTPS: not responding yet (may need a moment)"
fi

# Backend
if curl -sf "http://localhost:3000/api/livekit/health" | jq -e '.status == "ok"' &>/dev/null; then
  log "✅ Node.js backend: PASSING"
else
  warn "⚠️ Node.js backend: not responding — check PM2 logs: pm2 logs"
fi

# Docker services
log "Docker service status:"
docker compose ps

log ""
log "═══════════════════════════════════════════════"
log "  Campus Connect LiveKit Stack Deployed! 🚀"
log "═══════════════════════════════════════════════"
log "  LiveKit WS:  wss://$DOMAIN"
log "  Backend:     http://localhost:3000"
log "  Grafana:     http://<your-ip>:3001"
log "  Prometheus:  http://localhost:9090"
log ""
log "  PM2 status:  pm2 status"
log "  PM2 logs:    pm2 logs"
log "  Docker logs: docker compose logs -f"
log "═══════════════════════════════════════════════"
