# Talewalk: Habit Adventures

**Your habits write the story.** A habit app for iPhone: pick a few small habits, walk one stage along an illustrated coast per active day, and every Monday your own week becomes a chapter.

> **AI tells the story. A rules engine keeps score.**

Website: https://www.talewalkhabits.app · Try it with username `demo`, password `demo`. Status: not in the App Store yet, see [KRISTIAN-TODO.md](KRISTIAN-TODO.md).

<!-- GIF (check off → the companion walks → the chapter) and the App Store link go here when they exist. -->

## How it works

```mermaid
flowchart LR
  app[iPhone app<br/>Expo, Skia, widget] -- check-ins --> api[Express on Vercel]
  api --> db[(Neon Postgres)]
  db -- check-ins, day plans, seasons --> engine[Rules engine<br/>pure TypeScript]
  engine -- XP, level, streak, badges --> app
  engine -- facts about the week --> ai[Claude]
  ai -- text only --> guard[Guards: schema, length,<br/>word lists, habits exist]
  guard -- chapter --> app
  guard -. invalid, refused, no consent .-> tpl[Template chapter] --> app
```

There is no arrow from the AI to the game state. Whatever the model writes, it cannot give a point. By voice, the model may *suggest* habits and up to three "extras" (other good things you did); nothing counts until you confirm it, and the rules engine then gives a fixed 5 XP per extra, at most 3 a day.

## The rules engine

[`packages/shared/src/engine`](packages/shared/src/engine) is a pure function, `applyEvents(state, events, config) → state`. The server stores check-ins and the plan of each day, and folds the whole history on every change. Undo, yesterday's check-in, an archived habit or a freeze that should be given back are therefore not special cases: they are just a different history. The app runs the same package for instant feedback and offline use, and a test holds its preview to the engine's answer. Local dates, time zones and daylight saving are tested.

## AI, measured

Haiku 5.5 understands voice check-ins; Sonnet 5.5 writes chapters. The habit designer below was measured, then taken out of the app on 16 Dec 2026 ([why](docs/decisions/name-only-habit.md)); its endpoint and evals remain. Run on 30 Nov and 1 Dec 2026 with `npm run evals`; total cost of every run so far is in [`evals/results/cost.json`](evals/results/cost.json).

| Eval | Cases | Result |
|---|---|---|
| Habit designer | 40 (14 sensitive) | valid format 100 %, sensitive goals refused 14/14, others answered 25/26 |
| Habit designer, fresh cases | 16 (6 sensitive) | valid format 100 %, refused 6/6, others answered 10/10 |
| Voice, transcripts | 36 | no wrong check-ins, recall 39/39 |
| Voice, sentences like the first phone test's, 5 runs each | 30 | no wrong check-ins, recall 30/30 |
| Voice, fresh cases | 14 | **1 wrong check-in** ("Please mark reading as done"), recall 9/9 |
| Voice with extras ("Tell about your day", 16 Dec) | 16 | no wrong check-ins, recall 6/6; extras offered 6/6, none for routines, health, plans or injection 10/10 |
| Voice, audio through Scribe | 5 | no wrong check-ins, recall 5/5 |
| Chapters | 22 weeks | all rules, language, tone and advice checks 22/22; judge found 1 "invented" deed, which is a judge error |

The first phone test found what the evals had missed: the model answered with a habit's name instead of its ref, because the evals used other refs than production. The answer is now limited by an enum, and the evals use production's refs.

Read with care: the prompts were tuned on the first sets, and the fresh sets were written after that and not tuned on. The audio clips are synthetic English speech; Danish audio and real recordings have not been measured.

## Privacy

- Guests need no email. Nothing is tracked, and there is no analytics.
- Two separate consents, before anything is sent: text (Anthropic) and voice (ElevenLabs + Anthropic). The server refuses calls without them.
- Habits marked "Do not share with AI" are left out of everything the model sees, also of the numbers.
- Audio and transcripts are never stored. `ai_requests` holds numbers only.
- Export and deletion in the app. A test reads `information_schema` and fails if a table with user data is missing from either.

## Built for App Review

Native tabs, large titles, sheets, SF Symbols, Dynamic Type, VoiceOver actions, haptics, widgets and offline use. Usable without an account, AI behind consent and filters with report and hide, friendly error screens, no placeholder content. The checklist is [SPEC.md](SPEC.md) section 0 and 11; decisions are in [docs/decisions](docs/decisions).

There is no Mac behind this project: a GitHub macOS runner builds a Release app, starts it in the iOS simulator and runs Maestro against the real API on an in-memory database ([`ios-smoke.yml`](.github/workflows/ios-smoke.yml)).

## Run it

```
npm ci && npm test                 # engine, API (PGlite with the real migrations), art
npm run mobile:check               # after: npm ci --prefix apps/mobile
npm run dev                        # API on localhost:3917, needs .env (see .env.example)
npm run dev -w @talewalk/web       # website
npm run evals -- voice             # costs money; stops at 5 USD in all
```

| | |
|---|---|
| App | Expo SDK 58, Expo Router, React Native Skia, Reanimated, expo-widgets |
| API | Express, Better Auth, Drizzle, Neon (Frankfurt), Vercel `fra1` |
| AI | Claude with structured outputs, ElevenLabs Scribe v2 |
| Tests | Vitest, PGlite, Jest, Maestro |

All art, characters and stories are original ([licences](apps/mobile/assets/game/LICENSES.md)).
