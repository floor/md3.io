# Vendored conformance releases

The site reads only these committed snapshots. Older releases remain available through the versioned Specs APIs.
Run `bun run specs:sync` after changing the exact material dependency pin.

For material 3.17.2 the source is tag `v3.17.2`, whose annotated tag points to commit
`9bc9d74be444b77aea85dd54d6ac83af3bb0aa54`:

- [Publication metadata and component order](https://github.com/floor/material/blob/9bc9d74be444b77aea85dd54d6ac83af3bb0aa54/conformance/matrix/index.json).
- [Component records and provenance](https://github.com/floor/material/tree/9bc9d74be444b77aea85dd54d6ac83af3bb0aa54/conformance/matrix).
- [Upstream storage format](https://github.com/floor/material/blob/9bc9d74be444b77aea85dd54d6ac83af3bb0aa54/conformance/matrix-design.md).
- [Coverage generator](https://github.com/floor/material/blob/9bc9d74be444b77aea85dd54d6ac83af3bb0aa54/scripts/conformance/coverage.ts),
  using that commit's token snapshot, row bindings, coverage map and pinned Compose reference.

The script resolves the tag to its commit before downloading. For split releases, it reads the records with
upstream `readMatrix` (which checks provenance) and invokes upstream `generateCoverage` against that matrix.
This needs Git, tar and Bun, but no material install, browser or measurement rerun. Downloaded release sources remain
in ignored `analysis/specs-sync-*` for inspection. Only the resulting matrix and coverage are vendored.

The publication's `measured` field is **2026-12-03** and its measurement commit is
`24ca7d6d20d9f19af80254962018f2a56f1f1649`. The page uses that measurement date, not the tag date of 2026-12-05.
The `source` record in both files preserves the tag commit separately from the measurement commit.

The 3.17.2 matrix has 886 rows across 38 component records. Coverage is 601 measured, 1,512 unmeasured and three
not-applicable distinct Compose component tokens: 601 / 2,113 = 28.44%. Shared file/token pairs count once overall;
component lists may repeat them. The generator's foundation totals are separate. Match percentages compare measured
rows with each reference and are not token-coverage percentages.

The 3.16.10 files are unchanged. Legacy releases that publish `conformance/matrix.json` and `coverage.json` can still
be synced directly; the server and row index continue to consume schema 1 for both layouts.

## M3 token exports (`m3-tokens/`)

`m3-tokens/` contains the conformance exports of M3's token tables (schema 3), including the combined button-family file.
Conformance regenerated these 40 JSON exports on 2026-12-07 against material `next` at
`b504111c8c7779e54ee8b6fe3fe3a6a7445582c6`. The `measured.material` field records the measured
`version` and `date` that the material Specs card displays. The M3 tables were read on 2026-12-06 from
the design-system database that m3.material.io's "Tokens & specs" pages publish. Each token
carries its set, state group, kind, M3 value (a role for colours), and material's, Compose Material 3's and Flutter's
values with a status (match, differs, no-value, not-applicable) and a method (measured, declared).
`measuredUnmappedRows` lists material's measurements that have no M3 token.

They feed each component's token table, on md3.io's next branch (next.md3.io) until it is released. A component with
no export keeps the matrix rows above. On the dev server, a `.specs-tokens` file at the root may name another folder of
exports. `src/server/specs-tokens.ts` reads them; a token in two files counts once.
