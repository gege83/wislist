Labels: ready-for-agent

## Problem Statement

When a Family Member views another Family Member's list, Wishes and Gift Ideas that already have a Claim remain mixed with items that are still available. Family Members need a quick way to focus on gifts nobody has claimed while coordinating gifts across the Family.

## Solution

Add one “Unclaimed only” toggle to the selected other Family Member's list. The toggle is on by default and filters both Wishes and Gift Ideas. A Claim by any Family Member hides that gift while the toggle is on. Turning the toggle off shows claimed and unclaimed gifts together; turning it back on hides claimed gifts again.

The current user cannot apply this filter to their own list. Their “My wishes” view continues to show their Wishes without an unclaimed filter control. Existing Surprise Privacy remains in force: a Recipient must not learn about Claims or hidden Gift Ideas for themselves.

## User Stories

1. As a Family Member viewing another Family Member's list, I want the “Unclaimed only” toggle to start on, so that I immediately see gifts nobody has committed to get.
2. As a Family Member, I want a Wish claimed by any Family Member to be hidden while the toggle is on, so that I do not mistake an already claimed Wish for an available gift.
3. As a Family Member, I want a Gift Idea claimed by any Family Member to be hidden while the toggle is on, so that the filter covers both kinds of gifts I can coordinate.
4. As a Family Member, I want unclaimed Wishes to remain visible while the toggle is on, so that I can find available Wishes to claim.
5. As a Family Member, I want unclaimed Gift Ideas to remain visible while the toggle is on, so that I can find available hidden gift ideas to claim.
6. As a Family Member, I want one toggle to filter Wishes and Gift Ideas together, so that both sections show the same availability state.
7. As a Family Member, I want a gift I claimed myself to be hidden while the toggle is on, so that “unclaimed” consistently means no one has claimed it.
8. As a Family Member, I want a gift claimed by another Family Member to be hidden while the toggle is on, so that availability does not depend on who made the Claim.
9. As a Family Member, I want to turn the toggle off and see both claimed and unclaimed gifts, so that I can review the complete list when needed.
10. As a Family Member, I want to turn the toggle back on and hide claimed gifts again, so that I can return to the available-gifts view.
11. As a Family Member, I want the toggle unavailable for my own Wishes, so that I cannot filter my own list by Claim status.
12. As a Recipient, I want the filter to preserve Surprise Privacy, so that filtering never reveals hidden Gift Ideas or Claims about me.
13. As a Family Member, I want filtering to leave Wishes, Gift Ideas, and Claims unchanged, so that changing what I see does not change gift-planning data.

## Implementation Decisions

- Place the single “Unclaimed only” control in the Family view for the selected Family Member. It controls that member's Wishes and Gift Ideas together.
- Define unclaimed as having no Claim, regardless of which Family Member would otherwise be shown as claimant. Claims made by the current user count as claimed too.
- Start the control on when viewing another Family Member's list. Turning it off shows all Wishes and Gift Ideas; turning it on again hides every claimed one.
- Do not offer the filter on the current user's “My wishes” view or apply it to the current user's own Wishes.
- Keep the filter as presentation state. It must not create, update, or delete Wish, Gift Idea, or Claim data, and it does not require a Firestore schema or security-rule change.
- Preserve Surprise Privacy as defined by the existing domain rules and ADRs. A Recipient still cannot read hidden Gift Ideas or Claims about their own gifts; the filter must not change what data is authorized or subscribed to.
- Build on the existing family list and acceptance-test abstractions. Do not introduce a separate filtering service or another test harness for this behavior.

## Testing Decisions

- Good tests exercise behavior through the public interface and assert what a Family Member can see. They should avoid assertions about private React state, Firestore paths, query implementation, or markup structure.
- Use the rendered Family view backed by the Firestore emulator and the existing subcutaneous acceptance driver. Extend its domain DSL and driver protocol only to express selecting a Family Member, operating the filter, and observing visible Wishes and Gift Ideas.
- Add a Layer 1 acceptance scenario with a joined Family containing a Wish and Gift Idea that are claimed, plus unclaimed examples of each. Have the viewing Family Member claim one item and another Family Member claim another, so “claimed by anyone” is covered.
- Assert that the control starts enabled, both unclaimed examples remain visible, and both claimed examples are hidden. Turn the control off and assert the claimed examples return; turn it on again and assert they disappear.
- Assert that the current user's own Wish remains visible in “My wishes” and that no unclaimed filter is available there.
- Keep the scenario in domain language at the specification and DSL layers. Keep accessible UI queries and rendered-app interaction in the concrete driver.
- Use the existing surprise-privacy acceptance scenarios as prior art for Family fixtures, multi-member Claims, and preserving recipient privacy.

## Out of Scope

- Filtering all Family Members' lists at once; the control applies to the currently selected Family Member.
- Adding a filter to the current user's own list or exposing Claim status to the Recipient.
- Saving the toggle preference across navigation, sessions, or devices.
- Changing Claim creation, removal, conflict handling, or the existing unclaimed summary metric.
- Changing Firestore data, security rules, realtime subscription behavior, or Surprise Privacy policy.
- Redesigning the Family page or adding sorting, search, or other filters.

## Further Notes

The current Family view already presents the selected Family Member's Wishes and hidden Gift Ideas and receives their Claims. The filter should derive visibility from this existing view data while preserving the existing rules that prevent a Recipient from receiving their own Claim or hidden Gift Idea data.
