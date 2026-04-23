// ts-semver-diff — Parse, compare, and diff semantic versions

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Semantic version components */
export interface SemVer {
  readonly major: number;
  readonly minor: number;
  readonly patch: number;
  readonly prerelease: ReadonlyArray<string | number>;
  readonly buildMetadata: ReadonlyArray<string>;
}

/** Result of comparing two semantic versions */
export enum DiffType {
  /** Versions are identical */
  None = 'none',
  /** Patch-level change (bug fixes) */
  Patch = 'patch',
  /** Minor-level change (backward-compatible features) */
  Minor = 'minor',
  /** Major-level change (breaking changes) */
  Major = 'major',
  /** Pre-release tag changed */
  Prerelease = 'prerelease',
}

/** Conventional commit types mapped to bump levels */
export enum BumpType {
  None = 'none',
  Patch = 'patch',
  Minor = 'minor',
  Major = 'major',
}

/** Parsed conventional commit */
export interface ConventionalCommit {
  readonly type: string;
  readonly scope?: string;
  readonly description: string;
  readonly breaking: boolean;
}

/** Release metadata generated from a version diff */
export interface ReleaseMeta {
  readonly from: string;
  readonly to: string;
  readonly diffType: DiffType;
  readonly bump: BumpType;
}

// ---------------------------------------------------------------------------
// Parse
// ---------------------------------------------------------------------------

const SEMVER_RE =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([\w.]+))?(?:\+([\w.]+))?$/;

/**
 * Parse a semver string into its components.
 * Returns `undefined` if the string is not valid semver.
 */
export function parse(version: string): SemVer | undefined {
  const match = SEMVER_RE.exec(version.trim());
  if (!match) return undefined;

  const major = parseInt(match[1], 10);
  const minor = parseInt(match[2], 10);
  const patch = parseInt(match[3], 10);

  const prerelease: Array<string | number> = match[4]
    ? match[4].split('.').map((id) => {
        const n = parseInt(id, 10);
        return String(n) === id ? n : id;
      })
    : [];

  const buildMetadata: string[] = match[5] ? match[5].split('.') : [];

  return { major, minor, patch, prerelease, buildMetadata };
}

/**
 * Parse a semver string, throwing on invalid input.
 */
export function parseOrThrow(version: string): SemVer {
  const result = parse(version);
  if (!result) {
    throw new Error(`Invalid semver: "${version}"`);
  }
  return result;
}

/**
 * Validate whether a string is valid semver.
 */
export function isValid(version: string): boolean {
  return parse(version) !== undefined;
}

// ---------------------------------------------------------------------------
// Stringify
// ---------------------------------------------------------------------------

/**
 * Convert a SemVer object back to a string.
 */
export function stringify(sv: SemVer): string {
  let s = `${sv.major}.${sv.minor}.${sv.patch}`;
  if (sv.prerelease.length > 0) {
    s += '-' + sv.prerelease.join('.');
  }
  if (sv.buildMetadata.length > 0) {
    s += '+' + sv.buildMetadata.join('.');
  }
  return s;
}

// ---------------------------------------------------------------------------
// Compare
// ---------------------------------------------------------------------------

/**
 * Compare two SemVer objects.
 * Returns -1 if a < b, 0 if a === b, 1 if a > b.
 */
export function compare(a: SemVer, b: SemVer): number {
  if (a.major !== b.major) return a.major > b.major ? 1 : -1;
  if (a.minor !== b.minor) return a.minor > b.minor ? 1 : -1;
  if (a.patch !== b.patch) return a.patch > b.patch ? 1 : -1;
  return comparePrerelease(a.prerelease, b.prerelease);
}

function comparePrerelease(
  a: ReadonlyArray<string | number>,
  b: ReadonlyArray<string | number>,
): number {
  // No prerelease means higher precedence
  if (a.length === 0 && b.length === 0) return 0;
  if (a.length === 0) return 1;
  if (b.length === 0) return -1;

  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const ai = a[i];
    const bi = b[i];
    if (ai === bi) continue;

    const aIsNum = typeof ai === 'number';
    const bIsNum = typeof bi === 'number';

    // Numeric identifiers always have lower precedence than string
    if (aIsNum && !bIsNum) return -1;
    if (!aIsNum && bIsNum) return 1;

    // Both numbers
    if (aIsNum && bIsNum) {
      return (ai as number) > (bi as number) ? 1 : -1;
    }

    // Both strings
    return String(ai) > String(bi) ? 1 : -1;
  }

  return a.length > b.length ? 1 : a.length < b.length ? -1 : 0;
}

/**
 * Returns true if a > b.
 */
export function gt(a: SemVer, b: SemVer): boolean {
  return compare(a, b) > 0;
}

/**
 * Returns true if a < b.
 */
export function lt(a: SemVer, b: SemVer): boolean {
  return compare(a, b) < 0;
}

/**
 * Returns true if a === b (ignoring build metadata).
 */
export function eq(a: SemVer, b: SemVer): boolean {
  return compare(a, b) === 0;
}

/**
 * Returns true if a >= b.
 */
export function gte(a: SemVer, b: SemVer): boolean {
  return compare(a, b) >= 0;
}

/**
 * Returns true if a <= b.
 */
export function lte(a: SemVer, b: SemVer): boolean {
  return compare(a, b) <= 0;
}

// ---------------------------------------------------------------------------
// Diff
// ---------------------------------------------------------------------------

/**
 * Determine the type of change between two versions.
 */
export function diff(a: SemVer, b: SemVer): DiffType {
  if (a.major !== b.major) return DiffType.Major;
  if (a.minor !== b.minor) return DiffType.Minor;
  if (a.patch !== b.patch) return DiffType.Patch;

  const aPre = a.prerelease.join('.');
  const bPre = b.prerelease.join('.');
  if (aPre !== bPre) return DiffType.Prerelease;

  return DiffType.None;
}

// ---------------------------------------------------------------------------
// Bump
// ---------------------------------------------------------------------------

/**
 * Determine the bump type from a list of conventional commits.
 * Returns the highest bump level found.
 */
export function bumpFromCommits(commits: ReadonlyArray<ConventionalCommit>): BumpType {
  let bump = BumpType.None;

  for (const commit of commits) {
    if (commit.breaking) {
      return BumpType.Major;
    }

    const typeBump = commitTypeToBump(commit.type);
    if (typeBump === BumpType.Minor) {
      if (bump === BumpType.Patch || bump === BumpType.None) {
        bump = BumpType.Minor;
      }
    } else if (typeBump === BumpType.Patch && bump === BumpType.None) {
      bump = BumpType.Patch;
    }
  }

  return bump;
}

function commitTypeToBump(type: string): BumpType {
  switch (type) {
    case 'feat':
      return BumpType.Minor;
    case 'fix':
    case 'perf':
    case 'refactor':
      return BumpType.Patch;
    default:
      return BumpType.None;
  }
}

/**
 * Apply a bump to a semver, returning a new SemVer.
 * Pre-release and build metadata are cleared.
 */
export function applyBump(sv: SemVer, bump: BumpType): SemVer {
  switch (bump) {
    case BumpType.Major:
      return { major: sv.major + 1, minor: 0, patch: 0, prerelease: [], buildMetadata: [] };
    case BumpType.Minor:
      return { major: sv.major, minor: sv.minor + 1, patch: 0, prerelease: [], buildMetadata: [] };
    case BumpType.Patch:
      return { major: sv.major, minor: sv.minor, patch: sv.patch + 1, prerelease: [], buildMetadata: [] };
    default:
      return sv;
  }
}

// ---------------------------------------------------------------------------
// Release Meta
// ---------------------------------------------------------------------------

/**
 * Generate release metadata between two version strings.
 */
export function releaseMeta(from: string, to: string): ReleaseMeta | undefined {
  const a = parse(from);
  const b = parse(to);
  if (!a || !b) return undefined;

  const diffType = diff(a, b);
  const bump = diffTypeToBump(diffType);

  return {
    from: stringify(a),
    to: stringify(b),
    diffType,
    bump,
  };
}

function diffTypeToBump(dt: DiffType): BumpType {
  switch (dt) {
    case DiffType.Major:
      return BumpType.Major;
    case DiffType.Minor:
      return BumpType.Minor;
    case DiffType.Patch:
    case DiffType.Prerelease:
      return BumpType.Patch;
    default:
      return BumpType.None;
  }
}

// ---------------------------------------------------------------------------
// Sort
// ---------------------------------------------------------------------------

/**
 * Sort an array of semver strings in ascending order.
 * Invalid strings are filtered out.
 */
export function sort(versions: ReadonlyArray<string>): string[] {
  return versions
    .map((v) => ({ raw: v, parsed: parse(v) }))
    .filter((x) => x.parsed !== undefined)
    .sort((a, b) => compare(a.parsed!, b.parsed!))
    .map((x) => x.raw);
}

/**
 * Find the maximum version from a list.
 * Returns undefined if no valid versions found.
 */
export function maxSatisfying(versions: ReadonlyArray<string>): string | undefined {
  const sorted = sort(versions);
  return sorted.length > 0 ? sorted[sorted.length - 1] : undefined;
}
