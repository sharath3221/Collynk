#!/bin/bash
# ================================================
# Campus Connect - Daily Backup Script
# Backs up Redis data, configs, SSL certs
# Schedule: 0 2 * * * root /opt/campus-connect/scripts/backup.sh
# ================================================
set -euo pipefail

BACKUP_DIR="/opt/backups/campus-connect"
DEPLOY_DIR="/opt/campus-connect"
DATE=$(date +%Y%m%d_%H%M%S)
KEEP_DAYS=14   # Keep 14 days of backups

log() { echo "[$(date +'%H:%M:%S')] $1"; }

mkdir -p "$BACKUP_DIR"

# 1. Backup Redis RDB snapshot
log "Backing up Redis data..."
docker compose -f "$DEPLOY_DIR/docker-compose.yml" exec -T redis redis-cli -a "$REDIS_PASSWORD" BGSAVE
sleep 2
docker compose -f "$DEPLOY_DIR/docker-compose.yml" cp redis:/data/dump.rdb "$BACKUP_DIR/redis_${DATE}.rdb"

# 2. Backup config files
log "Backing up configuration files..."
tar czf "$BACKUP_DIR/configs_${DATE}.tar.gz" \
  "$DEPLOY_DIR/livekit.yaml" \
  "$DEPLOY_DIR/docker-compose.yml" \
  "$DEPLOY_DIR/nginx/" \
  "$DEPLOY_DIR/coturn/" \
  /opt/campus-backend/.env \
  2>/dev/null || true

# 3. Backup SSL certificates
log "Backing up SSL certificates..."
tar czf "$BACKUP_DIR/ssl_${DATE}.tar.gz" /etc/letsencrypt/live/ 2>/dev/null || true

# 4. Cleanup old backups
log "Removing backups older than $KEEP_DAYS days..."
find "$BACKUP_DIR" -type f -mtime +$KEEP_DAYS -delete

log "Backup complete ✅ → $BACKUP_DIR"
ls -lh "$BACKUP_DIR" | tail -10
