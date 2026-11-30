# KRISTIAN-TODO

## Status (30. nov. 2026)

- **Færdigt og testet automatisk:** regelmotor, server (login, gæst, vaner, AI, eksport, sletning), AI-evals, webside.
- **Live:** serveren på `https://talewalk-api.vercel.app` og websiden på `https://www.talewalkhabits.app`.
- **Bygget:** hele appen til V1, inkl. widget, stemme, påmindelser og kort.
- **IKKE testet på en rigtig telefon:** alt. Især mikrofon og stemme, widget, notifikationer, haptik, VoiceOver, 60 fps på en ældre iPhone og ældste iOS.
- **Kan ikke testes før du har lavet nøglerne:** Apple-login, Google-login og mail med kode.
- **Ikke i TestFlight og ikke i App Store.** Det kræver punkt 1–5 herunder.

Skriv aldrig nøgler i chatten. Skriv dem i filen `.env` i Talewalk-mappen (den er ikke med i git).
Når du har udfyldt noget i `.env`, så skriv "nøglerne er klar", så lægger Claude dem på Vercel og bygger videre.

## 1. Haster: domænet (bekræft)

`talewalkhabits.app` er købt i dag fra din Vercel-konto og koblet på websiden. `talewalk.app` ser ud til at tilhøre en anden, så appen og siden bruger nu kun `talewalkhabits.app`. Claude har ikke købt noget.
**Svar:** er det rigtigt, at `talewalkhabits.app` er det domæne, vi skal bruge?
Blokerer: T10 (mail), T11 (adresser i butikken).

## 2. Haster: kontaktmail

Appen viser `support@talewalkhabits.app`, men domænet kan ikke modtage mail endnu. Apple kræver en kontakt, der virker.
Nemmest: opret gratis på improvmx.com → Add domain `talewalkhabits.app` → alias `support` → din egen mail. ImprovMX viser to MX-poster. Læg dem ind på vercel.com → Domains → talewalkhabits.app → DNS Records → Add (Type MX). Send en testmail bagefter.
Blokerer: T10.

## 3. Haster: App Store Connect

1. developer.apple.com/account → Identifiers → **+** → App IDs → App → Bundle ID (Explicit) `app.talewalk` → flueben ved **App Groups** og **Sign in with Apple** → Register.
2. appstoreconnect.apple.com → Apps → **+** → New App → iOS → Name `Talewalk: Habit Adventures` → English (U.S.) → Bundle ID `app.talewalk` → SKU `talewalk` → Full Access → Create.
3. App Information → kopiér tallet **Apple ID**, og skriv det i chatten (det er ikke hemmeligt).

Blokerer: T10.

## 4. Nøgler til login og mail

- **Apple:** developer.apple.com/account → Keys → **+** → navn `Talewalk Sign in` → Sign in with Apple → Configure → `app.talewalk` → Save → Continue → Register → Download (kun én gang). I `.env`: `APPLE_TEAM_ID` (øverst til højre på siden), `APPLE_KEY_ID`, og filens indhold i `APPLE_PRIVATE_KEY`.
- **Google:** console.cloud.google.com → nyt projekt `Talewalk` → OAuth consent screen (External) → Credentials → Create credentials → OAuth client ID, to gange: **Web application** (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`) og **iOS** med bundle id `app.talewalk` (`GOOGLE_IOS_CLIENT_ID`).
- **Resend:** resend.com → gratis konto → API Keys → Create (`RESEND_API_KEY`) → Domains → Add `talewalkhabits.app` → læg de viste poster ind i Vercels DNS (som i punkt 2) → Verify.

Uden dem er knapperne til Apple og Google skjult, og "Glemt kodeord" sender ingen mail. **Uden Resend må appen ikke indsendes** (glemt kodeord virker ikke).

## 5. Ét Apple-login på din PC (første build)

Når punkt 3 og 4 er klar: åbn en terminal, og kør i mappen `Talewalk\apps\mobile`:

```powershell
npx.cmd eas-cli@latest build --platform ios --profile production
```

Log ind med dit Apple-ID og koden fra telefonen, og svar ja til, at EAS laver profiler til både appen og widgetten. Derefter kan Claude bygge og sende til TestFlight selv.

## 6. Når appen er på din telefon (T10)

Prøv: kom i gang uden konto · prolog · vælg følgesvend og vaner · kryds af i flytilstand, og slå nettet til igen · optag med mikrofonen på dansk · widget på hjemme- og låseskærm · påmindelse · tænd VoiceOver · største tekststørrelse · "Reducer bevægelse" · slet alt. Skriv, hvad der ikke virker.

## 7. Før indsendelse (T11)

- Opret en **review-konto** i appen (Fortsæt med email) med en mail, du ejer. Skriv mailen i chatten, så fylder Claude tre ugers data i den (`apps/api/scripts/seed-review.ts`). Kodeordet skriver du kun i App Store Connect.
- Varemærke: søg "Talewalk" på euipo.europa.eu/eSearch og dkpto.dk (klasse 9 og 42).
- App Privacy, aldersskema, tekster og review-note: kopiér fra `docs/app-store.md`.
- Privatlivspolitikken siger "en privat udvikler i Danmark". GDPR kræver normalt navn på den dataansvarlige: sig til, om dit navn må stå der.
- Du trykker selv på **Submit for Review**.

## 8. Lofter på udgifter

- platform.claude.com → Settings → Limits: sæt et månedligt loft.
- elevenlabs.io → tjek "Data use", og at der ikke købes ekstra forbrug automatisk.
- github.com/settings/billing → Budgets: Actions skal stå på 0 USD. macOS-tests bruger meget af gratiskvoten, og Claude kan ikke læse, hvor meget der er tilbage.

## Godt at vide

- Den gamle Claude- og ElevenLabs-nøgle fra Mundfuld bruges her. **Slet dem ikke, når Mundfuld lukkes.**
- Et push til GitHub deployer serveren automatisk. Websiden deployes med `npm run deploy -w @talewalk/web`.
- Databaserne `talewalk-db` (produktion) og `talewalk-dev-db` (udvikling) ligger på Neons gratisplan. "Neon Auth" kom med som standard i `talewalk-db` og bruges ikke.
- Lydtesten er lavet med syntetisk engelsk tale. Dansk tale er ikke testet.
