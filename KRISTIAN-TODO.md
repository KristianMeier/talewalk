# KRISTIAN-TODO

## Status (30. nov. 2026, aften)

- **Live:** server `https://talewalk-api.vercel.app`, webside `https://www.talewalkhabits.app`. Login til prøve: **demo / demo** (Fortsæt med email → Log ind).
- **Testet automatisk:** 87 tests af regler og tekster, 65 af serveren, 32 af appen. Hele forløbet kørt i iPhone-simulator på dansk og engelsk, lyst og mørkt (onboarding, afkrydsning, kort, kapitel, rapportér, samtykke, slet alt, log ud). Lighthouse 95–100.
- **AI-evals** (0,17 af 5 USD brugt): alle bestået undtagen friske stemme-cases (1 af 14 forkert: "Please mark reading as done").
- **Kun startet, ikke gennemprøvet:** iPad (startskærm vises), største tekststørrelse (kun velkomst set; overskriften er rettet bagefter, men ikke set igen).
- **Ikke testet overhovedet:** rigtig telefon, mikrofon og dansk tale, widget på skærmen, notifikationer, haptik, VoiceOver, 60 fps, iOS 16.4 (laveste version i buildet), Apple-/Google-login, mail med kode, gæst → konto i simulator (kun i server-tests).
- **GitHubs gratis minutter ser ud til at være brugt op** (ca. 196 macOS-minutter i dag, de tæller ti gange). De nulstilles normalt den 1. i måneden. De sidste ændringer (tekststørrelse, skærmbilleder på siden) er kun testet lokalt. Aktivér ikke betaling.
- **Ikke i TestFlight og ikke i App Store.** Det kræver punkt 1–5.

Skriv aldrig nøgler i chatten. Skriv dem i filen `.env` i Talewalk-mappen (den er ikke med i git).
Når du har udfyldt noget i `.env`, så skriv "nøglerne er klar", så lægger Claude dem på Vercel og bygger videre.

## 1. Haster: må din Gmail være offentlig?

SPEC.md blev ændret 30. nov. kl. 17:34 til, at kontakt-mailen er din private Gmail. Den stod på websiden fra ca. kl. 17:38, fordi Claude ikke opdagede ændringen. Den er nu taget af siden igen; `support@talewalkhabits.app` vises i stedet. I appen (ikke udgivet) står Gmail-adressen stadig, som SPEC siger.
**Svar i chatten:** "ja, vis min Gmail" eller "brug support-adressen". Apple kræver en adresse, der virker.

## 2. Hvis du vælger support-adressen: få den til at virke

improvmx.com (gratis) → Add domain `talewalkhabits.app` → alias `support` → din egen mail. Læg de to MX-poster ind på vercel.com → Domains → talewalkhabits.app → DNS Records → Add (Type MX). Send en testmail bagefter.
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

- Review-login er **demo / demo** (Fortsæt med email → Log ind). Hvert login giver en frisk rejse med tre ugers data, så du skal ikke oprette en konto. Skriv `demo` i begge felter under App Review Information.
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
