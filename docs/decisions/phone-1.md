# First phone test (build 2, 30 Nov 2026)

- The app starts and signs in (demo) on Kristian's iPhone.
- Voice failed with "No connection". Cause: SDK 58's fetch throws on React Native's `{ uri }` form parts, before anything is
  sent, and every thrown error was shown as a lost connection. Recordings are now sent as parts with bytes(), and an
  unreadable file has its own message. Tested with Expo's real multipart code and the result posted to the real API; not yet
  on a phone. Mundfuld uses the same `{ uri }` pattern.

# Second phone test (build 3, 1 Dec 2026)

- The upload works, and Scribe heard the sentence word for word.
- "I have made the bed and I have not called somebody" found nothing. The model had understood (8 of 8) but answered with the
  habit's name instead of its ref, and the server dropped it silently. The refs are now an enum in the schema, and an unknown
  ref is an invalid answer that is retried. The evals had used other refs than production; now they use the same, and cases
  like the phone's are run five times each.
- Deviation from SPEC 5.3 ("an ark"), asked for by Kristian: recording and confirmation happen on Today, with the habits
  visible. Suggestions are ticked in the list; a tap changes one; nothing is checked off before the confirm button.
- Two unreported debug runs (about 0.004 USD) are not in evals/results/cost.json.
