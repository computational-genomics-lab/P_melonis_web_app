// Extract a sub-sequence of a contig with fastacmd.
//
// The old version wrote every request to the same ./subseq_results.txt in the
// app directory, so two users at once could receive each other's sequence, and
// it never removed the file. Now each request has its own temp directory.
import fs from 'fs';
import path from 'path';
import { withTempDir } from '../../../lib/server/tempWorkspace';
import { runProcess } from '../../../lib/server/runProcess';
import { toolLimiter } from '../../../lib/server/limiter';
import { BadRequest, intParam, safeName, sendError } from '../../../lib/server/http';

const BLAST_DB_DIR = path.join(process.cwd(), 'pages', 'components', 'BLAST_DATA', 'BLASTN_DATA');
const CONTIG = /^[A-Za-z0-9_.|:-]{1,200}$/;

const reverseComplement = (sequence) => {
  const complementMap = { A: 'T', T: 'A', G: 'C', C: 'G' };
  return sequence.split('').reverse().map((base) => complementMap[base] || base).join('');
};

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end();

  try {
    const { contig, organism, strand } = req.query;
    if (typeof contig !== 'string' || !CONTIG.test(contig)) throw new BadRequest('Invalid contig');
    const db = path.join(BLAST_DB_DIR, safeName(organism, 'organism'));
    if (!fs.existsSync(`${db}.nin`) && !fs.existsSync(`${db}.nal`)) throw new BadRequest('Unknown organism database');
    const start = intParam(req.query.start, 'start', { min: 1 });
    const end = intParam(req.query.end, 'end', { min: start });

    const subseqResults = await toolLimiter.run(() =>
      withTempDir(async (dir) => {
        const outFile = path.join(dir, 'subseq.txt');
        await runProcess('fastacmd', ['-d', db, '-s', contig, '-L', `${start},${end}`, '-S', '1', '-o', outFile], {
          cwd: dir,
          timeoutMs: 60_000,
        });
        return fs.readFileSync(outFile, 'utf-8');
      })
    );

    const lines = subseqResults.split('\n');
    const header = lines[0];
    let sequence = lines.slice(1).join('');
    if (strand === '2') sequence = reverseComplement(sequence);

    res.status(200).json({ results: header + '\n' + sequence });
  } catch (error) {
    sendError(res, error, 'Subsequence');
  }
}
