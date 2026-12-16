# TestFlight: Add Test Information

Sprog øverst: **English (U.S.)**. Kopiér hver boks til feltet med samme navn.

## Beta App Information

**Feedback Email**

```
kristiankassoemeier@gmail.com
```

**Beta App Description**

```
Talewalk turns small habits into a journey. Pick one to five habits. Every day you do one, your companion walks a stage along the Coast Path, and every Monday your own week becomes a chapter in your book.

Please try: starting without an account, checking off habits (also in flight mode), the map, the chapters, telling about your day by voice (it checks off your habits, and other good things you did give a little extra XP), reminders and the widget. Tell us what is confusing or does not work.

To look around with sample data: tap "Sign in" at the bottom and use demo / demo.

In English and Danish (Profile > gear > Language). For people aged 16 and over.
```

**Marketing URL**

```
https://www.talewalkhabits.app
```

**Privacy Policy URL**

```
https://www.talewalkhabits.app/privacy
```

## Beta App Review Information

**First Name**

```
Kristian
```

**Last Name**

```
Meier
```

**Email**

```
kristiankassoemeier@gmail.com
```

**Phone Number:** dit eget nummer med landekode, i formen `+45 12345678`. Det ses kun af Apple.

**Review Notes**

```
Talewalk is a habit app whose centre is a story: the user's own week becomes a chapter every Monday, and a companion walks one stage on an illustrated map per active day.

No account is needed: tap "Start without an account". The prologue is the first screen.

To see several weeks of data: tap "Sign in" at the bottom and use demo / demo. Every sign-in gets its own private copy of the sample data, so it can also be deleted.

AI is optional and off by default. Text AI (Anthropic) and voice (ElevenLabs and Anthropic) have separate consent screens, shown before anything is sent: Profile > gear > AI. Everything works without them. Points, levels and streaks come from a deterministic rules engine. By voice, AI may suggest habits and extra activities; nothing counts until the user confirms it, and the rules engine then gives a fixed 5 XP per extra (at most 3 a day). Every chapter can be reported and hidden.

The microphone is only used after tapping "Tell about your day" and "Start recording". Notifications are local only.

Users cannot see each other. There are no purchases, ads, tracking or health features. Delete everything: Profile > gear > "Delete everything" (guests and demo) or "Delete account".
```

**Sign-in Required:** slå til. Så kommer to felter:

User name

```
demo
```

Password

```
demo
```

Tryk derefter på fluebenet øverst til højre.

## Vent med at sende til ekstern test

Det er fint at gemme oplysningerne nu. Men inviter ikke eksterne testere (det udløser Apples Beta App Review), før disse er i orden:

- [ ] Build 10 eller nyere er valgt (uden Google-knap), og "Fortæl om din dag" virker på din telefon (vaner krydses af, ekstra ting giver +5 XP efter "Bekræft").
- [x] Claude-nøglen på Vercel virker (skiftet og prøvet 17. dec.).
- [ ] "Forgot password?" giver en mail på telefonen (punkt J i KRISTIAN-TODO). Resend-nøglen er skiftet 17. dec., men en rigtig mail er ikke set.
- [x] Demo-vanerne er neutrale (læs ti sider, vand planterne, skriv tre linjer).
- [ ] De ti punkter i SPEC afsnit 0 er prøvet på telefonen.

Intern test (dig selv i "Team (Expo)") kræver intet af det her.
