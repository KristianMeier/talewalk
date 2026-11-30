# KRISTIAN-TODO

**Status (30. nov. 2026):** Byggeriet er lige startet (T0a). Intet er testet på telefon. Ingen af punkterne stopper arbejdet lige nu.

Læg aldrig nøgler i chatten. Skriv dem i `Talewalk/.env` (filen er ikke med i git).

## Haster (før T10, men tager tid udefra)
1. **Domænet talewalk.app.** Opslag 30. nov. viser, at domænet er registreret med Cloudflares navneservere. Er det dig, der har købt det, så sig til. Er det ikke dig, skal vi vælge et andet domæne.
   Når det er dit: Cloudflare → talewalk.app → DNS. Posterne kommer her, når Vercel og Resend oplyser dem.
2. **Reservér navnet i App Store Connect.** appstoreconnect.apple.com → Apps → **+** → **New App** → iOS → Name `Talewalk: Habit Adventures` → Primary language English (U.S.) → Bundle ID `app.talewalk` → SKU `talewalk` → Full Access → Create.
   Findes bundle-id'et ikke i listen: developer.apple.com/account → Identifiers → **+** → App IDs → App → Bundle ID (explicit) `app.talewalk` → sæt flueben ved **Sign in with Apple** og **App Groups** → Register.
   Blokerer: T10 (jeg skal bruge tallet "Apple ID" under App Information).
3. **Varemærketjek:** euipo.europa.eu/eSearch og dkpto.dk – søg "Talewalk" i klasse 9 og 42.

## Før login virker rigtigt (T2 → T10)
4. **Sign in with Apple-nøgle:** developer.apple.com/account → Keys → **+** → navn `Talewalk Sign in` → flueben ved Sign in with Apple → Configure → vælg `app.talewalk` → Save → Continue → Register → Download (kan kun hentes én gang). Skriv `APPLE_TEAM_ID`, `APPLE_KEY_ID` og filens indhold i `APPLE_PRIVATE_KEY` i `.env`.
5. **Google-login:** console.cloud.google.com → nyt projekt `Talewalk` → APIs & Services → OAuth consent screen (External) → Credentials → Create credentials → OAuth client ID, to gange: **Web application** (giver `GOOGLE_CLIENT_ID` og `GOOGLE_CLIENT_SECRET`) og **iOS** med bundle id `app.talewalk` (giver `GOOGLE_IOS_CLIENT_ID`).
6. **Resend (mail til glemt kodeord):** resend.com → opret gratis konto → API Keys → Create → skriv den som `RESEND_API_KEY` i `.env`. Derefter Domains → Add `talewalk.app` → læg posterne i Cloudflare.

## Før TestFlight (T10)
7. **Ét Apple-login på din PC** (jeg skriver til, når buildet er klar).

## Loft på udgifter
8. **Anthropic:** platform.claude.com → Settings → Limits → sæt et månedligt loft.
9. **ElevenLabs:** elevenlabs.io → Settings → tjek "Data use", og at kontoen ikke køber ekstra forbrug automatisk.
10. **GitHub:** github.com/settings/billing → Budgets → tjek, at Actions-budgettet er 0 USD, så macOS-test aldrig kan koste noget. Jeg kan ikke læse det selv.
