Type: grilling
Status: resolved

## Question

What translation and review standard defines complete Hungarian coverage? Decide how to handle formal versus informal address, plural forms, interpolation, and copy review, and how completion of the full interface inventory will be checked.

## Answer

- Use friendly, informal Hungarian address (tegező) throughout the interface, including system and error messages.
- Use react-i18next pluralization and interpolation for counts and inserted values; define Hungarian-specific plural forms where needed. Keep each translated sentence as a complete message rather than assembling fragments.
- The user is a native Hungarian speaker and will review the complete interface text before release, including errors and accessibility labels.
- Treat the full interface string inventory as the coverage scope; missing Hungarian entries are incomplete and fall back to English under the localization architecture decision.
