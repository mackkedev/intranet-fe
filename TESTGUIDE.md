# Testguide — Netler Intranät

## Rollöversikt

| Roll | Åtkomst |
|------|---------|
| **Anställd** | Startsida, Nyheter, Evenemang, Min profil, FAQ (+ Ledighet och Tidrapport om aktiverat) |
| **Admin** | Allt ovan + alla admin-sidor |
| **Superadmin** | Allt ovan + Löneunderlag, Inställningar (alla flikar), termineringsfunktioner, godkänn ledighet |

---

## Inloggning

| Steg | Vad som testas |
|------|----------------|
| Gå till `/login` | Formulär visas med e-post + lösenord |
| Logga in med fel lösenord | Felmeddelande visas under formuläret |
| Logga in med rätt uppgifter | Omdirigeras till `/dashboard` |
| Klicka "Fortsätt med Google" | Google-popup öppnas; lyckad inloggning omdirigeras till `/dashboard` |
| Stäng Google-popup utan att logga in | Felmeddelande "Inloggningsfönstret stängdes..." visas |
| Var inaktiv i 5 min (test) | Varningsmodal visas med nedräkning; vänta tills nedräknaren når 0:00 — automatisk utloggning sker exakt vid 0 |
| Klicka "Stanna inloggad" i varningsmodal | Modal stängs, timern återställs |
| Klicka "Logga ut" i varningsmodal | Utloggning sker direkt |

---

## Startsida (`/dashboard`) — Alla roller

| Steg | Vad som testas |
|------|----------------|
| Ladda sidan | Hälsning med förnamn + datum visas |
| Kontrollera statistikrad | Visar olästa nyheter och kommande evenemang |
| Klicka nyhetskort | Navigerar till `/news/:id` |
| Klicka ett kommande evenemang | Navigerar till eventsidan |
| **Om tidrapport är aktiverat:** | |
| Kontrollera tidrapportkort | Visar rapporterade timmar vs mål, färgkodad stapel |
| Klicka tidrapportkort (ej låst) | Navigerar till `/time-report` |
| Kontrollera låst tidrapportkort | Kortet är inte klickbart |

---

## Nyheter — Alla roller

### Nyhetslista (`/news`)

| Steg | Vad som testas |
|------|----------------|
| Ladda sidan | Inlägg visas, pinnande inlägg överst |
| Kontrollera "Ny"-badge | Olästa inlägg markeras |
| Klicka kategoripill | Listan filtreras till vald kategori |
| Klicka "Alla" | Filter återställs |
| Bläddra sidor | "Föregående" / "Nästa" fungerar, sidräknare uppdateras |
| Klicka ett inlägg | Navigerar till detaljvyn |

### Nyhet — detaljvy (`/news/:id`)

| Steg | Vad som testas |
|------|----------------|
| Ladda sidan | Rubrik, bild, kategori, författare, datum och brödtext visas |
| Gå tillbaka och öppna igen | "Ny"-badge borta (markerat som läst) |

### Extra — Admin/Superadmin

| Steg | Vad som testas |
|------|----------------|
| Öppna ett publicerat inlägg | Knapparna "Redigera inlägg" och "Ta bort inlägg" visas |
| Klicka "Ta bort inlägg" | Bekräftelsedialog visas; bekräfta → inlägg tas bort |
| Öppna ett utkast | "Publicera"-knapp visas |
| Klicka "Publicera" | Inlägget publiceras och visas för alla |

---

## Evenemang (`/events`) — Alla roller

| Steg | Vad som testas |
|------|----------------|
| Ladda sidan | Kalender för aktuell månad med evenemangschips visas |
| Klicka "←" / "→" | Bläddra månader |
| Klicka ett evenemangschip | Popover öppnas med titel, datum, plats, beskrivning |
| Klicka "Kommer" i popover | RSVP sparas, grön prick på chipet |
| Klicka "Kanske" | RSVP uppdateras, gul prick |
| Klicka "Kommer inte" | RSVP uppdateras, grå prick |
| Klicka filterpillen "Deltar" | Visar bara event där du svarat "Kommer" |
| Öppna länk med `?event=<id>` | Popover öppnas direkt för det eventet |

### Extra — Admin/Superadmin

| Steg | Vad som testas |
|------|----------------|
| Klicka "Lägg till evenemang" | Navigerar till publiceringssidan (eventformulär) |
| Öppna evenemangspopover | "Redigera" och "Ta bort"-knappar visas |
| Klicka "Redigera" | Navigerar till redigeringsvy för eventet |
| Klicka "Ta bort" | Bekräftelsedialog; bekräfta → event försvinner från kalendern |

---

## Min profil (`/profile`) — Alla roller (egen profil)

| Steg | Vad som testas |
|------|----------------|
| Ladda sidan | Namn, titel, roll, e-post, telefon, startdatum, adress visas |
| Klicka avatarbilden | Filväljare öppnas för att ladda upp ny bild |
| Ladda upp ny avatar | Bilden uppdateras |
| Klicka "Redigera profil" | Modal öppnas med alla profilfält |
| Redigera förnamn/efternamn/telefon | Spara → ändringarna syns på sidan |
| Klicka utanför modal | Modalen stängs INTE (backdrop-close inaktivt) |
| Klicka "Avbryt" | Modalen stängs utan att spara |
| Klicka födelsedag-fältet | Datum visas (dolt som standard) |
| **Kompetenser:** | |
| Skriv en kompetens i fältet + Enter | Kompetensen läggs till som lila pill |
| Klicka X på en kompetens | Kompetensen tas bort |
| **Utbildning:** | |
| Klicka "Lägg till utbildning" | Modal öppnas med fält: institution, examen, år |
| Fyll i och spara | Utbildning visas i listan |
| Klicka soptunna på utbildning | Bekräftelsedialog → utbildning tas bort |

### Extra — Admin (andras profiler via `/admin/employees/:id`)

| Steg | Vad som testas |
|------|----------------|
| Förmåner-fliken | "Lägg till förmån" visas; klicka → ny förmån läggs till |
| Redigera/ta bort förmån | Inline redigering och borttagning fungerar |
| Dokument — Ladda upp kontrakt | Filväljare visas; ladda upp PDF → visas som "Visa"-länk |
| Klicka "Visa" på dokument | PDF öppnas |

---

## FAQ (`/faq`) — Alla roller

| Steg | Vad som testas |
|------|----------------|
| Ladda sidan | Frågor grupperade per kategori visas |
| Klicka en fråga | Accordion öppnas med svar |
| Klicka igen | Accordion stängs |
| Skriv i sökfältet | Frågor filtreras i realtid |
| Rensa sökfältet | Alla frågor visas igen |

### Extra — Admin/Superadmin

| Steg | Vad som testas |
|------|----------------|
| Klicka "Lägg till fråga" | Modal öppnas med fält: fråga, svar, kategori |
| Fyll i och spara | Ny fråga dyker upp i listan |
| Expandera en fråga | "Redigera" och "Ta bort"-knappar visas |
| Klicka "Redigera" | Modal öppnas med befintliga värden förifyllda |
| Redigera och spara | Ändringen visas direkt |
| Klicka "Ta bort" | Bekräftelsedialog → frågan tas bort |

---

## Admin: Översikt (`/admin`) — Admin + Superadmin

| Steg | Vad som testas |
|------|----------------|
| Ladda sidan | Statistikkort: total anställda, placerade, oplacerade, aktiva kunder |
| Kontrollera uppmärksamhetskö | Varningar visas (t.ex. väntande ledighetsansökningar, oplacerade konsulter) |
| Klicka en varningsrad | Navigerar till rätt undersida |
| Kontrollera intäktsprognos | Diagram visas |
| Byt 3M / 6M / 12M | Diagrammet uppdateras |
| Klicka en ny anställd i listan | Navigerar till `/admin/employees/:id` |

---

## Admin: Anställda (`/admin/employees`) — Admin + Superadmin

### Lista

| Steg | Vad som testas |
|------|----------------|
| Ladda sidan | Tabell med alla anställda, roller, status |
| Skriv i sökfältet | Filtrerar på namn eller e-post |
| Klicka en rad | Navigerar till `/admin/employees/:id` |
| **Superadmin:** Klicka "Bjud in anställd" | Modal öppnas med e-post och rollfält |

### Detaljvy — fliken Profil

| Steg | Vad som testas |
|------|----------------|
| Kontrollera personuppgifter | Namn, e-post, telefon, adress, startdatum, löneform visas |
| Klicka "Redigera profil" | Modal öppnas; redigera och spara → ändring visas |
| Klicka utanför modal | Modalen stängs INTE |
| Lägg till/ta bort kompetens | Fungerar som på egen profil |
| Kontrollera onboarding-sektionen | T-shirt-storlek, matpreferenser etc. |

### Detaljvy — fliken Uppdrag

| Steg | Vad som testas |
|------|----------------|
| Konsult med aktivt uppdrag | Uppdragsinfo visas med status (Aktiv / Avslutas snart med dagar kvar) |
| Klicka trepunktsmeny → "Avsluta uppdrag" | Bekräftelsedialog → uppdrag markeras som avslutat |
| Konsult utan uppdrag | "Tilldela uppdrag"-knapp visas |
| Klicka "Tilldela uppdrag" | Modal öppnas; välj kund, projekt, datum, timlön; spara → uppdrag visas |
| Klicka utanför modal | Modalen stängs INTE |
| Kontrollera uppdragshistorik | Tidigare uppdrag listas nedanför |

### Detaljvy — fliken Resurser

| Steg | Vad som testas |
|------|----------------|
| Förmåner | Lägg till, redigera och ta bort förmån |
| Dokument | Ladda upp kontrakt-PDF och CV-PDF; klicka "Visa" → PDF öppnas |
| Hårdvara | Lägg till hårdvarupost; redigera; ta bort |

### Detaljvy — fliken Admin

| Steg | Vad som testas |
|------|----------------|
| Onboarding-checklista | Bocka av uppgifter; status sparas |
| **Superadmin — Fortnox-sektion** | Fortnox-anslutningsstatus och anställd-ID visas |

---

## Admin: Placeringar (`/admin/placements`) — Admin + Superadmin

| Steg | Vad som testas |
|------|----------------|
| Ladda sidan | Statistikrad: placerade, tillgängliga, avslutas snart, kunder, månadssintäkt |
| Filterpill "Aktiva" | Visar bara aktiva uppdrag |
| Filterpill "Tillgängliga" | Visar oplacerade konsulter |
| Filterpill "Avslutas snart" | Visar uppdrag som slutar inom 30 dagar |
| Trepunktsmeny → "Avsluta" | Bekräftelsedialog → uppdrag avslutas |
| Klicka "Tilldela" på oplacerad konsult | Tilldelningsmodal öppnas; välj kund etc.; spara |
| Klicka utanför tilldelningsmodal | Modalen stängs INTE |
| Byt till "Tidslinje"-flik | Gantt-vy visas med alla uppdrag |

---

## Admin: Kompetenssökning (`/admin/competency`) — Admin + Superadmin

| Steg | Vad som testas |
|------|----------------|
| Ladda sidan | Alla aktiva anställda visas med sina kompetenser |
| Skriv ett sökord + Enter | Matchande anställda visas; matchade kompetenser markeras lila |
| Lägg till fler sökord | AND-logik — alla ord måste matcha |
| Klicka "Rensa alla" (≥2 ord) | Alla filter rensas |
| Klicka en anställd-kort | Navigerar till `/admin/employees/:id` |

---

## Admin: Ledighet (`/admin/vacation`) — Admin + Superadmin

### Fliken Ledighetsansökningar

| Steg | Vad som testas |
|------|----------------|
| Ladda sidan | Tre statuskort: Väntande, Godkänd, Avslagen |
| Klicka ett statuskort | Tabellen filtreras till vald status |
| Klicka en rad i tabellen | Utfällbar detaljrad visas med semestersaldo och kommentar |
| **Superadmin:** Klicka "Godkänn" | Bekräftelsedialog → ansökan godkänns, status ändras |
| **Superadmin:** Klicka "Avvisa" | Dialog med frivillig avvisningsorsak → avvisas |

### Fliken Kalendervy

| Steg | Vad som testas |
|------|----------------|
| Ladda fliken | Månadskalender med godkända semestrar (gröna) visas |
| Klicka "Visa väntande" | Väntande ansökningar (gula) visas |
| Navigera månader | Kalender uppdateras |
| Öppna dag med "+N till" | Popup visar alla ansökningar för den dagen |

---

## Anställd: Ledighet (`/vacation`) — Anställda med feature aktiverad

| Steg | Vad som testas |
|------|----------------|
| Ladda sidan | Ring-diagram med kvarvarande dagar visas; lista med egna ansökningar |
| Klicka "Ansök om semester" | Modal öppnas med start/slutdatum och orsak |
| Fyll i och skicka | Ny ansökan dyker upp med status "Väntar" |
| Klicka "Avbryt" på en väntande ansökan | Bekräftelsedialog → ansökan tas bort |

---

## Anställd: Tidrapport (`/time-report`) — Anställda med feature aktiverad

| Steg | Vad som testas |
|------|----------------|
| Ladda sidan | Kalender för aktuell månad; statistikrad med timmar |
| Klicka "←" / "→" | Bläddra månader (inte framåt förbi nuvarande) |
| Klicka en vardag i kalendern | Dag-modal öppnas |
| Välj timmar med +/- steg | Timmar justeras i 0,5h-steg |
| Välj typ i dropdown | Arbetstid, Intern tid eller Frånvaro-typer |
| Välj "Föräldraledig" | Varningsmodal visas; bekräfta för att fortsätta |
| Klicka "Lägg till rad" | Ytterligare rad för delad dag |
| Klicka "Spara dag" | Dag sparas; chip visas i kalendern |
| Klicka "Rapportera frånvaro" | Modal öppnas; välj datumspann, frånvarotyp, timmar/dag; spara |
| Klicka "Klarmarkera månad" | Bekräftelsedialog → månaden låses; ingen vidare redigering möjlig |
| Kontrollera statusbanner efter låsning | Visar "Klarmarkerad och skickad" eller Fortnox-status |

---

## Admin: CRM (`/admin/crm`) — Admin + Superadmin

### Kundlista

| Steg | Vad som testas |
|------|----------------|
| Ladda sidan | Statistik: aktiva kunder, prospekt, totalt |
| Sök i sökfältet | Filtrerar på företagsnamn |
| Klicka "Lägg till kund" | Modal öppnas med fält: företag, kontakt, e-post, telefon, orgnr, Fortnox kundnr, status |
| Fyll i och spara | Kund dyker upp i tabellen |
| Klicka "Redigera" på en kund | Modal öppnas förifylld |
| Klicka utanför modal | Modalen stängs INTE |
| Klicka en kundrad | Navigerar till `/admin/crm/:id` |

### Kunddetalj — fliken Konsulter

| Steg | Vad som testas |
|------|----------------|
| Aktiva konsulter listas | Projekt, datum, timlön, status visas |
| Klicka timlön | Fältet blir redigerbart; ändra och tryck Enter → sparas |
| Klicka penna på slutdatum | Datumväljare visas; välj nytt datum → sparas |
| Klicka "Lägg till" | Inline formulär: välj konsult, projektnamn, startdatum, timlön; spara |
| Konsult med "Avslutas snart" | Dagräknare visas i statusbadge |

### Kunddetalj — fliken Anteckningar

| Steg | Vad som testas |
|------|----------------|
| Skriv en anteckning | Textarea visas |
| Välj konsult att tagga (valfritt) | Konsultbadge syns på anteckningen |
| Spara anteckning | Visas i tidslinjen med författare och datum |
| Filtrera anteckningar på konsult | Filterpills visas; klicka en konsult → filtrerar |

### Kandidatpipeline (`/admin/crm/candidates`)

| Steg | Vad som testas |
|------|----------------|
| Ladda sidan | Kanban-bräda med 6 faser visas |
| Klicka "Lägg till kandidat" | Modal öppnas med namn, roll, e-post, telefon, fas, anteckningar |
| Fyll i och spara | Kandidatkort dyker upp i vald fas |
| Klicka "→" på kort | Kortet flyttas en fas åt höger |
| Klicka "←" på kort | Kortet flyttas en fas åt vänster |
| Klicka redigera-ikon | Modal öppnas förifylld |
| Klicka soptunna | Bekräftelsedialog → kandidat tas bort |

---

## Admin: Boards (`/admin/boards`) — Admin + Superadmin

### Brädnivå

| Steg | Vad som testas |
|------|----------------|
| Ladda sidan | Aktiv bräda visas med kolumner och kort |
| Klicka "+" → "Ny board" | Namnmodal öppnas; skriv namn → bräda skapas med 3 standardkolumner |
| Klicka "+" → "Kopiera från" | Välj befintlig bräda → kopia skapas |
| Klicka pennan på en bräd-flik | Namnmodal; byt namn → sparas |
| Klicka X på en bräd-flik | Bekräftelsedialog → bräda tas bort |
| Klicka utanför namnmodal | Modalen stängs INTE |

### Kolumnnivå

| Steg | Vad som testas |
|------|----------------|
| Klicka "Lägg till kolumn" | Ny kolumn skapas |
| Klicka kolumnrubriken | Redigerbart; ändra namn + Enter → sparas |
| Trepunktsmeny → radera kolumn | Bekräftelsedialog (all kolumnens kort raderas) |
| Dra en kolumn | Kolumner byter ordning |

### Kortnivå

| Steg | Vad som testas |
|------|----------------|
| Klicka "+" i en kolumn | Kortformulär öppnas: titel (krav), beskrivning, kategori, URL, taggar, tilldelade |
| Spara | Kort visas i kolumnen |
| Dra ett kort | Kortet hamnar i ny kolumn |
| Klicka ett kort | Detaljmodal öppnas |
| Lägg till checklista | Klicka "Lägg till uppgift"; skriv + Enter; bocka av → kryssruta; ta bort |
| Ladda upp bilaga | Klicka upload-ikon; välj fil → visas med förhandsgranskning och nedladdningslänk |
| Ta bort bilaga | Klicka X på bilagan → bekräftelsedialog |
| Skriv kommentar | Textarea; skriv @ → meny med admin-användare för @-mention; skicka |
| Lägg till/ta bort tagg på kort | Enter eller komma lägger till; backspace tar bort |
| Tilldela person | Multi-select av admin-användare |
| Filtrera på tilldelad | Klicka en persons ikon i filterfältet → visar bara den personens kort |
| Sök på tagg | Skriv i taggsökfältet → filtrerar |
| Inställningsikonen | Panel med toggle: visa beskrivning / taggar / aktivitet på korten |

---

## Admin: Publicera (`/admin/publish`) — Admin + Superadmin

### Publicera nyhet

| Steg | Vad som testas |
|------|----------------|
| Välj "Nyhet"-kortet | Nyhetsformulär visas |
| Fyll i rubrik | Max 300 tecken |
| Välj kategori | Dropdown med befintliga kategorier |
| Ladda upp omslagsbild | Bild visas som förhandsvisning |
| Bocka "Fäst detta inlägg" | Inlägget hamnar överst i nyhetslistan |
| Skriv i texteditorn | Rich text: fet, kursiv, rubriker, listor |
| Klicka "Spara som utkast" | Sparas; ej synligt för anställda förrän publicerat |
| Klicka "Publicera inlägg" | Publiceras direkt; visas i nyhetslistan |

### Publicera evenemang

| Steg | Vad som testas |
|------|----------------|
| Välj "Evenemang"-kortet | Eventformulär visas |
| Fyll i titel, datum, plats | Fält valideras |
| Lämna slutdatum tomt | Endagsevent |
| Sätt slutdatum | Flerdagsevent (visas som spännande block i kalender) |
| Bocka "Heldag" | Tidsfält döljs |
| Avbocka "Heldag" | Starttid/sluttid visas |
| Klicka "Skapa evenemang" | Event skapas och visas i eventskalendern |

---

## Admin: Roadmap (`/admin/year-plan`) — Admin + Superadmin

### Årsöversikt

| Steg | Vad som testas |
|------|----------------|
| Ladda sidan | 12 månadsrutor med aktivitetsantal och förhandsgranskning |
| Klicka "←" / "→" | Bläddra år |
| Klicka en månadsbricka | Navigerar till månadsdetaljvy |

### Månadsdetaljvy

| Steg | Vad som testas |
|------|----------------|
| Klicka "Ny aktivitet" | Modal öppnas |
| Fyll i titel, kategori (t.ex. Event), ansvarig, datum | Sparas |
| Välj "Event"-kategori | Registreringsdeadline-fält visas |
| Klicka "Skapa" | Aktivitet visas i kalender och lista |
| Hover på aktivitetsrad | Redigera-penna visas |
| Klicka pennan | Inline redigeringsläge: ändra fält; "Spara" / "Ta bort" / "Avbryt" |
| Klicka en aktivitetschip i kalendern | Detaljmodal öppnas |
| I detaljmodal: klicka "Redigera" | Stänger modal, öppnar inline redigering |
| I detaljmodal för Event: "Skapa evenemang" | Modal förifylld med aktivitetsdata; redigera vid behov; klicka "Skapa event" → event skapas i eventskalendern |
| Kategorifilterpills | Klicka en kategori → listan filtreras |

---

## Superadmin: Löneunderlag (`/superadmin/payroll`)

| Steg | Vad som testas |
|------|----------------|
| Ladda sidan | Statistik: klarmarkerade, påbörjade, ej påbörjade, total fakturering |
| Navigera månader | Inte möjligt framåt förbi nuvarande månad |
| Expandera en anställd-rad | Visar interntid, frånvaro, timlön |
| Klicka "Skicka till Fortnox" (en anställd) | Bekräftelsedialog med timmar och belopp; bekräfta → skickas |
| Klicka "Skicka alla låsta till Fortnox" | Bulk-dialog med totalt antal och belopp; bekräfta → alla skickas |
| Kontrollera status efter skick | Badge ändras till "Skickad till Fortnox" |
| Rad med rött felmeddelande | "Försök igen (lön)"-knapp visas; klicka → nytt skickningsförsök |

---

## Superadmin: Inställningar (`/settings`)

### Utseende

| Steg | Vad som testas |
|------|----------------|
| Klicka "Ljust" | Temat växlar till ljust läge direkt |
| Klicka "Mörkt" | Temat växlar till mörkt läge direkt |
| Klicka "Följ systemet" | Temat följer OS-inställning |

### Kategorier

| Steg | Vad som testas |
|------|----------------|
| Välj under-fliken "Nyheter" | Lista med nyhetskategorier visas |
| Klicka penna på en kategori | Inline redigering; ändra namn + Enter → sparas |
| Klicka soptunna | Bekräftelsedialog med varning om att kategorin tas bort från alla inlägg |
| Skriv nytt namn i fältet längst ned + Enter | Ny kategori skapas |
| Byt till "FAQ" | Samma flöde för FAQ-kategorier |

### Onboarding

| Steg | Vad som testas |
|------|----------------|
| Redigera välkomstmeddelande | Spara → används för nya anställda |
| Lägg till en checklista-uppgift | Ny rad i listan |
| Ta bort en uppgift | Uppgiften försvinner |

### Integrationer (Superadmin)

| Steg | Vad som testas |
|------|----------------|
| Fortnox ej ansluten | "Anslut Fortnox"-knapp visas |
| Klicka "Anslut Fortnox" | 4-stegs guide visas; Fortnox öppnas i ny flik; appen pollar var 3:e sekund |
| Fortnox ansluten | Organisationsnamn, anslutningsdatum, token-utgång visas |
| Klicka "Koppla från" | Bekräftelsedialog → anslutning tas bort |

### Användare (Superadmin)

| Steg | Vad som testas |
|------|----------------|
| Alla anställda listas | Roll och status visas |
| Klicka "Promota till Admin" | Bekräftelsedialog → roll ändras |
| Klicka "Degradera till Anställd" | Bekräftelsedialog → roll ändras |
| Klicka "Inaktivera" | Modal öppnas för inaktivering |
| Klicka "Aktivera" | Bekräftelsedialog → konto aktiveras |

### Funktionsåtkomst (Superadmin)

| Steg | Vad som testas |
|------|----------------|
| Tabellen listas med alla aktiva anställda | Ledighet och Tidrapport som toggle-knappar |
| Slå på Ledighet för en anställd | Toggle aktiveras direkt; anställd kan nu nå `/vacation` |
| Slå av Tidrapport | Toggle inaktiveras; anställd ser inte tidrapportkort på startsidan |
