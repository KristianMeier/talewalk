# Familiar sign-up screen (1 Dec 2026, asked for by Kristian)

Layout people know: title, email first, "or", the other ways in, and "Already have an account? Sign in" at the bottom.

- Deviation from SPEC 3.3 and 6: email, not the guest, is the first button and the text about the map is gone. The guest
  button stays on the same screen, the same size, without scrolling (5.1.1(v)).
- No Facebook: it is not in V1 (CLAUDE.md), and its SDK would change the privacy answers.
- Apple and Google appear above the guest button when their keys exist. Apple keeps the system's own button (4.8).
- 16+ (2 Dec 2026, Kristian: "it is in the policy"): no question at all. The start screen says "Talewalk is for people
  aged 16 and over" above the privacy link, and the privacy policy says the same. Deviation from SPEC 6 and 11, which ask
  for an active confirmation. The server still stores `age_confirmed_at`: the app sends it for guests and email, and
  confirms it right after an Apple or Google sign-in, so the separate "One last thing" screen is gone. Apple does not ask
  for an in-app age check; the App Store age rating and the 16+ line in the description and review note stay.
- No "terms" and no "we may email you": there are no terms, and we send no marketing. Only the privacy policy is linked.
- Talewalk's own colours and artwork, so it does not look like another app.
