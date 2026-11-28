# 08: Family Admins can manage membership safely

**What to build:** Acceptance coverage for Admin and Family Member management, so that Family administration reflects authorized role and membership changes while keeping a Family manageable.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] An Admin can promote or demote an adult Family Member and the changed role is reflected in the Family.
- [ ] An Admin can remove another Family Member, and an adult can remove themselves when the Family retains an Admin.
- [ ] Removing or demoting the last Admin is rejected with understandable feedback.
- [ ] An Admin can soft-delete a Family and it is no longer shown as active.
- [ ] Scenarios assert user-observable outcomes; keep direct authorization edge cases in the existing Firestore rules suite.
