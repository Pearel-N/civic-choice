import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ConstituencySchema, type Constituency } from './schema';

const DIR = join(process.cwd(), 'src', 'data', 'constituencies');

/**
 * Reads constituency files from disk and validates them on the way through.
 *
 * This runs at build time only — `output: 'export'` means there is no server at
 * request time. In phase 2 the file read is replaced by a fetch from the ingest
 * pipeline; the schema parse below stays exactly as it is, which is the whole
 * point of having the boundary here.
 */
export async function listConstituencies(): Promise<Constituency[]> {
  const files = (await readdir(DIR)).filter((f) => f.endsWith('.json'));

  const all = await Promise.all(
    files.map(async (file) => {
      const raw = JSON.parse(await readFile(join(DIR, file), 'utf8'));
      const result = ConstituencySchema.safeParse(raw);

      // Fail the build, loudly. A malformed record must never reach a voter.
      if (!result.success) {
        throw new Error(
          `Invalid constituency data in ${file}:\n` +
            result.error.issues
              .map((i) => `  ${i.path.join('.') || '(root)'}: ${i.message}`)
              .join('\n'),
        );
      }

      return result.data;
    }),
  );

  return all.sort((a, b) => a.name.localeCompare(b.name, 'en-IN'));
}

export async function getConstituency(id: string): Promise<Constituency | null> {
  const all = await listConstituencies();
  return all.find((c) => c.id === id) ?? null;
}
