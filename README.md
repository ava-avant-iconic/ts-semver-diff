# ts-semver-diff

Parse, compare, and diff semantic versions. Determine bump types from conventional commits, calculate version distances, and generate release metadata. Zero-dependency TypeScript.

## Install

```bash
npm install ts-semver-diff
```

## Usage

```typescript
import { parse, compare, diff, bumpFromCommits, applyBump, releaseMeta, sort } from 'ts-semver-diff';

// Parse
const v = parse('1.2.3-beta.1+build.42');
console.log(v?.major); // 1
console.log(v?.prerelease); // ['beta', 1]

// Compare
const a = parse('1.2.3')!;
const b = parse('2.0.0')!;
compare(a, b); // -1 (a < b)

// Diff
diff(a, b); // 'major'

// Bump from conventional commits
const commits = [
  { type: 'feat', description: 'add X', breaking: false },
  { type: 'fix', description: 'fix Y', breaking: true },
];
const bump = bumpFromCommits(commits); // 'major'

// Apply bump
const next = applyBump(a, bump); // 2.0.0

// Release metadata
const meta = releaseMeta('1.2.3', '2.0.0');
// { from: '1.2.3', to: '2.0.0', diffType: 'major', bump: 'major' }

// Sort
sort(['3.0.0', '1.0.0', '2.0.0']); // ['1.0.0', '2.0.0', '3.0.0']
```

## API

| Function | Description |
|----------|-------------|
| `parse(version)` | Parse a semver string into components |
| `parseOrThrow(version)` | Parse or throw on invalid input |
| `isValid(version)` | Check if a string is valid semver |
| `stringify(sv)` | Convert SemVer object to string |
| `compare(a, b)` | Compare two versions (-1, 0, 1) |
| `gt`, `lt`, `eq`, `gte`, `lte` | Comparison helpers |
| `diff(a, b)` | Determine change type between versions |
| `bumpFromCommits(commits)` | Determine bump level from conventional commits |
| `applyBump(sv, bump)` | Apply a version bump |
| `releaseMeta(from, to)` | Generate release metadata |
| `sort(versions)` | Sort version strings ascending |
| `maxSatisfying(versions)` | Find highest version in a list |

## License

MIT
