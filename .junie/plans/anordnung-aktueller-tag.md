---
sessionId: session-261230-152513-8dym
---

# Vorschlag

### Aktueller Tag in einer Reihe

Wetterbild und Temperatur stehen einzeln und groß ohne Rahmen. Rechts davon folgen drei separate Karten: eine gemeinsame Wetter-Card, die Sonnen-Card und die Mond-Card. Die Karten zeigen nur Piktogramme und Werte, keine sichtbaren Überschriften oder Textbeschriftungen; der bestehende Wettertext bleibt bei der Temperatur.

```text
                           ┌────────────────┐  ┌────────────────┐  ┌────────────────┐
[Wetterbild]    9°         │ Feuchte  92 %  │  │ Auf     08:39  │  │ Auf     00:01  │
                Niesel     │ Wind    24 km/h│  │ Unter   16:37  │  │ Unter   11:45  │
                           │ Regen 100 % ·  │  │ Sonne  0 Std.  │  │ Phase  Letztes│
                           │       0,2 mm   │  │        0 Min.  │  │        Viertel │
                           └────────────────┘  └────────────────┘  └────────────────┘
```

Die Wörter in den Karten stehen in der Skizze nur als Platzhalter für die jeweiligen Piktogramme. Auf Wunsch bleibt die Luftfeuchtigkeit erhalten; der Regenwert zeigt wie bisher die maximale tägliche Regenwahrscheinlichkeit und die aktuelle Regenmenge.

Im horizontalen Split folgt darunter die Stundenvorhersage, danach die Tagesvorhersage. Im vertikalen Split bleibt die gesamte Gruppe links beim aktuellen Tag, rechts stehen ausschließlich die Tageskarten. Reicht die verfügbare Breite nicht aus, umbrechen die Elemente in derselben Reihenfolge, ohne Werte abzuschneiden oder zu überlappen.

Dies ist ein Vorschlag; die Anwendung wird noch nicht geändert.

# Technischer Ansatz

### Umsetzung nach Freigabe

- In `index.html` Wetterbild, Temperatur mit `#stat_`, `.info` und `.sun-moon-info` zu einem gemeinsamen aktuellen Tagesbereich vor `.hourly` zusammenfassen. Wetterbild und Temperatur bleiben eigenständige, rahmenlose Elemente.
- `.info` als eine umrandete Card mit drei Zeilen gestalten: Piktogramm und `#hum`, Piktogramm und `#wind`, Piktogramm und `#rain`. Die bisherigen drei separaten `.box`-Rahmen entfernen; die vorhandenen Symbole und Daten-IDs erhalten.
- Sichtbare `.astro-label`-Überschriften entfernen; bestehende Werte, Piktogramme und aussagekräftige `aria-label`-Attribute für Sonne und Mond erhalten. Auch die Wetterwerte ohne sichtbare Beschriftung zugänglich benennen.
- `.content`, `.weather-column` und die Regeln für 901–1200 px so abstimmen, dass die Elemente bei genügend Platz in der gewünschten Reihenfolge nebeneinander stehen und ansonsten lesbar umbrechen. Im vertikalen Split unabhängige Scrollbereiche erhalten; bis 900 px gilt weiterhin der horizontale Fallback. Datenabfrage und JavaScript-Befüllung bleiben unverändert.

# Prüfung

- `tests/calendar-resilience.test.js` um Strukturprüfungen für Reihenfolge, gemeinsame Wetter-Card und Astro-Karten ohne sichtbare Überschriften ergänzen. Bestehende Werte- und Split-Tests sowie `node --test tests/calendar-resilience.test.js` ausführen.
- Beide Split-Modi nach Möglichkeit bei 1050 × 1680 px und breiter Ansicht sowie den schmalen Fallback im Browser prüfen: Reihenfolge, lesbare Werte, Umbruch und keine Überlappung. Fehlende Sichtprüfung gegebenenfalls ausdrücklich melden; `git diff --check` ausführen.

# Delivery Steps

### ✓ Step 1: Wetterbild, Temperatur und Wetter-Card gestalten
Die drei bisherigen Wetterwerte erscheinen gemeinsam in einer Card neben Wetterbild und Temperatur.

- In `index.html` die bestehenden Elemente für Wetterbild und Temperatur als einzelne rahmenlose Elemente erhalten.
- `.info` als eine Card mit drei Piktogramm-Wert-Zeilen für Luftfeuchtigkeit, Wind und Niederschlag umgestalten; bestehende Daten-IDs und Werte beibehalten.
- Aussagekräftige zugängliche Namen für die symbolbasierten Werte ergänzen und Struktur- sowie bestehende Wettertests ausführen.

### ✓ Step 2: Sonnen- und Mondkarten in der Tageszeile anordnen
Sonnen- und Mondkarten folgen der Wetter-Card und bleiben bei beiden Split-Modi dem aktuellen Tag zugeordnet.

- Die sichtbaren Astro-Überschriften entfernen und Piktogramme, Werte und zugängliche Namen erhalten.
- Die aktuelle Tagesgruppe in `index.html` responsiv vor der Stundenvorhersage anordnen; bei vertikalem Split links bleiben und bei Platzmangel in derselben Reihenfolge umbrechen.
- Astro- und Split-Strukturtests ergänzen, die Node-Tests ausführen und die beschriebenen Ansichten nach Möglichkeit visuell sowie mit `git diff --check` prüfen.

### ✓ Step 3: Wetter-, Sonnen- und Mond-Cards angleichen
Die drei Cards stehen direkt nebeneinander, sind gleich groß und die Wetter-Card hat keine inneren Trennlinien.

- In `index.html` die drei Cards in einem gemeinsamen Raster mit gleich großen Spalten und gemeinsamer Höhe anordnen.
- Die Trennlinie innerhalb der Wetter-Card entfernen und responsives Verhalten für beide Split-Modi erhalten.
- Strukturtests, bestehende Wetter-/Astrotests und `git diff --check` ausführen; Browseransichten nach Möglichkeit prüfen.

### ✓ Step 4: Inhalte der Tages-Cards ausrichten
Die Inhalte der drei Cards sind jeweils als mittige, linksbündige Gruppe angeordnet; Piktogramme und Schrift haben abgestimmte Größen.

- In `index.html` Wetter-, Sonnen- und Mondzeilen innerhalb der Cards vereinheitlichen und die Inhaltsgruppen horizontal sowie vertikal zentrieren.
- Einheitliche Symbolrahmen, Schriftgrößen und Abstände festlegen; responsives Umbruchverhalten und bestehende Werte erhalten.
- Struktur-/CSS-Tests und `git diff --check` ausführen; horizontale, vertikale und schmale Ansicht nach Möglichkeit visuell prüfen.

### ✓ Step 5: Wetterwerte als gemeinsame Gruppe zentrieren
Der Inhalt der linken Wetter-Card wird wie bei Sonne und Mond als gemeinsamer, linksbündiger Block mittig in der Card angeordnet.

- In `index.html` eine gemeinsame Inhaltsgruppe für die drei Wetterzeilen ergänzen und responsive Breiten sowie Umbrüche erhalten.
- Den CSS-Test in `tests/calendar-resilience.test.js` von einzeln zentrierten Zeilen auf die gemeinsame Gruppe anpassen.

### ✓ Step 6: Wetter-Card-Ausrichtung verifizieren
- `node --test tests/calendar-resilience.test.js` und `git diff --check` ausführen.
- Die linke Kante der Wetterzeilen nach Möglichkeit im IDE-Browser mit den Sonnen- und Mondgruppen vergleichen.

### ✓ Step 7: Piktogrammgrößen in allen Tages-Cards angleichen
- In `index.html` die internen SVG-Freiräume der Sonnen- und Mond-Piktogramme gezielt ausgleichen; Iconrahmen und Wetter-Piktogramme erhalten.
- In `tests/calendar-resilience.test.js` die gruppenspezifischen Skalierungen und gemeinsamen Iconrahmen prüfen.
- Node-Tests und `git diff --check` ausführen und beide Split-Ansichten nach Möglichkeit im IDE-Browser kontrollieren.

### ✓ Step 8: Zeilenstile der Tages-Cards vereinheitlichen
- Schrift, Piktogrammgröße und Zeilenabstände der Sonnen- und Mondkarten an der linken Wetter-Card ausrichten.
- Gemeinsame CSS-Regeln und responsive Werte durch Regressionstests absichern.
- Node-Tests, `git diff --check` und nach Möglichkeit die Browseransichten prüfen.

### ✓ Step 9: Cards an der gesamten Wetterzeile ausrichten
- In `index.html` die drei Cards an die Höhe der gesamten Wetterzeile strecken und ihre gemeinsamen Piktogrammrahmen vergrößern.
- In `tests/calendar-resilience.test.js` die Größenprüfungen aktualisieren und die Ausrichtung der Card-Gruppe absichern.
- Node-Tests, `git diff --check` und nach Möglichkeit horizontale, vertikale und schmale Browseransichten prüfen.