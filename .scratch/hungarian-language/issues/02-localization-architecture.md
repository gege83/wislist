Type: grilling
Status: resolved

## Question

What localization structure should the implementation use for translating every interface string, including errors and accessibility labels? Decide how messages are keyed, how missing translations fall back, and whether to use an existing library or a small in-repo solution.

## Answer

- Use `i18next` with `react-i18next` for localization and React integration.
- Organize English and Hungarian message catalogs with stable semantic keys grouped by screen or feature (for example, `auth.signIn`).
- Fall back to English when a Hungarian message is missing; missing Hungarian messages still count as incomplete coverage to address before release.

The official [react-i18next getting started guide](https://react.i18next.com/getting-started) documents React integration and translation catalogs. The [i18next fallback guide](https://www.i18next.com/principles/fallback) documents fallback language configuration.
