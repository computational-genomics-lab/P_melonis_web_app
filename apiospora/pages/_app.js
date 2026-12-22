import '@/styles/globals.css'
import Head from 'next/head'
import { Spectral, Public_Sans } from '@next/font/google'
import 'antd/dist/reset.css';
import Navbar from './navbar'
import { DataProvider } from './components/context_provider/Datafetcher';
import { SelectedValuesProvider } from './components/context_provider/selectedvaluescontext';
import site from '../site.config';

// Self-hosted at build time by @next/font: no request to Google from visitors.
const serif = Spectral({ weight: ['400', '500', '600'], style: ['normal', 'italic'], subsets: ['latin'], display: 'swap' });
const sans = Public_Sans({ subsets: ['latin'], display: 'swap' });

function MyApp({ Component, pageProps }) {
  return <>
    <style jsx global>{`
      :root {
        --font-serif: ${serif.style.fontFamily};
        --font-sans: ${sans.style.fontFamily};
      }
    `}</style>
    <Head>
      <title>{`${site.name} | EumicrobeDB`}</title>
      <meta name="description" content={site.lede.replace(/<[^>]+>/g, '')} />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <link rel="icon" href="/CGLabLogo.jpg" />
      <link
        rel="stylesheet"
        href="https://maxcdn.bootstrapcdn.com/bootstrap/3.3.6/css/bootstrap.min.css"
        integrity="sha384-1q8mTJOASx8j1Au+a5WDVnPi2lkFfwwEAa8hDDdjZlpLegxhjVME1fgjWPGmkzs7"
        crossOrigin="anonymous"
      />
    </Head>
    <DataProvider>
      <SelectedValuesProvider>
        <Navbar />
        <main className="page">
          <Component {...pageProps} />
        </main>
      </SelectedValuesProvider>
    </DataProvider>
    <footer className="footer">
      <a href="https://sites.google.com/view/stlab-iicb/" target="_blank" rel="noopener noreferrer">
        <img src="/CGLabLogo.jpg" alt="" className="logo" />
        <span>Maintained by CG-Lab, CSIR-IICB</span>
      </a>
    </footer>
  </>
}

// Components live under pages/, so `next build` would try to prerender each of
// them as a static page with no props, and they crash. With getInitialProps
// every page is rendered per request (what `next dev` always did), so nothing
// is prerendered at build time.
MyApp.getInitialProps = async (appContext) => {
  const pageProps = appContext.Component.getInitialProps
    ? await appContext.Component.getInitialProps(appContext.ctx)
    : {};
  return { pageProps };
};

export default MyApp
