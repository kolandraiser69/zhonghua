# 中华 (zhonghua)

Private Spiele-Lobby für Freunde: Blackjack, Poker, Schach, Go, Shogi, Hongkong-Mahjong.

@DESIGN.md

## Stand
- Phase 1 (Gerüst, Lobby, Reconnect, Besitzer-Login, sechs Sprachen): gebaut und lokal geprüft. Deployment auf Render steht aus.
- Danach: 2 Blackjack, 3 Poker, 4 Schach, 5 Go, 6 Shogi, 7 Mahjong (erst Ablauf, dann Wertung), 8 Feinschliff.
- Nach jeder Phase anhalten, Testweg erklären, auf OK warten, dann Commit und Push.

## Befehle
- `pnpm install`
- `pnpm build`, dann `pnpm start`: alles auf http://localhost:3000
- Entwicklung in zwei Terminals: `pnpm dev:server` und `pnpm dev:client` (http://localhost:5173)
- `pnpm test`, `pnpm typecheck`
- Lokale Umgebung: `.env.example` nach `.env` kopieren

## Aufbau
- `shared`: Protokoll zwischen Client und Server, später die Spielmodule unter `games/<spiel>`
- `server`: Lobbys im Arbeitsspeicher (`lobby/`), Socket.IO und Eingabeprüfung (`net/`), Besitzer-Login (`owner.ts`)
- `client`: React. `lobby.ts` hält Verbindung und Zustand, `i18n/` die Texte, `ui/` die Bausteine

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

## Bibliotheken
- shogiops prüft Doppelbauer, Matt durch Bauerneinsatz und Pflichtumwandlung. Stellungswiederholung, Dauerschach und Impasse bauen wir.
- @sabaki/go-board kann einfaches Ko und Selbstmordverbot. Superko und Flächenzählung bauen wir.
- pokersolver wertet Hände aus und hat keine Typen. Side Pots bauen wir.
- `@dicebear/core` und `@dicebear/styles` statt `@dicebear/personas`, das an Version 9 hängt.
- `nodeLinker: hoisted`, weil lange Pfade unter Windows sonst die 260-Zeichen-Grenze sprengen.
