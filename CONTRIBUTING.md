# Contributing

## Branches

- `main` serves production md3.io using released material.
- `next` serves next.md3.io: work in progress using material@next when it is a prerelease newer than latest, otherwise material@latest.
- Features merge by pull request into `next`. When material releases, a release pull request merges `next` into `main`.
- Fixes go to `main` and merge forward into `next` the same day.

`MD3_PREVIEW=next` controls only the preview banner, noindex headers and robots response. It is not a feature flag.
