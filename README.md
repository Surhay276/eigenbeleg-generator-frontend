# Eigenbeleg Generator – Frontend

Frontend des Webtech-Projekts „Eigenbeleg Generator“ (HTW Berlin, Team 31): eine Web-App, mit der Nutzer Eigenbelege erfassen, als PDF erzeugen und in einem persönlichen Verlauf wiederfinden können.

- Backend-Repository: <https://github.com/oguzhankc/Eigenbeleg-Generator>
- Use Cases: siehe `docs/use-cases.md` im Backend-Repository

> **Hinweis:** Hochschulprojekt mit fiktiven Testdaten. Die Anwendung ersetzt keine Steuerberatung.

## Aktueller Stand: Meilenstein M2

| M2-Anforderung | Umsetzung |
| --- | --- |
| Vue.js-App auf GitHub | Vue 3 mit TypeScript und Vite |
| Eigene Komponente | `src/components/ReceiptList.vue` |
| Liste von Beispiel-Entitäten mit `v-for` | `ReceiptList.vue` rendert die Beispielbelege aus `src/data/sampleReceipts.ts` mit `v-for` als Tabelle (Use Case UC-05 „Belegverlauf anzeigen“) |

Die Beispielbelege haben dieselben Felder wie die Entity `Receipt` im Backend (`src/types/receipt.ts`).

## Meilenstein M3: Anbindung an das Backend

| M3-Anforderung | Umsetzung |
| --- | --- |
| Frontend ruft die GET-Route auf | `src/api/receipts.ts` lädt `GET /api/receipts`, `App.vue` zeigt die Belege mit `ReceiptList.vue` an |
| Adresse des Backends | Umgebungsvariable `VITE_API_BASE_URL`: lokal aus `.env.development`, auf Render in den Einstellungen der Static Site |
| Lade- und Fehlerzustand | Hinweis „Belege werden geladen …“ und bei Fehlern eine Meldung mit „Erneut laden“ (UC-05, 3b) |
| Deployment | Render Static Site, Anleitung im Backend-Repository unter `docs/deployment.md` |

Die Beispielbelege in `src/data/sampleReceipts.ts` werden jetzt nur noch in den Tests verwendet.

## Meilenstein M4: Belege speichern

| M4-Anforderung | Umsetzung |
| --- | --- |
| Frontend ruft die POST-Route auf | `src/components/ReceiptForm.vue` schickt den Beleg über `createReceipt` (`src/api/receipts.ts`) an `POST /api/receipts`; das Backend speichert ihn in PostgreSQL |
| Formular | `/belege/neu?typ=allgemein` (UC-03) und `/belege/neu?typ=ankauf` (UC-04) mit Vorbelegungen; „4,50“ wird als 450 Cent gesendet |
| Fehler | Meldungen des Backends (HTTP 400) erscheinen am jeweiligen Feld; bei Verbindungsfehlern bleiben die Eingaben erhalten |
| Nach dem Speichern | Zurück zu „Meine Belege“ mit „Beleg EB-JJJJ-NNNN gespeichert.“; die Liste lädt neu und zeigt den Beleg |

## Finale Abgabe: alle Use Cases

| Use Case | Umsetzung |
| --- | --- |
| UC-01 Registrieren, Anmelden, Abmelden | `views/AuthView.vue` (`/anmelden`, `/registrieren`), `auth.ts` merkt sich den Token im `localStorage`, Router-Guard leitet geschützte Seiten zur Anmeldung um, „Abmelden“ in der Navigationsleiste |
| UC-02 Firmendaten | `views/CompanyProfileView.vue` (`/einstellungen/firma`) mit Nummernkreis und optionalem Logo samt Vorschau |
| UC-03, UC-04 Belege erstellen | `components/ReceiptForm.vue`: angemeldet „Beleg speichern“, als Gast „PDF erstellen“ mit Ausstellerfeldern, eigener Nummer und Logo; Eingaben bleiben beim Anmelden zwischendurch erhalten |
| UC-05, UC-10 Verlauf | `views/ReceiptsView.vue` mit Leerzustand, Suche, Belegart und Zeitraum |
| UC-06 bis UC-09 | `views/ReceiptDetailView.vue` (`/belege/:id`): alle Angaben, „PDF herunterladen“, „Bearbeiten“ (`/belege/:id/bearbeiten`), „Löschen“ mit Rückfrage |

Alle Aufrufe laufen über `api/http.ts`, das den Token mitschickt, 400/409 als Feldmeldungen liefert und bei 401 abmeldet.

## Projektstruktur

```text
src/
├── App.vue                     Rahmen: Seitenleiste am Rechner, Leiste unten am Handy
├── assets/main.css             Farben, Maße und gemeinsame Bausteine (hell und dunkel)
├── auth.ts                     Anmeldezustand (Token und E-Mail)
├── api/
│   ├── http.ts                 fetch mit Token, Fehler als ValidationError/ApiError
│   ├── auth.ts                 Registrieren, Anmelden, Abmelden
│   ├── company.ts              Firmendaten und Logo
│   └── receipts.ts             Belege, PDF, Gast-PDF
├── components/
│   ├── AppIcon.vue             Linien-Symbole (Lucide)
│   ├── FormField.vue           Ein Feld aller Formulare: Name, Hilfetext, Fehlermeldung
│   ├── ReceiptForm.vue         Formular: neu, bearbeiten, Gast-PDF
│   ├── ReceiptList.vue         Belegliste (v-for), sortiert, mit Summe
│   └── ReceiptStage.vue        Musterbeleg auf Startseite und Anmeldung
├── views/                      Startseite, Anmeldung, Firmendaten, Verlauf, Detailansicht
├── data/sampleReceipts.ts      Beispielbelege für die Tests
├── router/index.ts             Routen und Router-Guard
├── types/receipt.ts            TypeScript-Typen von Receipt und CompanyProfile
└── utils/                      Formatierung (Euro, Datum), Datei-Download, Fokus auf Fehler
```

## Gestaltung

- Farben, Radien und Abstände stehen als CSS-Variablen in `src/assets/main.css`. Seiten nutzen diese statt eigener Werte.
- Tannengrün gefüllt ist nur die Hauptaktion, Rot nur, was abmeldet oder löscht, und Fehler.
- Karten sind flach ohne Rand, Knöpfe sind Pillen, Tippflächen mindestens 44 px hoch.
- Hell oder dunkel folgt dem Gerät. Schrift: Inter (`src/assets/fonts`, Lizenz liegt daneben).

## Lokal starten

Voraussetzung: Node.js 22.18 oder neuer (bzw. 24.12 oder neuer). Das Backend muss laufen (im Backend-Ordner `./gradlew bootRun`, Port 8080).

```sh
npm ci
npm run dev
```

Die App läuft danach unter <http://localhost:5173> und spricht mit dem Backend unter <http://localhost:8080>.

| Befehl | Zweck |
| --- | --- |
| `npm run dev` | Entwicklungsserver mit Hot Reload |
| `npm run build` | Typprüfung und Produktions-Build nach `dist/` |
| `npm run test:unit -- --run` | Unit-Tests einmalig ausführen |
| `npm run lint` | Oxlint und ESLint |

## Automatische Tests (GitHub Actions)

`.github/workflows/tests.yml` läuft bei jedem Push und Pull Request: `npm ci`, Unit-Tests mit Vitest, Typprüfung und Build, Oxlint, ESLint und Prettier. Das Ergebnis steht im Repository unter „Actions“.

## Kursvorlage und M2-Abgabe

Das Grundgerüst stammt aus der [Vorlage von Prof. Wider](https://github.com/ProfWider/meinetodoliste-frontend) und enthält TypeScript, Vue Router, Vitest, ESLint/Oxlint und Prettier. Die eigene Belegliste ist unter `/` erreichbar.

Frontend-Repository: https://github.com/Surhay276/eigenbeleg-generator-frontend

M2: Vue-App auf GitHub, eigene Unterkomponente `ReceiptList.vue` und Beispiel-Entitäten per `v-for`. Abzugeben ist der Repository-Link bis 8. November 2026, 23:59 Uhr ([Moodle](https://moodle.htw-berlin.de/mod/assign/view.php?id=2256070)).
