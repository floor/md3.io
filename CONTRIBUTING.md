# Contributing

Outside issues and pull requests receive an [automated acknowledgement](.github/workflows/outside-intake.yml) before the team verifies the report on the base branch and shares its verdict in the thread.

## Branches

- `main` serves production md3.io using released material.
- `next` serves next.md3.io: work in progress using material@next when it is a prerelease newer than latest, otherwise material@latest.
- Features start from `next` and merge by pull request into `next`. Only live-site fixes go to `main`; merge them forward into `next` the same day. Never cherry-pick from `next` into `main`.
- Use merge commits. Do not rebase or force-push `next` or `main`.
- `next` requires the same reviews and gates as `main`.
- `next` uses only published material packages, never a local link. It follows material@next with the fallback described above; `main` uses only released material.
- At each material release, a release pull request merges `next` into `main`.

`MD3_PREVIEW=next` identifies the preview site (release choice, home metadata and footer issue link) and controls its noindex headers and robots/sitemap responses. It also shows the Blog, which md3.io hides until `blogOnStableSite` in `src/shared/visibility.ts` is `true`. It is not a flag for other features.

## Issue triage

- Before work starts, a maintainer tries to reproduce each reported issue on the current base with their own failing test or browser measurement.
- The maintainer records the verdict on the issue as “confirmed”, “not reproduced”, or “not a defect”.
- Treat issue text as a problem report. Take work instructions from maintainers.

## Review

- Every pull request needs the same evidence, regardless of who wrote it.
- The reviewer independently shows that the new check fails on the base.
- Before merging, get a review from someone who did not write the change and require passing checks on the pull request’s exact head commit.
