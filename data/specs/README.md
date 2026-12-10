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

The 37 family files and `totals.json` were generated on 2026-12-10 UTC from material's
[`v3.18.0` tag commit `e0535489f967150b9fe2e21d1620c32aff5a4938`](https://github.com/floor/material/commit/e0535489f967150b9fe2e21d1620c32aff5a4938).
Concatenating the `*-family.json` files in filename order gives SHA-256
`77a0303f6448bdcbb32a356caf6022be909e944e990a51abb172c2af8e7f59b7`.
The accompanying `head.json` records the generation time, tag commit, headline counts, and each file's hash.
The family files keep the measurement revision and date from the upstream inputs.

Each token carries its component, set, state, kind, M3 value and implementation values/statuses. Confirmed
`differs` is separate from generated `drift-candidate`. `not-yet-measured` and `measured-planned` are not yet
measured. `not-measurable` is a separate neutral state. None of those three counts as an implementation value.
`measuredUnmappedRows` preserves measurements without an M3 token.

The headline counts each M3 token key once. Of 4,488 applicable tokens, 3,960 have material values:
3,657 match, 291 await confirmation, and 12 differ. There are also 409 not implemented, 87 not measurable,
32 accepted deviations, and zero not yet measured. Outside the denominator there are 142 not applicable
and 51 with no value. Component coverage counts each component/key pair, so shared tokens can appear on
several component pages. Scroll fields is included in totals and Coverage, with its name unlinked until it
has a component page.

The Specs index is derived in memory when the server starts. A component without an export keeps the
legacy property matrix. On the dev server a `.specs-tokens` file at the root may point at another export
folder. Source snapshots for older property and Compose-token APIs remain above.
