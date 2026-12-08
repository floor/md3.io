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

The 40 committed JSON files are the corrected M3 token export measured on material next
[`b5f454dca55277ac4846a2d9dbb722cc9e149ba9`](https://github.com/floor/material/commit/b5f454dca55277ac4846a2d9dbb722cc9e149ba9),
on 2026-12-07. The export names the M3 design-system database as its source. Concatenating the 39
`*-family.json` files in filename order gives SHA-256
`cfc3af6da384fab23560fa9668fb0c34385d7d75b88f5e69ff226307e2a59a70`.

Each token carries its component, set, state, kind, M3 value and implementation values/statuses. Confirmed
`differs` is separate from generated `drift-candidate`. `not-yet-measured` and `measured-planned` are not yet
measured; `not-measurable` is a separate neutral state. None of those three counts as an implementation value.
`measuredUnmappedRows` preserves measurements without an M3 token.

The loader prefers component files with `activeTokens`, then fills missing component/key pairs from combined
exports. `buttons-family.json` (358 tokens) and `buttons-family-all.json` (1,269 tokens spanning eight owners)
are both kept. Duplicate keys count once within an owner, rather than once across all owners. The empty
bottom-app-bar and select files are intentional; Select's tokens belong to Menus.

The resulting 4,722 component/token pairs contain 123 material-not-applicable entries outside its denominator.
Of 4,599 applicable tokens, 2,545 have material values: 2,394 match, 110 await confirmation and 41 differ.
There are 2,016 not yet measured (including planned and legacy missing values) and 38 not measurable.
Scroll fields is included in totals and Coverage, with its name unlinked until it has a component page.

The Specs index is derived in memory when the server starts; no generated database file is committed. A
component without an export keeps the legacy property matrix. On the dev server a `.specs-tokens` file at the
root may point at another export folder. Source snapshots for older property/Compose-token APIs remain above.
