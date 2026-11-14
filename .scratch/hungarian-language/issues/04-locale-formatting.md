Type: grilling
Status: resolved

## Question

Which displayed dates and numbers should use Hungarian locale formatting, and what conventions should the app follow for each? Decide the locale behavior for dates currently formatted by the browser, including invitation dates, claim dates, and wish dates if displayed, plus any numeric counts.

## Answer

- Format every displayed date and count according to the selected app language: use `hu-HU` when Hungarian is selected and `en-US` when English is selected.
- Apply this to the existing invitation expiry dates, claim dates, and visible family/member/wish/claim counts. If a wish date or another date is added to the interface later, format it by the same selected-language rule.
- Do not introduce date displays solely for this localization effort.
