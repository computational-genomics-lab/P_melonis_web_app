// BLAST a user sequence against one or more organism databases.
//
// Each request works in its own temp directory (removed afterwards), runs
// blastall without a shell and with a time limit, and waits for a slot in the
// shared tool limiter so simultaneous users cannot start unbounded BLAST runs.
// Results of every selected organism are concatenated, as the original
// `>> blast_results.txt` version did.
import fs from 'fs';
import path from 'path';
import { withTempDir } from '../../../lib/server/tempWorkspace';
import { runProcess } from '../../../lib/server/runProcess';
import { toolLimiter } from '../../../lib/server/limiter';
import { BadRequest, fastaParam, safeName, sendError } from '../../../lib/server/http';

const BLAST_DB_DIR = path.join(process.cwd(), 'pages', 'components', 'BLAST_DATA', 'BLASTN_DATA');
const MAX_ORGANISMS = 100;

function blastDb(organism) {
  const name = safeName(organism, 'organism');
  const base = path.join(BLAST_DB_DIR, name);
  if (!fs.existsSync(`${base}.nin`) && !fs.existsSync(`${base}.nal`)) {
    throw new BadRequest(`Unknown organism database: ${name}`);
  }
  return base;
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end();

  try {
    const { sequence, organisms, type } = req.query;

    if (!['blastn', 'tblastn', 'tblastx'].includes(type)) {
      throw new BadRequest('Invalid BLAST type');
    }
    if (typeof organisms !== 'string' || organisms.trim() === '') {
      throw new BadRequest('At least one organism is required');
    }
    const organismList = organisms.split(',').map((o) => o.trim()).filter(Boolean);
    if (organismList.length > MAX_ORGANISMS) throw new BadRequest('Too many organisms selected');
    const dbs = organismList.map((o) => ({ organism: o, db: blastDb(o) }));

    const results = await toolLimiter.run(() =>
      withTempDir(async (dir) => {
        let combined = '';
        for (const { organism, db } of dbs) {
          const queryFile = path.join(dir, 'query.fasta');
          const outFile = path.join(dir, 'out.txt');
          fs.writeFileSync(queryFile, fastaParam(sequence, organism));
          await runProcess('blastall', ['-p', type, '-i', queryFile, '-d', db, '-o', outFile], {
            cwd: dir,
            timeoutMs: 180_000,
          });
          combined += fs.readFileSync(outFile, 'utf-8');
        }
        return combined;
      })
    );

    res.status(200).json({ results });
  } catch (error) {
    sendError(res, error, 'BLAST');
  }
}
