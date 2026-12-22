// Helpers shared by the API routes: input validation and error responses that
// never leak database or filesystem details to the client.

import { BusyError } from './limiter';
import { ToolError } from './runProcess';

export class BadRequest extends Error {}

// Names of BLAST databases, genome file stems, tables: letters, digits, _ . -
const SAFE_NAME = /^[A-Za-z0-9_.-]{1,128}$/;
const SAFE_IDENT = /^[A-Za-z0-9_]{1,64}$/;

export function safeName(value, field) {
  if (typeof value !== 'string' || !SAFE_NAME.test(value) || value.includes('..')) {
    throw new BadRequest(`Invalid ${field}`);
  }
  return value;
}

export function safeIdent(value, field) {
  if (typeof value !== 'string' || !SAFE_IDENT.test(value)) {
    throw new BadRequest(`Invalid ${field}`);
  }
  return value;
}

export function intParam(value, field, { min = -2147483648, max = Number.MAX_SAFE_INTEGER } = {}) {
  const n = Number(value);
  if (value === undefined || value === '' || !Number.isInteger(n) || n < min || n > max) {
    throw new BadRequest(`Invalid ${field}`);
  }
  return n;
}

const MAX_SEQUENCE_CHARS = 200_000;
const RESIDUES = /^[A-Za-z*\-.]*$/;
const HEADER = /^>[\x20-\x7E]*$/;

// User sequence input as FASTA text. Accepts a bare sequence (given
// `defaultHeader`, as the handlers always did) or one or more FASTA records
// pasted by the user. Residue lines may hold only residue letters.
export function fastaParam(value, defaultHeader, field = 'sequence') {
  if (typeof value !== 'string' || value.trim() === '') throw new BadRequest(`${field} is required`);
  if (value.length > MAX_SEQUENCE_CHARS) throw new BadRequest(`${field} is too long`);
  const lines = value.replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    const ok = line.startsWith('>') ? HEADER.test(line) : RESIDUES.test(line.replace(/\s+/g, ''));
    if (!ok) throw new BadRequest(`${field} contains unsupported characters`);
  }
  const body = lines.map((l) => (l.startsWith('>') ? l : l.replace(/\s+/g, ''))).join('\n');
  return lines[0].startsWith('>') ? `${body}\n` : `>${defaultHeader}\n${body}\n`;
}

export function sendError(res, error, context) {
  if (res.headersSent) {
    res.end();
    return;
  }
  if (error instanceof BadRequest) {
    res.status(400).json({ error: error.message });
  } else if (error instanceof BusyError) {
    res.setHeader('Retry-After', '10');
    res.status(503).json({ error: error.message });
  } else {
    console.error(`[${context}]`, error instanceof ToolError ? error.message : error);
    res.status(500).json({ error: `An error occurred while processing ${context}` });
  }
}

// Wrap a callback-style mysql2 query in a promise.
export function query(pool, sql, params = []) {
  return new Promise((resolve, reject) => {
    pool.query({ sql, values: params, timeout: 60_000 }, (error, results) => {
      if (error) reject(error);
      else resolve(results);
    });
  });
}

// A table name is accepted only if it is a plain identifier AND exists in the
// app's own database. This keeps every table the UI uses working while
// blocking SQL injection and reads of other schemas (e.g. mysql.user).
const TABLE_CACHE_MS = 10 * 60 * 1000;

export async function knownTable(pool, name) {
  const table = safeIdent(name, 'table');
  const now = Date.now();
  let cache = globalThis.__eumicrobeTables;
  if (!cache || now - cache.at > TABLE_CACHE_MS) {
    const rows = await query(
      pool,
      'SELECT LOWER(table_name) AS t FROM information_schema.tables WHERE table_schema = DATABASE()'
    );
    cache = { at: now, names: new Set(rows.map((r) => r.t)) };
    globalThis.__eumicrobeTables = cache;
  }
  if (!cache.names.has(table.toLowerCase())) throw new BadRequest('Unknown table');
  return table;
}
