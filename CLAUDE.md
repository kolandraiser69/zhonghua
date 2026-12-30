# 中华 (zhonghua)

Private Spiele-Lobby für Freunde: Blackjack, Poker, Schach, Go, Shogi, Hongkong-Mahjong.

@DESIGN.md

## Stand
- Phase 1 (Gerüst, Lobby, Reconnect, Besitzer-Login, sechs Sprachen): live auf https://zhonghua.onrender.com
- Phasen 2 bis 6 (Blackjack, Poker, Schach, Go, Shogi): gebaut, Regeln getestet, lokal im Browser gespielt.
- Danach: 7 Mahjong (erst Ablauf, dann Wertung), 8 Feinschliff mit PWA.
- Push auf `main` startet Render neu und beendet laufende Lobbys, darum nur nach OK.

## Befehle
- `pnpm install`
- `pnpm build`, dann `pnpm start`: alles auf http://localhost:3000
- Entwicklung in zwei Terminals: `pnpm dev:server` und `pnpm dev:client` (http://localhost:5173)
- `pnpm test`, `pnpm typecheck`
- Lokale Umgebung: `.env.example` nach `.env` kopieren

## Aufbau
- `shared`: Protokoll zwischen Client und Server, dazu die Sichten (`views.ts`) und Spielmodule (`games/`). Der Client importiert nur `shared`, nie `shared/games`
- `server`: Lobbys im Arbeitsspeicher (`lobby/`), Socket.IO und Eingabeprüfung (`net/`), Besitzer-Login (`owner.ts`)
- `client`: React. `lobby.ts` hält Verbindung und Zustand, `i18n/` die Texte, `ui/` die Bausteine, `games/` die Spieloberflächen

## Entscheidungen
- Der Server entscheidet alles. Jede Person bekommt nur ihre eigene Sicht, verdeckte Daten und Tokens verlassen den Server nie.
- Spielmodule sind reine Funktionen (Startzustand, erlaubte Züge, Zug anwenden, Sicht pro Person). Zufall und Uhrzeit werden übergeben.
- 8 Spieler und 4 Zuschauer pro Lobby. Start mit 1.000 Chips, gemeinsam für Blackjack und Poker.
- Einziges Konto ist der Besitzer der Website (`OWNER_PASSWORD`, mind. 12 Zeichen). Nur er vergibt Chips, der Host nicht.
- Fällt der Host weg, rückt nach 20 Sekunden jemand nach. Der alte Host bekommt die Rolle nicht automatisch zurück.
- Abbruch im Spiel: warten, der Host kann den Platz freigeben. Poker mit Timer schiebt oder passt automatisch.
- Leere Lobbys verfallen nach 30 Minuten. Ein Neustart des Servers löscht alle Lobbys.
- Sprachen: Deutsch, Schweizerdeutsch, Chinesisch (vereinfacht), Japanisch, Italienisch, Bosnisch. Jeder neue Text braucht alle sechs, TypeScript erzwingt das.
- Vor Phase 7 nach Mindest-Faan und Auszahlungstabelle fragen und einen Vorschlag machen.

## Spielregeln
- Schnittstelle: `shared/src/games/module.ts`. `key` weist Züge zu einer alten Stellung ab, `sync` läuft bei jeder Änderung in der Lobby, `wakeAt` und `wake` steuern Uhren.
- Blackjack: 6 Decks, Einsatz in 10er-Schritten, Teilen bei gleichem Wert bis 4 Hände, geteilte Asse bekommen eine Karte, keine Versicherung.
- Poker: ungerader Chip geht links vom Button, beim Showdown werden alle verbliebenen Hände gezeigt, mit Zugzeit startet die nächste Hand nach 8 Sekunden von selbst.
- Schach: dreifache Stellung und 50 Züge enden sofort remis. Die Uhr läuft ab dem ersten Zug von Weiß.
- Go: Flächenzählung, positionelles Superko, kein Selbstmord. Zwei Mal passen führt zum Markieren toter Steine.
- Shogi: vierfache Stellung ist remis, Dauerschach verliert, Königseinzug nach 27 Punkten. Sente hat 玉, Gote 王.
- Wer im Zweierspiel die Lobby verlässt, verliert. Revanche tauscht die Seiten.
- Brettfelder sind Mischungen aus `--muted`, `--surface` und `--table`, siehe `client/src/games/boards.css`.

## Bibliotheken
- shogiops prüft Doppelbauer, Matt durch Bauerneinsatz und Pflichtumwandlung. Stellungswiederholung, Dauerschach und Impasse bauen wir.
- @sabaki/go-board kann einfaches Ko und Selbstmordverbot. Superko und Flächenzählung bauen wir.
- pokersolver wertet Hände aus und hat keine Typen. Side Pots bauen wir.
- `@dicebear/core` und `@dicebear/styles` statt `@dicebear/personas`, das an Version 9 hängt.
- `nodeLinker: hoisted`, weil lange Pfade unter Windows sonst die 260-Zeichen-Grenze sprengen.
