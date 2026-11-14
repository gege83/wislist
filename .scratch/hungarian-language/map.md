## Destination

An implementation-ready specification for adding Hungarian to the complete Christmas Wishlist interface, including a language switcher with device-language defaulting and Hungarian date and number formatting. User-entered names and wish descriptions remain as entered.

## Notes

- Domain: Christmas Wishlist.
- Consult `GLOSSARY.md` and `docs/agents/issue-tracker.md` when working through tickets.
- Plan decisions only; implementation is outside this map.
- Agreed scope includes all interface text, including sign-in/setup, errors, and accessibility labels; users can choose a language, with the device language providing the default; Hungarian locale formatting is included.

## Decisions so far

- [Language preference lifecycle](issues/01-language-preference-lifecycle.md): device language seeds the first choice; manual choice persists locally and on the signed-in profile, whose saved value wins on sign-in.
- [Localization architecture](issues/02-localization-architecture.md): use react-i18next with semantic feature keys and English fallback for missing Hungarian messages.
- [Translation content and review](issues/03-translation-content-and-review.md): use informal Hungarian, react-i18next pluralization/interpolation, and native-speaker review of the complete interface.
- [Locale formatting](issues/04-locale-formatting.md): format all displayed dates and counts by selected language (`hu-HU` or `en-US`).

## Not yet specified

- None. The remaining scope and implementation choices are specified in the resolved decision tickets.

## Out of scope

- Translating user-entered names and wish descriptions.
- Adding languages other than Hungarian.
- Implementing the localization changes; this map ends at an implementation-ready specification.
