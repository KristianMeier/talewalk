# Google sign-in removed (17 Dec 2026)

Kristian: Apple works, Google does not ("Kan vi ikke bare fjerne google").

- Guideline 4.8 only asks for Sign in with Apple when another social login is offered; Apple, email and
  guest are enough. A button that fails in review is a 2.1 risk, so removing it is the safer choice (SPEC 0).
- Removed: the button, `@react-native-google-signin/google-signin` and its config plugin, the
  `EXPO_PUBLIC_GOOGLE_*` build values, the server provider, Google in the privacy texts.
- `/api/auth-providers` still answers `google: false`, so builds 8 and 9 hide their Google button.
- The GOOGLE_* values on Vercel are unused now; they can be deleted there.
- Found at the same time: "Forgot password?" sent no mail because Kristian's Gmail belonged to his Apple
  account (sign-up answered USER_ALREADY_EXISTS; reset mails go only to accounts with a password, by design).
  Resend itself was not called. The two texts now say so more plainly.
- SPEC.md and CLAUDE.md still list Google; this decision replaces those lines (Kristian asked for it).
