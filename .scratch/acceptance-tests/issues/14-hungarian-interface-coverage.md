# 14: Hungarian interface coverage is complete

**What to build:** Acceptance coverage that verifies the complete Hungarian interface inventory alongside the existing language preference and locale behavior, so that Family Members can use the whole app in Hungarian.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] The complete interface string inventory has Hungarian entries, including sign-in/setup, errors, and accessibility labels.
- [ ] Missing Hungarian entries are detected as an incomplete translation rather than silently treated as complete through English fallback.
- [ ] Existing language preference behavior remains covered: device default, signed-out local choice, signed-in profile preference, and syncing a later choice.
- [ ] Dates and counts displayed by the app follow the selected language locale.
- [ ] Translation assertions do not require changing user-entered names or Wish descriptions.
