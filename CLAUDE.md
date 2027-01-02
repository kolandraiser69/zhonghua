# 中华 (zhonghua)

Private Spiele-Lobby für Freunde: Blackjack, Poker, Schach, Go, Shogi, Hongkong-Mahjong, Baccarat, Pferderennen, Letzte Karte, Backgammon, Songbattle, Weltkarte, Vier gewinnt, Tic-Tac-Toe, Dame, Schiffe versenken, Kombiraten, Fünf Würfel, Roulette, Steinregen, Drei Ringe, Hühnerlauf, Wortnetz, Impostor, Songpostor, Werwölfe, Lückenfüller, Mühle, Xiangqi, Halma, Ludo, Paare finden, Glücksrad, Stadt Land Fluss, Wer bin ich, Kritzeln, Kritzelpost, Fortsetzung folgt, Bohnenhandel, Mietshaie, Lügenquiz, Flaggenquiz, Runeterra-Quiz, Memeschmiede, Laternenlauf, Nebelpfad, Wortschloss, Sudoku, Jadedieb, Kurzschluss, Phantomjagd, Lebenslauf, Inselreich, Watten, Skat, Canasta, Drachenstich, Pablo Spezial, Kartenfieber, Kugelfall. Dazu Sportwetten mit Spielmünzen.

@DESIGN.md

## Stand
- Phase 1 (Gerüst, Lobby, Reconnect, Besitzer-Login, sechs Sprachen): live auf https://zhonghua.onrender.com
- Phasen 2 bis 7 (Blackjack, Poker, Schach, Go, Shogi, Mahjong) und Baccarat, Pferderennen, Letzte Karte, Backgammon, Songbattle, Weltkarte: live.
- Phase 8 (App-Installation, schnellerer Start, Design-Durchgang): live. Noch offen: Test auf echten Handys, vor allem iPhone.
- Zahnrad, neue Kartenbewegungen, Kartengeräusch, Fehler in Poker und Letzte Karte behoben: live.
- Heller Modus, neue Avatare, Animationen, Sprechblasen, Töne, Spielregeln und Sonderregeln für Letzte Karte: live.
- Runde 1 der Spielewünsche (Vier gewinnt, Tic-Tac-Toe, Dame, Schiffe versenken, Kombiraten, Fünf Würfel, Auswahl in Gruppen): live.
- Runde 2 (Roulette, Steinregen, Drei Ringe, Hühnerlauf): live.
- Runde 3 (Wortnetz, Impostor, Werwölfe): live.
- Runde 4 (Lückenfüller): live. Offen: Karten in weiteren Sprachen.
- Runde 5 (Schach mit Tempo-Auswahl und Chess960, Mühle, Xiangqi, Halma, Ludo, Paare finden, Glücksrad, Stadt Land Fluss, Wer bin ich, Kritzeln, Bohnenhandel, Mietshaie): live.
- Runde 6 (Lügenquiz, Memeschmiede): live. Offen: Quizfragen in weiteren Sprachen.
- Laternenlauf (eigenes Zweierspiel, Wunsch „Shogun“ in klein): live.
- Spielen an einem Gerät (37 Spiele, auch ohne Internet) und Pixelschachtel als Ladeanimation: live.
- Nebelpfad (eigenes Rollenspiel, Wunsch „Dungeons & Dragons“), Schritt 1 mit Helden, Proben, Karte und Kämpfen: live. Drei Abenteuer für die Leitung: live. Spielstand auf dem Gerät der Leitung: live. Offen: Abenteuer in weiteren Sprachen.
- Großer Ausbau in Phasen (Wunsch vom 31.12.2026): 0 Absturz und Lobby-Limit: live. 1 Konten: live (Neon, Frankfurt). 2 Cheat-Schutz: live. 3 Chat, Flüstern, Zurufe und Emotes: live, Emotes mit echten Twitch-Schlüsseln ungetestet. 4 Spieleabende und Turniere: live. 5 Adminpanel und Zuschauer-Effekte: live. 6 neue Spiele (Wortschloss, Sudoku, Jadedieb): live. 7 Trophäen: live. 8 3D-Tisch für Poker und Blackjack: live, auf echten Handys ungetestet. Nach jeder Phase stoppen, Commit erst nach OK.
- Watten, Skat, Canasta, Mahjong nach Riichi und Sichuan, Spiele vorschlagen per Handheben, Chat als Fenster unten in der Ecke, Verwaltung am Konto, breite Spielauswahl am PC: live.
- Sportwetten, Kugelfall, Watten zu dritt, 46 Trophäen, Titel „Developer“ und Trollmodus: live. Offen: `ODDS_API_KEY` auf Render, die echte Quotenquelle ist ungetestet.
- Wünsche vom 1.1.2027 in drei Runden. Runde 1 (Freunde markieren, Profilbild für Admins, Drachenstich): live. Runde 2 (Kurzschluss, Phantomjagd): live. Runde 3 (Lebenslauf, Inselreich mit vier Varianten, immer nur eine auf einmal): live, auf echten Handys ungetestet. Alle mit eigenen Namen, Brettern und Karten.
- Wünsche vom 1.1.2027, zweite Liste, in sechs Runden, nach jeder stoppen. Runde 1 (breite PC-Ansicht, neue Bretter am PC für Mietshaie und Weltkarte, Chip-Zeichen): live, auf echten Handys ungetestet. Runde 2 (Bayerisch, eigenes Aussehen für „Doitsu für Noah“, Mahjong zu zweit): live, auf echten Handys ungetestet. Runde 3 (Kritzelpost, Fortsetzung folgt, Songpostor): gebaut, auf echten Handys ungetestet. Runde 4 (Flaggenquiz, Runeterra-Quiz): gebaut, auf echten Handys ungetestet, Fragen von keinem Kenner geprüft. Runde 5 (Pablo Spezial, Kartenfieber): gebaut, auf echten Handys ungetestet. Offen: 6 Ein Zivilisationsspiel nach dem Prinzip von Tapestry.
- Markennamen bekommen eigene Namen und eigene Inhalte (Ludo, Kritzeln, Bohnenhandel, Mietshaie, Lügenquiz, Memeschmiede).
- Push auf `main` startet Render neu und beendet laufende Lobbys, darum nur nach OK.

## Befehle
- `pnpm install`
- `pnpm build`, dann `pnpm start`: alles auf http://localhost:3000
- Entwicklung in zwei Terminals: `pnpm dev:server` und `pnpm dev:client` (http://localhost:5173)
- `pnpm test`, `pnpm typecheck`
- Lokale Umgebung: `.env.example` nach `.env` kopieren

## Aufbau
- `shared`: Protokoll zwischen Client und Server, dazu die Sichten (`views.ts`) und Spielmodule (`games/`). Der Client importiert nur `shared`, nie `shared/games`. Einzige Ausnahme ist `deviceRules.ts`
- `server`: Lobbys im Arbeitsspeicher (`lobby/`), Socket.IO und Eingabeprüfung (`net/`), Besitzer-Login (`owner.ts`)
- `client`: React. `lobby.ts` hält Verbindung und Zustand, `i18n/` die Texte, `ui/` die Bausteine, `games/` die Spieloberflächen. `games/load.ts` lädt jedes Spiel erst, wenn die Lobby es wählt

## Konten
- `server/src/account/`: `accounts.ts` (Better Auth und Statistik), `database.ts` (Tabellen und Migrationen mit Kysely), `route.ts` (alles unter `/api/account`). Better Auth selbst ist von außen nicht erreichbar, neue Wege nur in `route.ts`.
- `DATABASE_URL` und `AUTH_SECRET` (mind. 32 Zeichen). Fehlt eines, gibt es nur Gäste. Lokal und im Test läuft PGlite (`pglite:Ordner`), live Postgres bei Neon. Antwortet die Datenbank nicht, spielen alle als Gast weiter.
- Migrationen laufen beim Start. Eine Migration, die live war, nie ändern, sondern eine neue anhängen. `database.test.ts` prüft, ob Better Auth alle Spalten findet.
- Keine E-Mail: Better Auth verlangt eine, darum steht dort eine erfundene unter `konto.invalid`. Ein neues Passwort gibt es über einen Einmal-Link vom Admin (`/#reset=…`, 24 Stunden). Adresse und Browser speichern wir nicht.
- Rollen: Spieler und Admin am Konto, Host gilt pro Lobby. Admin wird, wer angemeldet ist und das Passwort des Besitzers eingibt. Gibt es eine Datenbank, geht beides nur mit Konto: Ohne Anmeldung antwortet `/api/owner` mit 403 `account`, und das Cookie des Besitzers allein öffnet nichts. Ohne Datenbank gilt weiter das Cookie.
- Admins erkennt man an `admin` in `MemberView`. `ui/PersonName.tsx` zeigt die zwei roten Ziegel und den Namen in laufenden Farben, überall wo Namen stehen. Admins dürfen alle Titel, Rahmen und Tischfilze tragen (`all` in `TrophyState`), verdient sind sie damit nicht.
- Freunde: Admins markieren Konten unter Verwaltung, Nutzer (`user.friend`, Migration `008_friends`). Das gibt den Titel `friend` (`FRIEND_TITLE`, nicht verdienbar) und den goldenen Namen mit 友 (`friend` in `MemberView`). Nimmt man die Markierung weg, ist auch der Titel weg. Admins werden nicht markiert.
- Profilbild: nur Admins, nur für das eigene Konto (`user.picture`, `server/src/account/pictures.ts`). Der Server holt das Bild selbst und gibt es unter `/api/picture/<Kennung>` weiter, damit die Geräte der Freunde die fremde Seite nie berühren. Nur `https`, keine privaten Netze, geprüft bei der Verbindung (`safeLookup`), höchstens 3 MB, kein SVG. Im Arbeitsspeicher 24 Stunden. Die Kennung hängt am Avatar-Code (`code~id`, `withPicture`), lädt das Bild nicht, zeigt `ui/Avatar.tsx` den Avatar. Gemeldete und gespeicherte Avatare enthalten sie nie.
- Statistik: `outcomeOf` in `shared/src/games/outcome.ts` deutet das Ergebnis jedes Spiels, neue Spiele dort eintragen. `Scorer` in `lobby/matches.ts` zählt mit. Wer mitten in der Partie geht, verliert. Um Chips zählt der ganze Tisch als eine Partie (`CHIP_GAMES`). Songbattle, Glücksrad und Nebelpfad haben keinen Sieger.
- Im Client: `account.ts`, Blatt `screens/Account.tsx` über das Zahnrad. `zh:account` merkt nur, ob sich Nachfragen lohnt.

## An einem Gerät
- Startseite, „An einem Gerät“: `screens/Device.tsx`, Zustand in `device.ts`, Leitung in `shared/src/games/device.ts` (`DeviceTable`). Die Regeln laufen dann im Browser, `deviceRules.ts` lädt sie als eigene Datei.
- `localMode` in `lobby.ts` leitet Start, Züge und Ende an `device.ts` um. Die Spieloberflächen merken davon nichts.
- `shared/src/device.ts`: `DEVICE_GAMES` sagt, welche Spiele mit wie vielen Personen gehen, `nextUp`, wer das Gerät als Nächstes braucht und ob diese Sicht geheim ist. Neue Spiele dort eintragen.
- Geheim: Erst sieht man das Ergebnis des eigenen Zugs, „Weiter an …“ führt zum Zwischenbild. Beginnt nach einer offenen Phase etwas Geheimes, kommt das Zwischenbild sofort. Offen: Das Gerät wechselt nach 900 ms von selbst, liegende Bretter (`FLAT_BOARDS`) sofort.
- `base` in `useTable` sagt, wessen Seite unten liegt. `null` heißt, das Brett bleibt liegen. „Brett drehen“ steht im Menü.
- Nicht dabei: Wortschloss (die Wortlisten bleiben auf dem Server), Mahjong in allen drei Varianten, Bohnenhandel, Wer bin ich, Kritzeln, Kritzelpost, Fortsetzung folgt, Stadt Land Fluss, Lügenquiz, Flaggenquiz, Runeterra-Quiz (alle handeln gleichzeitig), Songbattle, Songpostor, Memeschmiede (brauchen Netz), Werwölfe (Weitergeben verrät die Hexe). Letzte Karte ohne Zwischenwerfen, Lückenfüller ohne eigene Karten.
- Jedes Spiel beginnt mit 1.000 Chips. Personen und laufende Partie liegen in `localStorage` (`zh:device`). Nach einer neuen Fassung der Regeln verfällt die Partie.

## Start und Installation
- `client/sw.js` legt beim ersten Besuch alle App-Dateien auf dem Gerät ab, `vite.config.ts` setzt Liste und Version ein. Seiten kommen zuerst vom Server. Antwortet er 2,5 Sekunden nicht oder ohne `X-Zhonghua` (Warteseite von Render), startet die App vom Gerät.
- Gibt es eine neuere Fassung, lädt die Seite nach dem Verbinden neu, aber nie in einer Lobby.
- „Lobby eröffnen“ und „Beitreten“ warten bis zu 90 Sekunden auf die Verbindung und senden erst dann.
- Zum Start gehört nur das Nötigste. Sprache, Spielregeln, Avatar-Zeichner und Spiele sind eigene Dateien. `ui/` nutzt CSS statt Motion.
- Das Logo steht schon in `index.html`, gleiche Lage wie im Startscreen.
- Der eingebaute Browser der Claude-App kann keine Service Worker, dafür Chromium nehmen.

## Darstellung und Rückmeldung
- Hell und Dunkel: `theme.ts`. Ein kleines Skript aus `vite.config.ts` (`assets/theme-*.js`) setzt den Modus vor dem ersten Bild. Es ist eine eigene Datei, weil die CSP keine Skripte im HTML erlaubt.
- `games/feedback.ts` vergleicht alte und neue Sicht und leitet daraus Töne, Sprechblasen und gezogene Karten ab. Nur Letzte Karte schickt dafür eigene Ereignisse (`events`, `step`).
- `games/Fly.tsx` bewegt Karten, Ziegel und Figuren. Es fragt `calm()` aus `theme.ts`, nie direkt `prefers-reduced-motion`. CSS nutzt `:root[data-calm]`.
- `Fly` mit `back` dreht die Karte unterwegs um, mit `thrown` fällt sie von oben. `useCloseUp` schließt Lücken in der Hand (`data-slot`), `Tick` bewegt geänderte Zahlen.
- `screens/Settings.tsx` ist das Zahnrad auf jedem Screen: Darstellung, Sprache, Name, Avatar, Animationen, Töne. `profile.ts` speichert Name und Avatar und meldet sie mit `lobby:profile` an die Lobby.
- Aktionen in der Lobby laufen über `askSeated` in `lobby.ts`: Sie warten nach einem Abbruch bis zu 8 Sekunden, bis der Platz wieder da ist.
- Ob Poker eine nächste Hand geben kann, sagt `handNeeds` in `shared/src/seats.ts`, für Server und Knopf gleich.
- Alle Stylesheets der Spiele gelten zusammen. Animationen darum nie an kurze Klassennamen allein hängen (`.ringWheel .drawn` statt `.drawn`). Sie laufen nur nach einer Änderung, nie beim Laden der Seite.
- `ui/Loading.tsx`: Pixelschachtel in Rot und Gold, Insider der Gruppe. Eigener Entwurf ohne Marke, so soll es bleiben. Erscheint erst nach 250 ms.
- `sound.ts` erzeugt alle Töne mit WebAudio, ohne Dateien.
- Avatar: 16 Zeichen, eines pro Merkmal (`ui/avatarDrawing.ts`). Merkmale und Auswahllisten nur hinten ergänzen, sonst ändern sich bestehende Avatare. Ältere, kürzere Codes ergeben ein festes Zufallsbild.
- Spielregeln: `i18n/rules/`, sieben Sprachen und die Scherzsprache mit gleich vielen Abschnitten. Ändert sich eine Regel, dort mitziehen.

- PC-Ansicht: `games/wide.css`, gilt ab 1100 px Breite und 600 px Höhe und lädt als letztes Stylesheet. Bretter haben links die Personen und rechts Hinweis und Aktionen, Kartentische bleiben von oben nach unten und werden nur größer. Unter 780 px Höhe (niedrige Laptops) gilt ein eigener Abschnitt am Ende. Ein neues Spiel dort in die passende Liste eintragen. Am Handy ändert die Datei nichts.
- Mietshaie und Weltkarte haben am PC einen eigenen Aufbau (`StreetsTable.tsx`, `WorldTable.tsx`), umgeschaltet mit `useWide()` aus `ui/wide.ts`, dieselbe Grenze wie in `wide.css`. Hinweis und Aktionen sind für beide Ansichten dieselben.
- `worldCoast.ts` zieht die Karte fürs Handy in die Breite und macht die Küsten unruhig. Der Versatz folgt nur aus der Kante, darum passen Nachbarn genau aneinander. Wer `worldShapes.ts` ändert, ändert beide Karten.
- Chips zeichnet `Chip.tsx` (`ChipFace` von oben, `ChipStack` von der Seite). Werte und Farben stehen in `chipValues.ts`, auch für den 3D-Tisch.

- Jeder Knopf ist ein `Press` mit `kind` (`ui/Press.tsx`, Bewegung in `ui/press.css`), nie ein nacktes `<button>`. `Button`, `Quiet`, `Round`, `Choice` und `Toggle` bauen darauf auf, Auswahlreihen auf `Option`. `data-down` zeigt den Druck schon beim Berühren und mindestens 90 ms, der Klick wartet nie darauf.
- `Press` legt für den Ton ein `::before` über den Knopf. Eigene Marken auf Knöpfen darum mit `::after`, Verschiebungen mit `translate` statt `transform`.

## Entscheidungen
- Der Server entscheidet alles. Jede Person bekommt nur ihre eigene Sicht, verdeckte Daten und Tokens verlassen den Server nie.
- Spielmodule sind reine Funktionen (Startzustand, erlaubte Züge, Zug anwenden, Sicht pro Person). Zufall und Uhrzeit werden übergeben.
- 8 Spieler und 4 Zuschauer pro Lobby. Start mit 1.000 Chips, gemeinsam für Blackjack und Poker.
- Konten sind freiwillig, Gäste können alles spielen. Chips gelten pro Lobby und beginnen bei 1.000, das Konto speichert nur die Statistik. Chips vergeben nur der Besitzer (`OWNER_PASSWORD`, mind. 12 Zeichen) und Admins, der Host nicht.
- Fällt der Host weg, rückt nach 20 Sekunden jemand nach. Der alte Host bekommt die Rolle nicht automatisch zurück.
- Abbruch im Spiel: warten, der Host kann den Platz freigeben. Poker mit Timer schiebt oder passt automatisch. Wer verbunden ist, aber nichts tut, lässt sich anstupsen (siehe „Cheat-Schutz“).
- Pro Anschluss höchstens 10 offene Lobbys (`from` in `Lobby`). Die Adresse kommt in Produktion aus `CF-Connecting-IP` (`net/address.ts`), bei IPv6 zählt das /64.
- Jede neue Nachricht in `ClientEvents` braucht einen Eintrag in `INPUTS` (`sockets.ts`) und läuft in `guard`. So beendet weder eine falsche Nachricht noch ein Fehler in einem Spiel den Server.
- Leere Lobbys verfallen nach 30 Minuten. Ein Neustart des Servers löscht alle Lobbys.
- Sprachen: Deutsch, Schweizerdeutsch, Bayerisch, Chinesisch (vereinfacht), Japanisch, Italienisch, Bosnisch. Jeder neue Text braucht alle sieben, TypeScript erzwingt das.
- Bayerisch (`bar`, `i18n/bar.ts`): Oberbayerisch, lesbar geschrieben, von keinem Muttersprachler geprüft. Wörter und Karten nimmt es aus dem Deutschen (`wordsOf`). Im HTML steht `de-x-bar`, weil Browser für „bar“ keine Silbentrennung kennen.
- Dazu die Scherzsprache „Doitsu für Noah“ (`de-x-weeb`, `i18n/weeb.ts`): Was dort fehlt, erscheint auf Deutsch, nur die Spielregeln müssen vollständig sein. Wörter und Karten nimmt sie aus dem Deutschen (`wordsOf`).
- Ihr eigenes Aussehen liegt in `client/src/weeb/` und hängt ganz an `data-look='weeb'` am html-Element. `applyLook` in `theme.ts` setzt es, beim Laden schon das Skript aus `vite.config.ts`. `weeb.css` überschreibt die Tokens und gehört zum Start, Miko und Hintergrund (`WeebMascot.tsx`, `WeebLayer.tsx`) laden nur mit dieser Sprache. Tischfilz und Tischfarbe gehen vor. Nichts davon fängt Tipper ab, `calm()` schaltet jede Bewegung ab.
- Mahjong ab 3 Faan mit den gemeinsamen Chips. Einfach zahlt man 10, 20, 30, 40, 60, 80, 120, 160 bei 3 bis 10 Faan. Abwerfer doppelt, beim Selbstziehen alle doppelt.

## Cheat-Schutz
- Jeder Zug gilt genau einmal: Der Schlüssel ist `module.key` plus `#` und die Zahl der eigenen angenommenen Züge (`keyFor` in `lobbies.ts`). Jede Person hat also ihren eigenen. Ausgenommen sind `relay`-Züge (Striche) und `repeatable` (Entwürfe bei Stadt Land Fluss). Der neue Stand geht vor der Antwort raus.
- Chips gehören zur Person: Wer geht, steht in `gone` und bekommt beim Wiederkommen Kennung und Chips zurück. Auszahlungen treffen auch Gegangene.
- Ein Platz pro Konto und Browser. Den Browser erkennt das Cookie `zh_device` (`net/device.ts`, HttpOnly, nur im Arbeitsspeicher). Ein privates Fenster oder zweites Gerät als Gast umgeht das. Derselbe Anschluss ist nur ein Vermerk im Protokoll, weil Freunde im selben WLAN sitzen.
- Der Host beendet Poker nur zwischen den Händen (`locked`). Blackjack und Setzspiele rechnen beim Beenden ab (`close`).
- Anstupsen: `waitingFor` in `shared/src/waiting.ts` sagt aus der Sicht Unbeteiligter, auf wen das Spiel wartet, `null` heißt geheim. Nach 2 Minuten darf jede mitspielende Person nachfragen, dann bleiben 30 Sekunden. „Ich bin da“ hilft zweimal, danach nur ein Zug. Neue Spiele dort eintragen.
- Grenzen pro Anschluss in `sockets.ts` und `app.ts`: 40 Verbindungen, 40 Nachrichten pro Sekunde, 30 falsche Codes, dann einer alle 20 Sekunden. Passwort des Besitzers: 10 Fehler pro Minute und Anschluss, 120 für alle. Seine Anmeldung gilt 7 Tage.
- Protokoll: `audit.ts`, Tabelle `audit`, alle 30 Sekunden gebündelt, 90 Tage. Mit Namen, nie mit Karten, Adressen oder Passwörtern. Ohne Datenbank gibt es keines. Neue Arten in `AUDIT_KINDS` (`shared/src/admin.ts`) eintragen, TypeScript verlangt dann den Text `log.…`.
- `cheating.test.ts` in `shared/src/games/` spielt jedes Spiel mit wahllosen Zügen, tauscht alles Geheime aus (`HIDE`) und verlangt gleiche Sichten. Neue Spiele dort eintragen, der Test verlangt es. `server/src/cheating.test.ts` schickt gefälschte Nachrichten.

## Chat
- Regeln in `shared/src/chat.ts`, Zustand in `Lobby.chat` (`lobbies.ts`), Nachrichten `chat:*` in `sockets.ts`, im Client `chat.ts`, `screens/ChatButton.tsx` und `screens/Chat.tsx`. Chat läuft neben `lobby:state`, damit er das Spiel nicht neu zeichnet. Nicht an einem Gerät.
- Nur im Arbeitsspeicher, die letzten 100 Nachrichten, weg mit der Lobby. Texte kommen nie ins Protokoll und nie in die Datenbank.
- Was jemand lesen darf, entscheidet `hears`: Geflüstertes geht nur an die beiden. Stummschalten gilt pro Person auf dem Server, die andere Person erfährt es nicht.
- Der Knopf sitzt auf jedem Screen mit Lobby unten rechts (`.chatCorner`), das Fenster (`ChatWindow`) ist kein Dialog: Das Spiel bleibt daneben bedienbar. Am Handy bekommt der Knopf einen Streifen von 44 px. Spiele messen ihre Höhe darum mit `var(--view)`, nie mit `dvh`.
- Flüstern unter Mitspielenden ist während einer Runde aus (`inRound`, `mayWhisper`). Der Host kann es erlauben, alle sehen es. Mit Zuschauern geht es immer.
- Schweigen (`hushed`): Wer bei Kritzeln das Wort kennt, bei Wortnetz Hinweise gibt oder bei Werwölfe tot ist, kann weder schreiben noch zurufen. Neue Spiele mit geheimem Wissen dort eintragen.
- Grenzen: 6 Nachrichten, dann eine alle 2 Sekunden, 200 Zeichen. Ein Zuruf alle 4 Sekunden.
- Emotes: `server/src/emotes.ts`, nur die globalen von Twitch, mit `TWITCH_CLIENT_ID` und `TWITCH_CLIENT_SECRET`. Ohne beide gibt es keine. Liste höchstens 24 Stunden im Arbeitsspeicher (Vorgabe von Twitch), Bilder laden die Geräte direkt von `static-cdn.jtvnw.net`, nie speichern oder verändern. Der Entwicklervertrag nimmt globale Emotes ausdrücklich von der Lizenz aus, darum entscheidet der Besitzer über die Schlüssel. 7TV und BTTV gibt es nicht.

## Spieleabende und Turniere
- `shared/src/events.ts` (Arten, Grenzen, Sichten), `server/src/events/`: `tournament.ts` (Paarungen und Tabellen, reine Funktionen), `events.ts` (Ablauf), `store.ts` (Datenbank). Nachrichten `event:*` in `net/eventSockets.ts`. Im Client `evenings` in `lobby.ts`, `screens/Evenings.tsx` (Liste, Planung) und `screens/Evening.tsx` (Seite, Stand im Spielmenü).
- Planen nur mit Konto und Datenbank, mitmachen auch als Gast. Gäste erkennt das Token in `zh:events`, der Server kennt nur dessen Fingerabdruck. Der Code hat 6 Zeichen, Lobbycodes haben 5.
- Drei Arten: offener Abend (ein Tisch, Tabelle nach Siegen, bis 12), K.-o. (2 bis 32), Schweizer System (3 bis 32). Turniere nur mit `TOURNAMENT_GAMES`, ohne Tic-Tac-Toe, weil es fast immer remis endet. Der Termin ist nur eine Angabe, die Leitung beginnt selbst.
- Turniertische öffnet der Server bei Bedarf (`Lobby.event.match`). Sie haben keinen Host, beginnen von selbst, wenn beide sitzen, und kennen keine Revanche. Wer nur den Lobbycode hat, sieht zu. Geflüstert wird während der Partie mit niemandem.
- K.-o.: Ein Remis wird mit getauschten Seiten wiederholt, nach dem dritten entscheidet das Los. Die Verlierer im Halbfinale teilen Platz 3. Nachzügler übernehmen ein Freilos, solange die Person daraus nicht weitergespielt hat.
- Schweizer System: nie zweimal dieselbe Paarung, höchstens ein Freilos pro Person (1 Punkt), dann Buchholz, dann Sonneborn-Berger, sonst geteilter Platz. Die nächste Runde startet die Leitung. Nachzügler steigen in der nächsten Runde ein.
- Wer 3 Minuten keine Verbindung hat, verliert (`FORFEIT_MS`), außer beide sind weg. Die Leitung kann Ergebnisse eintragen und ändern, solange danach niemand weitergespielt hat.
- Ein Neustart beendet laufende Tische, der Abend bleibt: „An den Tisch“ öffnet einen neuen. Jede Änderung geht sofort in die Tabelle `event`. Nach 365 Tagen wird gelöscht, nie beendete Abende 30 Tage nach dem Termin. Mit dem Konto verschwinden eigene offene Abende und in beendeten der Name.

## Adminpanel
- `shared/src/admin.ts` (Arten und Antworten), `server/src/admin/`: `route.ts` (alles unter `/api/admin/<Aktion>`, nur POST), `bans.ts`, `switches.ts`. Was das Panel an Tischen tun kann, steht in `TableHands` (`net/sockets.ts`). Im Client `admin.ts` und `screens/Admin.tsx` (eigene Datei), erreichbar über Zahnrad und Konto.
- Zutritt haben nur der Besitzer (Cookie) und Admins. Der Server prüft das bei jeder Anfrage neu. Jede Aktion steht im Protokoll.
- Admins sperren keine Admins und erzeugen für sie keine Passwort-Links, das kann nur der Besitzer. Sich selbst sperrt niemand, und gegen das Cookie des Besitzers wirkt keine Sperre.
- Gesperrte Konten stehen in der Datenbank (`user.blockedAt`). Dazu sperrt der Server ihren Browser, sonst ginge es dort als Gast weiter. Sperren für Browser (auch Gäste) liegen nur im Arbeitsspeicher und gelten bis zum Neustart. Ein privates Fenster umgeht sie.
- Das Panel zeigt nie Karten, Spielstände oder Geflüstertes. Tische listen nur, wer wo sitzt.
- Schalter (Tabelle `switchedOff`): einzelne Spiele, Chat, neue Spieleabende, Effekte, neue Konten. Gespeichert ist nur, was aus ist. Ohne Datenbank gelten sie bis zum Neustart. Die Clients sehen sie in `view.off`.

## Zuschauer-Effekte
- `shared/src/effects.ts` (Arten und Grenzen), Regeln in `lobbies.ts` (`effect`, `vote`), Nachrichten `effect:*`, im Client `screens/Effects.tsx`. Zwei Schalter beim Host, beide aus. Ist etwas an, sehen alle ein Zeichen im Kopf des Spiels. Nicht an einem Gerät.
- Harmlos: Reaktionsregen, Tischfarbe (eine Minute), Applaus, Anfeuern, Laternen. Nur Zuschauer, alle 15 Sekunden pro Person und alle 5 Sekunden pro Tisch. Am Spielzustand ändert sich nichts.
- Eingriffe: `twist` im Spielmodul, bisher Letzte Karte (Kartenregen) und Fünf Würfel (Bonuswurf). Mehr als die Hälfte der verbundenen Zuschauer muss zustimmen, höchstens zweimal pro Runde. Die Runde zählt nicht für die Statistik (`Scorer.spoil`). Ein Eingriff trifft alle gleich und verrät nichts, `cheating.test.ts` löst ihn mit aus. Neue Spiele mit `twist` in `TWIST_GAMES` und die Texte `twist.…` eintragen.
- An Turniertischen geht nichts davon, am Tisch eines offenen Abends nur das Harmlose.

## Trollmodus
- `shared/src/troll.ts` (Streiche, Arten), `server/src/lobby/troll.ts` (`steer`, `worth`), Ablauf in `lobbies.ts` (`unmask`), Nachricht `troll:act`, im Client `screens/Troll.tsx`. Nur Admins sehen `troll` in der Sicht, der Knopf steht im Spielmenü. Nicht an Tischen von Spieleabenden und nicht an einem Gerät.
- Sieben Streiche zu je 20 Sekunden (`PRANKS`), rein optisch oder akustisch, am Spielzustand ändert sich nichts. Der Knopf weicht dreimal aus und bleibt dann stehen. Mit „Animationen aus“ bewegt sich nichts.
- Gelenktes Glück nur in `LUCK_GAMES`: Der Server würfelt 24 echte Runden und nimmt die beste oder schlechteste. Admins sehen dabei nie Ergebnisse oder Karten.
- Aufdecken zeigt allen, wer es war und was lief. Nach gelenktem Glück endet das Spiel und die Chips stehen wie davor. Geht die Person oder endet das Spiel, deckt der Server von selbst auf. Nichts davon zählt für Statistik und Trophäen, und jede Aktion steht im Protokoll (`troll`).

## Sportwetten
- `shared/src/bets.ts` (Ligen, Grenzen, Rechnung), `server/src/bets/`: `feed.ts` (The Odds API), `bets.ts` (Konten, Scheine, Abrechnung), `route.ts` (`/api/bets/<Aktion>`, nur POST). Im Client `bets.ts` und `screens/Bets.tsx`, erreichbar von der Startseite. Tabellen aus `007_bets`.
- Eigenes Wettkonto am Konto: 1.000 Spielmünzen zum Start, 200 dazu beim ersten Besuch jeder Woche, getrennt von den Chips der Lobby. Kein Geldwert, kein Tausch. Ohne Konto keine Wetten.
- Ligen: Bundesliga, 2. Bundesliga, Champions League, Premier League, NFL. Nur Sieg, Unentschieden, Niederlage, als Einzel- oder Kombiwette bis 8 Tipps. Die NFL kennt kein Unentschieden, endet ein Spiel so, zählt der Tipp nicht. Es gilt das Endergebnis der Quelle, in K.-o.-Spielen kann das die Verlängerung enthalten.
- `ODDS_API_KEY` nur auf dem Server, ohne ihn gibt es keine Wetten. Die freie Stufe hat 500 Abfragen im Monat: Quoten höchstens alle 12 Stunden pro Liga und nur, wenn jemand hinsieht, Ergebnisse nur für Spiele mit offenen Scheinen. 120 Abfragen bleiben für Ergebnisse. Ohne Ergebnis nach 4 Tagen gibt es den Einsatz zurück.
- `ODDS_API_URL` ist nur für Tests mit einem nachgestellten Server. Der Schlüssel steht in der Adresse, darum kommt sie nie in eine Meldung.
- Schalter `sport` im Adminpanel schaltet alles ab.

## Trophäen
- `shared/src/trophies.ts` (Liste, Grenzen, Belohnungen), `server/src/account/trophies.ts` (`progress` rechnet rein aus den Partien, `Trophies` vergibt), Wege `trophies` und `look` unter `/api/account`, Ereignis `trophy`. Tabelle `trophy` und Spalten aus der Migration `006_trophies`. Im Client `screens/Trophies.tsx`, `screens/TrophyNote.tsx`, `ui/looks.css`.
- 46 Trophäen in Gruppen (`TROPHY_GROUPS`), 17 Rahmen, 8 Tischfilze. Jede bringt den gleichnamigen Titel, manche dazu einen Rahmen oder Tischfilz. Der Titel `developer` (`ADMIN_TITLE`) gehört nur Admins, `worn` nimmt ihn allen anderen ab. Reine Zier, nie Chips oder Vorteile. Einmal verdient bleibt verdient, mit dem Konto ist alles weg.
- Gegen Farmen: Trophäen gibt es erst, wenn man mit 2 anderen Konten gespielt hat. Gäste zählen nie als Gegner. Pro Person zählen 10 Partien am Tag und ein Drittel der nötigen Siege (`winsEach`). Eine Partie zählt nur mit `fair`: mindestens 30 Sekunden und eigene Züge (zu zweit 3, sonst 1). Partien mit Eingriff der Zuschauer und das Tageswort zählen nicht. Mehrere echte Zweitkonten in verschiedenen Browsern lassen sich nicht ganz verhindern.
- Spiele gegen das Haus (`HOUSE_GAMES`) zählen als gespielt, nie als Sieg. Neue Spiele in `HOUSE_GAMES` oder `TROPHY_GAMES` eintragen, wenn sie dazugehören.
- „Champion“ braucht ein Turnier mit 4 Konten und 2 gespielte Siege darin, eingetragene Ergebnisse reichen nicht.
- Partien von vor der Migration haben kein `fair` und zählen nicht.
- Rahmen und Titel sehen alle in der Lobby, den Tischfilz nur die Person selbst (`felt` in der Sicht). Er gilt nur im Spiel, die Tischfarbe der Zuschauer geht vor.

## 3D-Tisch
- `client/src/three/`: `scene.ts` macht aus der Sicht des Servers eine `Scene` (reine Funktionen, mit Tests), `stage.ts` zeichnet sie mit Three.js und kennt keine Regeln, `Table3D.tsx` legt Namen und Zahlen als echten Text darüber, `three.ts` hält Schalter, Stufe und Laden. Bisher Poker und Blackjack (`THREE_GAMES`). Für ein weiteres Spiel reichen eine Funktion in `scene.ts` und der Zweig `Stage ? … : …` im Spiel.
- Aus ist die Vorgabe. Eingeschaltet wird im Spielmenü, nur für diese Person auf diesem Gerät (`zh:3d`). Status, Knöpfe und Blätter sind dieselben wie in 2D.
- Three.js (rund 160 KB gepackt, `THREE_KB` im Menütext) lädt erst beim Einschalten. `extra` in `vite.config.ts` hält die Datei aus der Liste von `sw.js`, `keep` dort behält sie nach dem ersten Benutzen. Nur `stage.ts` und `paint.ts` dürfen `three` importieren.
- Ohne WebGL 2, ohne Datei oder nach einem Ausfall der Grafik gilt 2D, der Grund steht im Menü. Bis der 3D-Tisch bereit ist, läuft auch 2D.
- Stufen: Niedrig (ohne Schatten, Spiegelung und Kantenglättung), Mittel, Hoch. Automatisch beginnt am PC mit Hoch, am Handy mit Mittel und geht zurück, wenn es anhaltend ruckelt.
- Gezeichnet wird nur, solange sich etwas ändert. `calm()` schaltet Flüge und Kamerafahrten ab, Drehen geht weiter.
- Beim All-in fährt die Kamera zur Person, beim Aufdecken danach zur Mitte (`allInSpot`). Wer selbst dreht, übernimmt sofort.
- Keine fremden Bilder, Modelle oder Texturen: Holz, Karten und Chips zeichnet `paint.ts`. Three.js samt `OrbitControls` und `RoomEnvironment` steht unter MIT (`licenses/three.txt`), genannt im Info-Blatt.

## Spielregeln
- Schnittstelle: `shared/src/games/module.ts`. `key` weist Züge zu einer alten Stellung ab, `sync` läuft bei jeder Änderung in der Lobby, `wakeAt` und `wake` steuern Uhren.
- Blackjack: 6 Decks, Einsatz in 10er-Schritten, Teilen bei gleichem Wert bis 4 Hände, geteilte Asse bekommen eine Karte, keine Versicherung.
- Poker: ungerader Chip geht links vom Button, beim Showdown werden alle verbliebenen Hände gezeigt, mit Zugzeit startet die nächste Hand nach 8 Sekunden von selbst.
- Schach: dreifache Stellung und 50 Züge enden sofort remis. Die Uhr läuft ab dem ersten Zug von Weiß.
- Go: Flächenzählung, positionelles Superko, kein Selbstmord. Zwei Mal passen führt zum Markieren toter Steine.
- Shogi: vierfache Stellung ist remis, Dauerschach verliert, Königseinzug nach 27 Punkten. Sente hat 玉, Gote 王.
- Mahjong, drei Varianten (`MAHJONG_VARIANTS`), gemeinsamer Ablauf in `mahjong.ts`. Hongkong: 144 Ziegel, Wertung in `faan.ts`. Gewinnen vor Pong und Kong vor Chow, bei mehreren Gewinnern nur der Nächste in der Reihe. Der letzte Abwurf gilt nur zum Gewinnen. Der Dealer bleibt bei Sieg oder leerer Mauer. Niemand zahlt mehr, als er hat. Antworten auf eine Ansage ändern `key` nicht und bleiben geheim. Geht jemand, endet die Hand ohne Zahlung.
- Mahjong Riichi (`riichi.ts`, `waits.ts`): 136 Ziegel, Yaku, Fu, Dora und Ura, Furiten. Eigene Festlegungen: 1 Chip sind 100 Punkte, Riichi kostet 10 Chips nur, wenn jemand anderes gewinnt, kein Kong nach Riichi, nur der nächste Gewinner zählt, keine roten Fünfen, kein Abbruch, mehrere Yakuman zählen als einer.
- Mahjong Sichuan (`sichuan.ts`): 108 Ziegel, kein Chow, eine Farbe wird vor dem Spiel abgewählt (Phase `void`, geheim, bis alle gewählt haben). Gespielt wird bis zu drei Gewinnern, Kongs zahlen sofort, höchstens ×16. Bei leerer Mauer zahlt, wer die abgewählte Farbe noch hat oder nicht wartet. Ausstehendes Geld steht in `due`, `settle` verbucht es.
- Mahjong zu zweit: alle drei Varianten, ab vier Personen wählt der Host 2 oder 4 Plätze (`TABLES`). Zu zweit fehlen bei Hongkong und Riichi die Zahlen 2 bis 8 (`MISSING`), die Dora nach der 1 ist die 9. Chow geht immer. Bei Hongkong zahlt die andere Person stets doppelt, bei Riichi auch beim Selbstziehen den vollen Preis. Ist die Mauer bei Riichi leer und wartet nur eine Hand, bekommt sie 30 Chips. Sichuan behält alle 108 Ziegel und endet nach dem ersten Sieg.
- Watten, Skat und Canasta: Karten und Grenzen in `shared/src/cardgames.ts`, Stiche und Reihenfolge in `games/cardtable.ts`, alles ohne Chips. Karten zeichnet `DeckCard.tsx`, Stile in `cardgames.css`.
- Watten: zu zweit, zu dritt oder zu viert mit Partner gegenüber. Zu dritt spielt die Person links vom Geber allein gegen die beiden anderen, sagt Schlag und Trumpf an, und jede Person sammelt eigene Punkte (gewinnen die zwei, bekommen beide). Bayerisch mit den drei Kritischen, Ziel 11 oder 15.
- Skat: 3 oder 4 Personen (zu viert setzt der Geber aus), 1, 2 oder 4 Runden, Reizen und Werte nach der Skatordnung, Niederlage zählt doppelt. Kein Kontra, kein Ramsch: Passen alle, bekommt niemand Punkte.
- Canasta: 2 bis 4 Personen, klassische Werte. Zu viert Partner gegenüber, zu dritt jede Person für sich, zu zweit zieht man zwei Karten und braucht zwei Canastas.
- Drachenstich (`drakes.ts`, Wizard-Prinzip, eigener Name und eigene Karten): 3 bis 6 Personen, 60 Karten in Flamme, Welle, Blatt, Stern (1 bis 13), vier Drachen, vier Frösche. Runde n gibt n Karten, kurz ist jede zweite Runde, die letzte verteilt immer alles. Links vom Geber sagt zuerst an und spielt zuerst aus. Liegt ein Drache als Erstes, ist der ganze Stich frei. Genau getroffen 20 plus 10 pro Stich, sonst 10 Abzug pro Stich daneben. Geht jemand, endet die Partie ohne Wertung.
- Pablo Spezial (`pablo.ts`, Häuser, Rollen und Werte in `shared/src/pablo.ts`, Zeichnungen in `PabloArt.tsx`, Prinzip von Ohne Furcht und Adel, eigene Namen, Häuser und Werte): 2 bis 7 Personen, 6 oder 8 Häuser. Zu zweit und zu dritt spielt jede Person zwei Rollen. Wer ausgesetzt ist, erscheint beim Aufruf wie eine Rolle, die niemand hat. Vergessenes Einkommen kommt am Ende des Zugs von selbst. Wer geht, nimmt Häuser und Rollen mit, mitten in der Wahl beginnt sie neu. Unter 2 Personen endet die Partie ohne Wertung.
- Pablo Spezial, gemessen an je 300 Computerpartien: mit 8 Häusern 5, 6, 10, 10, 10, 11 Runden bei 2 bis 7 Personen, mit 6 Häusern zu viert 7. Kein Platz ab dem Hut ist klar im Vorteil. Wer zuerst fertig ist, gewinnt in 70 bis 86 % der Partien. Wer Werte ändert, muss neu messen.
- Kartenfieber (`fever.ts`, Hände, Talismane und Werte in `shared/src/fever.ts`, Zeichnungen in `CharmArt.tsx`, Prinzip von Balatro, eigene Namen, Werte und Zeichnungen): 1 bis 8 Personen, alle gleichzeitig, 12 oder 24 Hürden, ohne Uhr oder 10 oder 20 Minuten für alle. Karten, Laden und Erschwernisse folgen aus `seed` und sind für alle gleich, `seed` verlässt den Server nie. Was andere gekauft haben, sieht man erst am Ende. Erst zählt alles mit Plus, dann alles mit Mal, darum ist die Reihenfolge der Talismane egal. Allein gewinnt nur, wer alle Hürden schafft.
- Kartenfieber, gemessen an je 130 Computerpartien: Wer gut spielt, schafft 12 Hürden in rund der Hälfte der Partien, 24 in 13 bis 18 %. Wer `BASE`, Talismane oder Preise ändert, muss neu messen.
- Baccarat und Pferderennen teilen sich die Setzrunde in `bets.ts`. Der Zufall entscheidet erst, wenn alle gesetzt haben. Die Auszahlung kommt nach der Anzeige.
- Baccarat: 8 Decks, Punto Banco. Bank zahlt 1:1 ohne Provision, bei Sieg mit 6 die Hälfte. Unentschieden 8:1, Spieler und Bank bekommen dann ihren Einsatz zurück.
- Pferderennen: 6 Pferde mit zufälliger Stärke, Quote inklusive Einsatz, 5 % bleiben beim Haus. Ergebnis und Zeiten gehen beim Start an alle, dann kann niemand mehr setzen.
- Letzte Karte: 108 Karten, 2 bis 8 Personen, kein Stapeln. +4 nur ohne passende Farbe. Nach dem Ziehen darf nur die gezogene Karte gespielt werden. Wer die letzte Karte nicht ansagt, zieht 2, wenn ihn jemand vor dem nächsten Zug erwischt. Der Sieger bekommt die Punkte der übrigen Karten.
- Backgammon: ohne Dopplerwürfel und Chips. Möglichst viele Würfel müssen gespielt werden, sonst der höhere. Zurücknehmen geht bis „Fertig“.
- Songbattle: 1 oder 2 Songs pro Spieler, Zuschauer stimmen mit. K.-o.-System, bei ungerader Zahl ein Freilos. Stimmen bleiben geheim, sichtbar sind nur Summen. Wer was eingereicht hat, zeigt erst die Rangliste. Gleichstand entscheidet das Los. Dasselbe Video tritt nur einmal an. Nur der Host schaltet weiter (`host` in `SeatInfo`).
- Weltkarte: 3 bis 6 Personen, 30 Gebiete (`shared/src/worldmap.ts`, Umrisse in `client/src/games/worldShapes.ts`), ohne Chips. Start mit 26, 22, 18 oder 15 Truppen. Angriff mit bis zu 3, Verteidigung mit bis zu 2 Würfeln, Gleichstand hält der Verteidiger. Der Server würfelt für beide. Nach einer Eroberung rücken mindestens so viele Truppen ein, wie zuletzt gewürfelt haben. Verschieben geht einmal über zusammenhängende eigene Gebiete und beendet den Zug. Kartentausch bringt 4, 6, 8, 10, 12, 15, dann je 5 mehr, ab 5 Karten ist er Pflicht. Der Auftrag wird nur im eigenen Zug geprüft. Wer geht, hinterlässt neutrale Gebiete.
- Vier gewinnt und Tic-Tac-Toe teilen sich `lines.ts`. „Nochmal“ tauscht den Anfang, Siege zählen weiter.
- Dame: Steine ziehen und schlagen nur vorwärts, Schlagpflicht ohne Pflicht zur Mehrheit, Weiterschlagen mit demselben Stein. Die Dame landet direkt hinter dem geschlagenen Stein. Umwandlung beendet den Zug. Remis nach 30 Damenzügen beider zusammen ohne Schlagen.
- Schiffe versenken: 10×10, Schiffe 5, 4, 3, 3, 2, keine Berührung auch nicht über Eck (`shared/src/fleet.ts`, für Server und Client). Treffer schießt noch einmal. Fremde Schiffe verlassen den Server erst versenkt oder am Ende.
- Kombiraten (Mastermind): 4 oder 5 Plätze, 6 Farben, 10 Versuche. Alle raten gleichzeitig denselben Code. Hat ihn jemand, dürfen die anderen bis zur gleichen Zahl an Versuchen gleichziehen. Fremde Versuche sind bis zum Ende verdeckt, sichtbar sind nur die Hinweise.
- Fünf Würfel (Yahtzee): 13 Felder, 35 Bonus ab 63, kein Zusatzbonus und kein Joker für weitere fünf Gleiche.
- Quoten stehen in `shared/src/odds.ts` und `slots.ts`. Das Haus behält überall etwa 3 %, Tests rechnen das nach. Wer Quoten oder Häufigkeiten ändert, muss `solo.test.ts` und die Spielregeln mitziehen.
- Roulette: eine Null, Setzrunde aus `bets.ts`. Setzbar sind Zahlen, Dutzende und einfache Chancen, keine Kolonnen und keine Felder zwischen Zahlen. Die Zahl geht erst raus, wenn niemand mehr setzen kann.
- Kugelfall (`pegs.ts`, Plinko-Prinzip): 12 Reihen, drei Stufen, 1, 3, 5 oder 10 Kugeln, Faktoren in `odds.ts`. Der Server würfelt jeden Weg, der Client spielt ihn nur ab.
- Steinregen, Drei Ringe, Hühnerlauf und Kugelfall nutzen `solo.ts`: Alle spielen gleichzeitig für sich, `key` bleibt gleich, die Zugnummer `n` pro Person verhindert doppelte Züge. Beendet der Host, zahlt `close` aus, was offen ist. Kein Autoplay.
- Steinregen (Slots): 7×7, Gruppen ab 5. Der Server würfelt die ganze Runde auf einmal, `slotFrames` legt für beide Seiten die Dauer fest, das Geld kommt danach oder bei „Überspringen“. Der Faktor wächst pro Nachfallen, in Freispielen (ab 3 Bonus-Ziegeln, 6 bis 15) durchgehend. Höchstens 1.000-facher Einsatz.
- Drei Ringe (Vortex-Prinzip, eigene Werte): Jede Drehung kostet den Einsatz, der fest bleibt, solange etwas in den Ringen liegt. Der Totenkopf nimmt jedem Ring ein Feld, volle Ringe zahlen ihr letztes Feld von selbst und gehen nur ein Feld zurück. Kein Bonusspiel.
- Hühnerlauf (Chicken-Road-Prinzip, eigene Werte): vier Stufen, der Schritt entscheidet sich erst beim Gehen. Die letzte Spur zahlt von selbst aus.
- Wortliste für Wortnetz und Impostor: `shared/src/games/words.ts`, 140 Begriffe in 10 Kategorien, eine Zeile pro Begriff mit allen sechs Sprachen. Jedes Wort darf pro Sprache nur einmal vorkommen, `-` zeigt die Trennstelle. Die Sprache wählt der Host beim Start.
- Wortnetz (Codenames-Prinzip, eigener Name): ab 4 Personen, 25 Wörter, 9, 8, 7 neutrale, 1 Bombe. Den Plan sehen nur die beiden, die Hinweise geben, am Ende alle. Hinweis ist ein Wort, das kein offenes Wort enthält. Ein Versuch mehr als angesagt, mindestens einer. Hat ein Team unter 2 Personen, verliert es.
- Impostor: ab 3 Personen, zwei Runden Hinweise, geheime Abstimmung, Gleichstand lässt den Impostor entkommen. Erwischt wählt er aus 8 Wörtern derselben Kategorie. Der Server lehnt das geheime Wort als Hinweis nur bei den anderen ab, beim Impostor würde die Ablehnung es verraten.
- Werwölfe: ab 5 Personen, bis 6 ein Werwolf, ab 7 zwei. Alle handeln nachts gleichzeitig, auch wer nichts zu tun hat, tippt auf „Schlafen“. Danach wacht die Hexe auf. Fremde Sichten und `key` ändern sich nachts nicht, und es gibt keinen Ton, sonst wären Rollen erkennbar. Kleines Mädchen: zwei Namen, einer ist ein Werwolf, 1 von 4 fliegt auf. Tote sehen alles, der Jäger erst nach dem Schuss. Wer geht, stirbt ohne Folgen. Zur nächsten Nacht schaltet der Host.
- Lückenfüller (Cards-Against-Humanity-Prinzip, eigener Name und eigene Karten): ab 3 Personen, 7 Karten, Sieg bei 3, 5 oder 8 Punkten. Karten in `shared/src/games/blankcards.ts`, nur Deutsch: 58 Fragen (`_` ist eine Lücke), 196 Antworten im Nominativ. Frech, aber nie gegen Gruppen oder echte Personen, keine Marken, keine fremden Karten. Wer gelegt hat, verlässt den Server erst nach der Wahl. Geht die wählende Person, beginnt die Runde neu.
- Schach nutzt chessops (GPL-3.0). Tempo: Bullet, Blitz, Schnell, eigene Zeit oder ohne Uhr, dazu Chess960. Rochade im Chess960: König antippen, dann den eigenen Turm.
- `duel.ts` trägt Mühle und Xiangqi (zwei Seiten, Remis anbieten, Revanche). Bretter und Wege von Mühle, Halma und Ludo stehen in `shared/src/boards.ts`, gezeichnet mit `PointBoard.tsx`. `TurnGame.tsx` ist der Rahmen für Spiele reihum.
- Mühle: ab drei Steinen springen, zwei Mühlen auf einmal nehmen nur einen Stein, 60 Züge ohne neue Mühle sind remis.
- Xiangqi: wer keinen Zug hat, verliert. Dreimal dieselbe Stellung ist remis, wer dabei immer Schach gibt, verliert. 120 Züge ohne Schlagen sind remis.
- Laternenlauf (`lantern.ts`, eigene Regeln, kein Nachbau): 7×7, sechs Boten und eine Laterne. Ein Bote geht genau so weit wie die Zahl seines Feldes (1 bis 3), höchstens eine Abbiegung, nie über Figuren. Die Laterne geht immer einen Schritt. Das verlassene Feld zählt weiter (1, 2, 3, 1). Sieg durch Schlagen der Laterne oder Ankunft in der letzten Reihe. Zahlen gemischt und punktsymmetrisch. In 150 Computerpartien gewannen beide Seiten gleich oft (69 zu 70), meist 45 bis 50 Züge.
- Wortschloss (`lock.ts`, Wordle-Prinzip, eigener Name und eigenes Aussehen): fünf Buchstaben, sechs Versuche, Wörter Deutsch oder Englisch. Wettrennen: wenigste Versuche, dann die Zeit, nach der ersten Lösung bleiben 90 Sekunden. Listen in `lockwords.ts`, Herkunft und Lizenzen in `WORDLISTS.md` und `licenses/`. `secrets` in `vite.config.ts` hält sie aus dem Client heraus.
- Tageswort: pro Tag und Sprache für alle gleich, Wechsel um Mitternacht in Zürich, kein Sieger und keine Statistik. `Diary` (`server/src/lobby/diary.ts`) merkt die Versuche je Konto oder Browser über alle Lobbys, für Konten in der Tabelle `daily` (Migration `005_daily`), für Gäste bis zum Neustart. Das Wort folgt aus `AUTH_SECRET` (`fixed` in `Ctx`), ein neuer Schlüssel oder eine geänderte Lösungsliste ändert es. Im laufenden Spiel sieht es nur, wer fertig ist, Zuschauer nie.
- Sudoku (`sudoku.ts`, Generator `sudokugen.ts`): genau eine Lösung, ohne Raten lösbar. Leicht 40 und Mittel 31 Vorgaben gehen mit eindeutigen Feldern auf, Schwer (um 25) nie. Alle lösen dasselbe, wer zuerst fertig ist, gewinnt, danach bleiben 3 Minuten. Der Server sagt nie, ob eine Zahl stimmt. `save` schickt den ganzen Entwurf und ist `repeatable`.
- Jadedieb (`jade.ts`, Karte und Karten in `shared/src/jade.ts`, Zeichnungen in `JadeArt.tsx`, nichts aus Cluedo): 3 bis 6 Personen, 7 Verdächtige, 6 Werkzeuge, 8 Orte. Höchstens zwei Gassen pro Zug, dann fragen. Gleich viele Karten für alle, der Rest liegt offen. Falsch angeklagt heißt raus, gezeigt wird weiter. Wer geht, legt die Karten offen. Der Notizblock liegt auf dem Server, damit er ein Neuladen übersteht, und geht nur an die eigene Person.
- Kurzschluss (`wires.ts`, Werte in `shared/src/wires.ts`, Prinzip von Bomb Busters, eigener Name und eigene Zeichnungen): 3 bis 6 Personen gegen das Spiel, zu zweit wäre es ausrechenbar. 48 blaue Drähte, Gelb und Rot je Stufe in `WIRE_MIX`. Doppelgriff einmal pro Person, drei Werkzeuge ab zwei geschnittenen Drähten ihrer Zahl. Erlaubte Fehler 3, 4, 4, 5 bei 3 bis 6 Personen. Computer, die genau rechnen, gewannen auf Leicht, Mittel, Schwer zu dritt 88, 81, 69 %, zu viert 74, 63, 36 %, zu fünft 68, 62, 39 %, zu sechst 72, 54, 46 %. Menschen gewinnen vermutlich seltener. Geht jemand, endet die Partie ohne Wertung.
- Phantomjagd (`chase.ts`, Stadtplan in `shared/src/city.ts`, Prinzip von Scotland Yard, eigene Stadt): 2 bis 6 Personen, 3 bis 5 Figuren der Jagd. 13, 11 oder 8 Fahrten, das Phantom zeigt sich jede dritte (bei fünf Figuren jede vierte) und in der letzten. Wo es ist, verlässt den Server sonst nur zu ihm selbst. Die Rolle wechselt jede Runde. Gegen Computer entkam es in 40, 34 und 36 % der Partien. Wer Karte, Fahrscheine oder Fahrten ändert, muss neu messen. Geht jemand aus der Jagd, übernehmen die anderen die Figuren.
- Lebenslauf (`life.ts`, Weg, Berufe, Häuser und Werte in `shared/src/life.ts`, Prinzip von Spiel des Lebens, eigener Name, eigenes Brett und eigene Texte): 2 bis 6 Personen, Glücksrad 1 bis 10. An den schwarzen Feldern hält jede Person an und entscheidet. Was Erinnerungen und Häuser wert sind, zeigt sich erst am Ende und verlässt den Server vorher nicht. Gegen Computer gewinnen beide Seiten jeder Wahl etwa gleich oft (Lehre und Studium 26 zu 24 %), eine Partie hat zu zweit rund 30, zu viert 59, zu sechst 89 Drehungen. Wer Werte ändert, muss neu messen. Bleibt nur eine Person, endet die Partie ohne Wertung.
- Inselreich (`isles.ts`, Karten, Preise und Felder in `shared/src/isles.ts`, Zeichnungen in `IslesArt.tsx`, Prinzip von Catan, eigener Name und eigene Waren): Grundspiel und Seefahrt und „Mauern und Wächter“ mit 2 bis 4, große Insel mit 5 oder 6 Personen. Ziel 10, 12, 13 und 10 Punkte. Gewinnen kann nur, wer am Zug ist.
- Inselreich, eigene Vereinfachungen: Auf der großen Insel baut nach jedem Zug die Person drei Plätze weiter mit (`pair`), statt dass alle bauen. Ein offenes Angebot bekommt, wer zuerst annimmt. Bei einem verlorenen Angriff trifft es die Stadt mit dem kleinsten Ertrag, der Platz für den Palast wird von selbst gewählt. Mit 4 Ausbaukarten zieht man keine weiteren. Der Räuber bleibt bis zum ersten Angriff stehen. Eigene Seekarte. Zu zweit gelten keine Sonderregeln. Wer geht, hinterlässt Wege und Häuser, unter 2 Personen endet die Partie ohne Wertung.
- Inselreich, gemessen an je 250 Computerpartien: in der Mitte 77 bis 88 Züge im Grundspiel, 98 bis 111 auf See, 106 mit Wächtern zu dritt, 81 zu fünft. Kein Startplatz ist klar im Vorteil. Wächter zu viert und die große Insel zu sechst sind nur mit 40 Partien gemessen. Fremde Karten sieht man nur als Anzahl.
- Nebelpfad (`mist.ts`, Werte und Karten in `shared/src/mist.ts`, nichts aus D&D übernommen): 2 bis 6 Personen, eine leitet. Zwei Würfel plus Wert (0 bis 3) gegen 6, 8, 10 oder 12, zwei Einsen scheitern, zwei Sechsen gelingen immer und verdoppeln Schaden. Sechs Rollen, Fähigkeit zweimal pro Kampf, acht Gegner, sechs Orte mit je vier Teilen. Verdeckte Teile und Gegner darin verlassen den Server nur zur Leitung, Kennungen der Gegner sind zufällig. Beim Erkunden handeln alle gleichzeitig, `key` ändert sich dort nur bei Probe, Ort und Kampf. Wer am Boden liegt, steht nach dem Kampf mit 1 Leben auf. Geht die Leitung, übernimmt der Host, sein Held verlässt die Gruppe. Neue Karten: Kein Feld darf abgeschnitten sein, ein Test prüft das. Die Gefahrenanzeige (`mistDanger`) stammt aus rund 12.700 Computerkämpfen, wer Werte ändert, muss sie neu messen. Nicht an einem Gerät, weil die Leitung Geheimes sieht und alle gleichzeitig handeln.
- Abenteuer für Nebelpfad: `shared/src/games/misttales.ts`, drei mit je fünf Szenen, nur Deutsch. Der Server schickt nur die aktuelle Szene und nur an die Leitung (`scene` in der Sicht, für alle anderen `null`). `secrets` in `vite.config.ts` lässt die Datei im Client leer, sonst läge sie über `deviceRules.ts` auf jedem Handy. Gegner stehen nie im ersten Teil der Karte, ihre Zahl wächst mit der Gruppe. Tests prüfen, dass keine Szene tödlich ist und jedes Finale fordert. Ohne Abenteuer bleibt das freie Erzählen wie zuvor.
- Spielstand für Nebelpfad: `client/src/games/mistSaves.ts` baut ihn aus der Sicht der Leitung und legt ihn in `localStorage` (`zh:mist`, höchstens 8), nie von selbst. Geladen wird mit dem Zug `load`, `parseSave` in `mist.ts` weist alles ab, was nach den Regeln nicht geht. Helden ohne Spieler stehen in `waiting`: nach dem Laden und wenn jemand geht. `take` übernimmt einen. Nicht im Kampf. Ändern sich Werte, Karten oder die Form, passen alte Spielstände vielleicht nicht mehr (`v` hochzählen).
- Halma: 2 bis 6 Personen, zehn Steine, Sprungketten sind ein Zug. Fremde Steine im Ziel zählen als gefüllt, sobald ein eigener dabei ist.
- Ludo: 2 bis 4 Personen, Rauskommen mit 6 ist Pflicht, sonst drei Würfe, keine Schlagpflicht.
- Paare finden: ab 2 Personen, verdeckte Karten verlassen den Server nie.
- Glücksrad: Vorlage oder eigene Felder, der Server lost, alle Felder gleich wahrscheinlich.
- Stadt Land Fluss: Ist jemand fertig, bleiben 10 Sekunden. 20, 10 oder 5 Punkte. Eine Antwort fällt weg, wenn mehr als die Hälfte der anderen zweifelt.
- Wer bin ich: Der eigene Name geht erst raus, wenn er erraten ist oder das Spiel endet. Bei Gleichstand gilt Ja.
- Kritzeln: Striche gehen mit `game:relay` als kleiner Nachtrag an die anderen, nicht als ganzer Stand (`relay` in `module.ts`). Das Wort kennt nur, wer zeichnet oder es erraten hat. Vorlagen und Grenzen für Glücksrad, Stadt Land Fluss und Kritzeln: `shared/src/party.ts`, Startoptionen: `PartyOptions.tsx`.
- Kritzelpost und Fortsetzung folgt (`chains.ts`, Ansicht `ChainGame.tsx`, Prinzip von Gartic Phone und vom Geschichtenfalten, eigene Namen): Alle arbeiten gleichzeitig, jede Kette wandert reihum (`chainOf`). Man sieht nur das letzte Glied, ohne Namen. Kein Sieger, keine Punkte. Der Entwurf liegt auf dem Server: Läuft die Zeit ab, gilt, was dasteht. Am Ende schaltet der Host für alle weiter, danach blättert jede Person für sich (`look`).
- Kritzelpost: 3 bis 8 Personen, so viele Schritte wie Personen, abwechselnd Satz (60 s) und Bild (60, 90 oder 150 s). Steht kein Satz da, gilt das vorgeschlagene Wort. Fremde Bilder und Sätze verlassen den Server erst beim Weitergeben.
- Fortsetzung folgt: 2 bis 8 Personen, 3, 5, 8 oder 12 Teile, höchstens 300 Zeichen. Leere Teile fehlen, ganz leere Geschichten fallen weg.
- `Paper.tsx` ist das Zeichenpapier für Kritzeln (`shared`, alle sehen zu, Paket alle 220 ms) und Kritzelpost (jede Person für sich, alle 400 ms, weil mehrere im selben WLAN gleichzeitig zeichnen). „Fertig“ läuft durch dieselbe Warteschlange, sonst fehlten die letzten Striche.
- Songpostor (`songspy.ts`, Prinzip von Impostor mit YouTube-Songs): 3 bis 8 Personen, 1 oder 2 Songs pro Person. Alle reichen gleichzeitig ein, erst wenn alle fertig sind, sieht man die Songs. Einen Titel mit dem geheimen Wort lehnt der Server nur bei den anderen ab, beim Impostor würde die Ablehnung es verraten. Austeilen, Stimmen und Punkte kommen aus `impostor.ts`. Linkfeld und Player teilen sich Songbattle und Songpostor in `SongParts.tsx`.
- Bohnenhandel (Bohnanza-Prinzip): `shared/src/beans.ts`, 104 Karten und 8 Sorten bis 5 Personen, ab 6 Personen 150 Karten und 10 Sorten. Handeln nur mit der Person am Zug, ein Angebot ohne Gegenwunsch ist ein Geschenk. Zu zweit (eigene Vereinfachung) erntet man nur im eigenen Zug oder um Platz für erhaltene Bohnen zu schaffen.
- Mietshaie (Monopoly-Prinzip, eigenes Brett und eigene Werte): `shared/src/streets.ts`, 32 Felder mit Städten aus sechs Ländern, 2 bis 6 Personen, eigenes Geld statt der Chips. Wer nicht kauft, löst ein geheimes Gebot aus. Ende nach 15 oder 25 Runden oder wenn nur noch eine Person übrig ist.
- Lügenquiz (`bluff.ts`): ab 3 Personen, 5, 8 oder 12 Fragen. Fragen in `quizfacts.ts`, nur Deutsch: Frage, Antwort, Stichwörter, zwei Ersatzlügen. Schreibt jemand die richtige Antwort, sagt es das Spiel nur dieser Person. Gleiche Lügen werden eine, unter 4 Antworten füllt das Spiel auf. Richtig 2 Punkte, pro hereingelegter Person 1. Was stimmt und von wem etwas ist, verlässt den Server erst bei der Auflösung.
- Flaggenquiz und Runeterra-Quiz (`quiz.ts`, Ansicht `QuizGame.tsx`): 1 bis 8 Personen, vier Antworten, alle gleichzeitig, der erste Tipp gilt. 10, 20 oder 30 Fragen zu 10, 20 oder 30 Sekunden. Richtig 100 Punkte, dazu bis zu 50 für die Schnelligkeit. Nach 5 Sekunden Auflösung geht es ohne Knopf weiter. Wer später kommt, steigt bei der nächsten Frage ein.
- Flaggen: 197 heutige aus `flag-icons` (MIT, `licenses/flag-icons.txt`) und 42 historische, selbst gezeichnet in `server/src/oldflags.ts`. Listen, Weltgegenden und Jahre in `shared/src/flags.ts`, Namen in `client/src/i18n/flagNames.ts`. Keine erfundenen. Fast gleiche Flaggen (`FLAG_TWINS`) stehen nie zusammen zur Wahl. Das Bild kommt unter einer zufälligen Kennung (`seal` in `Ctx`, `server/src/flags.ts`, `/api/flag/<Kennung>`), sonst verriete die Adresse das Land.
- Fragen zu Runeterra: `runefacts.ts`, selbst geschrieben, nur Deutsch, keine Bilder oder Texte von Riot. `secrets` in `vite.config.ts` lässt die Datei im Client leer. Inoffiziell, das steht in den Regeln und im Info-Blatt.
- Memeschmiede (`memes.ts`): ab 3 Personen, eigene Bilder statt fremder Vorlagen, bis 5 pro Person, mindestens so viele wie Personen. Bewertung 0 bis 2, Punkte sind der Durchschnitt mal 50.
- Bilder laufen über `/api/photo` (`server/src/photos.ts`), nicht über den Socket. Der Client verkleinert auf 900 px und JPEG (`photos.ts`), dabei fallen Ort und Kameradaten weg. Der Server prüft Format, Maße und 300 KB, weist mit dem Token des Platzes aus und hält sie nur im Arbeitsspeicher, zusammen höchstens 96 MB. Der Spielzustand kennt nur Kennungen (`ctx.photos`, `takesPhotos`). Endet das Spiel oder verfällt die Lobby, sind sie weg.
- Selbst geschriebene Karten (bis 5 pro Person, vom Host zuschaltbar) liegen nur im Spielzustand, kommen früh dran und verschwinden mit dem Spielende.
- Spiele vorschlagen: `lobby:wish`, höchstens 3 Hände pro Person (`MAX_WISHES`), auch Zuschauer. Alle sehen sie, wählen kann weiter nur der Host. Mit dem Start fallen die Hände für dieses Spiel. Nicht an Turniertischen und nicht für abgeschaltete Spiele.
- Die Spielauswahl gruppiert nach `GROUPS` in `screens/sheets.tsx`. Neue Spiele dort eintragen.
- Wer im Zweierspiel die Lobby verlässt, verliert. Revanche tauscht die Seiten.
- Brettfelder sind Mischungen aus `--muted`, `--surface` und `--table`, siehe `client/src/games/boards.css`.
- Sonderregeln für Letzte Karte (Host wählt beim Start, alle aus als Vorgabe): Stapeln (auf +2 passt +2 oder +4, auf +4 nur +4), Zwischenwerfen (außerhalb des Zugs eine Karte mit gleicher Zahl oder gleichem Symbol, Farbe egal, danach geht es dort weiter; bei zweien zählt, wer zuerst am Server ist), Doppelt legen (beliebig viele mit gleicher Zahl oder gleichem Symbol, nur die erste muss passen, die letzte bestimmt die Farbe, alle wirken), Sieben und Null (7 tauscht mit einer Person, 0 gibt alle Hände weiter), Ziehen bis es passt.

## Animationen: Hilfsmittel
- `.claude/skills/`: 17 Skills von Emil Kowalski (github.com/emilkowalski/skills, MIT, Stand 3ee2f06). Bei Widerspruch gilt `DESIGN.md`. `calm()` und `:root[data-calm]` ersetzen `prefers-reduced-motion`.
- `client/components.json` kennt `@react-bits` (reactbits.dev). Ansehen in `client/`: `npx shadcn@latest view @react-bits/HoldButton-TS-CSS`, immer die Variante `TS-CSS`. Der Alias `@/` gilt nur für dieses Werkzeug, der Code importiert relativ.
- React Bits steht unter MIT mit Commons Clause, dieses Repo unter GPL-3.0. Darum keinen Code von dort übernehmen, nur Ideen selbst nachbauen, bis das geklärt ist.

## Bibliotheken
- Better Auth, Kysely und pg stehen unter MIT, PGlite (nur Entwicklung) unter Apache 2.0. Kein `drizzle-kit`: Es bringt ein altes esbuild mit, dessen Installation scheitert.
- YouTube läuft als reiner Rahmen (`youtube-nocookie.com`) ohne fremdes Skript. YouTube verlangt einen Referer (sonst Fehler 153), darum hat nur der Rahmen `strict-origin-when-cross-origin`. Der Player muss mind. 200 × 200 px groß sein, nichts darf ihn verdecken.
- Songtitel holt der Server über YouTubes oEmbed ohne Schlüssel (`server/src/songs.ts`). Fällt das aus, spielt der Song ohne Titel mit.
- Auf dem Entwicklungs-PC prüft Avast TLS mit eigenem Zertifikat, darum startet die Vorschau Node mit `--use-system-ca`.
- shogiops prüft Doppelbauer, Matt durch Bauerneinsatz und Pflichtumwandlung. Stellungswiederholung, Dauerschach und Impasse bauen wir.
- @sabaki/go-board kann einfaches Ko und Selbstmordverbot. Superko und Flächenzählung bauen wir.
- pokersolver wertet Hände aus und hat keine Typen. Side Pots bauen wir.
- `@dicebear/core` und `@dicebear/styles` (Stil Jonna, CC0) statt der alten Einzelpakete, die an Version 9 hängen.
- `nodeLinker: hoisted`, weil lange Pfade unter Windows sonst die 260-Zeichen-Grenze sprengen.
