# KRISTIAN-TODO

## Status (16. dec. 2026)

- **Live:** server `https://talewalk-api.vercel.app`, webside `https://www.talewalkhabits.app`. Login til prøve: **demo / demo** (Log ind nederst).
- **TestFlight (intern):** builds 2–7 er lavet. **Build 8** er startet 16. dec. og har Googles eget logo på Google-knappen og mere luft over "Kom i gang uden konto" (PR 3). Følg den her: https://expo.dev/accounts/kristianmeier/projects/talewalk/workflows/01a280d8-d5ff-747b-8d7c-b8983a2423dd
- **Nøgler:** Apple, Google og Resend ligger i `.env` og på Vercel. Serveren melder Apple og Google slået til.
- **Testet automatisk:** regler, tekster, server og app (CI grøn på hver PR). AI-evals: 0,33 af 5 USD brugt; én kendt fejl ("Please mark reading as done" krydses forkert af).
- **Prøvet på din telefon:** start, demo-login, optagelse og upload (build 3). Stemmen fandt ingen vaner i build 3; det er rettet i build 4, men ikke set på telefonen.
- **Ikke prøvet nogen steder:** Apple- og Google-login i appen, mail med kode ("Glemt kodeord?"), widget på skærmen, påmindelser, VoiceOver, dansk tale. Kun Google-knappens udseende fra PR 3 er nyt i build 8, og det er ikke set i simulator.
- **Simulator-testen** (GitHub macOS) er ikke kørt siden 30. nov., da gratisminutterne slap op. Aktivér ikke betaling.
- **Ikke i App Store.** Ingen eksterne testere endnu.

Skriv aldrig nøgler i chatten. Skriv dem i filen `.env` i Talewalk-mappen (den er ikke med i git).

## 0. Før "Fortæl om din dag" (PR 6) kan komme på serveren

- **Databasen skal have den nye tabel først.** Ellers fejler "I dag" for alle, så snart serveren får den nye kode. Merge derfor ikke PR 6, før Claude har kørt migrationen. Claude må ikke selv hente databasens adresse fra Vercel. Du kan enten give lov, når Claude spørger, eller kopiere `DATABASE_URL_UNPOOLED` fra Vercel (talewalk-api → Settings → Environment Variables → Production) ind i `.env` og skrive "databasen er klar".
- **Claude-nøglen i `.env` bliver afvist** (fejl 401, 16. dec.). Lav en ny på platform.claude.com → API Keys, og sæt den i `.env` som `ANTHROPIC_API_KEY`. Tjek samtidig, at nøglen på Vercel (Production) virker. Ellers skriver AI'en ingen kapitler, og stemmen virker ikke i appen. Uden nøglen kan de nye AI-tests (evals) ikke køres.

## 1. NU: prøv build 8 på telefonen (ca. 20 min.)

Når build 8 er i TestFlight-appen (Apple sender typisk en notifikation), så installér den og gå punkt A–G i `docs/phone-test.md` igennem. Prøv også:

- **H. Apple-login:** log ud → Fortsæt med Apple.
- **I. Google-login:** log ud → Fortsæt med Google. Se, at knappen har Googles farvede "G".
- **J. Glemt kodeord:** opret en email-konto med din Gmail, log ud, tryk "Glemt kodeord?". Koden skal komme på mail (tjek spam), og det nye kodeord skal virke.

Skriv bogstavet og hvad du så, når noget ikke virker. Et skærmbillede er nok.

## 2. Derefter: venner (ekstern TestFlight)

Når 1 er i orden: følg `docs/testflight-info.md` (tekster til Beta App Review). Det udløser Apples Beta App Review.

## 3. Før indsendelse (T11)

- Review-login er **demo / demo**. Hvert login giver en frisk rejse med tre ugers data. Skriv `demo` i begge felter under App Review Information.
- Varemærke: søg "Talewalk" på euipo.europa.eu/eSearch og dkpto.dk (klasse 9 og 42).
- App Privacy, aldersskema, tekster og review-note: kopiér fra `docs/app-store.md`.
- Du trykker selv på **Submit for Review**.

## 4. Lofter på udgifter

- platform.claude.com → Settings → Limits: sæt et månedligt loft.
- elevenlabs.io → tjek "Data use", og at der ikke købes ekstra forbrug automatisk.
- github.com/settings/billing → Budgets: Actions skal stå på 0 USD.

## Godt at vide

- Den gamle Claude- og ElevenLabs-nøgle fra Mundfuld bruges her. **Slet dem ikke, når Mundfuld lukkes.**
- Et push til GitHub deployer serveren automatisk. Websiden deployes med `npm run deploy -w @talewalk/web`.
- Nye TestFlight-builds startes med `npx.cmd eas-cli@latest workflow:run .eas/workflows/testflight.yml` i `apps/mobile`. Expos gratisplan giver 15 iOS-builds om måneden.
- Databaserne `talewalk-db` (produktion) og `talewalk-dev-db` (udvikling) ligger på Neons gratisplan. "Neon Auth" kom med som standard i `talewalk-db` og bruges ikke.
- Lydtesten er lavet med syntetisk engelsk tale. Dansk tale er ikke testet.
