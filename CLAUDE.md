# Talewalk

Read SPEC.md in full first (it decides), then `C:\Users\kmia\Documents\Kristian\DEV-SETUP.md`
and `C:\Users\kmia\Documents\Kristian\Mundfuld\docs\AI-APP-PLAYBOOK.md`.

- Any doubt: choose what is most likely to pass App Review (SPEC 0). Log it in `docs/decisions/`.
- Build V1 only (SPEC 13). Not mentioned under V1 = not built. Ideas go in `docs/ideas.md`.
- Work without asking. What only Kristian can do goes in `KRISTIAN-TODO.md`; build on meanwhile.
- The rules engine (`packages/shared/src/engine/`) is the only source of XP, levels, streaks,
  freezes and badges. AI output never changes game state.
- AI calls: backend only, after consent, and the app works fully without AI.
- Automatic tests never call Claude or Scribe. Evals: at most 5 USD in total.
- No health, diet or psychology advice. No HealthKit, purchases, sharing, Android or web app.
- Login: guest, Apple, Google, email. No implicit account linking.
- No secrets in git, code, logs or chat. Nothing secret is named `EXPO_PUBLIC_*`.
- Every UI text in `packages/shared/src/i18n/{da,en}.ts`. Never `null` in widget props.
- Native modules: one at a time, then a simulator run (`ios-smoke.yml`). No TestFlight before T10.
- Verify external APIs in current docs; do not guess parameter names.
- Own git repo: check `git rev-parse --show-toplevel` before committing. Change nothing outside it.
- Free plans only. Code, commits and README in English; replies to Kristian in plain Danish.
- Report honestly what is tested and what is not.
