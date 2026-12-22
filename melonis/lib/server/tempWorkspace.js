// Per-request scratch directories for the analysis tools.
//
// Every request gets its own directory under APP_TMP_DIR (default:
// <os tmpdir>/eumicrobedb-<app dir name>), so concurrent requests never share a
// file, and the whole directory is removed when the request finishes, whether
// it succeeded, failed or threw. Directories left behind by a process that was
// killed mid-request are swept on start-up and then every 15 minutes.

import fs from 'fs';
import os from 'os';
import path from 'path';

const STALE_AFTER_MS = 60 * 60 * 1000; // a request never legitimately runs this long
const SWEEP_EVERY_MS = 15 * 60 * 1000;

export const TMP_ROOT =
  process.env.APP_TMP_DIR ||
  path.join(os.tmpdir(), `eumicrobedb-${path.basename(process.cwd())}`);

function sweepStale() {
  let entries;
  try {
    entries = fs.readdirSync(TMP_ROOT, { withFileTypes: true });
  } catch {
    return; // root does not exist yet
  }
  const cutoff = Date.now() - STALE_AFTER_MS;
  for (const entry of entries) {
    if (!entry.isDirectory() || !entry.name.startsWith('req-')) continue;
    const dir = path.join(TMP_ROOT, entry.name);
    try {
      if (fs.statSync(dir).mtimeMs < cutoff) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    } catch {
      /* raced with another sweep or the owning request */
    }
  }
}

// Start the sweeper once per process (module may be evaluated more than once in dev).
if (!globalThis.__eumicrobeTmpSweeper) {
  fs.mkdirSync(TMP_ROOT, { recursive: true });
  sweepStale();
  globalThis.__eumicrobeTmpSweeper = setInterval(sweepStale, SWEEP_EVERY_MS);
  globalThis.__eumicrobeTmpSweeper.unref();
}

/**
 * Run fn(dir) with a fresh private directory and always delete it afterwards.
 */
export async function withTempDir(fn) {
  fs.mkdirSync(TMP_ROOT, { recursive: true });
  const dir = fs.mkdtempSync(path.join(TMP_ROOT, 'req-'));
  try {
    return await fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
