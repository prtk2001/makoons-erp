/**
 * Postgres connection helper for the maintenance scripts.
 *
 * Reads DATABASE_URL from the environment, then from .env.local, then .env.
 * No credentials are stored in this file.
 *
 * Some networks fail to resolve the Neon pooler hostname. When that happens we
 * fall back to connecting by IP while still identifying the endpoint, either via
 * TLS SNI (`servername`) or Neon's `options=endpoint=<id>` parameter. Set
 * PGHOST_IP to override the address used for that fallback.
 */
const fs = require('fs');
const path = require('path');
const dns = require('dns').promises;
const { Client } = require('pg');

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  for (const file of ['.env.local', '.env']) {
    const p = path.join(process.cwd(), file);
    if (!fs.existsSync(p)) continue;
    const m = fs.readFileSync(p, 'utf8').match(/^\s*DATABASE_URL\s*=\s*"?([^"\n]+)"?/m);
    if (m) return m[1];
  }
  throw new Error('DATABASE_URL not found in environment, .env.local or .env');
}

/**
 * Resolve a client for the configured database. Prefers the plain URL; if the
 * hostname does not resolve, retries by IP with the endpoint identified explicitly.
 */
exports.newClient = async () => {
  const url = new URL(loadDatabaseUrl());
  const host = url.hostname;

  try {
    await dns.lookup(host);
    return new Client({ connectionString: url.toString(), connectionTimeoutMillis: 30000 });
  } catch {
    // Hostname unresolvable on this network — connect by IP, keeping the endpoint id.
    const ip = process.env.PGHOST_IP;
    if (!ip) {
      throw new Error(
        `Cannot resolve ${host}. Set PGHOST_IP to the Neon endpoint address to connect by IP, ` +
        `or run this from a network that can resolve it.`
      );
    }
    return new Client({
      host: ip,
      port: Number(url.port) || 5432,
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: url.pathname.replace(/^\//, ''),
      ssl: { rejectUnauthorized: false, servername: host },
      connectionTimeoutMillis: 30000,
    });
  }
};
