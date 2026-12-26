---
name: acceptance-tests
description: Create or refactor user-facing acceptance tests for the Wishlist app using its four-layer test architecture and Firestore emulator harness.
---

# Acceptance Tests

Use this skill when adding or changing an acceptance test for a user-visible Wishlist capability. Acceptance tests specify behavior through the app interface and the configured test environment; use unit or integration tests for narrower implementation behavior.

## Workflow

1. Read `GLOSSARY.md`, relevant ADRs under `docs/adr/`, and the product behavior or issue spec before choosing scenario names. Follow the project conventions in `AGENTS.md` and `docs/agents/domain.md` when they apply.
2. Inspect `tests/acceptance/surprise-privacy.acceptance.test.ts` and the closest existing acceptance DSL, driver protocol, concrete driver, and harness. Reuse existing abstractions where they fit; avoid creating a parallel harness for a single feature.
3. Describe outcomes as Layer 1 executable scenarios in `tests/acceptance/<feature>.acceptance.test.ts`. Keep setup and assertions in domain language. Do not put DOM queries, React rendering, Firebase SDK calls, or raw document paths in the specification. Keep scenarios atomic: specify exactly one observable outcome or boundary condition per test. Do not bundle distinct failure modes (e.g. expired vs. revoked vs. mismatched vs. rejected) or separate capabilities (e.g. email normalization vs. rejection) into compound scenarios.
4. Put feature vocabulary and reusable actions/assertions in a Layer 2 domain DSL under `tests/acceptance/prototype/`. Keep it independent of UI and persistence details; express outcomes in the project's glossary terms.
5. Define a narrow Layer 3 driver protocol beside the DSL. The protocol should expose domain-level actions and observations needed by the DSL, not Testing Library or Firestore types.
6. Implement Layer 4 in `tests/acceptance/driver/`. Prefer the existing subcutaneous React + Firestore emulator approach when the behavior crosses the rendered interface and persistence/rules. Keep UI interaction, Firebase setup, document reads, and mapping to protocol observations in this concrete driver. Use the existing harness rather than initializing a second emulator environment.
7. Keep each scenario independent: clear emulator state in `beforeEach`, create a fresh driver, and clean up rendered sessions and the rules test environment. Follow the lifecycle pattern in the closest existing acceptance spec.
8. Run `npm run typecheck` and `npm run lint` before booting the emulator. Then run the full acceptance suite via `npm run test:acceptance` (or `npm run test:acceptance:local -- <spec>` for a focused spec when an emulator is already running) and `git diff --check`.
9. Update the originating issue's checklist and `Status:` per `docs/agents/issue-tracker.md`.

## Layer boundaries

| Layer                       | Location                                | Owns                                                                         |
| --------------------------- | --------------------------------------- | ---------------------------------------------------------------------------- |
| 1. Executable specification | `tests/acceptance/*.acceptance.test.ts` | User stories, scenario flow, lifecycle wiring                                |
| 2. Domain DSL               | `tests/acceptance/prototype/`           | Domain actions, domain assertions, domain references                         |
| 3. Driver protocol          | `tests/acceptance/prototype/`           | Narrow action and observation interfaces between DSL and execution           |
| 4. Concrete driver          | `tests/acceptance/driver/`              | React/DOM interaction, Firebase emulator operations, protocol implementation |

The DSL may use test assertions against protocol observations. The concrete driver should return meaningful domain observations rather than exposing raw DOM nodes or database snapshots. If a behavior genuinely has no UI surface, choose and document the public seam that makes it an acceptance test; do not add a fake UI layer.

## Project details

- Acceptance specs use Vitest and are included by `vitest.acceptance.config.ts`.
- `tests/acceptance/harness/acceptanceHarness.ts` initializes the rules test environment and provides session containers.
- `tests/acceptance/driver/SubcutaneousDriver.ts` and `tests/acceptance/prototype/dsl.ts` are the reference implementation for surprise privacy scenarios; newer feature suites follow the `<Feature>Driver.ts` / `<Feature>Dsl.ts` / `<Feature>SubcutaneousDriver.ts` pattern using `tests/acceptance/harness/subcutaneousSession.ts` (which also exports `setUnclaimedOnlyFilter` for scenarios observing claimed Wishes, Gift Ideas, or Claim conflicts in the Family view).
- The Firebase rules emulator must be reachable for emulator-backed acceptance tests. `npm run test:acceptance` starts it through Firebase CLI; `npm run test:acceptance:local -- <spec>` expects an emulator already running.
- Name tests after observable user outcomes and make each assertion distinguish success from a meaningful failure. Keep each scenario single-responsibility so failures pinpoint the exact invariant that regressed.
