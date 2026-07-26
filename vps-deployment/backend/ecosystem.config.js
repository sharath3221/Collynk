module.exports = {
  apps: [
    {
      name: 'campus-livekit-backend',
      script: 'server.js',
      cwd: '/opt/campus-backend',
      instances: 2,                    // 2 instances for 4-core VPS (leave 2 cores for LiveKit)
      exec_mode: 'cluster',            // Cluster mode for load balancing
      watch: false,
      max_memory_restart: '512M',      // Restart if memory exceeds 512MB
      restart_delay: 3000,             // Wait 3s before restarting on crash
      max_restarts: 10,                // Maximum restarts in 15 minutes
      min_uptime: '10s',               // Must be up at least 10s to count as started

      env: {
        NODE_ENV: 'production',
        PORT: 3000,
      },

      // Logging
      log_file: '/var/log/campus-backend/combined.log',
      out_file: '/var/log/campus-backend/out.log',
      error_file: '/var/log/campus-backend/error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,

      // Graceful shutdown (wait for in-flight requests)
      kill_timeout: 5000,
      shutdown_with_message: true,

      // Health monitoring
      listen_timeout: 8000,
    },
  ],
};
