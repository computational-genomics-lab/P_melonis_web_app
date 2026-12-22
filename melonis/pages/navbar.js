import React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import site from '../site.config'

const LINKS = [
  { href: '/', label: 'Genomes' },
  { href: '/nav_pages/query', label: 'Query' },
  { href: '/nav_pages/statistics', label: 'Statistics' },
  { href: '/nav_pages/tools', label: 'Tools' },
  { href: '/nav_pages/contact', label: 'Genome browser' },
];

function Navbar() {
  const { pathname } = useRouter();

  return (
    <header className="masthead">
      <Link href="/" className="wordmark">
        <span className="wordmark-db">EumicrobeDB</span>
        <span className={site.nameIsTaxon ? 'wordmark-site taxon' : 'wordmark-site'}>{site.name}</span>
      </Link>
      <nav aria-label="Main">
        <ul className="masthead-nav">
          {LINKS.map(({ href, label }) => (
            <li key={href}>
              <Link href={href} aria-current={pathname === href ? 'page' : undefined}>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}

export default Navbar;
