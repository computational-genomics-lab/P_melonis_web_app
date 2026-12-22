# EumicrobeDB genome portals

Web portals for browsing and searching eukaryotic microbe genomes. Each one is a Next.js
application backed by a MySQL database in the GAL schema, and each is the web front end that
[galEupy](https://github.com/computational-genomics-lab/galEupy) installs and configures.

This repository holds one portal per folder:

| Folder | Portal | Genomes |
|---|---|---|
| [`oomycetes/`](oomycetes/) | oomycetes.eumicrobedb.org | Oomycetes: *Phytophthora*, *Pythium*, *Albugo* and relatives |
| [`melonis/`](melonis/) | melonis.eumicrobedb.org | *Phytophthora melonis* strains |
| [`apiospora/`](apiospora/) | apiospora.eumicrobedb.org | *Apiospora* and the related fungi *Arthrinium* and *Nigrospora* |

The three folders share most of their code. Each keeps its own history, which runs back to when
the portals lived on separate branches. A portal's name, heading and introduction are set in its
`site.config.js`.

What each portal offers:

- a genome index with scaffold counts and assembly sizes, read from each assembly's FASTA index
- genome and scaffold statistics, with charts
- gene search by gene ID, gene name, genome location, primary annotation, protein domain, COG,
  KEGG, KEGG orthology and gene cluster
- a JBrowse 2 genome browser
- sequence tools: BLAST, pairwise alignment (bl2seq), subsequence extraction, EMBOSS translation,
  position-specific scoring matrices and dipeptide frequencies
- downloads of each strain's genome files

## Requirements

- Node.js 18 or newer and npm
- MySQL with the genome database loaded (galEupy does this)
- legacy NCBI BLAST (`blastall`, `bl2seq`), EMBOSS (`transeq`) and Perl on the server's `PATH`,
  for the sequence tools
- PM2, to keep a portal running in production

## Setup

Run these commands inside the folder of the portal you want, for example `melonis/`:

```bash
npm install
cp .env.local.example .env.local     # then fill in DB_HOST, DB_USER, DB_PASSWORD, DB_NAME
npm run dev                          # for development only
```

For production, build once and let PM2 run `next start`:

```bash
NEXT_DIST_DIR=.next-prod npx next build
pm2 start ecosystem.config.js        # then: pm2 save
```

`ecosystem.config.js` sets the port, the restart policy and the memory limit. After a code change,
rebuild and run `pm2 reload <name>`. Don't run `next dev` under PM2: it restarts in a loop when its
port is held.

Some data is not in the repository and has to be provided on the server, inside the portal's
folder:

| What | Where |
|---|---|
| genome files offered for download | `public/genomes/` |
| BLAST databases, one per organism | `pages/components/BLAST_DATA/BLASTN_DATA/` |
| JBrowse 2 configuration | `pages/components/visualization/config.json` |

## Layout of a portal

- `pages/` holds the pages and navigation.
- `pages/api/` holds the server routes: database queries (`querypage_calls/`, `statistics_calls/`),
  genome downloads and summaries, and the sequence tools (`analysis_tools/`, with their Perl
  helper scripts in `scripts/`).
- `pages/components/` holds the React components for queries, plots, the analysis tools and the
  genome browser.
- `lib/server/` holds shared server code: the database pool, request checks, the limit on
  concurrent tool runs, and per-request scratch directories.
- `styles/` holds the site's styles. `styles/globals.css` defines the colours and type.

## Credits

Developed at the Computational Genomics Lab, CSIR-Indian Institute of Chemical Biology, Kolkata.
