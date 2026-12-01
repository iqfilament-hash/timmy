# Timmy

## Git

- When a change is finished and `claude plugin test progress` passes, commit it and push the current branch. No need to ask first.
- Never push to `main` or force-push. Work on a branch; open a PR for it if there isn't one (`gh pr create`), otherwise pushing updates the open PR.
- Once the PR is pushed, wait for the `test` check on GitHub (`gh pr checks --watch`). If it passes, merge it yourself (`gh pr merge --merge`), then update the installed plugin: `claude plugin marketplace update onion-mods` and `claude plugin update progress@onion-mods`.
- When a change touches anything under `progress/`, bump the patch version in `progress/.claude-plugin/plugin.json` (0.2.0 → 0.2.1), once per PR, so `/plugin` sees an update.
