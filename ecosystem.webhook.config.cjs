// PM2 Ecosystem Configuration — signed GitHub webhook listener + hourly safety check.
// Started once through pm2-admin's systemd daemon as admin (never hand-start PM2):
//   pm2 start ecosystem.webhook.config.cjs && pm2 save
// Reusable across floor sites (md3.io, next.md3.io, and future vlist.io / teamcli.io routes).
// cwd and script paths go through the /home/floor/md3.io symlink (not __dirname) so they survive
// release switches and keep_three pruning of older md3.io-releases/<sha> directories.
module.exports = {
  apps: [
    {
      name: "md3.io-webhook",
      script: "bun",
      args: "/home/floor/md3io-webhook/current/scripts/webhook-listener.ts",
      interpreter: "none",
      cwd: "/home/floor/md3.io",
      env: {
        NODE_ENV: "production",
        WEBHOOK_HOST: "127.0.0.1",
        WEBHOOK_PORT: 4390,
        WEBHOOK_SECRET_FILE: "/home/floor/.config/md3io/webhook-secret",
      },
      autorestart: true,
      max_restarts: 10,
      restart_delay: 1000,
      log_date_format: "YYYY-MM-DD HH:mm:ss",
      merge_logs: true,
    },
    {
      name: "md3.io-hourly-check",
      script: "/bin/bash",
      args: ["-c", "while :; do /bin/bash /home/floor/md3io-webhook/current/scripts/webhook-hourly-check.sh; sleep 3600; done"],
      interpreter: "none",
      cwd: "/home/floor/md3.io",
      autorestart: true,
      log_date_format: "YYYY-MM-DD HH:mm:ss",
      merge_logs: true,
    },
  ],
};
