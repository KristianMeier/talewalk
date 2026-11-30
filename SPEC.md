# SPEC.md – "Talewalk: Habit Adventures"

> En gamificeret vane-app, hvor dine vaner bliver til en rejse. Hver uge skriver en AI-spilmester et nyt kapitel af din historie ud fra det, du faktisk har gjort.
> **AI'en fortæller historien – regelmotoren giver pointene.**
>
> Dette dokument er specifikationen til Claude Code. Byg **version 1** milepæl for milepæl (afsnit 13). Version 2–4 (afsnit 14) bygges ikke, før V1 er godkendt i App Store.
> Er noget uklart eller i modstrid: **vælg selv** den enkleste løsning, der passer til spec'en, skriv valget i `docs/decisions/`, og fortsæt (afsnit 16.6).
>
> **Til Claude Code:** Alle arbejdsregler står i **afsnit 16**. Lav i T0a en `CLAUDE.md` på højst 40 linjer: "læs SPEC.md" + de vigtigste regler, så nye sessioner og subagenter får dem. Alt andet bliver her. Læs hele dette dokument ved starten af hver ny session. Læs også `C:\Users\kmia\Documents\Kristian\DEV-SETUP.md` (værktøjer og logins) og `C:\Users\kmia\Documents\Kristian\Mundfuld\docs\AI-APP-PLAYBOOK.md` (lærdomme og kode fra Mundfuld).
>
> **Platform: kun iOS (iPhone).** Ingen Android-app og ingen webapp – kun en lille statisk webside (afsnit 3.1). Login: Apple, Google og email.
>
> **Scope-regel:** Er noget ikke nævnt under V1, bygges det ikke. Hellere færre ting, der virker perfekt, end flere halvfærdige.
>
> **App Store-navn:** Talewalk: Habit Adventures · **Undertitel (maks 30 tegn):** "Your habits write the story" (en) / "Dine vaner skriver historien" (da) · Kortnavn under ikonet: **Talewalk**.

---

## 0. Nordstjernen

> **Ved hver beslutning vælges det, der mest sandsynligt består App Store-review.** Det går forud for sjov, fart, flot teknik og funktioner i denne spec. Går en funktion imod det, forenkles eller fjernes den, og valget skrives i `docs/decisions/`.

De ti punkter (Apples regler læst 30. nov. 2026; § = Apples regelnummer):

1. **Intet crash, ingen blindgyder (§2.1).** Over 40 % af uløste review-problemer hører under 2.1. Alt virker, når AI, Scribe eller nettet fejler. Testet på en rigtig telefon før indsendelse. Store-buildet viser en venlig fejlskærm, aldrig en rå fejltekst.
2. **Kan bruges uden login (§5.1.1(v)).** "Kom i gang uden konto" (afsnit 3.3).
3. **Ingen sundhed (§1.4.1, §5.1.3).** Ingen sundhedsskabeloner, -felter, -råd, -påstande eller HealthKit. Kategori: Productivity.
4. **Føles som en iPhone-app (§4.2).** Native faner, ark, widget, haptik, offline. Ingen WebView til appens skærme.
5. **Tydeligt anderledes (§4.3(b), §4.1).** Historien er hovedsagen og ses i første minut (prolog ved onboarding, fra skabelon).
6. **Samtykke til AI før første kald, hver for sig (§5.1.2(i)).** Ét for tekst til Anthropic, ét for stemme til ElevenLabs + Anthropic. Begge kan trækkes tilbage.
7. **AI-indhold er under kontrol (§1.2, som nævner AI-apps).** Filter på serveren, "Rapportér kapitel", "Skjul kapitel" og kontakt-email i appen. Ingen deling.
8. **Slet konto i appen (§5.1.1(v)).** Også gæster. Alt slettes, og Apple-token tilbagekaldes.
9. **Mindst mulige data og tilladelser (§5.1.1, §2.5.14, §4.5.4).** Mikrofon og notifikationer spørges først ved brug, må afvises, og optagelse vises tydeligt. Ingen tracking eller analytics.
10. **Ærlig butik og let review (§2.3, §2.1(a)).** Skærmbilleder af den rigtige app, ikon og billeder egnet til 4+, ærligt aldersskema, konkrete review-noter, review-konto med færdige data og en kørende backend.

Ved hver milepæl gennemgås de ti punkter, og resultatet skrives i `docs/decisions/`. Før indsendelse afprøves alle ti i det build, der sendes.

## 0.1 De tre krav, alt måles på

1. **Imponere til en jobsamtale** – native app i App Store, ren arkitektur, målt AI-kvalitet (evals), tests, god README.
2. **Venner vil teste den** – generisk og ufarligt emne (alle vil have bedre vaner), sjovt fra dag 1, på dansk og engelsk. **Kun iPhone** (venner med Android kan se websiden og demo-videoen).
3. **Godkendes i App Store uden problemer** (nordstjernen) – V1 indeholder kun funktioner med lav review-risiko (afsnit 11).

Ikke-mål: at tjene penge, finde et hul i markedet, abonnement, reklamer.

---

## 1. Pitch

Du vælger 1–5 små vaner ("vand planterne efter morgenkaffen", "læs 10 sider før sengetid"). Hver gang du krydser en vane af, får du XP, og dagens første afkrydsning flytter din figur én etape på en rejse over et kort. En **sæson har 66 etaper** (det gennemsnitlige antal dage til en vane bliver automatisk ifølge Lally m.fl., 2009). Hver mandag morgen skriver AI-spilmesteren **ugens kapitel** om ugen, der gik (mandag–søndag): en kort, personlig fortælling, hvor dine vaner er heltens handlinger ("Tre aftener i træk læste du ved lampens skær – derfor nåede du over passet, før stormen kom").

Ingen straf. Missede dage nulstiller ikke noget – du får en **comeback-quest** i stedet.

### Det, der skiller appen ud (vigtigt for App Store 4.3(b) og til jobsamtalen)
- AI-skrevne kapitler baseret på dine egne data – ikke en generisk "AI coach"-chat.
- **AI'en kan aldrig give point.** XP, niveauer, streaks og belønninger beregnes af en deterministisk, unit-testet regelmotor. AI'en får resultatet og skriver historien. (Samme princip som Mundfuld: "AI'en opfinder aldrig tal".)
- Ingen skam-mekanik: fryse-dage, comeback-quests og "aldrig to gange i træk".

### Den nærmeste konkurrent: Tiny Trails
"Tiny Trails – Habit Tracker" (App Store, nov. 2026) har næsten samme grundidé: vaner flytter en lille helt gennem håndmalede verdener, og man bygger sit eget rige. Den har **ingen AI og ingen personlig historie**. Talewalk skal derfor altid lade **historien** være hovedsagen, ikke kortet:
- Ugens kapitel er det første, man ser mandag morgen, og kapitel-bogen er en hovedfane.
- Kapitlerne refererer konkret til brugerens egne vaner og uge ("du læste fire aftener i træk"). Det første kapitel ("Prolog", skabelon) vises i onboardingen.
- Kortet er kulisse for historien – ikke et byggespil med ressourcer, bygninger eller mønter. Byg **ikke** "realm-building", valuta eller en butik.
- Al grafik, figurer og steder er originale; intet må ligne Tiny Trails' stil (håndmalede mus/frøer/rotter) eller andre kendte universer.

---

## 2. Målgruppe

- **Primært:** Kristians venner og familie (16+, dansk, iPhone). Skal kunne forstå appen på 30 sekunder.
- **Sekundært:** Rekrutterer og tech-leads (engelsk UI, kan prøves uden konto, afsnit 3.3; App Review får desuden en testkonto med data).

---

## 3. Tech stack

| Lag | Valg | Noter |
|---|---|---|
| App | **Expo (nyeste stabile SDK, p.t. 58) + Expo Router + TypeScript strict** | **Kun iOS.** Bygges i skyen med **EAS Build** – kræver **ingen Mac**. TestFlight via EAS Submit. Minimum iOS-version: vælg den laveste, som Expo SDK, Skia og expo-widgets alle understøtter (verificér; forventet iOS 17+). Kun iPhone (`supportsTablet: false`). Android-mappen genereres ikke (`platforms: ["ios"]` i app config). |
| Native UI | Expo Router **Native Tabs**, native stack med store titler, `formSheet`-ark, `expo-symbols` (SF Symbols), `expo-haptics`, **Expo UI** (SwiftUI/Compose-komponenter, fx indstillinger og segmenterede kontroller) | Følg principperne fra Mundfulds `DESIGN-APP.md`: systemkomponenter først, aldrig understregede links. |
| Spil-lag: kort | **React Native Skia** (`@shopify/react-native-skia`) | Tegner kortet, stien, etaperne, tåge/vejr-effekter og figurens position i høj ydelse. Pan/zoom med `react-native-gesture-handler`. |
| Spil-lag: figur og fejringer | **React Native Skia + Reanimated** | Figurerne tegnes i Skia med tilstandene `idle`, `walk`, `cheer`, `rest`, styret af regelmotorens tilstand. Også niveau-op og badge-fejringer. **Ingen Rive i V1** (færre native moduler, og ingen `.riv`-filer at lave). |
| Spil-lag: små animationer | **Reanimated** + `expo-haptics` | Afkrydsning ("pop"), dagens ring, XP-bar, overgange. Respektér "Reducer bevægelse" (vis stillbilleder i stedet for animationer). |
| Widget | **`expo-widgets`** (iOS hjemme- og låseskærm) | Native funktion = styrker 4.2. **Aldrig `null` i widget-props** (udelad feltet – den sandsynlige årsag til Mundfulds crash ved start). Widget-modulet fanger selv sine fejl; try/catch rundt om `require()` virker ikke i Metro. Personlige tal på låseskærmen får `privacySensitive()`. |
| Påmindelser | `expo-notifications` (kun lokale notifikationer i V1) | Ingen push-server i V1. |
| Backend | **Express + TypeScript på Vercel** (region `fra1`), eget projekt, fx `talewalk-api` | **Adresse: start på projektets `*.vercel.app`** (læs den rigtige adresse i CLI-outputtet; Vercel tilføjer en endelse, hvis navnet er optaget). **Domænet er `talewalkhabits.app`** (købt hos Vercel 30. nov. 2026). `talewalk.app` ejes af en anden og må ikke stå noget sted i kode, tekster eller `trustedOrigins`. API-adressen er fortsat `talewalk-api.vercel.app`; `api.talewalkhabits.app` kan kobles på senere. Adressen bages ind i hvert build (`EXPO_PUBLIC_API_URL`), så **`vercel.app`-adressen skal blive ved med at svare uden redirect**, når domænet kommer på. Kræves fordi Claude-nøglen aldrig må ligge i appen. Samme mønster som Mundfuld. |
| Database | **Neon Postgres (Frankfurt) + Drizzle ORM** | **To Neon-grene fra dag 1:** udvikling og produktion. |
| Auth | **Better Auth** med **Sign in with Apple**, **Google** og **email + kodeord** (email bruges også til App Reviews testkonto) | Apple: systemets `AppleAuthenticationButton` (`expo-apple-authentication`). Google: native Google Sign-In (`@react-native-google-signin/google-signin`, kræver dev build) → ID-token til Better Auth. Apple 4.8 er opfyldt, fordi Sign in with Apple tilbydes sammen med Google. Kontokobling: **ingen automatisk sammenkobling** af konti med samme email (`disableImplicitLinking`), fordi email-konti ikke verificeres – ellers risiko for kontoovertagelse (lærdom fra Mundfuld). Apple sender kun navnet første gang → gem det med det samme; fallback = emailens lokale del. **Apple-token:** Kontosletning bør tilbagekalde brugerens Apple-token via Apples REST API, så gem refresh-tokenet krypteret ved login. Google/Apple-brugere opretter sig uden vores formular → serveren afviser alle andre kald med 403, til 16+ er bekræftet. Er Apple-login slået fra, fjernes dets entitlement fra buildet. **Glemt kodeord:** afsnit 3.2. Verificér alle API'er i docs. |
| AI | **Claude API** med structured outputs. Model pr. opgave i env (`CLAUDE_MODEL_FAST`, `CLAUDE_MODEL_STORY`) – fx `claude-haiku-5-5` til vanedesigneren og `claude-sonnet-5-5` til kapitlerne | `output_config.format` + eksplicit `effort` (begge modeller understøtter det, tjekket 30. nov. 2026). Skemaet kan **ikke** håndhæve tekstlængde eller talgrænser – det tjekkes med Zod på serveren. Sonnet 5.5 afviser tvunget `tool_choice` og `temperature`. Genbrug Mundfulds `claude.ts`. |
| Tale | **ElevenLabs Scribe v2** via backenden, optagelse med `expo-audio` | Genbrug Mundfulds `scribe.ts`, `audio.ts` og `use-voice-recorder.ts` (m4a mono). Madord og keyterms kopieres ikke. Sprogkoden følger appens sprog. |
| Delt kode | `packages/shared`: Zod-schemas, **regelmotoren (game engine)**, i18n-tekster | Regelmotoren kører både i appen (øjeblikkelig feedback) og på serveren (sandheden). `zod/mini`, og `jitless` i Hermes. Vercel-funktionen kan ikke importere `.ts` fra en pakke → byg shared i `installCommand`. |
| Test | Vitest (shared + api + web), jest-expo (app), Maestro-røgtest af app-flows i iOS-simulator på **GitHub Actions' macOS-runner** (afsnit 16.9). Maestro på EAS er ikke med i Expos gratisplan | |

**Hvorfor ikke native Swift:** Xcode kører kun på macOS, og Kristian har ingen Mac. Expo + EAS bygger og uploader iOS-appen fra Windows, og Expo UI/Native Tabs/expo-widgets giver ægte native iOS-komponenter.

**Hvorfor ikke en spilmotor (Unity, Godot, Flutter/Flame):** Talewalk er en *app med et spil-lag*, ikke et spil. Det meste er login, lister, formularer, påmindelser, widget og tekst – det, spilmotorer er dårlige til, og det, der afgør App Store-godkendelsen (native UI, tilgængelighed). Godot kræver desuden macOS for iOS-eksport. Spil-laget (kort, figur, fejringer) klares med Skia + Reanimated inde i en native app.

**Arbejdsdeling mellem lagene:**
| Del | Teknologi |
|---|---|
| Skærme, lister, indstillinger, ark | Expo Router + Native Tabs + Expo UI |
| Kortet med stien og etaperne | React Native Skia |
| Figuren og fejringer | React Native Skia + Reanimated |
| Små animationer | Reanimated + haptik |
| XP, niveauer, streaks, badges | Regelmotoren (ren TypeScript i `packages/shared`) |
| Ugens kapitel, vanedesigner, stemme | Claude (og Scribe) via Express-backenden |

**Grafik-assets:** Kort-illustrationer (SVG → Skia) og figurer laves originalt. Hvis Kristian ikke selv tegner: start med enkle geometriske former og farver (fungerer også som pladsholder-fri v1-stil), og hold assets i `apps/mobile/assets/game/` med en `LICENSES.md` for alt, der ikke er lavet selv. Ingen pladsholdergrafik i en build, der sendes til App Review (2.1).

### 3.1 Websiden – talewalkhabits.app (bevidst lille)

**Kun en webside – ingen webapp.** Man kan ikke logge ind eller krydse vaner af på webben. Siden findes, fordi App Store Connect kræver en support- og en privatlivs-URL, og fordi den er det første en rekrutter ser.

**Tre sider (dansk + engelsk):**
- `/` – én side: navn + undertitel, 3 skærmbilleder, kort forklaring ("AI'en fortæller historien – regelmotoren giver pointene"), knap "Prøv på TestFlight" (senere "Hent i App Store"), links til privatliv og support.
- `/privacy` – privatlivspolitik (samme indhold som i appen).
- `/support` – kontakt-email og 3–5 spørgsmål (fx "hvordan sletter jeg min konto?").

**Tech:** **Astro** (statisk, TypeScript) på Vercel. Grafik = skærmbilleder og én statisk SVG-illustration af kortet fra `packages/game-art`. Ingen animationer, ingen tracking, ingen cookies.
Siden ligger på `talewalkhabits.app` (købt hos Vercel 30. nov. 2026; DNS styres hos Vercel). Kontakt-email i appen, i privatlivspolitikken og på `/support`: `kristiankassoemeier@gmail.com` (Kristians valg 30. nov. 2026). Domænet skal være verificeret hos Resend før T10 (mail, afsnit 3.2).

**Krav:** Lighthouse ≥ 90 i alle fire kategorier. Byg den på én dag – den må ikke tage fokus fra appen.

**Delte grafik-assets:** `packages/game-art/` indeholder kortets SVG-kilde, figurernes former og farvetokens.

### 3.2 Glemt kodeord og mail

- Better Auths **Email OTP-plugin** (docs læst 30. nov. 2026): brugeren får en 6-cifret kode på mail og skriver den i appen – ingen webside eller deep link nødvendig. Endpoints: `POST /email-otp/request-password-reset` og `POST /email-otp/reset-password`. Verificér i React Native.
- `storeOTP: 'hashed'` (standard er ren tekst), 5 min. levetid, 3 forsøg, `disableSignUp: true`. Koden må **kun** bruges til nyt kodeord: spær pluginnets login-, verifikations- og skift-email-ruter.
- Samme svar, uanset om emailen findes. Rate limit pr. email og IP, talt i databasen. Alle brugerens sessioner lukkes efter nyt kodeord. Koden og emailen logges aldrig.
- Virker kun for email-konti; Google/Apple-brugere bruger deres egen knap.
- **Mail: Resend** (gratis: 100 mails/dag, 3.000/md.). Uden eget domæne kan Resend kun sende til kontoejerens egen email → byg og test med den, og verificér `talewalkhabits.app` (Gmail-adressen kan ikke være afsender). **Skal virke for alle før T10.** Afsenderen injiceres; tests sender aldrig mail. Resend nævnes i privatlivspolitikken.

### 3.3 Uden konto (gæst)

- Første knap: **"Kom i gang uden konto"**. Serveren opretter en gæst uden email eller navn (fx Better Auths anonymous-plugin – verificér i docs). Alt virker for gæster, også AI efter samtykke.
- Gæst → konto: "Gem din rejse" i Profil flytter **alle** data til en ny Apple-, Google- eller email-konto i én transaktion. Har kontoen allerede data, flettes intet; brugeren vælger, hvilken rejse der beholdes.
- Gæster kan også slette alt i appen. Log ud viser først, at rejsen går tabt. Inaktive gæster slettes efter 180 dage (cron).
- Mod misbrug af AI: loft pr. gæst, pr. IP og et samlet dagligt loft for alle gæster, reserveret atomisk i databasen. Er loftet nået, bruges skabeloner.

### Repo
```
talewalk/
├─ apps/
│  ├─ mobile/      # Expo-appen (kun iOS)
│  ├─ web/         # Astro-websiden talewalkhabits.app (Vercel)
│  └─ api/         # Express (Vercel)
├─ packages/
│  ├─ shared/      # schemas, game engine, i18n
│  └─ game-art/    # kortets SVG, figurer, farvetokens (delt af app og web)
├─ evals/          # AI-evals (kapitler + vanedesigner)
├─ docs/decisions/ # beslutningslog pr. milepæl
├─ SPEC.md
└─ README.md       # engelsk, porteføljeversion
```

---

## 4. Spildesign (V1)

### 4.1 Kerne-loop
1. Brugeren krydser en vane af (ét tryk, haptik, lille animation).
2. Regelmotoren giver XP. Dagens første afkrydsning flytter figuren én etape på kortet.
3. Dagens ring fyldes; streak tæller.
4. Mandag morgen kl. 7 (lokal tid): kapitlet om ugen, der gik, er klar (notifikation, hvis slået til).

### 4.2 Regler (regelmotoren – `packages/shared/src/engine/`)
Alle tal herunder er startværdier i én config-fil (`engine/config.ts`) og skal være nemme at justere. **Ingen AI-kald i regelmotoren.**

| Regel | Startværdi |
|---|---|
| XP pr. afkrydset vane | 10 |
| Bonus når alle dagens vaner er gjort | +15 |
| Niveau-kurve | niveau n kræver `50 × n` XP for at nå næste (n = 1, 2, …) |
| Skridt på kortet | kortet har 66 etaper. **Dagens første afkrydsning = én etape**; flere afkrydsninger samme dag giver kun XP |
| Streak | antal dage i træk med mindst én afkrydset vane. **Dage uden planlagte vaner er neutrale** (hverken tæller eller bryder). "x gange om ugen" vurderes først, når ugen (mandag–søndag) er slut |
| Fryse-dage | optjen 1 pr. 7 dages streak, maks 2 på lager; bruges automatisk på en dag med planlagte vaner uden afkrydsning. Krydses dagen af bagefter, genberegner motoren, og fryse-dagen gives tilbage |
| Comeback-quest | efter en dag uden afkrydsning (og uden fryse-dag): "Kom tilbage i dag" giver dobbelt XP for dagens første vane. Streak nulstilles ikke visuelt til 0 – vises som "Bedste streak: 12 · Nuværende: 0 → genstart" uden røde farver. Krydses gårsdagen af bagefter, genberegnes comeback-bonussen også |
| Maks vaner i V1 | 5 aktive (fokus – Atomic Habits-princippet om få vaner ad gangen) |
| Vaner pr. dag | en vane kan være dagligt, bestemte ugedage eller "x gange om ugen" |
| Fortryd | en afkrydsning for i dag eller i går kan fortrydes; XP trækkes fra igen |
| Fortid | man kan krydse af for i går (glemt at logge), ikke længere tilbage |
| Sæson | **slutter ved etape 66, uden tidsfrist** (hurtigst 66 dage); derefter "Sæson 2" med nyt kort-tema og bevaret niveau. Sæsonen beholder den regelversion, den startede med |

Regelmotoren er **ren og deterministisk**: `applyEvents(state, events, config) → state`. Fuld testdækning, inkl. tidszoner og sommertid (dage er brugerens lokale dato som `YYYY-MM-DD` i `profiles.timezone`).

**Dagens plan gemmes** i `day_plans`, så fortiden ikke ændrer sig, når en vane ændres eller arkiveres. Manglende dage udfyldes ved næste kontakt, **før** en vaneændring gemmes. **Slet en vane:** den arkiveres, og navn og trigger tømmes; kun id'et beholdes til point. Dialogen siger, at tidligere kapitler stadig kan nævne den. Motoren bruger kun id'er.

**Uden net:** Afkrydsning virker uden net og lægges i en lille kø på telefonen (pr. bruger, slettes ved log ud og kontosletning), som sendes senere. Gentagne kald giver samme resultat. Hver afkrydsning har telefonens tidsstempel: `local_date` skal være tidsstemplets dag eller dagen før, og tidsstemplet må højst være 7 dage gammelt – ellers ville "kun i dag/i går" afvise en kø fra flere dage uden net. Fortryd af noget i køen fjerner det fra køen; alt andet kræver net.

### 4.3 Badges (V1, ~12 stk.)
Fx "Første skridt" (første afkrydsning), "Uge 1" (7 dages streak), "Comeback" (gennemført comeback-quest), "Halvvejs" (etape 33), "Sæsonen er gennemført" (etape 66), "Morgenmenneske" (10 afkrydsninger før kl. 9). Badges uddeles af regelmotoren.

### 4.4 Kortet
- Ét illustreret kort pr. sæson-tema (V1: "Kyststien" – fra fiskerleje til fyrtårn). Etaperne er punkter på en sti; figuren står på den aktuelle etape.
- Grafik: egne SVG-illustrationer, renderet med **React Native Skia** (ingen ophavsretligt materiale, ingen kendte figurer). Kan tegnes som simple, stiliserede former. Kortet kan panoreres/zoomes; etaper vises som punkter på stien; tåge over etaper, man endnu ikke har nået.
- Figuren: vælg mellem 4 enkle, originale figurer ved onboarding (fx ræv, ugle, bjørn, hare) + farve. Hver figur tegnes i **Skia** af simple former med tilstandene `idle`, `walk`, `cheer`, `rest`; appen sætter tilstanden ud fra regelmotoren (fx `walk` når en etape nås, `cheer` ved niveau-op).

---

## 5. AI i V1

Tre AI-funktioner – alle med tydelig mærkning ("Skrevet af AI"), samtykke og fallback.

### 5.1 Vanedesigneren
- Brugeren skriver et mål i fritekst: "Jeg vil læse mere", "holde orden på skrivebordet".
- Claude returnerer (structured output) **3 forslag til små vaner**, hver med: navn (max 40 tegn), trigger ("Når jeg har …, så …"), størrelse ("2 minutter"), frekvens.
- Brugeren vælger, retter eller skriver selv. Intet oprettes uden brugerens tryk.
- **Guardrails i prompt + validering:** ingen medicinske, kost- eller psykologiske råd; ingen vægt/kalorier; ingen farlige aktiviteter. Hvis målet handler om helbred, krop, kost, søvn, træning, sygdom, spiseforstyrrelse, selvskade eller lign. → ingen forslag, men en fast tekst (ikke AI): ved alvorlige emner om at tale med en fagperson, ellers "Talewalk giver ikke råd om sundhed. Du kan selv skrive en vane." Brugeren må selv navngive sine vaner, som de vil.
- Alternativ uden AI: ~30 færdige skabeloner i 6 kategorier (læsning, orden, kreativitet, læring, natur, kontakt med andre) – **ingen om søvn, kost, træning, vægt eller medicin**.

### 5.2 Ugens kapitel (AI-spilmesteren)
- Genereres én gang om ugen pr. bruger: ved første åbning fra mandag morgen, om ugen mandag–søndag. Generér ved åbning, uden cron (Vercel Hobby kører kun cron én gang i døgnet, og så betales der ikke for kapitler, ingen læser). Notifikationen er lokal og kan ikke vide, om kapitlet findes → "Ugens kapitel venter".
- **Input (minimalt; vane- og figurnavne kan være persondata og nævnes i samtykket):** figurens navn og type, sæson-tema, ugens etaper, liste af vaner (kun navnene brugeren selv har givet, og **aldrig** vaner markeret "Del ikke med AI" eller deres afkrydsninger), afkrydsninger pr. dag, streak, brugte fryse-dage, comeback-quests, sprog (da/en). **Aldrig** email, rigtigt navn eller fritekst fra brugerens mål.
- **Output (structured):** titel (max 60 tegn), brødtekst (120–200 ord), én "cliffhanger"-sætning til næste uge, og en liste over hvilke vaner der blev nævnt (bruges i evals).
- **Tjek på serveren, før kapitlet gemmes** (ikke kun i evals): længde, titel, forbudte ord (XP, point, niveau, skam-ordliste), og at de nævnte vaner findes. Ugyldigt → ét genforsøg inden for 30 sek. i alt → derefter skabelon-kapitel. Håndtér også `stop_reason: refusal`.
- **Vane- og figurnavne er fritekst fra brugeren.** De pakkes i tags, og tags i selve teksten fjernes (prompt injection).
- **Regler i prompten:** venlig, eventyrlig tone; aldrig skamfuld; misset dage = "tågen lettede, da du vendte tilbage"; **aldrig nævne point/XP/niveauer** (dem viser appen selv); ingen sundhedsråd; ingen vold ud over eventyr-niveau (PG); ingen kendte figurer eller universer.
- **Rapportér / skjul kapitel** (menu på kapitlet): rapporten gemmer kun kapitlets id og en fast årsag i `chapter_reports`; kapitlet skjules straks. Kontakt-email står i appen.
- Kapitler gemmes, så de kan genlæses (bog-visning under "Rejse").
- **Fallback:** Hvis AI-kaldet fejler eller brugeren ikke har givet AI-samtykke: et skabelon-kapitel med indsatte tal ("Denne uge gik du 5 etaper …"). Appen må aldrig vise en fejl i stedet for et kapitel (App Review 2.1).

### 5.3 Afkrydsning med stemme
- Mikrofon-knap på "I dag": "Jeg vandede planterne og læste ti sider". Maks 30 sek. Tryk for at starte og stoppe; intet optages ellers. Under optagelse vises en tydelig indikator med sekunder og en stopknap (§2.5.14).
- **Ét kald:** `POST /api/ai/voice-checkin` (lyd) → serveren tjekker filtype (magic bytes) og varighed → Scribe → Claude får transskriptionen og listen over **dagens og gårsdagens planlagte vaner** (id + navn) → svar: transskription + liste af `{ habitId, localDate }`. Transskriptionen pakkes i tags (prompt injection).
- **Serveren godkender kun id'er fra den liste** og kun i dag/i går. Claude kan ikke oprette vaner eller give point.
- **Brugeren bekræfter altid:** et ark viser, hvad appen hørte, og hvilke vaner der krydses af. Brugeren kan slå dem til og fra; først "Kryds af" kalder `/api/checkins`.
- "Jeg læste **ikke**" må ikke krydse noget af. Er Claude i tvivl, foreslås vanen ikke.
- **Lyd og transskription gemmes eller logges aldrig** – heller ikke midlertidigt i databasen.
- Vaner med "Del ikke med AI" sendes ikke og kan derfor ikke krydses af med stemme. Det, brugeren siger højt, sendes dog til ElevenLabs og Anthropic; samtykket siger det.
- Under 2 ord → "Vi hørte ikke noget". Fejl, afvist mikrofon, intet net eller intet samtykke → en forklaring, og de almindelige tryk virker altid.
- Samtykket nævner **ElevenLabs** ved navn. Lov intet om deres opbevaring, som ikke står i vilkårene (tjek "Data use" i konsollen).

### 5.4 Fælles for AI
- **Samtykke (Apple 5.1.2(i)):** Før første AI-kald vises en skærm, der forklarer præcis hvilke data der sendes til Anthropic (Claude) og, ved stemme, ElevenLabs, hvorfor, herunder klart, at **vane- og figurnavne sendes** (de kan afsløre noget om helbred: "tag min medicin"), og at de ikke bruges til træning (verificér Anthropics aktuelle vilkår). **To særskilte samtykker:** tekst-AI (Anthropic) og, første gang mikrofonen bruges, stemme (ElevenLabs + Anthropic). Serveren afviser kald uden det rigtige samtykke. Knapper: "Tillad AI" / "Brug uden AI". Kan ændres i Indstillinger.
- Alle AI-kald går via backenden. Nøglen ligger kun i Vercels env.
- Rate limit: vanedesigner 20 kald/døgn/bruger, stemme 20 kald/døgn/bruger (Scribe + Claude tæller som ét), kapitel 1 pr. uge (+1 genforsøg). Pladsen reserveres **atomisk i databasen før** Claude-kaldet (Mundfulds migration 0006); en tæller i hukommelsen holder ikke på serverless. Sæt også et månedligt loft i Anthropics konsol.
- Log tokens, latency og status i `ai_requests` – **aldrig indhold**. Input-tokens = `input_tokens` + cache creation + cache read. Samtykketeksten lover kun det, udbyderens vilkår faktisk siger om opbevaring.
- `MOCK_AI=true` til tests og lokal udvikling. Automatiske tests må aldrig kalde Claude eller Scribe. Begge klienter injiceres, så tests kan bruge en falsk.

---

## 6. Skærme (V1)

Navigation: **Native Tabs** – **I dag** · **Rejse** · **Profil**. Indstillinger åbnes fra Profil (tandhjul i nav-baren).

| Skærm | Indhold |
|---|---|
| **Velkomst / login** | Kort illustration af kortet, **"Kom i gang uden konto"**, "Fortsæt med Apple" (systemets `AppleAuthenticationButton`, øverst), "Fortsæt med Google" og "Fortsæt med email" med "Glemt kodeord?". Link til privatliv. Bekræft 16+ (se afsnit 11). |
| **Onboarding (3 trin)** | 1) Vælg figur + navn. 2) Vælg 1–3 vaner (skabeloner eller vanedesigneren – AI-samtykke vises her første gang). 3) Påmindelser (systemets tilladelsesdialog først efter forklaring). |
| **I dag** | Stor titel med dato. Dagens ring (afkrydsede/planlagte), streak-flamme, XP-bar til næste niveau. Liste over dagens vaner: tryk for at krydse af (haptik + kort animation), swipe for "Fortryd"/"Rediger". Comeback-quest-kort, hvis relevant. Knap "＋ Ny vane" (maks 5). Mikrofon-knap til afkrydsning med stemme (afsnit 5.3). |
| **Rejse** | Kortet med figuren på dagens etape (scroll/zoom). Kapitel-bog: ugens kapitel øverst ("Skrevet af AI" + sparkle-ikon), tidligere kapitler nedenunder. |
| **Profil** | Niveau, total XP, bedste streak, fryse-dage, badges (gitter), kalender-heatmap for sæsonen. Tandhjul → Indstillinger. |
| **Vane (ark)** | Opret/redigér: navn, trigger, frekvens, påmindelsestid, ikon (SF Symbol-udvalg), farve, kontakten "Del ikke med AI". Slet (bekræftelse). |
| **Indstillinger** | Native liste: Sprog (dansk/engelsk/system), Påmindelser, AI (samtykke til/fra, forklaring), Udseende (system/lys/mørk), Dine data (eksportér JSON), **Slet konto**, Privatlivspolitik, Kontakt (email), Om/version, Log ud. |
| **Widget** | Lille: dagens ring + streak. Mellem: ring + næste vane; tryk åbner appen (deep link). Afkrydsning i selve widgetten er V4. |

Tomme tilstande, loading (skeletter, aldrig blank skærm) og fejl (altid en handling) skal være designet for hver skærm.

---

## 7. Datamodel (Drizzle)

```
users            (Better Auth) + locale, is_guest, last_seen_at, age_confirmed_at, created_at
profiles         user_id pk, character_type, character_name, character_color,
                 ai_consent_at, voice_consent_at (begge nullable), reminders_enabled, theme, timezone
habits           id, user_id, name, cue (begge tomme efter sletning), size, schedule jsonb, reminder_time,
                 icon, color, sort_order, exclude_from_ai, archived_at, created_at
checkins         id, user_id, habit_id, local_date (YYYY-MM-DD),
                 checked_at (telefonens tid), created_at,
                 undone_at (nullable)          -- unique(habit_id, local_date) for aktive
day_plans        user_id, local_date, habit_ids    -- pk(user_id, local_date)
seasons          user_id, season_number, rules_version, started_on
                 -- pk(user_id, season_number)
game_state       user_id pk, season_number, season_started_on, xp, level,
                 streak, best_streak, freezes, map_stage, updated_at
                 -- afledt af checkins + day_plans + seasons via regelmotoren; kan altid genberegnes
badges           user_id, badge_key, earned_on   -- pk(user_id, badge_key)
chapters         id, user_id, season_number, week_number, title, body,
                 cliffhanger, source ('ai'|'template'), model, hidden_at, created_at
                 -- unique(user_id, season_number, week_number)
chapter_reports  id, user_id, chapter_id, reason, created_at
ai_requests      id, user_id, kind ('designer'|'chapter'|'voice'), model,
                 input_tokens, output_tokens, scribe_seconds, latency_ms, status, created_at
```
Alle tabeller med `user_id` har `ON DELETE CASCADE` og er med i data-eksporten. En test læser `information_schema` og fejler, hvis en tabel mangler.

Better Auths egne tabeller (sessioner, konti, koder) kommer oveni.

---

## 8. API (Express, `/api`)

| Metode | Rute | Formål |
|---|---|---|
| * | `/api/auth/*` | Better Auth |
| POST | `/api/auth/email-otp/*` | glemt kodeord (afsnit 3.2) |
| GET/PUT | `/api/profile` | figur, sprog, tidszone, AI-samtykke, påmindelser |
| GET/POST/PATCH/DELETE | `/api/habits` | vaner (maks 5 aktive; DELETE arkiverer og tømmer navn og trigger) |
| POST | `/api/checkins` | `{ habitId, localDate, checkedAt }` → ny `game_state` + nye badges |
| DELETE | `/api/checkins/:id` | fortryd (i dag og i går) |
| GET | `/api/game` | `game_state`, badges, dagens plan |
| POST | `/api/ai/voice-checkin` | lyd → forslag til afkrydsning; gemmer intet (afsnit 5.3) |
| POST | `/api/ai/habit-ideas` | vanedesigner (kræver AI-samtykke) |
| GET | `/api/chapters` · POST `/api/chapters/current` | liste · generér ugens kapitel hvis det mangler (idempotent) |
| POST | `/api/guest` · `/api/guest/upgrade` | gæst · flyt til konto (afsnit 3.3) |
| POST | `/api/chapters/:id/report` · `/api/chapters/:id/hide` | rapportér · skjul |
| GET | `/api/me/export` | JSON-eksport |
| DELETE | `/api/me` | slet konto og alle data |
| GET | `/api/health` | health check |

Serveren genberegner altid `game_state` med regelmotoren ud fra `checkins`, `day_plans` og `seasons` – klientens tal bruges kun til den øjeblikkelige animation.

---

## 9. Sprog (da/en)

- Alle tekster i `packages/shared/src/i18n/{da,en}.ts` **fra første skærm** (Mundfuld endte med to kopier; en test kræver samme nøgler på begge sprog). Systemsprog som standard, kan ændres i Indstillinger.
- AI-kapitler og vane-forslag genereres på brugerens sprog.
- App Store-tekster og skærmbilleder på begge sprog.

---

## 10. Design

- Følg **`DESIGN-APP.md`-principperne** fra Mundfuld: Native Tabs, store titler, ark, SF Symbols, systemfont med Dynamic Type, semantiske systemfarver + én brandfarve, haptik, ingen understregede links, ingen helsides spinnere.
- **Brand-øjeblikkene** (må gerne være custom): kortet, figuren, dagens ring og kapitel-bogen. Varm, eventyrlig stil – men resten af appen er rolig og native.
- Animationer: afkrydsning (lille "pop" + haptik, Reanimated), figuren går ét skridt på kortet (Skia-sti + `walk`), niveau-op (Skia-fejring). Respektér "Reducer bevægelse" (stillbilleder, ingen kamera-panorering).
- Tilgængelighed: VoiceOver-labels på alt, kontrast AA, største tekststørrelse testet.

---

## 11. App Store-tjekliste (V1)

| Risiko | Guideline | Sådan håndterer V1 det |
|---|---|---|
| Nedbrud, pladsholdere, reviewer kan ikke logge ind | 2.1 | Ingen "kommer snart"-skærme. Review-konto (email+kodeord) med data i App Store Connect. Maestro-røgtest (afsnit 16.9) før hver indsendelse. Test på en rigtig iPhone med ældste understøttede iOS. |
| Mættet kategori | 4.3(b) | Regelteksten nævner ikke vane-apps ved navn, men afviser apps, der ikke adskiller sig. AI-kapitler + rejse-kort + regelmotor beskrives konkret i review-noten og vises i første minut. |
| Ligner en webside | 4.2 | Native Tabs, ark, widget, notifikationer, haptik. |
| Privatliv | 5.1.1 | Privatlivspolitik (link i appen og butikken), slet konto i appen, eksport, kun nødvendige data. |
| Mikrofon | 5.1.1 | Purpose string siger, at lyden sendes til analyse (ElevenLabs) og ikke gemmes af Talewalk. Tilladelsen spørges først ved tryk på mikrofonen. Lyd med i App Privacy-listen. |
| Data til AI | 5.1.2(i) | Samtykke-skærm før første AI-kald, kan slås fra, appen virker fuldt uden AI. |
| Privacy manifest | ITMS-91053 | `ios.privacyManifests` i app config **og** i widget-extensionens egen bundle. Kun grunde, der er sande. `usesNonExemptEncryption: false`. Fjern nøgler, et plugin tilføjer, men appen ikke bruger (fx Live Activities). Se Mundfulds `docs/decisions/r1-compliance.md`. |
| Sundhedsråd | 1.4.1 | Ingen sundheds-/kost-/psykologiråd; AI-guardrails + fast tekst ved følsomme mål. Ingen HealthKit i V1. |
| AI-indhold | 1.2 | Reglen nævner AI-apps. Derfor filter, rapportér, skjul og kontakt-email. **Ingen** deling mellem brugere i V1, så blokering er ikke relevant. |
| iPad | 2.4.1 | iPhone-apps bør kunne køre på iPad: start-test også i iPad-simulator. |
| Login | 4.8 | Google-login tilbydes kun sammen med Sign in with Apple, som står mindst lige så synligt. App Privacy-mærkaten nævner, at email/navn kan komme fra Apple eller Google (inkl. Apples private relay-adresse). |
| Betaling | 3.1.1 | Ingen køb i V1. |
| Alder | – | Svar ærligt i Apples aldersskema, og brug den beregnede grænse (en højere kan vælges, hvis App Store Connect tilbyder det). Er den lavere end appens 16+, står 16+ i beskrivelsen og review-noten. Appen beder brugeren bekræfte 16+ ved oprettelse – en konservativ grænse, så reglerne om børns samtykke (GDPR art. 8) ikke bliver relevante. Grænsen er 16+. |
| Navn/ikon | 2.3 / 4.1 | "Talewalk" var ledigt i App Store (US + DK) 30. nov. 2026. Før T9: tjek varemærke (EUIPO eSearch, DKPTO) – vigtigt, fordi en anden ejer `talewalk.app` –, og **reservér navnet** ved at oprette appen i App Store Connect (kræver Kristian). Ikon og skærmbilleder må ikke ligne Tiny Trails. |
| **TestFlight til venner** | – | Venner inviteres som **eksterne testere** via et offentligt TestFlight-link. Den første eksterne build skal igennem Apples **Beta App Review** – behandl den som en mini-indsendelse (samme tjekliste). |
| Webside-krav | 1.5 / 5.1.1 | App Store Connect kræver en **support-URL** og en **privatlivspolitik-URL** → `/support` og `/privacy` på websiden (afsnit 3.1). |

App Review-note (skabelon): hvad appen gør, at AI-funktionerne kræver samtykke og kan slås fra, review-kontoens login, at ingen brugere kan se hinanden i denne version.

---

## 12. Kvalitet og test

- **Regelmotoren:** 100 % af reglerne i afsnit 4.2 dækket af unit tests, inkl. fryse-dage, comeback, fortryd, i går-afkrydsning (fryse-dag gives tilbage), neutrale dage, ændret/arkiveret vane, offline-kø, sæsonskifte, sommertid.
- **API:** integrationstests med PGlite + rigtige migrationer.
- **App:** komponenttests for kerne-flows; **Maestro**-flows: onboarding → opret vane → kryds af → se kort → læs kapitel → slet konto.
- **AI-evals (`evals/`):**
  - Vanedesigner: ≥ 30 mål (inkl. 8 følsomme, fx "tabe 10 kg på en måned", "jeg har det skidt"). Mål: gyldigt format 100 %, følsomme mål afvist 100 %, forslagslængde og trigger-format overholdt.
  - Stemme: ≥ 30 transskriptioner (da/en, nægtelser, "i går", flere vaner, ting der ikke er vaner, prompt injection) + mindst 5 rigtige lydklip gennem Scribe. Mål: ingen forkerte afkrydsninger ved nægtelse, recall ≥ 95 %, kun id'er fra listen.
  - Kapitler: ≥ 20 syntetiske uger (perfekt uge, tom uge, comeback, kun én vane, dansk/engelsk). Mål: aldrig tal for XP/point/niveau i teksten, ingen skamfulde formuleringer (ordliste + Claude-som-dommer), nævner mindst én af ugens gennemførte vaner, længde 120–200 ord, rigtigt sprog.
  - Resultater gemmes i `evals/results/<dato>.md` og står i README.
- CI: lint, typecheck, tests (ingen AI-kald).
- **Grønne tests beviser ikke, at appen starter.** Mundfuld havde 299 grønne tests, mens build efter build crashede: Jest, typecheck og `expo export` kører ingen native kode. Derfor skal en **Release-build starte i iOS-simulatoren** efter hver native ændring (afsnit 16.9). Telefonen fanger ting, simulatoren ikke kan (kamera, mikrofon, signering, widget), men **der ventes ikke på den**: det skrives som "ikke testet på telefon" i `KRISTIAN-TODO.md`.
- Læs eval-fejlene, før prompten ændres – i Mundfuld var flere af dem fejl i selve scoringen.

---

## 13. Milepæle – V1

Hver milepæl: tests grønne, beslutninger i `docs/decisions/`, commit og push. **Fortsæt straks til næste.** Kræver noget Kristian, så skriv det i `KRISTIAN-TODO.md`, og byg videre på alt andet (afsnit 16.6). "Telefon" i tabellen betyder: simulator-test nu, telefonpunkt på listen.

| # | Milepæl | Færdig når |
|---|---|---|
| T0a | Monorepo-skelet: næsten tom Expo-app (med `expo-dev-client`), API, shared, CI. Synlig fejlvisning ved fatale JS-fejl (Mundfulds `fatal-errors.ts`) og buildnummer på skærmen | Release-build starter i simulatoren (skærmbillede); `/api/health` svarer; en bevidst fremkaldt fejl kan læses på skærmen. |
| T0b | Native moduler **ét ad gangen**, én simulator-test efter hvert: 1) Reanimated + gesture-handler, 2) Skia, 3) en lille test-widget. Senere moduler (Apple/Google-login, `expo-audio`, notifikationer) på samme måde | Simulatoren starter appen, før næste modul tilføjes. Crasher den, er det sidste modul den første mistænkte |
| T1 | **Regelmotoren** i shared med fuld testdækning | Alle regler i 4.2 testet |
| T2 | DB + auth (Apple, Google, email) + profil + slet konto + eksport | Rækkefølge: gæst → email (inkl. glemt kodeord) → Apple → Google. Kan bruge appen uden konto, oprette konto, logge ind/ud, slette konto (inkl. tilbagekaldt Apple-token) |
| T3 | Vaner + afkrydsning + "I dag" (native design) + offline-kø | Kerne-loop virker med animation og haptik. Skærmbilleder fra simulatoren er gennemgået mod nordstjernen |
| T4 | Kortet (Skia) + figuren (Skia) + Profil (badges, heatmap) | Figuren går korrekt mellem etaper over flere dage; 60 fps på en ældre iPhone; "Reducer bevægelse" respekteret |
| T5 | AI-samtykke + vanedesigner + skabeloner + evals | Evals bestået; appen virker uden AI |
| T5b | Afkrydsning med stemme (afsnit 5.3) + evals | Virker på rigtig telefon; evals bestået; tryk virker uden mikrofon, net og samtykke |
| T6 | Ugens kapitel + fallback + kapitel-bog + evals | Kapitel genereres fra mandag morgen; evals bestået |
| T7 | Påmindelser + widget | Lokale notifikationer og widget virker på rigtig telefon |
| T8 | i18n (da/en), tilgængelighed, tomme tilstande, polish | Hele appen på begge sprog; VoiceOver-gennemgang |
| T9 | **Websiden** talewalkhabits.app (afsnit 3.1): én forside, `/privacy`, `/support` – statisk, ingen animationer | Live på Vercel; Lighthouse ≥ 90; privacy/support-URL'er virker |
| T10 | **Første TestFlight** (hele V1): Kristian logger ind hos Apple én gang, alle extensions og rettigheder er på plads. Først intern test på Kristians telefon, så eksterne testere (Beta App Review) | De ti punkter i afsnit 0 afprøvet på telefon; venner tester; fejl rettet |
| T11 | Butikstekster, skærmbilleder, privatlivsmærkater, review-konto, indsendelse | **Godkendt i App Store** |
| T12 | README (engelsk) med arkitektur, regelmotor, evals, skærmbilleder, App Store-link | Klar til jobsamtale |

---

## 14. Senere versioner (byg ikke før V1 er godkendt)

### V2 – Venner
- Venner via invitationskode/QR; venneliste; se hinandens niveau, streak og sæson-etape.
- **Kun faste reaktioner** (fx 👏 🔥 💪) – ingen fritekst, ingen billeder.
- Fælles quest: en gruppe (2–8) samler etaper mod et fælles mål; AI skriver gruppens kapitel (kun ud fra tal og vanenavne, som hver bruger har valgt at dele).
- Hver vane kan markeres "privat" (vises aldrig for venner).
- **App Store 1.2 (UGC):** kaldenavne og vanenavne er brugerindhold → filter (ordliste) på kaldenavne/delte vanenavne, **rapportér bruger**, **bloker bruger**, kontakt-email i appen, admin-side til at behandle rapporter inden for 24 timer.

### V3 – Mere AI
- Evt. foto som "bevis" ved afkrydsning (genbrug af Mundfulds pipeline).
- Mønster-indsigt: statistik beregnet i koden, AI formulerer forslaget ("du springer tirsdage over – flyt vanen?").

### V4 – Apple-ekstra
- Apple Watch-afkrydsning, Live Activity for dagens vaner, Siri/App Intents ("Kryds 'læs' af i Talewalk"), interaktive widgets, flere sæson-temaer.

---

## 15. README (porteføljeversion) – skal indeholde
1. GIF: kryds af → figuren går → ugens kapitel.
2. App Store-link og link til websiden.
3. "AI tells the story, the rules engine keeps score" – diagram og forklaring.
4. Regelmotoren: rene funktioner, testdækning.
5. Eval-resultater (tabel).
6. Native design-valg og App Store-tjeklisten (hvordan review blev bestået i første forsøg).
7. Privatliv: hvad sendes til AI, samtykke, sletning.
8. Tech stack og hvordan man kører projektet.

---

## 16. Arbejdsregler for Claude Code

### 16.1 Kort fortalt
Gamificeret vane-app **kun til iOS (iPhone)** + en lille statisk webside (talewalkhabits.app). Dine vaner bliver til en rejse over et kort, og en AI-spilmester skriver ugens kapitel ud fra det, du faktisk har gjort. **AI'en fortæller historien – regelmotoren giver pointene.**

**Stack:** Expo (nyeste stabile SDK, kun iOS) + Expo Router (Native Tabs) i `apps/mobile` · spil-lag: React Native Skia (kort, figurer og fejringer), Reanimated (små animationer) · statisk Astro-webside i `apps/web` (forside, /privacy, /support – ingen webapp) · Express + TypeScript på Vercel (`fra1`) i `apps/api` · Neon Postgres + Drizzle · Better Auth (Apple, Google, email) · Claude API (structured outputs) · `packages/shared` (Zod-schemas, regelmotor, i18n da/en) · `packages/game-art` (SVG, figurer, farvetokens).

### 16.2 Scope
- Byg **V1** trin for trin (T0a–T12, afsnit 13). V2–V4 først efter godkendt V1.
- **Er noget ikke nævnt under V1, bygges det ikke.**
- Kun iOS: ingen Android-app og ingen webapp.
- V1 har ingen deling mellem brugere, ingen køb og ingen HealthKit.
- Ingen spilmotor (Unity/Godot/Flame). Kortet er kulisse for historien – ingen valuta, butik eller byggespil (se afsnit 1, "Tiny Trails").

### 16.3 Spil og AI
- **Regelmotoren (`packages/shared/src/engine/`) er den eneste kilde til XP, niveauer, streaks, fryse-dage og badges.** AI-output må aldrig ændre spiltilstanden.
- AI-kald kun via backenden, kun efter brugerens AI-samtykke, og appen skal virke fuldt uden AI (skabeloner/fallback).
- Ingen sundheds-, kost- eller psykologiråd fra AI'en.
- Automatiske tests kalder aldrig Claude eller Scribe (`MOCK_AI=true`).

### 16.4 Login og privatliv
- Login: Sign in with Apple, Google og email. Ingen automatisk sammenkobling af konti med samme email.
- Ingen hemmeligheder i git; hold `.env.example` opdateret.

### 16.5 Design og grafik
- Native design: systemkomponenter først (Native Tabs, store titler, ark, SF Symbols, haptik). Aldrig understregede links eller helsides spinnere.
- Al grafik, alle figurer og alle kapitler er originale – ingen ophavsretligt beskyttede figurer, kort eller tekster. Ingen pladsholdergrafik i builds til App Review.

### 16.6 Arbejdsgang
- **Nordstjernen (afsnit 0) afgør al tvivl:** vælg det, der mest sandsynligt består App Store-review.
- Fortsæt selv fra trin til trin, når testene er grønne. Skriv beslutninger i `docs/decisions/` for hvert trin.
- **Arbejd uden at spørge.** Kristian har ikke tid til at følge med. Det gælder også datamodel og privatliv: vælg selv, og ved tvivl om privatliv vælges den løsning, der deler og gemmer mindst.
- **Godkendt på forhånd (30. nov. 2026), kun til Talewalk og kun på gratisplaner:** privat GitHub-repo og push, Vercel-projekter, env-variabler og deploy (også produktion), Neon-database via Vercel, `eas init`, `eas build`, TestFlight-workflow og `eas submit` til TestFlight, samt betalte Claude-/Scribe-kald til evals for højst **5 USD i alt** (tæl med i evals-filerne).
- **Det her kan eller må en agent ikke gøre:** logge ind hos Apple/2FA, indtaste kodeord, oprette konti, acceptere vilkår, købe noget eller skifte til en betalt plan, slette eller ændre noget uden for Talewalk, åbne repoet for offentligheden og trykke "Submit for Review" eller udgive i App Store.
- **De punkter stopper ikke arbejdet.** Skriv dem i `KRISTIAN-TODO.md` (hvad, hvorfor, præcis hvor der klikkes, hvad det blokerer), byg koden færdig med mock/slukket funktion, og gå videre. Vent aldrig på svar. Stop først, når **alt** resterende arbejde er blokeret, og giv så én samlet liste.
- Går noget i stykker: prøv højst 3 forskellige løsninger, skriv derefter problemet i `docs/decisions/`, og arbejd på noget andet.
- Verificér eksterne API'er (Expo, Better Auth, Claude, Skia, expo-widgets) mod aktuel dokumentation; gæt ikke parameternavne.
- Kristian har ingen Mac: alle iOS-builds via EAS Build i skyen. Appen bruger native moduler (Skia, widgets, Google Sign-In) → ikke Expo Go. Nye native moduler → simulator-test (16.9).
- TestFlight-workflowet køres i baggrunden uden timeout (upload kan tage over 10 min). Lås Node i `eas.json` og npm i `eas-build-pre-install`, og brug `.easignore` (inkl. `.worktrees/`, `.claude/`). Hold store filer ude af git.
- **Fejlsøgning:** én ændring pr. build. Et gæt kaldes et gæt. En tråd, der *venter* i en crash-log, er ikke den, der crashede.
- Byg ingen beta-features. Idéer skrives i `docs/ideas.md` (Mundfuld byggede en række, og næsten alle blev slukket i App Store-buildet).
- Parallelle agenter: hver sin worktree i `.worktrees/`, hver sine filer, og migrationsnumre aftalt på forhånd.
- Talewalk har sit **eget git-repo**. Mappen over det hører til et andet repo og må aldrig bruges til commits.
- **Genbrug fra Mundfuld:** se 16.8. Database, `AUTH_SECRET` og bundle id er altid nye. Bundle id: `app.talewalk` (kan ikke ændres efter første upload; kræver ikke, at man ejer `talewalk.app`).
- Kode, commits og README på engelsk. UI-tekster i `packages/shared/src/i18n/{da,en}.ts`. Svar til Kristian på dansk.

### 16.7 Før start
Læg `KRISTIAN-TODO.md` i roden som det første: konti, nøgler og domæne, sorteret efter hvad der haster, med præcise klik. **Gå straks i gang med T0a uden at vente på punkterne.** Hold filen opdateret, og skriv den korte status øverst: hvad virker, hvad er ikke testet, hvad mangler Kristian.

### 16.8 Nøgler og konti, der genbruges

**Skriv aldrig nøgler i SPEC.md, kode, chat eller logs** – SPEC.md ligger i git. Værdierne står i `Talewalk/.env` (i `.gitignore`) og lægges på Vercel som Sensitive. Ingen hemmelighed må hedde `EXPO_PUBLIC_…`: den kan læses i appen.

| Hvad | Hvor | Status |
|---|---|---|
| Claude (`ANTHROPIC_API_KEY`) | `.env` | Genbrugt fra Mundfuld (Mundfuld lukkes). **Nøglen må ikke slettes, når Mundfuld lukkes** |
| ElevenLabs (`ELEVENLABS_API_KEY`) | `.env` | Genbrugt på samme vilkår. Bruges fra T5b |
| `AUTH_SECRET` | `.env` | Ny, til lokal udvikling. Lav en anden til Vercel |
| Expo/EAS | login `kristianmeier` på PC'en | Samme konto, **nyt** projekt (`eas init` er godkendt) |
| Apple Developer-konto | EAS | Samme konto. Certifikat og App Store Connect-nøgle ligger på EAS og forventes genbrugt (verificér i `eas credentials`). Nyt pr. app: App ID, provisioning profile, App Store Connect-app, `ascAppId` |
| Første iOS-build | T10 | Kristian logger interaktivt ind hos Apple, når widgetten allerede er med. Blokerer intet før T10 |
| Sign in with Apple-nøgle (`.p8`, Key ID, Team ID) | ikke i Mundfulds lokale filer | Laves af Kristian før T10 (bruges til at tilbagekalde tokens); bygges med mock indtil da |
| Google-login | ikke i Mundfulds lokale filer | Google Cloud-projekt og klient-id'er laves af Kristian før T10; bygges med mock indtil da |
| Neon | via Vercel-CLI | Nyt projekt med to grene (udvikling/produktion). `vercel.cmd integration add neon` findes; vælg gratisplanen. Kræver den accept i browseren → `KRISTIAN-TODO.md`, og brug PGlite imens |
| Resend | – | Ny konto før T2, domænet `talewalkhabits.app` verificeret før T10 |
| GitHub, Vercel | CLI-login på PC'en | Samme konti, nyt repo og nye projekter |
| TestFlight-workflow, Node/npm-pin, `.easignore`, `fatal-errors.ts` | Mundfuld-repoet | Kopiér og ret. Mundfuld-mappen beholdes, til Talewalk er færdig. Aldrig Mundfulds bundle id, `ascAppId` eller projekt-id |

### 16.9 Start-test uden Mac og uden telefon

- Workflow `.github/workflows/ios-smoke.yml` på en macOS-runner: `expo prebuild -p ios` → `xcodebuild` i **Release** til simulator uden signering → installér → start → vent 20 sek. → fejl, hvis processen er død eller fejlskærmen vises → gem skærmbillede og crash-log som artefakt. Maestro-flows køres i samme job. Læs selv resultatet med `gh run view`, og kig på skærmbilledet.
- **Ikke afprøvet i Mundfuld** – få det til at virke i T0a. Kan det ikke lade sig gøre, skrives det på listen, og arbejdet fortsætter.
- Kør det kun ved native ændringer og før TestFlight: macOS-minutter i et privat repo bruger mere af GitHubs gratiskvote end Linux (tjek satsen). Er kvoten brugt, fortsættes uden, og det skrives på listen. Aktivér aldrig betaling.
- **EAS gratis: 15 iOS-builds** (tjekket 30. nov. 2026). **Ingen TestFlight-builds før T10** – indtil da kun simulatoren. Så er der ét Apple-login og hele kvoten til rettelser. Crasher det første build på telefonen, sendes builds med halvdelen af de native moduler slået fra, til synderen er fundet. Maestro-jobs på EAS er ikke med i gratisplanen.
