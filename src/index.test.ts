import {
  parse,
  parseOrThrow,
  isValid,
  stringify,
  compare,
  gt,
  lt,
  eq,
  gte,
  lte,
  diff,
  bumpFromCommits,
  applyBump,
  releaseMeta,
  sort,
  maxSatisfying,
  DiffType,
  BumpType,
} from './index';
import type { SemVer, ConventionalCommit } from './index';

// ---------------------------------------------------------------------------
// parse
// ---------------------------------------------------------------------------

describe('parse', () => {
  it('parses a simple version', () => {
    const sv = parse('1.2.3');
    expect(sv).toEqual({
      major: 1,
      minor: 2,
      patch: 3,
      prerelease: [],
      buildMetadata: [],
    });
  });

  it('parses a version with prerelease', () => {
    const sv = parse('1.2.3-alpha.1');
    expect(sv?.prerelease).toEqual(['alpha', 1]);
  });

  it('parses a version with build metadata', () => {
    const sv = parse('1.2.3+build.456');
    expect(sv?.buildMetadata).toEqual(['build', '456']);
  });

  it('parses a version with both prerelease and build', () => {
    const sv = parse('1.0.0-beta.2+exp.sha.5114f85');
    expect(sv?.prerelease).toEqual(['beta', 2]);
    expect(sv?.buildMetadata).toEqual(['exp', 'sha', '5114f85']);
  });

  it('returns undefined for invalid versions', () => {
    expect(parse('')).toBeUndefined();
    expect(parse('1')).toBeUndefined();
    expect(parse('1.2')).toBeUndefined();
    expect(parse('a.b.c')).toBeUndefined();
    expect(parse('1.2.3.4')).toBeUndefined();
    expect(parse('01.2.3')).toBeUndefined();
  });
});

describe('parseOrThrow', () => {
  it('throws for invalid versions', () => {
    expect(() => parseOrThrow('not-semver')).toThrow('Invalid semver');
  });
});

describe('isValid', () => {
  it('returns true for valid versions', () => {
    expect(isValid('1.0.0')).toBe(true);
    expect(isValid('0.0.0')).toBe(true);
  });

  it('returns false for invalid versions', () => {
    expect(isValid('abc')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// stringify
// ---------------------------------------------------------------------------

describe('stringify', () => {
  it('stringifies a simple version', () => {
    expect(stringify({ major: 1, minor: 2, patch: 3, prerelease: [], buildMetadata: [] })).toBe(
      '1.2.3',
    );
  });

  it('stringifies with prerelease', () => {
    expect(
      stringify({ major: 1, minor: 0, patch: 0, prerelease: ['alpha', 1], buildMetadata: [] }),
    ).toBe('1.0.0-alpha.1');
  });

  it('stringifies with build metadata', () => {
    expect(
      stringify({ major: 2, minor: 0, patch: 0, prerelease: [], buildMetadata: ['build', '42'] }),
    ).toBe('2.0.0+build.42');
  });
});

// ---------------------------------------------------------------------------
// compare
// ---------------------------------------------------------------------------

describe('compare', () => {
  it('compares major versions', () => {
    expect(compare(parse('2.0.0')!, parse('1.0.0')!)).toBe(1);
    expect(compare(parse('1.0.0')!, parse('2.0.0')!)).toBe(-1);
  });

  it('compares minor versions', () => {
    expect(compare(parse('1.2.0')!, parse('1.1.0')!)).toBe(1);
  });

  it('compares patch versions', () => {
    expect(compare(parse('1.0.2')!, parse('1.0.1')!)).toBe(1);
  });

  it('returns 0 for equal versions', () => {
    expect(compare(parse('1.2.3')!, parse('1.2.3')!)).toBe(0);
  });

  it('treats no prerelease as higher than prerelease', () => {
    expect(compare(parse('1.0.0')!, parse('1.0.0-alpha')!)).toBe(1);
    expect(compare(parse('1.0.0-alpha')!, parse('1.0.0')!)).toBe(-1);
  });

  it('compares prerelease identifiers', () => {
    expect(compare(parse('1.0.0-alpha.1')!, parse('1.0.0-alpha.2')!)).toBe(-1);
  });

  it('numeric prerelease has lower precedence than string', () => {
    expect(compare(parse('1.0.0-1')!, parse('1.0.0-alpha')!)).toBe(-1);
  });
});

describe('gt / lt / eq / gte / lte', () => {
  const a = parse('1.2.3')!;
  const b = parse('2.0.0')!;

  expect(gt(b, a)).toBe(true);
  expect(lt(a, b)).toBe(true);
  expect(eq(a, a)).toBe(true);
  expect(gte(b, a)).toBe(true);
  expect(lte(a, b)).toBe(true);
});

// ---------------------------------------------------------------------------
// diff
// ---------------------------------------------------------------------------

describe('diff', () => {
  it('detects major diff', () => {
    expect(diff(parse('1.0.0')!, parse('2.0.0')!)).toBe(DiffType.Major);
  });

  it('detects minor diff', () => {
    expect(diff(parse('1.0.0')!, parse('1.1.0')!)).toBe(DiffType.Minor);
  });

  it('detects patch diff', () => {
    expect(diff(parse('1.0.0')!, parse('1.0.1')!)).toBe(DiffType.Patch);
  });

  it('detects prerelease diff', () => {
    expect(diff(parse('1.0.0-alpha')!, parse('1.0.0-beta')!)).toBe(DiffType.Prerelease);
  });

  it('detects no diff', () => {
    expect(diff(parse('1.0.0')!, parse('1.0.0')!)).toBe(DiffType.None);
  });
});

// ---------------------------------------------------------------------------
// bumpFromCommits
// ---------------------------------------------------------------------------

describe('bumpFromCommits', () => {
  it('returns None for empty array', () => {
    expect(bumpFromCommits([])).toBe(BumpType.None);
  });

  it('returns Patch for fix commits', () => {
    const commits: ConventionalCommit[] = [
      { type: 'fix', description: 'bug fix', breaking: false },
    ];
    expect(bumpFromCommits(commits)).toBe(BumpType.Patch);
  });

  it('returns Minor for feat commits', () => {
    const commits: ConventionalCommit[] = [
      { type: 'feat', description: 'new feature', breaking: false },
    ];
    expect(bumpFromCommits(commits)).toBe(BumpType.Minor);
  });

  it('returns Major for breaking changes', () => {
    const commits: ConventionalCommit[] = [
      { type: 'feat', description: 'breaking feat', breaking: true },
    ];
    expect(bumpFromCommits(commits)).toBe(BumpType.Major);
  });

  it('breaking overrides other types', () => {
    const commits: ConventionalCommit[] = [
      { type: 'fix', description: 'small fix', breaking: false },
      { type: 'feat', description: 'big change', breaking: true },
    ];
    expect(bumpFromCommits(commits)).toBe(BumpType.Major);
  });

  it('feat wins over fix', () => {
    const commits: ConventionalCommit[] = [
      { type: 'fix', description: 'a', breaking: false },
      { type: 'feat', description: 'b', breaking: false },
    ];
    expect(bumpFromCommits(commits)).toBe(BumpType.Minor);
  });

  it('ignores unknown types', () => {
    const commits: ConventionalCommit[] = [
      { type: 'docs', description: 'update readme', breaking: false },
    ];
    expect(bumpFromCommits(commits)).toBe(BumpType.None);
  });
});

// ---------------------------------------------------------------------------
// applyBump
// ---------------------------------------------------------------------------

describe('applyBump', () => {
  const base: SemVer = { major: 1, minor: 2, patch: 3, prerelease: ['beta'], buildMetadata: [] };

  it('bumps major', () => {
    expect(applyBump(base, BumpType.Major)).toEqual({
      major: 2,
      minor: 0,
      patch: 0,
      prerelease: [],
      buildMetadata: [],
    });
  });

  it('bumps minor', () => {
    expect(applyBump(base, BumpType.Minor)).toEqual({
      major: 1,
      minor: 3,
      patch: 0,
      prerelease: [],
      buildMetadata: [],
    });
  });

  it('bumps patch', () => {
    expect(applyBump(base, BumpType.Patch)).toEqual({
      major: 1,
      minor: 2,
      patch: 4,
      prerelease: [],
      buildMetadata: [],
    });
  });

  it('returns same version for None', () => {
    expect(applyBump(base, BumpType.None)).toEqual(base);
  });
});

// ---------------------------------------------------------------------------
// releaseMeta
// ---------------------------------------------------------------------------

describe('releaseMeta', () => {
  it('generates release metadata', () => {
    const meta = releaseMeta('1.2.3', '2.0.0');
    expect(meta).toEqual({
      from: '1.2.3',
      to: '2.0.0',
      diffType: DiffType.Major,
      bump: BumpType.Major,
    });
  });

  it('returns undefined for invalid input', () => {
    expect(releaseMeta('invalid', '1.0.0')).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// sort
// ---------------------------------------------------------------------------

describe('sort', () => {
  it('sorts versions ascending', () => {
    expect(sort(['2.0.0', '1.0.0', '1.5.0'])).toEqual(['1.0.0', '1.5.0', '2.0.0']);
  });

  it('filters invalid versions', () => {
    expect(sort(['1.0.0', 'bad', '2.0.0'])).toEqual(['1.0.0', '2.0.0']);
  });

  it('handles empty array', () => {
    expect(sort([])).toEqual([]);
  });
});

describe('maxSatisfying', () => {
  it('returns the highest version', () => {
    expect(maxSatisfying(['1.0.0', '3.0.0', '2.0.0'])).toBe('3.0.0');
  });

  it('returns undefined for empty or all-invalid', () => {
    expect(maxSatisfying([])).toBeUndefined();
    expect(maxSatisfying(['bad'])).toBeUndefined();
  });
});
