# 12: Family Members can control Wish visibility across Families

**What to build:** Acceptance coverage for selecting which Families can see a Wish, including the default visibility and realtime behavior of the Family view, so that a Recipient can share each Wish with the intended Families and understand sync status.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] A new Wish defaults to visible in all Families the Recipient belongs to.
- [ ] A Family Member can unselect Families before saving and the Wish is visible only in the selected Families.
- [ ] Family Members in selected Families see the Wish and Family Members outside those Families do not.
- [ ] Wish changes appear in the relevant Family view without refreshing where realtime behavior is promised.
- [ ] When network connectivity is lost, the Family view shows the offline indicator that explains realtime sync is paused.
