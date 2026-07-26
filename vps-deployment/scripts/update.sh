#!/bin/bash
# ================================================
# Campus Connect - Zero-Downtime Update Script
# ================================================
set -euo pipefail

DEPLOY_DIR="/opt/campus-connect"
BACKEND_DIR="/opt/campus-backend"

log() { echo "[$(date +'%H:%M:%S')] $1"; }

cd "$DEPLOY_DIR"

log "Pulling latest Docker images..."
docker compose pull

log "Rolling restart of services (zero downtime)..."
docker compose up -d --no-deps livekit redis coturn nginx prometheus grafana

log "Updating Node.js backend..."
cd "$BACKEND_DIR"
npm install --production
pm2 reload ecosystem.config.js --update-env

log "Update complete ✅"
docker compose ps
pm2 status
