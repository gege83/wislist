# Acceptance Tests (Dave Farley Modern Software Engineering)

## Destination

An operational Dave Farley 4-layer acceptance testing framework located in `tests/acceptance/` with a decoupled driver interface (`WishlistDriver`), a subcutaneous multi-context adapter, and executable specification suites covering Family Registration, Surprise Privacy, and Gift Coordination running via `npm run test:acceptance`.

## Notes

- Domain language: Ubiquitous language from `GLOSSARY.md` (`Family`, `Family Member`, `Wish`, `Gift Idea`, `Claim`, `Surprise Privacy`, `Recipient`).
- Architecture: 4-layer model (1: Executable Specs in Vitest, 2: Domain DSL, 3: Protocol/Driver Interface, 4: SUT/Subcutaneous Adapter).
- Skills to consult: `domain-modeling`, `codebase-design`, `prototype`, `research`, `grilling`.
- Driver decoupling: Specifications must never reference DOM, selectors, or network details.

## Decisions so far

<!-- the index: one line per closed ticket, enough to judge relevance, then zoom the link for the detail the ticket holds -->

- [Research Multi-User Subcutaneous App Context Isolation](issues/02-multi-user-subcutaneous-isolation.md): Isolated concurrent React sessions use detached DOM containers with `within(container)`, direct `AuthContext` injection, scoped `authenticatedContext(uid)` Firestore instances, and a `FirebaseContext` DI seam.
- [Prototype Domain DSL and Driver Interface](issues/01-domain-dsl-and-driver-prototype.md): Proven 4-layer architecture in `tests/acceptance/prototype/` with type-safe `WishlistAppDsl`/`MemberDsl` and decoupled `WishlistDriver` interface.
- [Executable Specification Matrix for Surprise Privacy](issues/03-surprise-privacy-specification-matrix.md): Established the 6-scenario canonical matrix covering wish/idea claiming, unclaiming, secrecy, self-claim prohibition, and concurrent claim race resolution.
- [Configure Acceptance Test Harness and Runner](issues/04-acceptance-test-harness-and-scripts.md): Configured `vitest.acceptance.config.ts`, `tests/acceptance/harness/`, and `npm run test:acceptance` / `test:acceptance:local`.
- [Implement Subcutaneous Driver and Executable Specifications](issues/05-implement-subcutaneous-driver-and-specs.md): Completed `FirebaseContext` DI seam, built `SubcutaneousDriver`, and authored the 6-scenario suite in `tests/acceptance/surprise-privacy.acceptance.test.ts` passing in ~1.3s against the live Firestore emulator.
- [Implement Family Registration Acceptance Test](issues/06-family-registration-acceptance-test.md): Added an emulator-backed acceptance scenario verifying Family creation, initial Admin membership, and selected Family persistence through the production operation.
- [Extended Acceptance Coverage](spec.md): Defines ready-for-agent acceptance coverage for Invites, Family administration, Managed Child Profiles and Guardians, Wish management, My Claims, realtime UI outcomes, and complete Hungarian interface coverage using the existing subcutaneous and focused rendered-interface seams.
- [Family Member Invite Lifecycle](issues/07-invite-lifecycle-acceptance.md): Adds acceptance coverage for Admin Invite creation/tracking and recipient visibility, acceptance/rejection, selection, and invalid Invite outcomes.
- [Family Administration](issues/08-family-administration-acceptance.md): Covers role changes, member removal, soft-deletion, and preservation of at least one Admin.
- [Managed Child Profiles and Guardians](issues/09-managed-child-guardianship-acceptance.md): Covers creating Managed Child Profiles and assigning or removing Guardians.
- [Guardian Gift Workflow](issues/10-guardian-gift-workflow-acceptance.md): Covers Guardian Wish management, Gift Ideas, Surprise Privacy, and relevant live updates.
- [Adult Wish Lifecycle](issues/11-adult-wish-lifecycle-acceptance.md): Covers creating, editing, and deleting adult Family Members' Wishes and observing relevant live changes.
- [Wish Visibility Across Families](issues/12-family-wish-visibility-acceptance.md): Covers single-family Wish visibility isolation, realtime Wish updates, and the offline indicator (reconciled with single-family Wish model).
- [Claims and My Claims](issues/13-claims-and-my-claims-acceptance.md): Covers claim tracking, unclaiming, deleted Wishes, realtime Claim updates, and visible conflict feedback.
- [Complete Hungarian Interface Coverage](issues/14-hungarian-interface-coverage.md): Hungarian catalog completeness is checked against every English interface key; rendered preference acceptance coverage verifies the switcher label, locale formatting, and preservation of entered names.

## Not yet specified

- **Playwright Browser Driver**: Implementing a headless browser adapter for `WishlistDriver` against running Vite dev server.
- **Extended Domain Acceptance Suites**: See the ready-for-agent tickets 07–14 for Invite, Family administration, Managed Child Profile, Guardian, Wish, Claim, My Claims, and Hungarian interface coverage.
- **Multi-session concurrency & performance**: Optimizing execution speed and memory footprint of concurrent in-memory React test trees.

## Out of scope

- **Replacing Firestore Rules unit tests**: Lower-level rules testing (`tests/rules/`) remains distinct from user acceptance testing.
- **Live Cloud Firebase execution**: Acceptance tests run exclusively against local Firebase emulators, not production cloud Firebase projects.
