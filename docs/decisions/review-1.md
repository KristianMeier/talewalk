# Independent review, 30 Nov 2026

A separate agent reviewed the code; all 12 findings and the 4 smaller ones were fixed. The main choices:

- Guest → account: the guest stays the active session until the move is done; the account waits in memory, and in the
  Keychain while the answer is in doubt. Answers from an earlier session are thrown away.
- Onboarding is finished only when a local flag says so, so a background refresh cannot end it.
- Habits not planned today are listed under "Not planned today" and can be edited.
- Season 1's weeks are counted from the first plan.
- Guest AI limits live in rate_limits, so deleting the guest does not reset them; ai_requests.ip_key is gone.
- Better Auth logs nothing; a test breaks the database and searches the output for the email.
- Celebrations are an overlay in our own tree. The simulator run had shown the missing one.
- The previous chapter's ending is no longer sent to AI (it may name a habit made private since): share least.
- Habits have client-made ids, so a repeated request creates nothing twice.

Found by the simulator, not by tests: the app started on the email screen with no way back.

## After the review

- `demo` / `demo` (asked for by Kristian): not a shared account but a new guest with three weeks of sample data per sign-in.
  A shared account with a known password could be changed or deleted by anyone, also in the middle of App Review.
- The simulator froze after signing in by email. A stack sample showed a loop in the navigation bar's accessibility tree
  after a sheet with our own view in the bar was removed. Bar buttons are now the system's own.
