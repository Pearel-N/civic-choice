import { z } from 'zod';

/**
 * The data contract for Civic Choice.
 *
 * Design rules, in priority order:
 *
 *  1. STORE DECLARED FACTS, DERIVE JUDGEMENTS.
 *     Every field here is something a candidate wrote on a legal affidavit or an
 *     institution published. Nothing in this file is an opinion. Severity tiers,
 *     asset growth and any composite figure are computed elsewhere from these
 *     raw values, so the derivation rule can be published and argued with.
 *
 *  2. EVERY CLAIM CARRIES ITS SOURCE.
 *     Reproducing a public affidavit is the legal defence for publishing that a
 *     named person has pending cases. A row without a citation is a liability,
 *     so `source` is required, not optional.
 *
 *  3. ABSENT DATA IS `null`, NEVER MISSING.
 *     Most candidates are challengers with no legislative record at all. Using
 *     `.nullable()` rather than `.optional()` forces every consumer to render an
 *     explicit "no record" state instead of silently showing a blank cell.
 */

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

/**
 * Whole rupees. Affidavits declare in ₹ and are rarely paise-precise, so we
 * never store paise. Largest realistic value (~₹1,400 crore) is 1.4e10, well
 * inside Number.MAX_SAFE_INTEGER.
 */
const Rupees = z.number().int().nonnegative();

const IsoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'expected an ISO date, YYYY-MM-DD');

const HttpsUrl = z
  .string()
  .regex(/^https:\/\/\S+$/, 'expected an https:// URL');

/**
 * Stable, opaque candidate key, used in `?picks=` URLs.
 *
 * MUST NOT encode ballot serial number or display order: those links are meant
 * to be shared, and a decodable ordinal would leak position information that
 * the blind grid exists to suppress.
 */
const CandidateId = z.string().regex(/^c_[a-z0-9]{8,}$/, 'expected c_<8+ alphanumerics>');

const Source = z.object({
  publisher: z.enum(['ECI_FORM_26', 'MYNETA', 'PRS', 'MOSPI']),
  url: HttpsUrl,
  retrievedOn: IsoDate,
});

// ---------------------------------------------------------------------------
// Form 26 — criminal antecedents
// ---------------------------------------------------------------------------

const PendingCase = z.object({
  caseNumber: z.string().min(1),
  court: z.string().min(1),

  /**
   * Raw statute references exactly as written on the affidavit, e.g.
   * "IPC 420", "BNS 318(4)", "RP Act 125".
   *
   * Severity is DERIVED from these by a published rule table (module 1b), never
   * stored here. Two reasons: a stored tier is an editorial judgement we would
   * have to defend per-candidate, and charge-sheet counts are badly confounded
   * by politically-motivated FIRs, protest charges and defamation suits.
   */
  sections: z.array(z.string().min(1)).min(1),

  /**
   * Whether a court has framed charges. This is the single most meaningful
   * distinction in the whole dataset — an FIR is an allegation, framed charges
   * mean a judge found a prima facie case — and it must never be flattened into
   * a bare "N cases" count in the UI.
   */
  chargesFramed: z.boolean(),
  chargesFramedOn: IsoDate.nullable(),
});

const ConvictedCase = z.object({
  caseNumber: z.string().min(1),
  court: z.string().min(1),
  sections: z.array(z.string().min(1)).min(1),
  convictedOn: IsoDate,
  sentence: z.string().min(1),
});

// ---------------------------------------------------------------------------
// Form 26 — assets, liabilities, education
// ---------------------------------------------------------------------------

/**
 * Affidavits break assets down by holder (self / spouse / dependents). We keep
 * that split because a household total alone invites the "assets rose 400%"
 * headline without showing whose assets rose.
 */
const AssetBlock = z.object({
  movable: Rupees,
  immovable: Rupees,
});

const Finances = z.object({
  self: AssetBlock,
  spouse: AssetBlock.nullable(),
  dependents: AssetBlock.nullable(),
  liabilities: Rupees,

  /** Total income declared on the most recent ITR, if the affidavit lists one. */
  declaredAnnualIncome: Rupees.nullable(),
});

/**
 * Highest qualification, as declared.
 *
 * Stored because it is on the affidavit and cheap to keep. NOT currently shown
 * in the comparison grid: education has weak-to-no relationship with
 * legislative effectiveness and displaying it as a competence metric encodes a
 * class bias the project can't defend. Revisit deliberately, not by accident.
 */
const Education = z.object({
  declared: z.string().min(1),
  institution: z.string().nullable(),
  year: z.number().int().min(1900).max(2100).nullable(),
});

// ---------------------------------------------------------------------------
// Incumbent record (PRS + MoSPI) — null for everyone else
// ---------------------------------------------------------------------------

/**
 * Only a sitting legislator has any of this. In a typical 15–20 candidate field
 * that is one or two people, which creates a real problem the UI must solve:
 * the only column with these rows filled IS the incumbent, so an unsolved grid
 * de-anonymises itself on first render. Module 4a has to answer that.
 */
const IncumbentRecord = z.object({
  house: z.enum(['LOK_SABHA', 'RAJYA_SABHA', 'STATE_ASSEMBLY']),
  termStart: IsoDate,

  attendancePct: z.number().min(0).max(100).nullable(),
  questionsAsked: z.number().int().nonnegative().nullable(),
  debatesParticipated: z.number().int().nonnegative().nullable(),
  privateMemberBills: z.number().int().nonnegative().nullable(),

  /**
   * MPLADS / MLALADS. Nullable as a block because the scheme was suspended for
   * 2020–2022, so a real term can legitimately have no figures at all.
   */
  localAreaFund: z
    .object({
      allocated: Rupees,
      utilised: Rupees,
    })
    .nullable(),

  source: Source,
});

// ---------------------------------------------------------------------------
// Candidate
// ---------------------------------------------------------------------------

export const CandidateSchema = z.object({
  id: CandidateId,

  /**
   * Everything under `identity` is withheld until the reveal. Grouping it in one
   * object rather than scattering name/party/symbol across the candidate makes
   * the blind boundary a thing the type system can point at — module 4a picks
   * the candidate apart and never passes this branch into the grid.
   */
  identity: z.object({
    name: z.string().min(1),
    party: z.string().min(1),
    partyAbbreviation: z.string().min(1),
    symbol: z.string().min(1),
    age: z.number().int().min(25).max(120),
  }),

  criminal: z.object({
    pending: z.array(PendingCase),
    convicted: z.array(ConvictedCase),
  }),

  finances: Finances,
  education: Education,
  profession: z.string().min(1),

  incumbentRecord: IncumbentRecord.nullable(),

  source: Source,
});

export const ConstituencySchema = z.object({
  /** Unmissable marker; the validator fails the build if real data keeps it. */
  _status: z.enum(['SAMPLE_DATA_NOT_REAL', 'TRANSCRIBED_VERIFIED']),

  id: z.string().regex(/^[a-z0-9-]+$/),

  /**
   * URL slugs, stored rather than derived from `state` / `name`.
   *
   * These end up in links shared over WhatsApp during a three-week window, so
   * they have to survive editorial corrections to the display name. Deriving
   * the slug would mean that fixing a spelling breaks every circulating link.
   */
  stateSlug: z.string().regex(/^[a-z0-9-]+$/),
  slug: z.string().regex(/^[a-z0-9-]+$/),

  state: z.string().min(1),
  name: z.string().min(1),
  /** Display name in the local script, for the text-overflow cases. */
  nameLocal: z.string().nullable(),
  house: z.enum(['LOK_SABHA', 'STATE_ASSEMBLY']),
  electionYear: z.number().int().min(2000).max(2100),

  /**
   * Seed for the deterministic display shuffle (module 4c). Fixed per
   * constituency so a shared `?picks=` link points at the same columns for the
   * recipient, but uncorrelated with ballot serial or alphabetical order, both
   * of which carry measurable position bias.
   */
  shuffleSeed: z.number().int().nonnegative(),

  candidates: z.array(CandidateSchema).min(2),
});

export type Candidate = z.infer<typeof CandidateSchema>;
export type Constituency = z.infer<typeof ConstituencySchema>;
export type PendingCase = z.infer<typeof PendingCase>;
export type IncumbentRecord = z.infer<typeof IncumbentRecord>;
