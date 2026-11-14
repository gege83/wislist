Type: grilling
Status: resolved

## Question

How should language selection interact with the device-language default and persist across visits and signed-in sessions? Decide when the device default is applied, whether a manual choice overrides it, and where a choice is retained for signed-out and signed-in users.

## Answer

- On first visit, use the device language to choose the app language; a manual choice then takes precedence over later device-language changes.
- Retain the choice on the device for signed-out use and on the signed-in user's profile so it follows them across devices.
- When a signed-in user's saved choice differs from the device's saved choice, use the signed-in user's choice and update the device's saved choice to match.
