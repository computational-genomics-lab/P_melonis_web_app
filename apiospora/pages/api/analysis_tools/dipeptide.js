// Dipeptide frequency of a user sequence (perl script), in a per-request temp directory.
import fs from 'fs';
import path from 'path';
import { withTempDir } from '../../../lib/server/tempWorkspace';
import { runProcess } from '../../../lib/server/runProcess';
import { toolLimiter } from '../../../lib/server/limiter';
import { fastaParam, sendError } from '../../../lib/server/http';

const SCRIPT = path.join(process.cwd(), 'pages', 'api', 'analysis_tools', 'scripts', 'dipeptidefreq.pl');

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end();

  try {
    const fasta = fastaParam(req.query.sequence, 'UserSequence');

    const results = await toolLimiter.run(() =>
      withTempDir(async (dir) => {
        const inFile = path.join(dir, 'input.fasta');
        const outFile = path.join(dir, 'dipeptide_freq.txt');
        fs.writeFileSync(inFile, fasta);
        await runProcess('perl', ['-I', path.dirname(SCRIPT), SCRIPT, inFile, outFile], { cwd: dir, timeoutMs: 60_000 });
        return fs.readFileSync(outFile, 'utf-8');
      })
    );

    res.status(200).json({ results });
  } catch (error) {
    sendError(res, error, 'dipeptide frequency analysis');
  }
}
