# T5, T5b, T6 – AI

- Sensitive goals are stopped by a word list before Claude is asked, and ideas that drift into health are dropped after.
- effort: low everywhere; no server-side model fallback: the fallback is the template chapter.
- Private habits are removed from the history before the numbers (stages, streak) for the AI are computed.
- At most two chapter requests per user per day are reserved; each makes at most one retry.
- Voice consent alone covers Scribe + Claude for voice; text consent covers ideas and chapters.
- Eval cases were used to tune the prompts. FRESH_* cases were written afterwards and not tuned on. One fresh voice case
  fails: "Please mark reading as done" is suggested (our key says no). Left as it is: the user always confirms.
- Judge miss "invented" (Danish prompt injection week) is a judge error: the habit was done on Tuesday.
- Audio evals: five ENGLISH clips made with Windows' offline voice (synthetic). No Danish voice is installed, so Danish
  through Scribe is NOT tested, and no real recordings are.
