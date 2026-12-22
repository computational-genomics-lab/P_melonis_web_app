// Translate a nucleotide sequence with EMBOSS transeq.
//
// The old version ran exec(`echo "${sequence}" | transeq stdin stdout`), which
// let any visitor run shell commands on the server. The sequence is now
// validated and passed to transeq on stdin, with no shell involved.
import { runProcess } from '../../../lib/server/runProcess';
import { toolLimiter } from '../../../lib/server/limiter';
import { fastaParam, sendError } from '../../../lib/server/http';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const fasta = fastaParam(req.body?.sequence, 'UserSequence');
    const { stdout } = await toolLimiter.run(() =>
      runProcess('transeq', ['-sequence', 'stdin', '-outseq', 'stdout', '-auto'], { input: fasta, timeoutMs: 30_000 })
    );
    res.status(200).json({ result: stdout });
  } catch (error) {
    sendError(res, error, 'EMBOSS');
  }
}
