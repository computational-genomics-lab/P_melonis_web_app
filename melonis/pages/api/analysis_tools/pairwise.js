// Pairwise BLAST (bl2seq) of two user sequences, in a per-request temp directory.
import fs from 'fs';
import path from 'path';
import { withTempDir } from '../../../lib/server/tempWorkspace';
import { runProcess } from '../../../lib/server/runProcess';
import { toolLimiter } from '../../../lib/server/limiter';
import { fastaParam, sendError } from '../../../lib/server/http';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end();

  try {
    const fasta1 = fastaParam(req.query.sequence1, 'UserSequence1', 'sequence1');
    const fasta2 = fastaParam(req.query.sequence2, 'UserSequence2', 'sequence2');

    const results = await toolLimiter.run(() =>
      withTempDir(async (dir) => {
        const in1 = path.join(dir, 'seq1.fasta');
        const in2 = path.join(dir, 'seq2.fasta');
        const outFile = path.join(dir, 'pairwise.txt');
        fs.writeFileSync(in1, fasta1);
        fs.writeFileSync(in2, fasta2);
        await runProcess('bl2seq', ['-p', 'blastn', '-i', in1, '-j', in2, '-o', outFile], {
          cwd: dir,
          timeoutMs: 120_000,
        });
        return fs.readFileSync(outFile, 'utf-8');
      })
    );

    res.status(200).json({ results });
  } catch (error) {
    sendError(res, error, 'pairwise BLAST');
  }
}
