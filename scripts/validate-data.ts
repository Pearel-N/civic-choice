/**
 * Validates every constituency file against the schema, then reports which
 * edge cases the fixtures actually exercise.
 *
 * The second half matters as much as the first: the point of Phase 1 is to hit
 * real Indian political data's awkward shapes before the UI exists, and a
 * fixture set that quietly stopped covering "candidate with zero cases" is how
 * a null-state bug reaches production.
 */

import { readdir, readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ConstituencySchema, type Constituency } from '../src/data/schema';

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(HERE, '..', 'src', 'data', 'constituencies');

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

type Check = { label: string; hit: (c: Constituency) => boolean };

/** Edge cases drawn from the PRD's "replicate Indian political data" goal. */
const COVERAGE: Check[] = [
  {
    label: 'candidate with zero criminal cases (null state)',
    hit: (c) => c.candidates.some((x) => x.criminal.pending.length === 0 && x.criminal.convicted.length === 0),
  },
  {
    label: 'candidate with a past conviction',
    hit: (c) => c.candidates.some((x) => x.criminal.convicted.length > 0),
  },
  {
    label: 'pending case with charges NOT framed (allegation only)',
    hit: (c) => c.candidates.some((x) => x.criminal.pending.some((p) => !p.chargesFramed)),
  },
  {
    label: 'challenger with no legislative record at all',
    hit: (c) => c.candidates.some((x) => x.incumbentRecord === null),
  },
  {
    label: 'incumbent with local-area fund data',
    hit: (c) => c.candidates.some((x) => x.incumbentRecord?.localAreaFund != null),
  },
  {
    label: 'incumbent with NO fund data (2020–22 scheme suspension)',
    hit: (c) => c.candidates.some((x) => x.incumbentRecord != null && x.incumbentRecord.localAreaFund === null),
  },
  {
    label: 'assets above ₹100 crore (large-number formatting)',
    hit: (c) => c.candidates.some((x) => x.finances.self.immovable + x.finances.self.movable > 1_000_000_000),
  },
  {
    label: 'assets below ₹50 lakh (small-number formatting)',
    hit: (c) => c.candidates.some((x) => x.finances.self.immovable + x.finances.self.movable < 5_000_000),
  },
  {
    label: 'party name over 40 chars (text overflow)',
    hit: (c) => c.candidates.some((x) => x.identity.party.length > 40),
  },
  {
    label: 'non-Latin script present (Devanagari/Tamil/Telugu rendering)',
    hit: (c) => /[ऀ-෿]/.test(JSON.stringify(c)),
  },
  {
    label: 'candidate with no spouse/dependent assets declared',
    hit: (c) => c.candidates.some((x) => x.finances.spouse === null),
  },
  {
    label: 'candidate with no declared income (null ITR)',
    hit: (c) => c.candidates.some((x) => x.finances.declaredAnnualIncome === null),
  },
];

async function main() {
  const files = (await readdir(DATA_DIR)).filter((f) => f.endsWith('.json'));

  if (files.length === 0) {
    console.error(`No .json files in ${DATA_DIR}`);
    process.exit(1);
  }

  const parsed: Constituency[] = [];
  let failed = 0;

  console.log('\nSCHEMA\n');

  for (const file of files) {
    const raw = JSON.parse(await readFile(join(DATA_DIR, file), 'utf8'));
    const result = ConstituencySchema.safeParse(raw);

    if (!result.success) {
      failed++;
      console.log(`  FAIL  ${file}`);
      for (const issue of result.error.issues) {
        console.log(`          ${issue.path.join('.') || '(root)'}: ${issue.message}`);
      }
      continue;
    }

    const c = result.data;
    parsed.push(c);

    const ids = new Set(c.candidates.map((x) => x.id));
    if (ids.size !== c.candidates.length) {
      failed++;
      console.log(`  FAIL  ${file} — duplicate candidate ids`);
      continue;
    }

    const flag = c._status === 'SAMPLE_DATA_NOT_REAL' ? '  [SAMPLE]' : '';
    console.log(`  ok    ${file} — ${c.candidates.length} candidates${flag}`);
  }

  console.log('\nEDGE CASE COVERAGE\n');

  const uncovered: string[] = [];
  for (const check of COVERAGE) {
    const covered = parsed.some(check.hit);
    if (!covered) uncovered.push(check.label);
    console.log(`  ${covered ? 'ok   ' : 'MISS '} ${check.label}`);
  }

  console.log('\nSAMPLE RENDERING\n');

  const first = parsed[0];
  if (first) {
    for (const cand of first.candidates) {
      const net =
        cand.finances.self.movable +
        cand.finances.self.immovable -
        cand.finances.liabilities;
      const rec = cand.incumbentRecord;
      console.log(
        `  ${cand.id}  net ${inr.format(net).padStart(18)}  ` +
          `pending ${String(cand.criminal.pending.length).padStart(2)}  ` +
          `attendance ${rec?.attendancePct != null ? `${rec.attendancePct}%` : 'no record'}`,
      );
    }
  }

  console.log(
    `\n${files.length - failed}/${files.length} files valid, ` +
      `${COVERAGE.length - uncovered.length}/${COVERAGE.length} edge cases covered\n`,
  );

  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
