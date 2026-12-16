# De ti punkter (SPEC afsnit 0): hvad er prøvet, og hvad mangler

Gennemgået 30. nov. 2026. "Maskine" = automatiske tests, simulator, konfiguration eller det, der er live. "Telefon" = kun du.

| # | Punkt | Maskine | Telefon |
|---|---|---|---|
| 1 | Intet crash, ingen blindgyder | Flow da/en grønt i simulator (før build 2). AI- og netfejl har tests. TestFlight melder 0 crash | A, B, C |
| 2 | Uden login | Gæsteflow grønt i simulator, sletning også | A |
| 3 | Ingen sundhed | Skabeloner og demo-vaner har tests. Ingen HealthKit. 20 af 20 følsomme mål afvist i evals | – |
| 4 | Føles som iPhone | Ingen WebView. Faner, ark og titler set i simulator | D, E, F |
| 5 | Tydeligt anderledes | Prologen er første skærm efter start (simulator) | – |
| 6 | To samtykker først | Serveren afviser uden samtykke (tests). Begge skærme set i simulator | C |
| 7 | AI under kontrol | Filter har tests. Rapportér og skjul virker (simulator og tests) | – |
| 8 | Slet konto | Slet alt virker i simulator. Alle tabeller tjekkes af en test. Apple-token kun med attrap | G |
| 9 | Få data og tilladelser | Kun mikrofon og notifikationer. Ingen sporing. Netværkstilladelser fra udviklingsværktøjet fjernet (fra build 4) | C, E |
| 10 | Ærlig butik | Websider svarer 200. Tekster og review-note skrevet. Skærmbilleder fra den rigtige app | – |

## Det, kun du kan prøve (ca. 15 minutter, build 3 eller nyere)

- [ ] **A. Start:** luk appen helt, og åbn den igen. Log ud, og vælg "Kom i gang uden konto". Gå hele vejen til "I dag".
- [ ] **B. Uden net:** slå flytilstand til, kryds en vane af, luk appen, åbn den, og slå nettet til. Afkrydsningen skal stadig være der.
- [ ] **C. Stemme:** skift til dansk. Sig nej til mikrofonen først: appen skal forklare det og stadig virke. Tillad den så i iPhonens Indstillinger, tryk "Fortæl om din dag", og fortæl, hvad du har gjort, også noget, der ikke er en vane (fx "jeg ryddede garagen"). Den ekstra ting skal stå med +5 XP. Intet må krydses af eller gemmes, før du trykker "Bekræft". Bagefter står den under "Ekstra i dag", og et tryk på den kan fortryde den.
- [ ] **D. Widget:** læg den lille, den mellemste og den på låseskærmen ind. Tallene skal følge med efter en afkrydsning.
- [ ] **E. Påmindelse:** sæt en vane til om to minutter, lås telefonen, og vent.
- [ ] **F. Tilgængelighed:** VoiceOver på "I dag" og "Rejse". Største tekststørrelse. "Reducer bevægelse": figuren må ikke animere. Kortet skal rulle uden hak.
- [ ] **G. Slet alt** til sidst: Profil → tandhjul → Slet alt. Du skal lande på velkomsten, og det gamle må ikke komme igen.

Skriv bogstavet og hvad du så, når noget ikke virker. Et skærmbillede er nok.
