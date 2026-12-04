## Git Workflow
This is a solo project; commits go straight to main, no PR workflow.
- Commit after each logical, verified change. Dont wait to be asked, and don't let unrelated fixes pile up uncommitted. Don't bundle unrelated changes into one commit.
- Conventional commit prefixes: 'feat:' 'fix:' 'chore:' 'refactor:' 'docs:' 'test:'
- Keep commit messages short and focused on why the change was made, not a restatement of the diff.

## Agent skills

### Issue tracker

Issues and specs live as GitHub issues, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
