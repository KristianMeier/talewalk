# A habit is just a name; no AI ideas in the app (16 Dec 2026, asked for by Kristian)

Kristian, from the phone (build 7): remove "When …, I will …" and "How small?" from the habit sheet, keep only Name,
and remove "Ideas from AI".

- The habit sheet has one field, Name. Frequency, reminder, "Do not share with AI", icon and colour stay.
- Templates fill in the name, icon and colour, no longer the cue.
- The Today row no longer shows the cue or size under the name (it could not be edited any more). Only "x times a
  week" habits keep a line under the name. Cue and size stay in the database and the export; old habits keep theirs.
- "Ideas from AI" is gone from both the habit sheet and onboarding ("Get ideas from AI"), and the ideas screen is
  deleted. Deviation from SPEC 5.1 and 6 (habit designer). The App Review case (SPEC 0.5, 4.3(b)) rests on the
  chapters and the map, which are unchanged. Less AI is also less review risk (fewer AI answers to filter).
- The consent screen and the privacy policy no longer say that a goal is sent or that AI suggests habits: nothing
  in the app sends one now.
- Kept: the server route `/api/ai/habit-ideas`, its guards, tests and evals. No app calls it; builds up to 7 still
  can, and they show the old consent text. Removing it is a separate, later cleanup.
