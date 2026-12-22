// MySQL connection pool, configured from the environment.
//
// Credentials are read from .env.local (git-ignored) or the PM2 environment:
//   DB_HOST, DB_PORT (optional), DB_USER, DB_PASSWORD, DB_NAME, DB_POOL_SIZE (optional)
//
// The pool is bounded (connectionLimit / queueLimit) so a burst of users
// queues for a connection instead of opening an unbounded number of them, and
// it is cached on globalThis so module re-evaluation never creates a second pool.
const mysql = require('mysql2');

// A server started before .env.local existed has not loaded it; load it here.
if (!process.env.DB_HOST) {
  try {
    require('@next/env').loadEnvConfig(process.cwd(), process.env.NODE_ENV !== 'production', console, true);
  } catch (err) {
    console.error('[database] could not load .env files:', err.message);
  }
}

function createPool() {
  const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, DB_POOL_SIZE } = process.env;
  if (!DB_HOST || !DB_USER || !DB_NAME) {
    console.error('[database] DB_HOST, DB_USER and DB_NAME must be set (see .env.local.example)');
  }
  const pool = mysql.createPool({
    host: DB_HOST,
    port: DB_PORT ? Number(DB_PORT) : 3306,
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,
    waitForConnections: true,
    connectionLimit: DB_POOL_SIZE ? Number(DB_POOL_SIZE) : 10,
    maxIdle: 5,
    idleTimeout: 60_000,
    queueLimit: 200,
    connectTimeout: 10_000,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10_000,
    multipleStatements: false,
  });
  pool.on('error', (err) => console.error('[database] pool error:', err.code || err.message));
  return pool;
}

// Reuse one pool per process, unless the configuration it was built from changed.
const configKey = [process.env.DB_HOST, process.env.DB_PORT, process.env.DB_USER, process.env.DB_NAME].join('|');
const cached = globalThis.__eumicrobeDb;
if (!cached || cached.key !== configKey) {
  if (cached) cached.pool.end(() => {});
  globalThis.__eumicrobeDb = { key: configKey, pool: createPool() };
}

module.exports = globalThis.__eumicrobeDb.pool;
