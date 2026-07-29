import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getConstituencyBySlug, listConstituencies } from '@/data/load';
import styles from './page.module.css';

type Params = { state: string; constituency: string };

/**
 * Enumerates every page to build. Required by `output: 'export'` — there is no
 * server at request time, so a route that isn't listed here simply doesn't
 * exist. At national scale this generates ~4,600 pages, which is a long build
 * but a free runtime, and the whole point is that election-day traffic hits a
 * CDN rather than anything we operate.
 */
export async function generateStaticParams(): Promise<Params[]> {
  const all = await listConstituencies();
  return all.map((c) => ({ state: c.stateSlug, constituency: c.slug }));
}

export default async function ConstituencyPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { state, constituency } = await params;
  const data = await getConstituencyBySlug(state, constituency);

  if (!data) notFound();

  return (
    <main className={styles.page}>
      <nav className={styles.breadcrumb}>
        <Link href="/" className={styles.back}>
          ← Change constituency
        </Link>
      </nav>

      <header className={styles.header}>
        <h1 className={styles.title}>{data.name}</h1>
        {data.nameLocal && (
          <p className={styles.titleLocal} lang={data.stateSlug === 'tamil-nadu' ? 'ta' : 'mr'}>
            {data.nameLocal}
          </p>
        )}
        <p className={styles.meta}>
          {data.state} · {data.house === 'LOK_SABHA' ? 'Lok Sabha' : 'Assembly'}{' '}
          {data.electionYear} · {data.candidates.length} candidates
        </p>
        {data._status === 'SAMPLE_DATA_NOT_REAL' && (
          <p className={styles.warning}>
            Sample data. These candidates are invented and the figures are not
            real.
          </p>
        )}
      </header>

      {/* Module 4 replaces this with the blind comparison grid. */}
      <section className={styles.placeholder}>
        <p className={styles.placeholderTitle}>
          Blind comparison grid — module 4
        </p>
        <p className={styles.placeholderBody}>
          {data.candidates.length} candidates will appear here as anonymised
          columns, with names, parties and symbols withheld until after
          selection.
        </p>
      </section>
    </main>
  );
}
