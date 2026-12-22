// PM2 process definition for this app.
//
//   NEXT_DIST_DIR=.next-prod npx next build     # build
//   pm2 startOrReload ecosystem.config.js       # (re)start
//   pm2 save                                    # remember across reboots
//
// Runs the production server (`next start`) directly under PM2. Previously PM2
// ran `bash -c "npm run dev"`: a development server, four processes deep. When
// PM2 restarted it, the inner `next dev` survived and kept the port, every new
// instance died at once with "Port ... already in use", and PM2 restarted it
// again immediately, about 5 times a second for weeks (millions of log lines).
const path = require('path');

const APP_NAME = 'oomycetes-app';
const PORT = 3000;

module.exports = {
  apps: [
    {
      name: APP_NAME,
      cwd: __dirname,
      script: path.join(__dirname, 'node_modules', 'next', 'dist', 'bin', 'next'),
      args: `start -p ${PORT}`,
      exec_mode: 'fork',
      instances: 1,
      env: {
        NODE_ENV: 'production',
        NEXT_DIST_DIR: '.next-prod',
        NEXT_TELEMETRY_DISABLED: '1',
      },
      // Restart policy: back off instead of restarting in a tight loop, and
      // give up (status "errored") after repeated crashes within min_uptime.
      autorestart: true,
      exp_backoff_restart_delay: 2000,
      min_uptime: '60s',
      max_restarts: 20,
      kill_timeout: 10000,
      // Safety net against a runaway request, not a substitute for the fixes.
      max_memory_restart: '2G',
      time: true,
    },
  ],
};
