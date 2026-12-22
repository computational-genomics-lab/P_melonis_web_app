// Locating a strain's data files in public/genomes, shared by the download and
// genome-summary routes so both agree on which files belong to a strain.
import fs from 'fs';
import path from 'path';

export const GENOMES_DIR = path.join(process.cwd(), 'public', 'genomes');

// The UI builds "<Genspe>_<strain>"; with an empty strain that ends in "_".
export function stemOf(basename) {
  return basename.replace(/_+$/, '');
}

// A strain's files are "<stem>.*" or "<stem>_*": never a zip, never a hidden or
// editor file. (So "Albcan_Ac" does not pick up "Albcan_Ac2v" files.)
export function belongsTo(stem, name) {
  return (name.startsWith(`${stem}.`) || name.startsWith(`${stem}_`)) && !name.toLowerCase().endsWith('.zip');
}

export async function listGenomeFiles() {
  return (await fs.promises.readdir(GENOMES_DIR, { withFileTypes: true }))
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name);
}
