// Scaffold count and assembly length of every genome in public/genomes, read
// from its FASTA index (<name>.fna.fai: one line per sequence, length in
// column 2). Results are cached per file and re-read only when it changes.
import fs from 'fs';
import path from 'path';
import { GENOMES_DIR, listGenomeFiles } from '../../lib/server/genomeFiles';
import { sendError } from '../../lib/server/http';

const cache = globalThis.__eumicrobeFaiCache || (globalThis.__eumicrobeFaiCache = new Map());

async function summarize(file) {
  const full = path.join(GENOMES_DIR, file);
  const { mtimeMs, size } = await fs.promises.stat(full);
  const hit = cache.get(file);
  if (hit && hit.mtimeMs === mtimeMs && hit.size === size) return hit.summary;

  let scaffolds = 0;
  let bases = 0;
  for (const line of (await fs.promises.readFile(full, 'utf-8')).split('\n')) {
    const length = Number(line.split('\t')[1]);
    if (Number.isFinite(length) && length > 0) {
      scaffolds += 1;
      bases += length;
    }
  }
  const summary = { file: file.replace(/\.fai$/, ''), scaffolds, bases };
  cache.set(file, { mtimeMs, size, summary });
  return summary;
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end();
  try {
    const indexes = (await listGenomeFiles()).filter((f) => /\.(fna|fa|fasta)\.fai$/i.test(f));
    const genomes = await Promise.all(indexes.map(summarize));
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.status(200).json({ genomes });
  } catch (error) {
    sendError(res, error, 'genome summary');
  }
}
