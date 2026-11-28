Labels: ready-for-agent

## Problem Statement

The Wishlist app has acceptance scenarios for Surprise Privacy, Family registration, and Hungarian language preferences, but major user-facing workflows remain specified only in lower-level tests or product documents. Maintainers therefore lack executable coverage of whether Family Members can complete the core Invite, Family administration, Managed Child Profile, Wish management, and My Claims journeys through the app. Realtime behavior and localized interface coverage also have gaps at their user-visible seams.

## Solution

Extend the existing four-layer acceptance framework with outcome-focused scenarios for the uncovered product behavior. Reuse the current subcutaneous React and Firestore emulator driver and domain DSL for the main Family workflows. Add focused rendered-interface assertions for behavior whose outcome is inherently a visible UI state or complete translated copy. Keep Firestore authorization assertions in the existing rules test seam and preserve the Surprise Privacy guarantees in ADR 0001 and the realtime subscription decisions in ADR 0002.

## User Stories

1. As an Invite recipient, I want to see active Invites addressed to my normalized login email, so that I can decide which Family to join.
2. As an Invite recipient, I want to accept an active Invite manually, so that I join the intended Family and it becomes selected for me.
3. As an Invite recipient, I want to reject an active Invite, so that it no longer appears as something I need to decide.
4. As an Invite recipient, I want mismatched, expired, revoked, rejected, and already accepted Invites to be unavailable, so that inactive or misaddressed Invites cannot grant membership.
5. As a Family Admin, I want to create an email-addressed Invite, so that another person can join my Family.
6. As a Family Admin, I want to see and manage Invites I have sent, so that I can understand their current status.
7. As a Family Admin, I want to promote or demote an adult Family Member, so that administration can be shared or reassigned.
8. As a Family Admin, I want to remove an adult Family Member, so that Family membership stays current.
9. As an adult Family Member, I want to remove myself from a Family when doing so preserves an Admin, so that I can leave a Family I no longer belong to.
10. As a Family Admin, I want to soft-delete a Family, so that it is no longer active while its records remain consistent.
11. As a Family Member, I want a Family to retain at least one Admin, so that the Family always has someone able to manage it.
12. As an adult Family Member, I want to create a Managed Child Profile, so that a child without a login can participate in the Family.
13. As an Admin or existing Guardian, I want to assign and remove Guardians for a Managed Child Profile, so that responsibility for the child's Wishes is clear.
14. As a Guardian, I want to create, edit, and delete a Managed Child's Wish, so that I can maintain the child's wishlist.
15. As a Guardian, I want to see both a Managed Child's visible Wishes and hidden Gift Ideas, so that I can help coordinate gifts while keeping the child unaware.
16. As a Family Member who is not the Recipient, I want to add a hidden Gift Idea for a Managed Child, so that I can suggest a gift privately.
17. As a Wish Recipient, I want to create, edit, and delete my own Wishes, so that my wishlist reflects what I currently want.
18. As a Wish Recipient, I want to choose which of my Families can see a Wish, so that I control its visibility across Families.
19. As a Wish Recipient, I want a new Wish to default to visibility in all my Families, so that it is easy to share without missing a Family.
20. As a claimant, I want a deleted Wish I claimed to remain visible and be marked as removed from the Recipient's list, so that I can still understand my Claim.
21. As a claimant, I want to see all Wishes and Gift Ideas I have claimed on My Claims, so that I can keep track of my gift commitments.
22. As a claimant, I want to unclaim a Wish or Gift Idea from My Claims, so that I can release a commitment from the same screen.
23. As a claimant, I want a deleted claimed Wish to remain on My Claims with a removal indication, so that deletion by the Recipient does not hide my commitment.
24. As a Family Member viewing another Recipient, I want Wish, Gift Idea, and Claim changes to appear without refreshing, so that I can coordinate using current information.
25. As a Family Member who loses a concurrent Claim attempt, I want a friendly inline conflict notice and the winning Claim state to appear, so that I understand why my action did not succeed.
26. As a Family Member, I want an offline indicator when connectivity is lost, so that I know realtime updates are paused.
27. As a Family Member, I want realtime subscriptions to stop when I change Family or Recipient or leave the view, so that stale updates do not affect the current screen.
28. As a Family Member using Hungarian, I want all interface messages, including errors and accessibility labels, to have Hungarian coverage, so that the app remains usable throughout the full workflow.
29. As a Family Member using either supported language, I want visible dates and counts to follow the selected locale, so that displayed information is familiar and consistent.
30. As a maintainer, I want acceptance scenarios to express outcomes in Wishlist domain language, so that tests remain understandable when implementation details change.

## Implementation Decisions

- Extend the existing four-layer acceptance framework and domain vocabulary; do not introduce a second general-purpose harness for these scenarios.
- Use the existing subcutaneous React and Firestore emulator approach for Invite, Family administration, Managed Child Profile, Guardian, Wish, and My Claims workflows. Add domain-level actions and observations to the existing DSL and driver protocol where needed.
- Keep UI interaction, Firebase setup, emulator reads, and mapping to domain observations in concrete drivers. Layer 1 scenarios must not use DOM selectors, React internals, Firebase SDK calls, or raw document paths.
- Include live-update and offline-indicator assertions in the acceptance scenarios for the Wishes, Family visibility, Claims, and My Claims workflows they affect; do not create a standalone realtime acceptance ticket.
- Use focused rendered-interface assertions for visible Claim conflict feedback, offline indication, and Hungarian string completeness where the subcutaneous domain observations cannot adequately express the user outcome.
- Preserve the current surprise privacy scenarios and extend them only where new workflows introduce a relevant Recipient or Guardian privacy outcome.
- Keep Firestore rules as the direct authorization seam. This spec adds no replacement acceptance layer for authorization rules.
- Keep test scenarios independent by clearing emulator state, creating fresh drivers, and cleaning up rendered sessions and rules environments according to the existing harness lifecycle.
- Keep existing product behavior and data model. This work adds coverage, DSL/driver support, and test inventory checks only; any product defect uncovered is reported for separate implementation scope.
- Continue to use the local Firestore emulator. Do not add a Playwright browser driver as a prerequisite for this coverage.

## Testing Decisions

- A good acceptance test states a user-observable outcome, uses Family, Family Member, Admin, Invite, Guardian, Wish, Gift Idea, Claim, Recipient, and Surprise Privacy consistently, and fails for a meaningful user-visible or persisted-state regression.
- Cover Invite creation, visibility, manual acceptance and rejection, selected Family after acceptance, and inactive or invalid Invite outcomes.
- Cover Admin role changes, member removal and self-removal, family soft-deletion, and the at-least-one-Admin behavior through user workflows. Retain direct rules tests for authorization and adversarial access attempts.
- Cover Managed Child Profile creation, Guardian assignment and removal, Guardian Wish management, and Guardian visibility of Wishes and Gift Ideas.
- Cover Wish creation, editing, deletion, visibility across selected Families, default visibility, and claimant visibility of deleted claimed Wishes.
- Cover My Claims listing of both target types, deleted Wish indication, and unclaiming from My Claims.
- Include live updates and listener lifecycle in the relevant Wish, Family visibility, Claim, and My Claims workflow scenarios; assert visible conflict feedback for the losing claimant and the offline indicator at their rendered-interface seam.
- Check completeness of Hungarian translations against the full interface string inventory, including sign-in/setup, errors, and accessibility labels. Retain interaction checks for language preference and locale formatting.
- Exercise the production operations against the Firestore emulator when the scenario crosses persistence; assert user-facing state and relevant persisted outcomes rather than helper calls or exact query structure.
- Prior art includes the Surprise Privacy acceptance suite, Family Registration acceptance suite, Hungarian language acceptance suite, subcutaneous driver and DSL, Firestore rules tests, Family and Wish operation tests, My Claims tests, and realtime synchronization/workspace tests.
- Run focused acceptance specs with the emulator available, then the complete acceptance suite, typecheck, and diff whitespace checks as defined by the acceptance-test workflow.

## Out of Scope

- Adding new product features or changing existing Family, Invite, Wish, Gift Idea, Claim, or localization behavior.
- Replacing Firestore rules tests with acceptance tests.
- Running acceptance tests against production Firebase services.
- Building a Playwright browser driver or a second emulator harness.
- Broad UI redesign, app-shell refactoring, or changes to the chosen realtime subscription strategy.
- New languages beyond the existing English and Hungarian support.

## Further Notes

This spec consolidates the acceptance gaps identified from the product specification and local feature issues. The existing direct tests provide prior art and may expose regressions, but they do not substitute for the missing user-flow coverage described here. ADR 0001 remains authoritative for Surprise Privacy; ADR 0002 remains authoritative for realtime subscriptions, cleanup, conflict handling, and offline indication.
