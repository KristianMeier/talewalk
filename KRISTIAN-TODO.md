# KRISTIAN-TODO

## Status (19. dec. 2026)

- **Live:** server `https://talewalk-api.vercel.app`, webside `https://www.talewalkhabits.app`. Login til prøve: **demo / demo** (Log ind nederst).
- **TestFlight (intern):** build 11 er i TestFlight (stemmen krydser kun vaner af). **Build 12** er startet 19. dec.: på "I dag" krydser cirklen af, og resten af rækken åbner "Rediger" (PR 10). Følg den her: https://expo.dev/accounts/kristianmeier/projects/talewalk/workflows/01a29007-b3db-79a6-ac43-b5496eed3639
- **Nøgler:** Apple, Claude og Resend ligger i `.env` og på Vercel. Claude-nøglen på Vercel blev skiftet 17. dec.; stemmen er prøvet på serveren og virker. Google-login er fjernet (`docs/decisions/no-google.md`); GOOGLE_*-værdierne på Vercel bruges ikke længere og kan slettes.
- **Testet automatisk:** regler, tekster, server og app (CI grøn på hver PR). AI-evals: 0,35 af 5 USD brugt; én kendt fejl ("Please mark reading as done" krydses forkert af).
- **Prøvet på din telefon:** start, demo-login, optagelse og upload (build 3). Stemmen fandt ingen vaner i build 3; det er rettet i build 4, men ikke set på telefonen.
- **Ikke prøvet nogen steder:** widget på skærmen, påmindelser, VoiceOver, dansk tale. Den nye vane-række i build 12 er ikke set i simulator eller på telefon.
- **Simulator-testen** (GitHub macOS) er ikke kørt siden 30. nov., da gratisminutterne slap op. Aktivér ikke betaling.
- **Ikke i App Store.** **Beta App Review:** build 11 er sendt 17. dec. kl. 01.06 til den eksterne gruppe "Testers" (5 testere). Venter på Apple.

Skriv aldrig nøgler i chatten. Skriv dem i filen `.env` i Talewalk-mappen (den er ikke med i git).

## 0. Lav en ny Claude-nøgle, når du har tid

Nøglen blev skrevet i chatten 17. dec. Lav en ny på platform.claude.com → API Keys, slet den gamle, og bed Claude lægge den i `.env` og på Vercel (skriv den ikke i chatten: læg den selv i `.env`, så klarer Claude Vercel).

## 1. NU: prøv build 12 på telefonen (ca. 20 min.)

Når build 12 er i TestFlight-appen (Apple sender typisk en notifikation), så installér den og gå punkt A–G i `docs/phone-test.md` igennem. Prøv også:

- **I. Fortæl om din dag:** sig fx "jeg vandede planterne". Vanen skal foreslås og krydses af efter "Bekræft". Der må ikke stå noget om ekstra point.
- **K. Vane-rækken:** tryk på navnet: "Rediger" åbner, og vanen krydses ikke af. Tryk på cirklen: den krydses af, og et tryk mere fortryder.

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
