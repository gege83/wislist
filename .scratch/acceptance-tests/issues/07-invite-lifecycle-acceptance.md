# 07: Family Members can manage and respond to Invites

**What to build:** Acceptance coverage for the Invite journey, from an Admin creating and tracking an Invite through its recipient choosing to accept or reject it, so that Family membership changes through the intended user flow.

**Blocked by:** None (can start immediately).

**Status:** resolved

- [x] An Admin can create an email-addressed Invite and see its sent status.
- [x] An eligible Family Member sees pending Invites addressed to their normalized login email and can choose whether to accept or reject each one.
- [x] Accepting an active Invite joins the recipient to the intended Family and selects that Family.
- [x] Mismatched, expired, revoked, rejected, and already accepted Invites cannot be accepted.
- [x] Layer 1 scenarios use domain actions and observations; emulator setup and persistence details remain in the concrete driver.
- [x] Relevant Invite list updates are observed without refreshing where the interface promises live refresh behavior.
