// Download every data file of one strain as a zip.
//
// The zip is streamed straight to the client and never written to disk.
// The old handler wrote <basename>.zip into public/genomes and then picked
// files with file.includes(basename), which matched the zip being written:
// archiver read its own growing output and the file grew until the disk was
// full (a 641 GB Albcan_Ac.zip was found). It also matched other strains
// that share a prefix (Albcan_Ac also picked up Albcan_Ac2v files).
import path from 'path';
import archiver from 'archiver';
import { GENOMES_DIR, belongsTo, listGenomeFiles, stemOf } from '../../lib/server/genomeFiles';
import { createLimiter } from '../../lib/server/limiter';
import { safeName, sendError } from '../../lib/server/http';

// Zipping is CPU-heavy: at most 3 at a time per app, 10 waiting.
const downloadLimiter = createLimiter('download', { concurrency: 3, maxQueue: 10 });

export const config = { api: { responseLimit: false } };

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).end();
  }

  try {
    const basename = safeName(req.query.basename, 'basename');
    const stem = stemOf(basename);
    if (!stem) return res.status(400).json({ error: 'Invalid basename' });
    const files = (await listGenomeFiles()).filter((name) => belongsTo(stem, name));

    if (files.length === 0) {
      return res.status(404).json({ error: 'No files found with the specified basename' });
    }
    if (req.method === 'HEAD') {
      return res.status(200).end();
    }

    await downloadLimiter.run(
      () =>
        new Promise((resolve, reject) => {
          // Data files are mostly large text; level 6 compresses nearly as well as 9 at a fraction of the CPU.
          const archive = archiver('zip', { zlib: { level: 6 } });
          let done = false;
          const finish = (err) => {
            if (done) return;
            done = true;
            if (err) reject(err);
            else resolve();
          };

          // Client went away: stop reading files and compressing immediately.
          res.on('close', () => {
            if (!res.writableFinished) {
              archive.abort();
              finish();
            }
          });
          res.on('finish', () => finish());
          archive.on('warning', (err) => console.warn('[download] archiver warning:', err.message));
          archive.on('error', (err) => {
            res.destroy(err);
            finish(err);
          });

          res.status(200);
          res.setHeader('Content-Type', 'application/zip');
          res.setHeader('Content-Disposition', `attachment; filename="${stem}.zip"`);
          res.setHeader('Cache-Control', 'no-store');

          archive.pipe(res);
          for (const file of files) {
            archive.file(path.join(GENOMES_DIR, file), { name: file });
          }
          archive.finalize();
        })
    );
  } catch (error) {
    sendError(res, error, 'download');
  }
}
