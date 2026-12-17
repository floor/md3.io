// PM2 Ecosystem Configuration — next.md3.io tracks md3.io's next branch on material@next (or latest after a release).
// Started once, through pm2-admin's daemon as admin (never hand-start PM2):
//   pm2 start ecosystem.next.config.cjs && pm2 save
// The site is production's command on its own port, bound to loopback, in preview mode.
// Updates are driven by the signed GitHub webhook listener and hourly safety check in ecosystem.webhook.config.cjs.
module.exports = {
  apps: [
    {
      name: "md3.io-next",
      script: "bun",
      args: "server.ts",
      interpreter: "none",
      cwd: __dirname,
      env: {
        NODE_ENV: "production",
        HOST: "127.0.0.1",
        PORT: 4301,
        MD3_PREVIEW: "next",
      },
      autorestart: true,
      max_restarts: 10,
      restart_delay: 1000,
      log_date_format: "YYYY-MM-DD HH:mm:ss",
      merge_logs: true,
    },
  ],
};
