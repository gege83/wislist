# 14: Hungarian interface coverage is complete

**What to build:** Acceptance coverage that verifies the complete Hungarian interface inventory alongside the existing language preference and locale behavior, so that Family Members can use the whole app in Hungarian.

**Blocked by:** None (can start immediately).

**Status:** resolved

- [x] The complete interface string inventory has Hungarian entries, including sign-in/setup, errors, and accessibility labels.
- [x] Missing Hungarian entries are detected as an incomplete translation rather than silently treated as complete through English fallback.
- [x] Existing language preference behavior remains covered: device default, signed-out local choice, signed-in profile preference, and syncing a later choice.
- [x] Dates and counts displayed by the app follow the selected language locale.
- [x] Translation assertions do not require changing user-entered names or Wish descriptions.

## Answer

Added catalog completeness checking and the missing Hungarian family administration messages. Extended the rendered language preference acceptance suite to check the Hungarian switcher label, selected-locale date/count formatting, and preservation of an entered Family Member name across a language change. Existing preference lifecycle scenarios remain covered.

Validation: `npm run typecheck`, `npm run lint`, and the focused Hungarian acceptance spec passed (7 tests).
