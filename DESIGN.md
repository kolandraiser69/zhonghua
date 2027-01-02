# DESIGN.md

Verbindlich für jede Änderung an der Oberfläche. Bei Konflikten gilt diese Datei.

## Produkt
Private Spiele-Lobby für Freunde: Blackjack, Poker, Schach, Go, Shogi, Hongkong-Mahjong, Baccarat, Pferderennen, Letzte Karte, Backgammon, Songbattle, Weltkarte, Vier gewinnt, Tic-Tac-Toe, Dame, Schiffe versenken, Kombiraten, Fünf Würfel, Roulette, Steinregen, Drei Ringe, Hühnerlauf, Wortnetz, Impostor, Songpostor, Werwölfe, Lückenfüller, Mühle, Xiangqi, Halma, Ludo, Paare finden, Glücksrad, Stadt Land Fluss, Wer bin ich, Kritzeln, Kritzelpost, Fortsetzung folgt, Bohnenhandel, Mietshaie, Lügenquiz, Flaggenquiz, Runeterra-Quiz, Memeschmiede, Laternenlauf, Nebelpfad, Wortschloss, Sudoku, Jadedieb, Kurzschluss, Phantomjagd, Lebenslauf, Inselreich, Watten, Skat, Canasta, Drachenstich, Pablo Spezial, Kartenfieber, Zeitfaden, Kugelfall. Dazu Sportwetten mit Spielmünzen.
Lobbycode, Konto freiwillig, kein Echtgeld. Handy (Hochformat) zuerst, dann PC.

## Leitidee
Ein ruhiger Tisch, helle Spielstücke. Karten, Steine und Ziegel sind das einzige Helle auf dem Screen. Alles andere tritt zurück.

## Prinzipien (nach Apples Human Interface Guidelines)
- Zweck: Jeder Screen hat genau eine Hauptaufgabe.
- Kontrolle: Jede Aktion gibt sofort Rückmeldung. Riskante Züge (All-in, Aufgeben) brauchen Bestätigung.
- Vertrautheit: Bekannte Gesten und Spielkonventionen, in allen Spielen gleich.
- Einfachheit: Was nicht für den nächsten Zug nötig ist, ist ausgeblendet.
- Flexibilität: Tippflächen mind. 44×44 px, Kontrast mind. 4.5:1, `prefers-reduced-motion` beachten.
- Sorgfalt: Lade-, Leer-, Fehler- und Reconnect-Zustände gestalten.

## Farben (nur diese)
| Token | Wert | Zweck |
|---|---|---|
| `--table` | #1E2226 | Hintergrund |
| `--surface` | #2A2F34 | Buttons, Sheets |
| `--piece` | #EDEAE3 | Karten, Ziegel, weiße Steine |
| `--ink` | #15171A | Schwarz auf Spielstücken, schwarze Steine |
| `--text` | #E8EAEC | Text |
| `--muted` | #9AA2AA | Nebeninfos |
| `--accent` | #5DB596 | Nur: du bist am Zug, Hauptaktion |
| `--red` | #B93A32 | Nur auf Spielstücken (Herz, Karo, Mahjong, Shogi) |

Schwarze Steine bekommen auf dem Tisch eine 1 px helle Kontur.

## Schrift
Bedienung: `"Instrument Sans", -apple-system, BlinkMacSystemFont, system-ui, sans-serif`
Überschriften und Lesetext: `"Source Serif 4", Georgia, serif`, in beiden Modi. Das ist die freie Entsprechung zu den Schriften von Claude. Die echten (Anthropic Sans und Serif) sind nicht frei lizenziert und kommen nicht ins Repo.
Größen: 13, 17, 22, 34. Gewichte: 400 und 600. Zahlen mit `tabular-nums`.
Satzschreibung, keine Versalien.

## Form und Layout
- Abstände: 4, 8, 16, 24, 40.
- Radius (weich und großzügig): Karten 12 px, Ziegel 8 px, Buttons 18 px, Panels und Sheets 24 px; Nebenaktionen und Blackjack-Aktionen als Kreis.
- Tiefe durch Farbflächen, nicht durch Schatten.
- Leichtes Glas nur für Aktionsleiste und Sheets: `background: rgb(255 255 255 / 0.07); backdrop-filter: blur(16px);`. Nie auf Spielstücken, nie Glas auf Glas. Ohne Unterstützung oder bei `prefers-reduced-transparency`: `--surface`.
- Aufbau im Spiel: oben Mitspieler, Mitte Spielfeld, unten eigene Hand und höchstens 3 Aktionen.
- Mitspieler: illustrierter Kopf-Avatar, darunter Name und Stand, Dealer als kleine Marke.
- Avatare: ein einheitlicher Stil aus DiceBear „Jonna“ (dicebear.com, CC0 1.0, Quelle im Info-Screen nennen). Frei zu gestalten: Haare, Gesicht, Augen, Mund, Brille und Schmuck, Kleidung. Keine Emojis.
- Icons: nur Phosphor (Regular), mit Textlabel.

## Verboten
Verläufe, Regenbogenfarben, Lila-Schwarz, reines Weiß als Hintergrund, Schlagschatten, starkes Glassmorphism oder Liquid Glass (außer wie oben), Emojis, Lucide-Icons, Inter, Geist, Space Grotesk, Bento-Grids, Drei-Karten-Reihen, farbige Randstreifen, Häkchenlisten, Terminal-Optik, Preisstufen, erfundene Testimonials, Werbefloskeln („nicht X, sondern Y“), Geviertstriche in UI-Texten.

## Bewegung
Nur als Antwort auf eine Aktion.
- Austeilen, Ziehen, Legen: 320 ms, ease-out. Karten fliegen sichtbar vom Stapel oder von der Person zum Ziel
- Karten fliegen in flachem Bogen, landen weich und drehen sich beim Ziehen unterwegs um. Mehrere kommen im Abstand von 120 ms
- Zwischenwerfen: 240 ms, von oben
- Hand rückt zusammen: 200 ms. Blatt schließt: 130 ms. Hell und Dunkel blenden in 200 ms über
- Umdrehen: 280 ms
- Stein setzen: 120 ms
- Buttondruck: 50 ms rein, 180 ms raus, nur Größe, Verschiebung und Deckkraft. Große Knöpfe, Karten und Nebenaktionen auf 0.97, Chips und Kreise auf 0.92, die Beschriftung unter dem Kreis bleibt stehen. Dazu ein leichter Ton
- Icons ohne Text: Ein Kreis erscheint hinter dem Zeichen. Brettfelder ändern nur den Ton
- Auswahlreihen: Die Markierung gleitet in 180 ms zur neuen Auswahl
- Maus: Beim Darüberfahren nur ein Hauch Ton, keine Bewegung. Animationen aus: nur Ton

- Laden: Die Pixelschachtel (rot, gold, ohne Marke) öffnet sich und schiebt drei Zigaretten in Pixelschritten heraus, 2,4 s pro Durchlauf. Einzige Bewegung ohne Aktion. Animationen aus: Sie steht offen still.

Umsetzung mit Motion (motion.dev). Kein Einblenden beim Seitenladen.

## Referenzen
- mobbin.com, 60fps.design: nur für Abläufe und Timing
- motion.dev: Animationen
- reactbits.dev, magicui.design, uiverse.io: höchstens einzelne Mechaniken, immer auf die Tokens oben umbauen
- github.com/VoltAgent/awesome-design-md: nur als Strukturvorbild
- developer.apple.com/design/human-interface-guidelines

Keine fremden Kartenbilder, Themes, Avatare oder Logos übernehmen.

## Am PC
Gilt ab 1100 px Breite und 600 px Höhe. Das Handy bleibt davon unberührt.
- Schriftgrößen 15, 18, 24, 38. Icons 18 bis 28 px, runde Aktionen 60 px, auf niedrigen Laptops 48 px.
- Spiele nutzen die Breite der Seite, höchstens 1880 px. Bretter: links die Personen, rechts Hinweis und Aktionen, das Brett füllt die Höhe. Rechts unten bleibt Platz für das Chatfenster.
- Kartentische bleiben von oben nach unten, mit größeren Karten.
- Mietshaie: Das Brett füllt die Seite, jedes Feld zeigt Name, Preis oder Miete, Besitz und Häuser. In der Mitte liegen Personen, Würfel, Verlauf und Aktionen. Figuren gehen in 170 ms pro Feld um das Brett und stehen auf der Kante zur Mitte, damit der Name lesbar bleibt. Animationen aus: Sie stehen sofort am Ziel.
- Weltkarte: Länder tragen die Farbe ihres Besitzers, das Meer ist ein ruhiges Blau. Der eigene Auftrag ist eine helle Karte mit Fortschritt, seine Kontinente sind auf der Karte unterstrichen. Ziehende Truppen laufen in 620 ms, ein Angriff stößt in 520 ms vor und zurück.

## Spielspezifisch
- Karten: große Rangzahl und Farbe oben links, eigene schlichte Rückseite.
- Go: 9×9 und 13×13 auf dem Handy; 19×19 mit Zoom. Zug erst antippen, dann bestätigen.
- Shogi: Kanji mit zuschaltbarer Lesehilfe.
- Mahjong: eigene Hand horizontal scrollfrei, Ansagen nur zeigen, wenn möglich.

## Abnahme pro Screen
1. Bei 375 px Breite ohne horizontales Scrollen?
2. Ist in 1 Sekunde klar, wer am Zug ist?
3. Kann noch ein Element weg? Dann weg.
4. Verstößt etwas gegen „Verboten“?

## Heller Modus
Vorgabe ist die Einstellung des Geräts, umschaltbar im Zahnrad. Warmes Papier, vorne steht Tinte:
- Werte unter `:root[data-theme='light']` in `client/src/styles/tokens.css`: Tisch #FAF9F5, Flächen in Hafer, Hauptaktion und „du bist am Zug“ in Tinte statt Grün.
- Haarlinien statt Glas, keine Schatten. Buttons 10 px, Panels und Sheets 16 px Radius.
- Jeder Screen muss in beiden Modi die Abnahme bestehen. Farben nur über Tokens.

## Rückmeldung
- Was jemand gerade getan hat, steht kurz als Sprechblase an der Person, die eigene über der eigenen Hand. Blasen verschieben nichts, die neueste liegt oben.
- Töne sind kurz und leise und lassen sich abschalten. Nichts ist nur hörbar.
- Bei Letzte Karte zeigt die App im eigenen Zug nicht, welche Karten passen. Eine falsche Karte wackelt, darunter steht der Grund. Ist jemand anderes dran, sind die Karten grau, hell bleiben nur die zum Zwischenwerfen.
- Bei Letzte Karte haben alle Knöpfe einen festen Platz und werden nur gesperrt. Beim Zugwechsel springt nichts.
- Animationen: Vorgabe des Geräts, dazu An und Aus.

## Freigegebene Ausnahmen und Ergänzungen
- Felder auf Spielbrettern dürfen kleiner als 44 px sein. Go zeigt vor dem Setzen eine Vorschau und fragt nach Bestätigung.
- Einstellungen: ein Zahnrad ohne sichtbaren Text oben rechts, auf jedem Screen gleich.
- Letzte Karte zeigt bis zu 5 feste Aktionen.
- Blackjack darf bis zu 4, Mahjong bis zu 5 Aktionen zeigen, aber immer nur die gerade möglichen.
- Die Mahjong-Hand liegt am Handy in zwei Reihen.
- Text auf `--accent` ist `--ink`, weil `--text` dort nur 2,0:1 Kontrast hat.
- Zusätzliche Spielfarben, nur auf Spielstücken: `--blue` #33658F, `--green` #3B7350, `--yellow` #D8AB45, dazu `--red`. Schrift darauf ist `--piece`, auf Gelb `--ink`. Jede Farbe trägt zusätzlich ein eigenes Zeichen.
- Weltkarte: Jeder Platz hat Farbe und Form (roter Kreis, blaues Quadrat, gelbe Raute, grünes Sechseck, heller Schild, schwarzes Haus), neutral ist `--muted`. Länder sind Mischungen aus `--muted` und `--table`, was antippbar ist, ist heller.
- Spielauswahl: drei Gruppen (Um Chips, In der Runde, Zu zweit). Am Handy eine zweispaltige Liste, am PC ein breites Blatt mit bis zu fünf Spalten. Die Seite „An einem Gerät“ ebenso. Darüber steht der Filter nach Spielerzahl: „Alle“ und die Zahlen 1 bis 8, am Handy in zwei Reihen.
- Spiele vorschlagen: Alle sehen dieselbe Auswahl. Eine gehobene Hand ist ein Phosphor-Zeichen mit Zahl an der Zeile, in der Lobby stehen die Vorschläge beim Host.
- Name eines Admins: davor 中华 als zwei rote Ziegel, der Name läuft langsam durch die Regenbogenfarben. Ausdrücklicher Wunsch und einzige Ausnahme von „Regenbogenfarben“ und „Nur als Antwort auf eine Aktion“, auch bei „Animationen aus“ farbig, dann ohne Bewegung.
- Name eines Freundes: davor 友 als heller Ziegel, der Name ruhig in Gold, ohne Bewegung. Im hellen Modus ein dunkleres Gold (#7D5A00) für genug Kontrast.
- Profilbild eines Admins: ein Foto statt des Avatars, rund beschnitten. Neben Fotos der Memeschmiede und Emotes die dritte Ausnahme von den Farben. Animationen aus: Es steht still.
- Drachenstich: Flamme, Welle, Blatt und Stern sind eigene Zeichnungen in den Spielfarben. Drachen sind rote, Frösche grüne Karten mit heller Figur. Zum Ansagen stehen die Zahlen in Reihen zu sieben.
- Pablo Spezial: Ein Haus ist ein heller Körper mit farbigem Dach, Zeichen und Preis. Jede Farbe hat ihre eigene Dachform, besondere Häuser ein schwarzes Dach. Freie Plätze sind gestrichelt. Rollen sind Köpfe auf hellen Karten: erst antippen, dann steht da, was sie können, ein Knopf bestätigt. Häuser dürfen schmaler als 44 px sein (am Handy 27 px), Antippen zeigt nur die Erklärung oder wählt das Ziel zum Abreißen. Bis zu fünf Aktionen, immer nur die gerade möglichen. Ab fünf Personen stehen auf niedrigen Handys keine Hausnamen unter der Hand.
- Kartenfieber: Oben Ziel und Balken, darunter fünf Plätze für Talismane als helle Kacheln mit eigenen Zeichnungen. Was gewirkt hat, trägt einen Ring. Karten, die zählen, stehen höher. Gold ist ein Kreis, Jade eine Raute unten links auf der Karte. Die Hand liegt in einer Reihe, am Handy sind die Karten 40 px breit, mit neun Karten 35 px. Vier Aktionen. Der Laden ist eine Liste aus hellen Zeilen mit dem Preis als Knopf.
- Zeitfaden: Vier Pfade aus je zwölf hellen Feldern mit Zeichen, am Handy rund 27 px breit, am PC rund 40. Jeder Pfad, seine Ware und sein Gebäude tragen dieselbe Spielfarbe. Antippen zeigt Name, Wirkung und Preis, „Schritt“ bestätigt. Punkte sind immer ein schwarzer Kreis mit Zahl, Wunder dunkle Ziegel mit gelbem Zeichen. Am Handy steht immer nur ein Brett da (Pfade, Karte oder Stadt), die App wechselt bei einer Aufgabe von selbst zum richtigen. Am PC liegen alle drei nebeneinander, Waren und Aktionen unter der Karte. Länder und Stadtfelder dürfen kleiner als 44 px sein. Wer wem gehört, zeigen die Zeichen der Weltkarte.
- Watten mit deutschem Blatt: Eichel, Laub, Herz und Schelln sind eigene Zeichnungen in den Spielfarben. Skat und Canasta nutzen das französische Blatt. Canastas haben einen gelben Ring, gesperrt liegt der Haufen schräg. Am Handy liegt die Hand in zwei Reihen.
- Skat: Die Ansage zeigt sechs Spiele als helle Felder mit ihrem Wert, was unter dem Gebot liegt, ist blass.
- Mahjong Riichi: Jede Person hat eine eigene Abwurfreihe, der Ziegel mit Riichi liegt quer. Sichuan: Die abgewählte Farbe steht bei jeder Person, das Ergebnis ist eine Zeile pro Person. Nach der Hand liegt die eigene am Handy klein in einer Reihe.
- Schiffe versenken: Felder ab 29 px, Zielfeld groß, eigenes Feld klein daneben. Kombiraten: Farben tragen die Formen der Weltkarte, volle Punkte und Ringe als Hinweis, Zeilen ab 35 px. Fünf Würfel: Zeilen auf niedrigen Handys 40 px, darüber 44 px.
- Vier gewinnt: Stein fällt 180 bis 320 ms je nach Höhe. Würfel rollen 320 ms aus.
- Roulette: Das Tuch hat 6 Spalten statt 3 oder 12, damit die Felder am Handy breit genug sind (45 px, auf niedrigen Handys 29 px hoch). Am Handy zeigt der Screen beim Setzen das Tuch, danach das Rad. Rad und Kugel starten dort, wo sie zuletzt lagen, und laufen 6,6 s aus. Die Kugel läuft gegen das Rad, fällt ins Fach, springt zweimal auf und fährt mit dem Rad aus.
- Steinregen: sechs Steine, jeder mit eigener Farbe und Form, flach mit Facetten, ohne Verlauf und Leuchten. Der Bonus ist der Ziegel 中. Steine fallen 420 ms, gewonnene schrumpfen 560 ms.
- Wortnetz: 5 × 5 Wortkarten, am Handy 13 px Schrift. Team Rot ist rund, Team Blau eckig, neutral hell, die Bombe schwarz mit Zeichen. Aufgedeckte Karten sind im Plan blass. Tippen merkt vor, „Aufdecken“ bestätigt. Wer ein Wort vorgemerkt hat, steht als kleiner Kopf darauf. Nach der Partie sind alle Karten in ihrer Farbe zu sehen.
- Impostor: Wort und Hinweise sind helle Zettel. Statt der Reihe oben stehen alle Personen als Zeilen mit ihren Hinweisen, am Handy zwei Zettel nebeneinander.
- Werwölfe: Das Dorf steht oben in zwei Reihen zu vier, wer antippbar ist, hat einen Ring. Die eigene Rolle ist eine helle Karte in der Mitte.
- Lückenfüller: Die Frage ist die einzige dunkle Karte (`--ink`) mit heller Kontur, die Antworten sind hell. Die gewählte Antwort steht sofort in der Lücke. Zu acht darf die Seite bei zwei Lücken auf niedrigen Handys scrollen.
- Mühle, Halma, Ludo und Xiangqi: Punkte und Felder dürfen kleiner als 44 px sein. Kritzeln: Stifte und Werkzeuge in zwei Reihen, am kleinen Handy ab 37 px. Die eigene Farbe ist ein Kreis mit Palette in dieser Farbe, der Radierer ein heller Kreis mit Strich.
- Laternenlauf: Felder ab 43 px. Jedes Feld zeigt seine Zahl als Punkte, ein Bote trägt sie auf sich. Mögliche Ziele sind Ringe, damit die Punkte lesbar bleiben.
- Nebelpfad: Karte 8 × 8, Felder ab 42 px. Helden sind die Avatare, Gegner dunkle Steine mit eigener Zeichnung. Nebel ist eine ruhige Fläche, die Leitung sieht ihn schraffiert. Die Leitung hat bis zu vier Aktionen. Der Heldenbau darf scrollen. Wartende Helden sind Zeilen zum Antippen, ein neuer Held steht darunter. Die Szene der Leitung ist ein Sheet und darf scrollen, der Text zum Vorlesen steht auf einer hellen Karte. Treffer stehen 1,4 s als Zahl an der Figur.
- Wortschloss: Die Form trägt den Hinweis, keine Farbe. Ausgefüllt heißt richtig, Ring heißt woanders, blass heißt nicht dabei. Keine grünen oder gelben Felder. Tasten ab 44 px hoch, am Handy rund 30 px breit. Kacheln drehen sich in 280 ms, im Abstand von 80 ms.
- Sudoku: Felder dürfen kleiner als 44 px sein, am Handy rund 35 px. Vorgaben sind fett auf einer Fläche, doppelte Zahlen unterringelt.
- Jadedieb: Orte, Personen und Werkzeuge sind helle Karten mit eigenen Zeichnungen in den Spielfarben. Die Karten der Hand sind am Handy schmal, der Notizblock hat Zeilen ab 34 px, ist dort ein Sheet und darf scrollen. Am PC steht er neben der Karte.
- Kurzschluss: Jeder Draht ist ein Schild mit Kabel, verdeckt in der Farbe der Kartenrückseite. Gelb trägt einen Blitz, Rot ein Kreuz. Ein Zettel ist ein gelber Rand, durchgeschnittene Drähte sind blass mit losen Enden. Drähte dürfen schmaler als 44 px sein (ab 26 px), ab zwölf liegen sie in zwei Reihen. Name und Avatar stehen links neben der Reihe, damit auch große Gruppen auf ein kleines Handy passen. Kommen dort Vermerke dazu, darf die Seite ein Stück scrollen.
- Phantomjagd: eigener Stadtplan mit 61 Haltestellen, am Handy rund 30 px groß. Taxi ist eine feine gelbe Straße, Tram eine blaue Linie, Metro rot gestrichelt, die Fähre gepunktet. Die Jagd trägt die Zeichen der Weltkarte, das Phantom ist ein schwarzer Stein mit Hut. Erst die Haltestelle, dann das Fahrzeug antippen. Das Phantom hat fünf Aktionen in einer Reihe.
- Lebenslauf: Der Weg schlängelt sich über helle Felder mit Zeichen, schwarze Felder sind Haltepunkte. Die Personen tragen die Zeichen der Weltkarte. Entscheidungen sind helle Karten anstelle der Aktionen, bei der Glückszahl zehn Felder. Am Handy sind die Felder rund 26 px groß, sie sind nicht zum Antippen. Die Abrechnung ersetzt das Brett und darf zu sechst auf niedrigen Handys scrollen.
- Inselreich: helle Sechsecke, zart in der Farbe ihrer Ware, jede Ware mit eigenem Zeichen. Zahlen tragen Punkte für die Häufigkeit, 6 und 8 sind rot. Häuser, Wege und Wächter tragen Farbe und Zeichen der Weltkarte. Erst die markierte Stelle antippen, dann bestätigen, die Stellen dürfen kleiner als 44 px sein. Im eigenen Zug vier Aktionen, mit Wächtern fünf. Die eigenen Waren stehen als Reihe über den Aktionen, mit Wächtern am Handy Zahl unter Zeichen. Ein Angebot steht anstelle der Neuigkeiten, damit das Brett nicht springt.
- Stadt Land Fluss: Der Vergleich der Antworten darf scrollen.
- Bohnenhandel: Jede Bohnensorte hat Farbe und Muster. Die Hand scrollt seitlich in ihrer eigenen Reihe. Ab sechs Personen darf die Seite auf niedrigen Handys scrollen.
- Mietshaie: 32 Felder rund um das Brett, am Handy rund 36 px, mit Kürzel wie am Flughafen. Tippen zeigt den vollen Namen und die Miete. Jedes Land hat eine eigene Farbkante, der Besitz trägt die Zeichen der Weltkarte.
- Kritzelpost: Am Handy weicht die Reihe der Personen beim Zeichnen dem Papier, am PC liegen Stifte und „Fertig“ in einer Reihe darunter. Das Album ist eine Liste aus Zetteln und Bildern mit kleinem Namen und darf scrollen.
- Fortsetzung folgt: Eine fertige Geschichte ist ein helles Blatt, die Teile sind Streifen mit gestrichelter Klebekante, in der Leseschrift. Das Blatt darf scrollen.
- Songpostor: Wort und Songtitel sind helle Zettel wie bei Impostor, lange Titel werden abgeschnitten. Ab sechs Personen darf die Seite auf niedrigen Handys scrollen.
- Lügenquiz: Die Frage ist dunkel wie beim Lückenfüller, die Antworten sind hell. Bei der Auflösung bleibt nur die richtige hell und bekommt einen Ring. Ab sechs Personen darf die Liste am Handy scrollen.
- Flaggenquiz und Runeterra-Quiz: Flaggen behalten ihre echten Farben, eine weitere Ausnahme von den Farben. Sie haben eine feine Kontur und immer das Format 4:3. Bei der Auflösung bleibt nur die richtige Antwort hell und bekommt einen Ring, kleine Köpfe zeigen, wer was gewählt hat. Dabei springt nichts.
- Memeschmiede: Spruch und Bild liegen auf einer hellen Karte, der Spruch steht über dem Bild und verdeckt nichts. Meme-Vorlagen und Fotos der Personen sind eine Ausnahme von den Farben. Auch die gespeicherte Datei hat den Spruch über dem Bild, schwarz auf hell. Auf niedrigen Handys ist das Siegerbild am Ende kleiner, damit alles auf einen Screen passt.
- An einem Gerät: Das Menü darf scrollen. „Weiter an …“ steht oben statt des Titels, damit es weder Hand noch Aktionen verdeckt. Statt „Du“ steht dort der Name.
- Konto: ein Blatt im Zahnrad, jede Unterseite mit „Zurück“ an derselben Stelle. Die Statistik ist eine schlichte Tabelle ohne Diagramme. Löschen verlangt das Passwort.
- Profilkarte: Aufbau wie bei Discord, in unseren Farben. Oben ein ruhiges Banner in einem der festen Töne, darauf halb der Avatar, darunter Name, Titel, Pronomen, Über mich, drei Zahlen und die Trophäen als Ziegel. Keine Verläufe, keine Statuspunkte. In der Lobby öffnet sie ein Tipper auf die Person.
- Anstupsen: Im Spielmenü steht bei der Person statt der Chips „Wartet seit …“. Die Frage „Bist du noch da?“ ist ein Blatt mit einer einzigen Aktion und zählt herunter.
- Chat: ein runder Knopf unten rechts in der Ecke, in Lobby und Spiel, mit der Zahl neuer Nachrichten. Ein Klick klappt darüber ein kleines Fenster auf, am Handy fast so breit wie der Screen. Es verdunkelt nichts, das Spiel bleibt bedienbar. Oben sechs Zurufe (Phosphor-Zeichen mit Text), dann Verlauf, Empfänger und Eingabe. Geflüstertes steht auf einer eigenen Fläche. Am Handy gehört dem Knopf ein Streifen von 44 px, in dem kein Spiel etwas zeigt.
- Zurufe stehen 2,6 s am Avatar, der eigene über der eigenen Hand. Neue Nachrichten stehen 4 s über dem Chatknopf, immer nur die neueste. Beides fängt keine Tipper ab.
- Emotes von Twitch sind neben den Fotos der Memeschmiede die zweite Ausnahme von den Farben. Animationen aus: Sie stehen still.
- Kugelfall: Stufe und Zahl der Kugeln stehen in den leeren Ecken neben dem Dreieck, mit 13 px Schrift. Hohe Fächer rot, gute gelb, schlechte schwarz mit Kontur. Jede Kugel springt in rund 2 s, mehrere kommen versetzt.
- Sportwetten: dritter Knopf auf der Startseite. Die Seite darf scrollen. Quoten sind Felder mit 1, X, 2, gewählte gefüllt. Der Wettschein erscheint unten, sobald etwas gewählt ist. Gewonnene Scheine haben einen Ring, falsche Tipps sind durchgestrichen. Keine Grün-Rot-Ampel, keine Werbung.
- Trollmodus: Streiche dürfen gegen „Nur als Antwort auf eine Aktion“ verstoßen, höchstens 20 Sekunden. Hühner laufen vor dem Spiel und fangen keine Tipper ab. Die Auflösung ist ein Blatt für alle.
- Spieleabende: vierter Knopf auf der Startseite. Die Seite eines Abends darf scrollen, unten stehen höchstens drei Aktionen. Ein Spiel ist eine Fläche mit zwei Zeilen, das eigene hat einen Ring. Den Turnierbaum zeigt das Handy rundenweise, der PC als Ganzes mit feinen Linien.
- Verwaltung: ein Blatt im Zahnrad unter Konto, fünf Unterseiten mit „Zurück“ an derselben Stelle, der Chat steht beim Tisch. Aktionen erscheinen erst, wenn man die Person oder den Abend antippt. Sperren, Entfernen, Schließen und Löschen fragen nach. Schalter sind schlichte Zeilen, „Aus“ ist fett.
- Zuschauer-Effekte: Sobald der Host etwas erlaubt, steht im Spiel bei allen ein zweites Zeichen ohne Text links neben dem Zahnrad. Regen und Laternen laufen hinter dem Spiel, nichts verdeckt Karten oder Knöpfe oder fängt Tipper ab. Animationen aus: nur eine kurze Notiz oben rechts.
- Laternen nutzen `--red` und `--yellow`, die Tischfarben ändern nur `--table` (`data-tint` in `tokens.css`, vier ruhige Töne je Modus). Text bleibt darauf über 4,5:1.
- Trophäen: eine Seite im Konto, oben Vorschau und Auswahl, darunter die Liste. Rahmen wählt man am eigenen Avatar in einem Raster, den Titel in einer Liste. Jede Trophäe ist ein heller Ziegel mit rotem Zeichen, noch nicht verdiente sind nur ein Umriss. Neue stehen 6 s oben in der Mitte und fangen keine Tipper ab. Animationen aus: kein Hereingleiten.
- Rahmen: in den Spielfarben, flach, innen im Avatar und nur ab 40 px. Der Ring außen gehört weiter allein dem Zug. Titel stehen nur in der Lobby und im Spielmenü.
- Tischfilz: ein ruhiger Ton je Modus und ein feines Linienmuster mit 13 % Deckkraft. Text bleibt darauf über 4,5:1.
- 3D-Tisch (freiwillig, nur Poker und Blackjack): Dort sind Holz, Schatten und Spiegelungen erlaubt, sonst nirgends. Heller Modus Eiche, dunkler Nussbaum. Karten und Chips in den Spielfarben. Namen und Zahlen bleiben flacher Text auf `--table`. Zeiten wie in 2D, Kamerafahrt beim All-in 900 ms hin, 1,5 s Halt, 900 ms zurück. Am Handy ist der Tisch länglich, sonst rund. Die Knöpfe behalten ihren Platz, damit der Tisch nie die Form wechselt. „Zurückdrehen“ steht nur da, wenn die Ansicht verdreht ist.
- „Doitsu für Noah“ hat ein eigenes, absichtlich peinliches Aussehen für die ganze Seite. Ausdrücklicher Wunsch, gilt nur in dieser Sprache und darf gegen „Verboten“ und „Nur als Antwort auf eine Aktion“ verstoßen:
  - Hell Rosa mit Pflaume, dunkel Violett mit Rosa. Rasterpunkte und Strahlen im Hintergrund, im Spiel schwächer. Spielfarben auf Karten und Steinen bleiben, Bretter sind rosa. Text bleibt über 4,5:1.
  - Überschriften und Knöpfe in Comic Sans oder der nächsten Comicschrift des Geräts, Lesetext bleibt Instrument Sans. Knöpfe sind Aufkleber mit dicker Linie und hartem Absatz.
  - Katzenohren auf der Marke und auf jedem Platz. Die Miko (eigene Zeichnung) steht auf der Startseite und in der leeren Lobby, Antippen wechselt Spruch und Gesicht.
  - Blütenblätter fallen dauernd hinter allem, jeder Tipper sprüht 620 ms Herzen und Sterne, zum Spielbeginn läuft 1,1 s ein Schriftband durchs Bild. Am PC Zauberstab als Mauszeiger und Manga-Geräusche am Rand.
  - Animationen aus: Die Blüten stehen still, Funken und Schriftband fallen weg. Keine fremden Figuren, Logos oder Bilder.
- Smajicianisch (Bosnisch) hat ein eigenes, absichtlich peinliches Aussehen. Ausdrücklicher Wunsch, gilt nur in dieser Sprache und darf wie „Doitsu für Noah“ gegen „Verboten“ und „Nur als Antwort auf eine Aktion“ verstoßen:
  - Blau und Gelb der bosnischen Flagge, hell wie dunkel. Oben eine Wimpelkante und das Schild „Dins Frittenbude“, am Handy nur auf der Startseite. Am PC wehen links und rechts zwei Flaggen, im Spiel nicht.
  - Pommes und kleine Flaggen fallen hinter allem, im Spiel schwächer. Die Pommestüte mit Sonnenbrille (eigene Zeichnung) steht auf der Startseite und in der leeren Lobby, Antippen wechselt den Spruch. Comicschrift wie bei „Doitsu für Noah“, Lesetext und Text auf Knöpfen über 4,5:1.
- Boarisch sieht aus wie sonst, nur der Mauszeiger ist ein Maßkrug. Beim Klicken kippt er, läuft in rund einer Sekunde aus und ist wieder voll. Er fängt keine Tipper ab, Knöpfe reagieren sofort.
- Musik gibt es nur in diesen beiden Sprachen, leiser als die Töne, mit eigenem Schalter im Zahnrad. Animationen aus: Fahnen, Pommes und Krug stehen still, die Musik spielt weiter.
- Lange Spielnamen im Kopf werden abgeschnitten, sie brechen nie um.
- Turniertisch: „Zum Abend“ steht nach dem Spiel oben statt des Titels, „Nochmal“ gibt es dort nicht.
- Am Handy stehen „Verlassen“ und „Einladen“ in der Lobby ohne Zeichen, weil sonst der Platz fehlt.
- Einsatzchips stehen in einer Reihe, der gewählte hat einen Ring. Ein Chip hat einen farbigen Rand mit sechs hellen Kerben und den Wert in der Mitte: 10 rot, 20 grau, 50 blau, 100 grün, 200 schwarz, 500 gelb. Gesetztes zeigt zusätzlich einen kleinen Stapel, die genaue Zahl steht immer daneben.
- Marke: „中华“ als zwei Mahjong-Ziegel, 中 in `--red`, 华 in `--ink`.
- Bedienelemente auf Glas nutzen `--table` als Fläche, auf dem Tisch `--surface`.
