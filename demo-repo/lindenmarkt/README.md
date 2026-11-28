# Lindenmarkt demo source

This folder is the source of the fake shop at `/demo/lindenmarkt`. It is intentionally inaccessible.

Second Pass locates these files when a scan of that page has approved fixes, then builds a diff. With `GITHUB_TOKEN` and `GITHUB_REPOSITORY` set, the same diff is committed on an `a11y/fixes-*` branch and opened as a pull request. The base branch is never updated directly.

The repaired reference copy lives in `demo-repo/lindenmarkt-fixed`.
