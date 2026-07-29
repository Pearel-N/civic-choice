import { listConstituencies } from '@/data/load';
import styles from './page.module.css';

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export default async function Home() {
  const constituencies = await listConstituencies();

  // Temporary specimen values — see the note on the checks section below.
  const everyone = constituencies.flatMap((c) => c.candidates);
  const longestParty = everyone
    .map((c) => c.identity.party)
    .sort((a, b) => b.length - a.length)[0];
  const richest = everyone
    .map((c) => c.finances.self.movable + c.finances.self.immovable)
    .sort((a, b) => b - a)[0];

  return (
    <main className={styles.page}>
      <header className={styles.masthead}>
        <h1 className={styles.title}>Civic Choice</h1>
        <p className={styles.tagline}>
          Compare the candidates standing in your constituency on what they
          declared to the Election Commission — before you see which party
          they belong to.
        </p>
      </header>

      <h2 className={styles.sectionLabel}>Available constituencies</h2>
      <ul className={styles.list}>
        {constituencies.map((c) => (
          <li key={c.id} className={styles.card}>
            <span className={styles.cardName}>{c.name}</span>
            {c.nameLocal && (
              <span className={styles.cardNameLocal} lang="mr">
                {c.nameLocal}
              </span>
            )}
            {c._status === 'SAMPLE_DATA_NOT_REAL' && (
              <span className={styles.tag}>Sample data</span>
            )}
            <span className={styles.cardMeta}>
              {c.state} · {c.house === 'LOK_SABHA' ? 'Lok Sabha' : 'Assembly'}{' '}
              {c.electionYear} · {c.candidates.length} candidates
            </span>
          </li>
        ))}
      </ul>

      {/*
        Rendering checks. Not product - this exists so the two typography
        problems that will actually bite in module 4 are visible from day one,
        rather than being discovered when the grid is already built. Delete
        this section once the real grid renders.
      */}
      <section className={styles.checks}>
        <h2 className={styles.sectionLabel}>Rendering checks</h2>
        <div className={styles.checkGrid}>
          <span className={styles.checkLabel}>Longest party name</span>
          <span className={styles.checkValue}>{longestParty}</span>

          <span className={styles.checkLabel}>Largest asset figure</span>
          <span className={styles.checkValue} data-numeric>
            {richest !== undefined ? inr.format(richest) : '—'}
          </span>

          <span className={styles.checkLabel}>Devanagari leading</span>
          <span className={styles.checkValue} lang="mr">
            टेस्टपूर पूर्व विधानसभा मतदारसंघ
          </span>
        </div>
      </section>
    </main>
  );
}
