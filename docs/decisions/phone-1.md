# First phone test (build 2, 30 Nov 2026)

- The app starts and signs in (demo) on Kristian's iPhone.
- Voice failed with "No connection". Cause: SDK 58's fetch throws on React Native's `{ uri }` form parts, before anything is
  sent, and every thrown error was shown as a lost connection. Recordings are now sent as parts with bytes(), and an
  unreadable file has its own message. Tested with Expo's real multipart code and the result posted to the real API; not yet
  on a phone. Mundfuld uses the same `{ uri }` pattern.
