#!/bin/bash
# Campus Connect - LiveKit Production Deployment Script for Ubuntu 24.04 LTS
# Run this script on your VPS as root: sudo ./deploy.sh

set -e # Exit on error

DOMAIN="voice.campusconnect.in"
EMAIL="admin@campusconnect.in" # Change this to your email for SSL recovery

echo "========================================="
echo " Starting Campus Connect LiveKit Setup "
echo "========================================="

# 1. Update and install dependencies
echo "[1/7] Updating system and installing dependencies..."
apt-get update && apt-get upgrade -y
apt-get install -y apt-transport-https ca-certificates curl software-properties-common certbot ufw fail2ban jq

# 2. Configure Firewall (UFW)
echo "[2/7] Configuring UFW Firewall..."
ufw --force reset
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp          # SSH
ufw allow 80/tcp          # HTTP
ufw allow 443/tcp         # HTTPS
ufw allow 7881/tcp        # WebRTC over TCP
ufw allow 7881/udp        # WebRTC STUN/TURN
ufw allow 50000:60000/udp # WebRTC RTP Media
ufw --force enable
echo "Firewall configured."

# 3. Install Docker & Docker Compose
echo "[3/7] Installing Docker..."
if ! command -v docker &> /dev/null; then
    curl -fsSL https://get.docker.com -o get-docker.sh
    sh get-docker.sh
    rm get-docker.sh
fi
apt-get install -y docker-compose-plugin

# 4. Generate SSL Certificates via Let's Encrypt
echo "[4/7] Generating SSL Certificates for $DOMAIN..."
# We temporarily stop anything on port 80 to allow certbot standalone to run
if systemctl is-active --quiet nginx; then
    systemctl stop nginx
fi

# Obtain certificate
certbot certonly --standalone -d $DOMAIN --non-interactive --agree-tos -m $EMAIL

# Setup auto-renewal cron job
(crontab -l 2>/dev/null; echo "0 3 * * * certbot renew --quiet --post-hook 'docker restart vps-deployment-nginx-1'") | crontab -
echo "SSL certificates generated successfully."

# 5. Build the Node.js Backend 
# Assuming you will deploy your Node backend separately using PM2, we will install Node.js and PM2
echo "[5/7] Installing Node.js and PM2..."
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs
npm install -g pm2

# 6. Start Docker Compose Stack
echo "[6/7] Starting LiveKit infrastructure..."
# Create a dummy certbot webroot just in case
mkdir -p /var/www/certbot
docker compose up -d

echo "========================================="
echo " Deployment Complete! "
echo "========================================="
echo "LiveKit is now running at wss://$DOMAIN"
echo "Grafana Dashboard is running at http://$DOMAIN:3001"
echo "Make sure to change Grafana's default password!"
