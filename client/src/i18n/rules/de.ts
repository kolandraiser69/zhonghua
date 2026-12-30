import type { GameId } from 'shared';

/** Pro Spiel kurze Abschnitte aus Überschrift und Text. */
export type Rules = Record<GameId, readonly (readonly [title: string, text: string])[]>;

export const de: Rules = {
  blackjack: [
    ['Ziel', 'Komm näher an 21 als der Dealer, aber nicht darüber. Alle spielen nur gegen den Dealer.'],
    ['Kartenwerte', 'Zahlen zählen ihren Wert, Bube, Dame und König 10, ein Ass 1 oder 11.'],
    ['Dein Zug', 'Karte: noch eine ziehen. Stehen: fertig. Verdoppeln: Einsatz verdoppeln und genau eine Karte bekommen. Teilen: zwei gleichwertige Karten werden zwei Hände, höchstens vier. Geteilte Asse bekommen je eine Karte.'],
    ['Auszahlung', 'Der Dealer zieht bis 17. Ein Sieg zahlt 1:1, ein Blackjack aus den ersten zwei Karten 3:2. Bei Gleichstand bekommst du den Einsatz zurück.'],
  ],
  poker: [
    ['Ziel', 'Gewinne den Pot mit der besten Hand aus fünf Karten, oder bring alle anderen zum Passen.'],
    ['Ablauf', 'Jeder bekommt zwei verdeckte Karten. In die Mitte kommen erst drei, dann eine, dann noch eine Karte. Vor und nach jedem Schritt wird gesetzt. D markiert den Dealer, die zwei Plätze danach zahlen die Blinds.'],
    ['Dein Zug', 'Schieben: nichts setzen. Mitgehen: den Einsatz ausgleichen. Erhöhen: mehr setzen. Passen: aussteigen. All-in: alles setzen.'],
    ['Rangfolge', 'Von schwach nach stark: Hohe Karte, Paar, Zwei Paare, Drilling, Straße, Flush, Full House, Vierling, Straight Flush.'],
  ],
  baccarat: [
    ['Ziel', 'Tippe, welche Seite näher an 9 kommt: Spieler oder Bank. Beide sind nur Namen, niemand spielt sie selbst.'],
    ['Kartenwerte', 'Ass zählt 1, 2 bis 9 ihren Wert, 10 und Bilder 0. Von der Summe zählt nur die letzte Ziffer: 7 und 8 sind 15, also 5.'],
    ['Ablauf', 'Beide Seiten bekommen zwei Karten. Ob eine dritte kommt, regeln feste Tabellen. Bei 8 oder 9 aus zwei Karten ist sofort Schluss.'],
    ['Auszahlung', 'Spieler und Bank zahlen 1:1, die Bank bei einem Sieg mit 6 nur die Hälfte. Unentschieden zahlt 8:1, Einsätze auf Spieler und Bank gibt es dann zurück.'],
  ],
  race: [
    ['Ziel', 'Setze auf das Pferd, das als erstes ins Ziel kommt.'],
    ['Quoten', 'Die Zahl hinter dem Pferd ist die Quote. Bei × 3,5 bekommst du für 10 Chips 35 zurück, der Einsatz ist darin enthalten. Kleine Quote heißt: gewinnt öfter.'],
    ['Ablauf', 'Pferd antippen, dann Chips. Du darfst auf mehrere Pferde setzen. Sobald alle gesetzt haben, startet das Rennen.'],
  ],
  lastcard: [
    ['Ziel', 'Werde als Erster alle Karten los.'],
    ['Dein Zug', 'Lege eine Karte mit gleicher Farbe oder gleichem Wert. Ob eine Karte passt, musst du selbst sehen. Sonst zieh eine Karte. Passt sie, darfst du sie sofort legen.'],
    ['Besondere Karten', 'Kreis mit Strich: Der Nächste setzt aus.\nPfeile: Die Richtung wechselt, zu zweit setzt der andere aus.\n+2: Der Nächste zieht zwei und setzt aus.\nVier Farben: Du wählst die Farbe.\n+4: Farbe wählen, der Nächste zieht vier und setzt aus. Nur erlaubt, wenn du die gültige Farbe nicht hast.'],
    ['„Letzte Karte“ rufen und erwischen', 'Hast du nur noch eine Karte, tippe sofort auf „Letzte Karte!“. Wer das vergisst, kann erwischt werden: Tippt jemand vor dem nächsten Zug auf „Erwischen“, ziehst du zwei Strafkarten.'],
    ['Punkte', 'Wer eine Runde gewinnt, bekommt Punkte für alle Karten, die die anderen noch haben: Zahlen ihren Wert, Aussetzen, Richtungswechsel und +2 je 20, Farbwahl und +4 je 50. Die Punkte zählen über alle Runden zusammen.'],
  ],
  songs: [
    ['Ziel', 'Findet gemeinsam den besten Song zu einem Thema.'],
    ['Einreichen', 'Jeder fügt einen oder zwei YouTube-Links ein. Wer was eingereicht hat, bleibt bis zum Schluss geheim.'],
    ['Duelle', 'Immer zwei Songs treten an, dann stimmen alle ab, auch Zuschauer. Der Sieger kommt weiter, bis einer übrig ist. Bei Gleichstand entscheidet das Los. Bei ungerader Zahl kommt ein Song ohne Duell weiter.'],
    ['Host', 'Nur der Host schaltet weiter.'],
  ],
  world: [
    ['Ziel', 'Erfülle deinen geheimen Auftrag oder erobere die ganze Welt, je nach Einstellung. Der Auftrag zählt nur in deinem eigenen Zug.'],
    ['Truppen setzen', 'Zu Beginn deines Zuges bekommst du ein Drittel deiner Gebiete als Truppen, mindestens 3. Ein ganzer Kontinent bringt extra, die Zahl steht auf der Karte.'],
    ['Angreifen', 'Greife von einem Gebiet mit mindestens 2 Truppen ein Nachbargebiet an. Du würfelst mit bis zu 3, die Verteidigung mit bis zu 2 Würfeln. Die höchsten werden verglichen, der niedrigere verliert eine Truppe. Bei Gleichstand gewinnt die Verteidigung.'],
    ['Zug beenden', 'Einmal darfst du Truppen über zusammenhängende eigene Gebiete verschieben. Das beendet den Zug.'],
    ['Karten', 'Hast du etwas erobert, bekommst du eine Karte. Drei gleiche oder drei verschiedene Zeichen bringen Truppen: 4, 6, 8, 10, 12, 15, danach je 5 mehr. Mit fünf Karten musst du tauschen.'],
  ],
  chess: [
    ['Ziel', 'Setze den gegnerischen König matt: Er wird angegriffen und kann nicht mehr entkommen.'],
    ['Dein Zug', 'Tippe eine Figur an, dann ein markiertes Feld. Erreicht ein Bauer die letzte Reihe, wird er umgewandelt.'],
    ['Remis', 'Ohne Sieger endet es bei Patt, dreimal gleicher Stellung, 50 Zügen ohne Schlagen oder Bauernzug, zu wenig Figuren oder wenn ihr euch einigt.'],
    ['Uhr', 'Die Uhr läuft ab dem ersten Zug von Weiß. Wer keine Zeit mehr hat, verliert.'],
  ],
  backgammon: [
    ['Ziel', 'Bring alle 15 Steine in dein Heimfeld und würfle sie dann hinaus.'],
    ['Dein Zug', 'Würfle und zieh für jeden Würfel einen Stein. Ein Pasch zählt viermal. Wo zwei oder mehr gegnerische Steine stehen, darfst du nicht hin. Du musst so viele Würfel nutzen wie möglich.'],
    ['Schlagen', 'Ein einzelner Stein kann geschlagen werden. Er landet in der Mitte und muss zuerst zurück ins Spiel.'],
    ['Ende', 'Hinauswürfeln darfst du erst, wenn alle Steine im Heimfeld sind. Bis „Fertig“ kannst du Züge zurücknehmen.'],
  ],
  go: [
    ['Ziel', 'Umschließe mehr Fläche als dein Gegenüber.'],
    ['Dein Zug', 'Tippe einen Schnittpunkt an und bestätige. Steine werden nicht bewegt. Verliert eine Gruppe ihren letzten freien Nachbarpunkt, wird sie geschlagen.'],
    ['Verboten', 'Du darfst dich nicht selbst schlagen und keine frühere Stellung wiederholen.'],
    ['Ende und Punkte', 'Passen beide nacheinander, markiert ihr tote Steine. Jeder Stein und jeder umschlossene Punkt zählt 1. Weiß bekommt zusätzlich Komi, weil Schwarz beginnt.'],
  ],
  shogi: [
    ['Ziel', 'Setze den gegnerischen König matt.'],
    ['Dein Zug', 'Tippe eine Figur an, dann ein markiertes Feld. Die Lesehilfe zeigt Buchstaben zu den Schriftzeichen.'],
    ['Einsetzen', 'Geschlagene Figuren gehören dir. Statt zu ziehen, darfst du eine davon auf ein freies Feld setzen. Nie zwei eigene Bauern in derselben Spalte, und kein Matt durch einen eingesetzten Bauern.'],
    ['Umwandeln', 'In den letzten drei Reihen dürfen die meisten Figuren umgewandelt werden. Sie werden rot und ziehen anders.'],
    ['Ende', 'Viermal dieselbe Stellung ist remis, mit Dauerschach verliert, wer Schach gibt.'],
  ],
  mahjong: [
    ['Ziel', 'Sammle vier Sätze und ein Paar. Ein Satz ist eine Folge aus drei Zahlen einer Farbe, ein Drilling oder ein Vierling.'],
    ['Dein Zug', 'Du ziehst einen Ziegel und wirfst einen ab: antippen, noch einmal antippen.'],
    ['Ansagen', 'Den abgeworfenen Ziegel darfst du nehmen: Chow für eine Folge (nur vom Platz vor dir), Pong für drei gleiche, Kong für vier gleiche. Diese Sätze liegen dann offen.'],
    ['Gewinnen', 'Du brauchst mindestens 3 Faan. Faan gibt es für besondere Hände, zum Beispiel nur Folgen 1, nur Drillinge 3, eine Farbe mit Ehrenziegeln 3, reine Farbe 7. Drachendrillinge und dein eigener Wind zählen je 1.'],
    ['Bezahlen', 'Je mehr Faan, desto mehr Chips. Wer den Siegziegel abgeworfen hat, zahlt doppelt. Ziehst du ihn selbst, zahlen alle doppelt.'],
  ],
  connect: [
    ['Ziel', 'Bring vier eigene Steine in eine Reihe: waagrecht, senkrecht oder schräg.'],
    ['Dein Zug', 'Tippe eine Spalte an. Der Stein fällt auf den untersten freien Platz.'],
    ['Ende', 'Ist das Brett voll, ohne dass jemand vier hat, ist es unentschieden. Bei „Nochmal“ beginnt die andere Person.'],
  ],
  tictactoe: [
    ['Ziel', 'Bring drei eigene Zeichen in eine Reihe: waagrecht, senkrecht oder schräg.'],
    ['Dein Zug', 'Tippe ein freies Feld an. Kreuz beginnt.'],
    ['Ende', 'Sind alle Felder voll, ist es unentschieden. Bei „Nochmal“ beginnt die andere Person.'],
  ],
  checkers: [
    ['Ziel', 'Schlag alle gegnerischen Steine oder sperre sie ein, bis kein Zug mehr geht.'],
    ['Dein Zug', 'Steine ziehen schräg ein Feld vorwärts auf ein freies dunkles Feld. Weiß beginnt.'],
    ['Schlagen', 'Steht ein gegnerischer Stein schräg vor deinem und das Feld dahinter ist frei, springst du darüber. Schlagen ist Pflicht, auch mehrmals hintereinander mit demselben Stein. Gibt es mehrere Möglichkeiten, suchst du dir eine aus.'],
    ['Dame', 'Erreicht ein Stein die letzte Reihe, wird er zur Dame und der Zug endet. Sie zieht und schlägt beliebig weit in alle vier Richtungen und landet direkt hinter dem geschlagenen Stein.'],
    ['Unentschieden', 'Ziehen beide zusammen 30 Mal nur mit Damen, ohne zu schlagen, ist es unentschieden. Ihr könnt euch auch einigen.'],
  ],
  ships: [
    ['Ziel', 'Versenke alle fünf Schiffe der anderen Person, bevor deine untergehen.'],
    ['Aufstellen', 'Zieh deine Schiffe an ihren Platz, Antippen dreht sie. „Mischen“ stellt sie zufällig auf. Schiffe dürfen sich nicht berühren, auch nicht über Eck. Dann auf „Bereit“.'],
    ['Dein Zug', 'Tippe ein Feld an. Ein Punkt ist Wasser, ein roter Punkt ein Treffer. Nach einem Treffer schießt du noch einmal.'],
    ['Versenkt', 'Sind alle Felder eines Schiffs getroffen, siehst du es ganz. Rundherum ist dann sicher Wasser, das markiert die App für dich.'],
  ],
  code: [
    ['Ziel', 'Finde den geheimen Farbcode mit möglichst wenigen Versuchen. Alle raten gleichzeitig denselben Code.'],
    ['Dein Versuch', 'Tippe Farben an und dann auf „Prüfen“. Eine Farbe darf mehrmals vorkommen. Ein Feld antippen löscht es wieder.'],
    ['Hinweise', 'Ein voller Punkt heißt: eine Farbe sitzt am richtigen Platz. Ein Ring heißt: die Farbe kommt vor, aber woanders. Die Punkte verraten nicht, welche Farbe gemeint ist.'],
    ['Ende', 'Es gibt zehn Versuche. Wer am wenigsten braucht, gewinnt. Bei Gleichstand gewinnen alle, die gleich gut waren.'],
  ],
  fives: [
    ['Ziel', 'Sammle in 13 Runden die meisten Punkte.'],
    ['Dein Zug', 'Du würfelst bis zu dreimal. Tippe an, welche Würfel liegen bleiben. Danach trägst du das Ergebnis in ein freies Feld ein, auch wenn es 0 Punkte bringt. Jedes Feld gilt nur einmal.'],
    ['Linke Spalte', 'Es zählen nur die Würfel mit dieser Zahl. Ab 63 Punkten links gibt es 35 Punkte dazu.'],
    ['Rechte Spalte', 'Drilling und Vierling: Summe aller Würfel. Full House 25, kleine Straße (vier in Folge) 30, große Straße (fünf in Folge) 40, fünf Gleiche 50. Chance: Summe aller Würfel.'],
    ['Ansehen', 'Tippe oben auf einen Avatar, um die Karte dieser Person zu sehen.'],
  ],
  roulette: [
    ['Ziel', 'Errate, auf welcher Zahl von 0 bis 36 die Kugel liegen bleibt.'],
    ['Setzen', 'Wähle unten einen Chip und tippe dann Felder an, so viele du willst. Das Rad dreht sich, sobald alle gesetzt haben.'],
    ['Gewinne', 'Eine Zahl zahlt 35:1. Ein Dutzend (1–12, 13–24, 25–36) zahlt 2:1. Rot, Schwarz, Gerade, Ungerade, 1–18 und 19–36 zahlen 1:1.'],
    ['Die Null', 'Bei 0 gewinnt nur, wer auf 0 gesetzt hat. Das ist der Vorteil der Bank.'],
  ],
  gems: [
    ['Ziel', 'Bring mindestens fünf gleiche Steine in eine Gruppe, waagrecht oder senkrecht verbunden. Alle spielen gleichzeitig, jede Person für sich.'],
    ['Drehen', 'Wähle den Einsatz und dreh. Gewinnende Steine verschwinden, neue fallen nach. Das geht weiter, bis nichts mehr gewinnt.'],
    ['Faktor', 'Jedes Nachfallen erhöht den Faktor um eins. Er gilt für alle Gewinne in diesem Schritt.'],
    ['Freispiele', 'Ab drei Bonus-Ziegeln (中) gibt es 6 Freispiele. Dort wächst der Faktor über alle Drehungen weiter. Drei weitere Ziegel bringen 3 mehr, höchstens sind es 15.'],
    ['Quote', 'Über sehr viele Drehungen kommen etwa 97 % der Einsätze zurück. Eine Drehung bringt höchstens das 1.000-Fache.'],
  ],
  rings: [
    ['Ziel', 'Fülle drei Ringe und nimm den Gewinn mit, bevor der Totenkopf ihn auffrisst. Alle spielen gleichzeitig, jede Person für sich.'],
    ['Drehen', 'Jede Drehung kostet den Einsatz. Wasser füllt ein Feld im inneren Ring, Erde im mittleren, Feuer im äußeren. Wind tut nichts.'],
    ['Totenkopf', 'Jeder Ring verliert ein Feld.'],
    ['Auszahlen', 'Von jedem Ring zählt das letzte volle Feld, mal Einsatz. Du kannst jederzeit alles auszahlen, dann sind die Ringe leer. Ein voller Ring zahlt von selbst.'],
    ['Einsatz', 'Er bleibt gleich, solange etwas in den Ringen liegt. Wer immer im besten Moment aufhört, bekommt etwa 97 % zurück.'],
  ],
  chicken: [
    ['Ziel', 'Bring das Huhn möglichst weit über die Straße und zahl aus, bevor ein Auto kommt. Alle spielen gleichzeitig, jede Person für sich.'],
    ['Dein Lauf', 'Mit „Los“ zahlst du den Einsatz und gehst auf die erste Spur. Jede weitere Spur erhöht den Gewinn, kostet aber nichts mehr.'],
    ['Auszahlen', 'Du kannst nach jeder Spur auszahlen. Erwischt dich ein Auto, ist der Einsatz weg. Auf der letzten Spur wird von selbst ausgezahlt.'],
    ['Schwierigkeit', 'Pro Spur kommst du bei Leicht mit 96 % heil an, bei Mittel mit 88 %, bei Schwer mit 80 % und bei Wild mit 60 %. Die Quote ist überall gleich: höchstens 97 %, egal wann du aufhörst.'],
  ],
};
