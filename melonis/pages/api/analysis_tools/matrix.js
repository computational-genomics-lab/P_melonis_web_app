// Position-specific matrix of user sequence(s) (perl script), in a per-request temp directory.
import fs from 'fs';
import path from 'path';
import { withTempDir } from '../../../lib/server/tempWorkspace';
import { runProcess } from '../../../lib/server/runProcess';
import { toolLimiter } from '../../../lib/server/limiter';
import { BadRequest, fastaParam, sendError } from '../../../lib/server/http';

const SCRIPT = path.join(process.cwd(), 'pages', 'api', 'analysis_tools', 'scripts', 'pssm2.pl');

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end();

  try {
    const { type } = req.query;
    if (typeof type !== 'string' || !/^[A-Za-z0-9_]{1,32}$/.test(type)) throw new BadRequest('Invalid type');
    const fasta = fastaParam(req.query.sequence, 'UserSequence');

    const results = await toolLimiter.run(() =>
      withTempDir(async (dir) => {
        const inFile = path.join(dir, 'input.fasta');
        const outFile = path.join(dir, 'matrix_results.txt');
        fs.writeFileSync(inFile, fasta);
        await runProcess('perl', ['-I', path.dirname(SCRIPT), SCRIPT, inFile, type, outFile], { cwd: dir, timeoutMs: 60_000 });
        return fs.readFileSync(outFile, 'utf-8');
      })
    );

    res.status(200).json({ results });
  } catch (error) {
    sendError(res, error, 'matrix analysis');
  }
}
