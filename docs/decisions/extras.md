# "Tell about your day": extra XP for things besides the habits (16 Dec 2026, asked for by Kristian)

Kristian, from the phone: rename "Check off by voice" to "tell about your day – we check off and give extra points for
extra activities you did". Asked whether extra points should really be built (it touches the rule "AI never gives
points"), Kristian chose to build it.

How it keeps the rule (SPEC 1, 4.2, 16.3): the AI only **suggests**. The user ticks or unticks each extra and confirms.
Only then `POST /api/extras` saves a short line, and the **rules engine** gives the XP: `xpPerExtra = 5`,
`maxExtrasPerDay = 3` in `engine/config.ts`. Extras give XP only: no stage, streak, freeze, comeback or badge count
(level 5 can still be reached through their XP). Rules version 1 got the two numbers, because no stored history had any
extras; nothing that is already stored changes.

- Deviation from SPEC 5.3 ("Claude cannot … give points"; "transcripts are never stored"): a confirmed extra is stored
  as a line of at most 40 characters with its date. It is in the export, is deleted with the account, moves with a
  guest who saves the journey (`move_guest` in migration 0003), and can be undone today and yesterday. Consent screen,
  privacy policy (app and website), App Privacy answers and review note say so.
- Nothing about health, the body, food, sleep, exercise or worse earns XP (SPEC 0.3, App Review 1.4.1): the prompt
  leaves it out, and `extraAllowed()` in `packages/shared/src/guards.ts` checks both the AI's suggestion and every
  `POST /api/extras`. "Went for a run" therefore gives nothing; that is on purpose.
- At most 3 a day, counted in the insert itself (parallel taps cannot pass it). The app offers only as many as the day
  still has room for. Extras need the network; habits keep their offline queue.
- Extras are not sent to the chapter. Less data to AI; can be added later (docs/ideas.md).
- Labels for the button: "Tell about your day" / "Fortæl om din dag", with a line below: "We check off your habits, and
  other good things you did give extra XP." The microphone purpose strings say "tell about your day" (native strings:
  only in the next build).
- Tested: engine, API with PGlite and the real migrations, app screens, filters. Not tested: the real model's extras,
  the simulator, the phone. Evals (`npm run evals -- extras`, 16 cases, 16 Dec with a new key): first run offered English extras
  in Danish, so the app's language is now sent ("Language for extras"); one case was ambiguous ("i går" could belong
  to both deeds) and was rewritten. Second run: all passed. The older voice sets did not get worse. Production database needs migration 0003 before the server is
  deployed with this code.

## Removed again (17 Dec 2026)

Tried on the phone (build 10): the habit was checked off, but nothing Kristian did gave extra XP. Too much is
filtered out (exercise, food, sleep, routines) for the feature to feel like it works, and it cost a table, privacy
text and review explanation. Kristian: "Ja, fjern dem". The button keeps the name "Tell about your day"; the voice
only checks off habits. Migration 0004 drops the `extras` table and restores `move_guest` without it. The server
answers 404 to builds 9 and 10 if they try to save an extra.
