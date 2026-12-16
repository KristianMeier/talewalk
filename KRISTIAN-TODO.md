# KRISTIAN-TODO

## Status (16. dec. 2026)

- **Live:** server `https://talewalk-api.vercel.app`, webside `https://www.talewalkhabits.app`. Login til prøve: **demo / demo** (Log ind nederst).
- **TestFlight (intern):** build 8 (Google-knappen) er i TestFlight. **Build 9** er startet 16. dec. med vane-ark med kun navn, uden "Ideas from AI", og "Fortæl om din dag" med ekstra XP (PR 5 og 6). Følg den her: https://expo.dev/accounts/kristianmeier/projects/talewalk/workflows/01a280fc-e4e2-71eb-847c-d4d87ba76dd0
- **Nøgler:** Apple, Google og Resend ligger i `.env` og på Vercel. Serveren melder Apple og Google slået til.
- **Testet automatisk:** regler, tekster, server og app (CI grøn på hver PR). AI-evals: 0,35 af 5 USD brugt; ekstra ting 16 af 16 bestået; én kendt fejl ("Please mark reading as done" krydses forkert af).
- **Prøvet på din telefon:** start, demo-login, optagelse og upload (build 3). Stemmen fandt ingen vaner i build 3; det er rettet i build 4, men ikke set på telefonen.
- **Ikke prøvet nogen steder:** Apple- og Google-login i appen, mail med kode ("Glemt kodeord?"), widget på skærmen, påmindelser, VoiceOver, dansk tale. Det nye i build 8 og 9 (Google-knappen, vane-arket, "Fortæl om din dag") er ikke set i simulator eller på telefon; den rigtige AI-model er målt på ekstra ting i evals, men ikke på telefonen.
- **Simulator-testen** (GitHub macOS) er ikke kørt siden 30. nov., da gratisminutterne slap op. Aktivér ikke betaling.
- **Ikke i App Store.** Ingen eksterne testere endnu.

Skriv aldrig nøgler i chatten. Skriv dem i filen `.env` i Talewalk-mappen (den er ikke med i git).

## 0. Claude-nøglen

Serveren og databasen har "Fortæl om din dag" (migration kørt og prøvet med demo-login 16. dec.).

- **Ny Claude-nøgle i `.env`** (16. dec.): virker, og AI-testene er kørt med den (alle bestået undtagen den kendte "Please mark reading as done"; 0,35 af 5 USD brugt i alt). **Nøglen på Vercel (Production) er ikke tjekket**, for Claude kan ikke læse den. Virker den ikke, skriver AI'en ingen kapitler (skabeloner i stedet), og stemmen giver en fejl.
- Nøglen blev skrevet i chatten. Lav gerne en ny senere, og læg den selv i `.env`.

## 1. NU: prøv build 9 på telefonen (ca. 20 min.)

Når build 9 er i TestFlight-appen (Apple sender typisk en notifikation), så installér den og gå punkt A–G i `docs/phone-test.md` igennem. Prøv også:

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
