# 12: Family Members can control Wish visibility across Families

**What to build:** Acceptance coverage for single-family Wish visibility isolation, realtime updates in the Family view, and the offline indicator, so that Wishes stay scoped to their intended Family and users understand sync status.

> **Note:** Multi-family Wish selection (`visibleFamilyIds`, defaulting to all Families and unselecting Families before saving) was intentionally removed in `.scratch/christmas-wishlist/issues/10-single-family-wishes.md`; Wishes now belong to a single active `familyId`.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] A Wish created in a Family is visible to Family Members in that Family and not visible to Family Members in other Families (even when the Recipient belongs to both).
- [ ] Wish changes appear in the relevant Family view without refreshing where realtime behavior is promised.
- [ ] When network connectivity is lost, the Family view shows the offline indicator that explains realtime sync is paused.
