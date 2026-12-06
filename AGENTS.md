## Agent skills

### Issue tracker

Issues are tracked as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Triage uses the default mattpocock/skills label vocabulary. See `docs/agents/triage-labels.md`.

### Domain docs

This is a single-context repo: use root `GLOSSARY.md` and `docs/adr/`. See `docs/agents/domain.md`.

### Running tests

Use `npm run test:emulators` (unit/rules) and `npm run test:acceptance` (acceptance); `npm test` requires an already-running Firestore emulator.
