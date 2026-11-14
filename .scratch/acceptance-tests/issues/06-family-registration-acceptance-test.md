# Implement Family Registration Acceptance Test

Type: task
Status: resolved
Blocked by: 05

## Question

How should the acceptance suite verify that a signed-in user can register a Family and becomes its initial Admin?

## Answer

Added `tests/acceptance/family-registration.acceptance.test.ts`. The scenario starts with a signed-in user profile without a Family, invokes the production `createFamily` operation against the Firestore emulator, and verifies the Family record, initial adult Admin membership, and the user's selected Family update. Verified together with the Surprise Privacy suite: 2 files and 7 tests passed using `npm run test:acceptance:local` against the already-running local Firestore emulator.
