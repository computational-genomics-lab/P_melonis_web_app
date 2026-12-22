// Client-side helpers for naming a strain's data files.

// "<first 3 letters of genus><first 3 of species>_<strain without spaces>",
// the convention the genome files in public/genomes follow (and the old list view used).
export function strainBasename(species = '', strain = '') {
  const words = species.trim().split(/\s+/);
  const abbreviation = words.length > 1 ? words[0].slice(0, 3) + words[1].slice(0, 3) : species.slice(0, 6);
  return `${abbreviation}_${(strain || '').replace(/\s+/g, '')}`;
}

export const stemOf = (basename) => basename.replace(/_+$/, '');

// Same rule as the server: the strain's files are "<stem>.*" or "<stem>_*".
export const belongsTo = (stem, name) => name.startsWith(`${stem}.`) || name.startsWith(`${stem}_`);

export function genusOf(row) {
  return (row.genus || row.species || '').trim().split(/\s+/)[0];
}
