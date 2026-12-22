import { useContext, useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { DataContext } from './components/context_provider/Datafetcher'
import { strainBasename, stemOf, belongsTo, genusOf } from '../lib/strain'
import site from '../site.config'
import styles from '../styles/Home.module.css'

const Treeviewer = dynamic(() => import('./components/viewTypes/newtree'), {
  loading: () => <p>Loading the taxonomy tree…</p>,
})

const formatMb = (bases) => (bases / 1e6).toFixed(bases < 1e7 ? 1 : 0)
const nf = new Intl.NumberFormat('en')

export default function Home() {
  const { data = [], loading } = useContext(DataContext)
  const [summaries, setSummaries] = useState([])
  const [genus, setGenus] = useState(null)
  const [search, setSearch] = useState('')
  const [view, setView] = useState('table')

  useEffect(() => {
    fetch('/api/genome_summary')
      .then((r) => (r.ok ? r.json() : { genomes: [] }))
      .then((d) => setSummaries(d.genomes || []))
      .catch(() => setSummaries([]))
  }, [])

  const rows = useMemo(
    () =>
      (Array.isArray(data) ? data : []).map((row) => {
        const basename = strainBasename(row.species, row.strain)
        const stem = stemOf(basename)
        const summary = summaries.find((s) => belongsTo(stem, s.file))
        return { ...row, basename, summary, genus: genusOf(row) }
      }),
    [data, summaries]
  )

  const genera = useMemo(() => {
    const counts = new Map()
    rows.forEach((r) => counts.set(r.genus, (counts.get(r.genus) || 0) + 1))
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [rows])

  const query = search.trim().toLowerCase()
  const shown = rows.filter(
    (r) =>
      (!genus || r.genus === genus) &&
      (!query || `${r.species} ${r.strain || ''}`.toLowerCase().includes(query))
  )

  return (
    <>
      <section className={styles.intro}>
        <h1 dangerouslySetInnerHTML={{ __html: site.title }} />
        {/* site.lede is trusted, static copy from site.config.js; it may use <i> for Latin names. */}
        <p dangerouslySetInnerHTML={{ __html: site.lede }} />
      </section>

      {genera.length > 1 && (
        <nav className={styles.genera} aria-label="Filter by genus">
          {genera.map(([name, count]) => (
            <button
              key={name}
              type="button"
              className={styles.genus}
              aria-pressed={genus === name}
              onClick={() => setGenus(genus === name ? null : name)}
            >
              <span className={styles.genusName}>{name}</span>
              <sup className={styles.genusCount}>{count}</sup>
            </button>
          ))}
        </nav>
      )}

      <div className={styles.toolbar}>
        <input
          type="search"
          className={styles.search}
          placeholder="Filter by species or strain"
          aria-label="Filter by species or strain"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <p className={styles.count} aria-live="polite">
          {loading
            ? 'Loading genomes…'
            : genus || query
              ? `${shown.length} of ${rows.length} genomes`
              : `${rows.length} genomes`}
          {genus && (
            <button type="button" className={styles.clear} onClick={() => setGenus(null)}>
              Show all genera
            </button>
          )}
        </p>
        <div className={styles.views} role="group" aria-label="View">
          <button type="button" aria-pressed={view === 'table'} onClick={() => setView('table')}>
            Table
          </button>
          <button type="button" aria-pressed={view === 'tree'} onClick={() => setView('tree')}>
            Taxonomy tree
          </button>
        </div>
      </div>

      {view === 'tree' ? (
        <div className={styles.tree}>
          <Treeviewer />
        </div>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.genomes}>
            <thead>
              <tr>
                <th scope="col">Species</th>
                <th scope="col">Strain</th>
                <th scope="col" className={styles.num}>Scaffolds</th>
                <th scope="col" className={styles.num}>Assembly size (Mb)</th>
                <th scope="col"><span className={styles.visuallyHidden}>Data files</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={`${r.organism_ID}-${r.basename}`}>
                  <td className={styles.species}>{r.species}</td>
                  <td>{r.strain || <span className={styles.none}>not given</span>}</td>
                  <td className={styles.num}>{r.summary ? nf.format(r.summary.scaffolds) : '–'}</td>
                  <td className={styles.num}>{r.summary ? formatMb(r.summary.bases) : '–'}</td>
                  <td className={styles.action}>
                    <a href={`/api/download?basename=${encodeURIComponent(r.basename)}`} download={`${stemOf(r.basename)}.zip`}>
                      Download
                    </a>
                  </td>
                </tr>
              ))}
              {!loading && shown.length === 0 && (
                <tr>
                  <td colSpan={5} className={styles.empty}>
                    No genomes match {query ? `“${search}”` : 'this filter'}{genus ? ` in ${genus}` : ''}. Clear the filter to see all {rows.length}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
