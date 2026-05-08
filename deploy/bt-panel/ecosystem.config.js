module.exports = {
  apps: [
    {
      name: "shumai",
      script: "node_modules/.bin/next",
      args: "start",
      cwd: "./",
      instances: 1,
      exec_mode: "fork",
      env: {
        NODE_ENV: "production",
        PORT: "3002",
        HOSTNAME: "0.0.0.0",
      },
      max_memory_restart: "1G",
      restart_delay: 3000,
      max_restarts: 10,
      min_uptime: "10s",
      watch: false,
      log_date_format: "YYYY-MM-DD HH:mm:ss Z",
      error_file: "./logs/shumai-error.log",
      out_file: "./logs/shumai-out.log",
      merge_logs: true,
    },
  ],
};
