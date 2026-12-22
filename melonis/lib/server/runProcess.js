// Run an external tool (blastall, fastacmd, bl2seq, perl, transeq) safely:
// never through a shell, with a hard time limit, and with a bounded amount of
// captured output, so one bad request cannot hang a worker or exhaust memory.

import { spawn } from 'child_process';

const MAX_CAPTURE_BYTES = 2 * 1024 * 1024;

export class ToolError extends Error {}

/**
 * @returns {Promise<{stdout: string, stderr: string}>}
 */
export function runProcess(cmd, args, { cwd, input, timeoutMs = 120_000 } = {}) {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, { cwd, stdio: ['pipe', 'pipe', 'pipe'] });

    let stdout = '';
    let stderr = '';
    let settled = false;

    const finish = (err, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) reject(err);
      else resolve(value);
    };

    const timer = setTimeout(() => {
      proc.kill('SIGKILL');
      finish(new ToolError(`${cmd} timed out after ${timeoutMs / 1000}s`));
    }, timeoutMs);

    proc.stdout.on('data', (chunk) => {
      if (stdout.length < MAX_CAPTURE_BYTES) stdout += chunk;
    });
    proc.stderr.on('data', (chunk) => {
      if (stderr.length < 64 * 1024) stderr += chunk;
    });

    proc.on('error', (err) => finish(new ToolError(`${cmd} failed to start: ${err.message}`)));
    proc.on('close', (code, signal) => {
      if (code === 0) finish(null, { stdout, stderr });
      else finish(new ToolError(`${cmd} exited with code ${code}${signal ? ` (${signal})` : ''}: ${stderr.slice(0, 500)}`));
    });

    proc.stdin.on('error', () => { /* tool exited before reading all input */ });
    if (input !== undefined) proc.stdin.end(input);
    else proc.stdin.end();
  });
}
