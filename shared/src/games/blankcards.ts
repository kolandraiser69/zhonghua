/**
 * Eigene Karten für Lückenfüller, bisher nur Deutsch. `_` ist eine Lücke.
 * Antworten stehen im Nominativ, darum brauchen Fragen Lücken, in die der Nominativ passt („wie _“, „ist _“, nach Doppelpunkt).
 * Frech ist gut. Keine Witze über Herkunft, Religion, Geschlecht, Behinderung oder echte Personen, keine fremden Karten.
 */
const lines = (text: string): string[] => text.trim().split('\n');

export const QUESTIONS = lines(`
Mein Geheimrezept gegen Kater: _.
Nichts ist so romantisch wie _.
Was riecht hier so komisch? _.
Es war nicht der Gärtner. Es war _.
Mein Therapeut sagt, mein größtes Problem ist _.
Neu im Supermarkt, direkt neben der Kasse: _.
Das Letzte, was man auf einer Beerdigung sehen will: _.
Der wahre Grund, warum ich zu spät bin: _.
Was liegt seit drei Jahren hinter meinem Sofa? _.
Der erste Satz in meinem Datingprofil: _.
Omas streng gehütetes Geheimnis: _.
Die Durchsage im Zug: „Grund für die Verspätung ist _.“
Was habe ich mir um drei Uhr nachts im Internet bestellt? _.
Das Motto unserer nächsten Party: _.
Im Kleingedruckten stand es doch: _ inklusive.
Was hat mich gestern in der Dusche zum Weinen gebracht? _.
Die Wissenschaft ist ratlos. Schuld ist offenbar _.
Mein erster Gedanke am Morgen: _.
Achtung, dieses Produkt kann Spuren enthalten. Zum Beispiel: _.
Was fehlt jeder guten Hochzeit? _.
Platz eins meiner peinlichsten Erinnerungen: _.
Das Geheimnis einer langen Beziehung ist _.
Der Chef hat eine Überraschung für das ganze Team: _.
Was steht wirklich auf Seite zwei meines Lebenslaufs? _.
Heute im Museum für moderne Kunst: _.
Was hört man nachts aus der Wohnung über mir? _.
Ein Wort, das meine Kochkünste beschreibt: _.
Wenn ich reich bin, gönne ich mir jeden Tag nur eins: _.
Warum darf ich nicht mehr ins Schwimmbad? _.
Neue Sportart bei Olympia: _.
Das schlechteste Geschenk aller Zeiten: _.
Was tröstet mich, wenn niemand zurückschreibt? _.
Die Polizei sucht Zeugen. Zuletzt gesehen wurde _.
Meine größte Schwäche ist _.
Im Wellnesshotel gibt es jetzt eine neue Behandlung: _.
Was habe ich beim Umzug absichtlich vergessen? _.
Die letzten Worte des Kapitäns: „Keine Sorge, das ist nur _.“
Wofür würde ich um fünf Uhr morgens aufstehen? _.
Mein Beitrag zum Buffet: _.
Was macht jede Videokonferenz besser? _.
Der neue Duft für mutige Menschen: „_“.
Gute Nachricht: Wir haben WLAN. Schlechte Nachricht: _.
Die Ärztin schaut lange aufs Röntgenbild und sagt: „Das da ist _.“
Was versteckt die Nachbarin im Keller? _.
Das nächste große Ding nach künstlicher Intelligenz: _.
Mein Haustier hat mir etwas vor die Tür gelegt: _.
Was denkt mein Handy über mich? „_, schon wieder.“
Kein Urlaub ohne diese eine Sache: _.
Ich habe drei Hobbys: Essen, Schlafen und _.
Der Elternabend eskalierte. Auslöser war _.
Titel meiner Autobiografie: „_ und andere Fehler“.
Erst kam _, dann kam _, dann kam die Feuerwehr.
Mein Leben ist eine Mischung aus Kaffee, _ und _.
Das Rezept ist einfach: _, dazu ein Hauch Zimt und zum Schluss _.
Neuer Film im Kino: „_ gegen _“.
Am Anfang dachte ich, es ist Liebe. Dann merkte ich, es ist nur _.
Tagsüber: _. Nachts: _.
Schritt eins: _. Schritt zwei: _. Schritt drei: Reichtum.
`);

export const ANSWERS = lines(`
Eine Gans mit Aggressionsproblemen
Ein Toaster, der nachts leise meinen Namen sagt
Kalte Pizza zum Frühstück
Der Hausmeister im Bademantel
Eine sehr feuchte Umarmung
Mein Ex in Badelatschen
Tante Gerdas Eierlikör
Ein halb aufgegessener Döner im Handschuhfach
Passiv-aggressive Zettel im Treppenhaus
Eine Runde Nacktyoga
Der letzte saubere Löffel
Ein Praktikant, der alles weiß
Socken in Sandalen
Drei Waschbären in einem Trenchcoat
Ungefragtes Gitarrenspiel am Lagerfeuer
Ein Furz im Aufzug
Schamhaare in der Seife
Ein Schnitzel, groß wie ein Klodeckel
Meine Mutter mit dem Megafon
Ein Schweigekloster mit Karaokebar
Das Bällebad der Autobahnraststätte
Ein viel zu ehrliches Kind
Eine Sprachnachricht von elf Minuten
Der Geruch von Fischstäbchen
Ein Whirlpool voller Kartoffelsalat
Mundgeruch mit Persönlichkeit
Ein Eichhörnchen auf Koffein
Die Steuererklärung von 2014
Ein Kuss mit Knoblauch
Onkel Horst nach dem vierten Bier
Ein Gebiss im Wasserglas
Absolute Planlosigkeit
Ein Lama im Fahrstuhl
Schlechter Sex mit guter Musik
Eine Präsentation über meine Gefühle
Ein Tanga aus Frischhaltefolie
Unbezahlte Überstunden
Ein eingewachsener Zehennagel
Das eine Bier zu viel
Ein Nacktmull namens Günther
Heimlich in den Pool pinkeln
Die Küchenmaschine meiner Schwiegermutter
Ein Clown, der nicht mehr lacht
Eine Polonaise ohne Ende
Rückenhaare im Sonnenuntergang
Ein Bausparvertrag
Lauwarmer Glühwein im Juli
Ein unerwartet weicher Bauch
Die Exfreundin meines Zahnarztes
Eine Pfandflasche mit fragwürdigem Inhalt
Ein Heiratsantrag beim Elternabend
Eine Familienpackung Abführmittel
Ein Selbstgespräch, das ich verloren habe
Der Mann, der immer „Mahlzeit“ sagt
Ein Bidet mit zu viel Druck
Der Laubbläser am Sonntagmorgen
Kontrollierter Kontrollverlust
Eine Taube mit Monatskarte
Mein Suchverlauf
Ein Swingerclub mit Filterkaffee
Ein Kater, der drei Tage bleibt
Ein sehr kleiner Cowboyhut
Schweißflecken in Herzform
Ein Gartenzwerg mit Geheimnissen
Eine Massage von jemandem mit kalten Händen
Der Moment, in dem das Klopapier ausgeht
Ein Hamster mit Führerschein
Ein Tattoo mit Rechtschreibfehler
Zwanzig Minuten Smalltalk über das Wetter
Erotische Fanfiction über Verkehrsschilder
Ein Mops im Anzug
Eine Thrombosestrumpfhose in Rot
Ein leeres Glas Schokocreme mit Löffelspuren
Blinder Aktionismus
Ein Mittagsschlaf von sechs Stunden
Ein Bewerbungsfoto aus der Disco
Der Duft von nassem Hund
Ein Dudelsack um Mitternacht
Eine Gurke mit Absichten
Das dritte Frühstück
Ein Seitensprung mit Muskelkater
Die Resterampe der Evolution
Ein Kaktus zum Kuscheln
Ein Vortrag über Schimmel
Lautes Atmen am Telefon
Eine Ente, die alles gesehen hat
Der Notausgang
Ein Sack voller Ausreden
Der WG-Putzplan
Ein Hexenschuss beim Vorspiel
Eine Tupperdose ohne Deckel
Drei Liter Sangria
Der unverdiente Pokal
Ein Hai mit Zahnspange
Eine geplatzte Hose auf der Tanzfläche
Ein Leberwurstbrot als Liebesbeweis
Das Nudelsieb als Helm
Meine innere Raupe
Ein Date im Baumarkt
Kompletter Realitätsverlust
Eine Bademeisterin mit Trillerpfeife
Der hässliche Pulli von Weihnachten
Ein Fußbad in Gemüsebrühe
Stille Verzweiflung
Eine Nacktschnecke im Salat
Eine Midlife-Crisis mit Cabrio
Ein Stripper, der Rabattmarken sammelt
Der Hund, der mich besser kennt als mein Arzt
Ein Zungenkuss mit Brackets
Eine Verschwörung der Zimmerpflanzen
Ein Wasserbett mit Loch
Ein alter Kaugummi unter dem Tisch
Das Handy im Klo
Spontanes Weinen im Möbelhaus
Eine Katze, die mich verachtet
Ein Trinkspiel ohne Regeln
Ein Bärenkostüm im August
Ein Lachen, das wie ein Esel klingt
Der Kellner, der sich nichts aufschreibt
Alle vier Staffeln an einem Tag
Ein Liebesbrief vom Finanzamt
Ein Käsefondue im Bett
Eine Unterhose von gestern
Ein Vegetarier am Mettigel
Die ganze Wahrheit
Ein Schrei in ein Kissen
Eine Banane im falschen Moment
Das Fitnessstudio, das ich nur bezahle
Ein Alpaka in der Pubertät
Heiße Luft
Ein Kindergeburtstag ohne Kinder
Ein Stück Seife am Seil
Dirty Talk auf Beamtendeutsch
Die Nachbarn beim Zuhören
Ein Wackeldackel mit Burn-out
Ein Krokodil im Planschbecken
Ein Reizdarm auf Weltreise
Selbst gebrannter Schnaps
Eine Zugfahrt neben der Toilette
Ein Orgasmus um Punkt 20 Uhr
Ein Brötchen mit Haar
Ein Rentner auf Inlineskates
Das Passwort „Passwort“
Der dümmste Plan der Welt
Ein peinliches Schweigen
Ein Gruppenfoto ohne mich
Ein Hut aus Alufolie
Ein Schluckauf beim Jawort
Ein Rucksack voller Bratwürste
Der Mann vom Schlüsseldienst
Eine Zecke mit Ambitionen
Ein Bauchnabel voller Fusseln
Meine ungenutzte Geige
Ein Smoking aus Klettverschluss
Ein Staubsauger mit Eigenleben
Eine romantische Mandelentzündung
Ein Telefonat mit der Hotline
Warmes Dosenbier
Ein FKK-Strand im November
Der Kollege, der allen antwortet
Ein sprechender Klodeckel
Eine Wärmflasche mit Trennungsangst
Eine Diät, die um zehn Uhr endet
Peinliche Tanzvideos
Der Oktopus im Ruhestand
Ein Kettensägenkurs für Paare
Drei Tage ohne Dusche
Ein Knutschfleck vom Staubsauger
Ein Wellensittich, der petzt
Das Kleingeld in der Sofaritze
Ein Gruppenchat mit 412 neuen Nachrichten
Eine Runde Mitleid
Ein Butterbrot, das auf die falsche Seite fällt
Ein sehr enger Neoprenanzug
Der Geist meiner Topfpflanze
Ein Ständer im Bus
Ein Einhorn mit Mundgeruch
Gefährliches Halbwissen
Der Moment, in dem alle „Happy Birthday“ singen
Eine Pinzette und viel Zeit
Ein Kreuzfahrtschiff voller Animateure
Eine Woche Funkloch
Mein zukünftiges Ich mit Vorwürfen
Ein Whisky, älter als mein Vermieter
Ein Zaubertrick, der schiefgeht
Eine Schaufel und keine Fragen
Ein Pinguin, der sich verlaufen hat
Die Unterwäsche mit dem Loch
Der kleinste gemeinsame Nenner
Eine Überdosis Lavendel
Ein Biss in die Zwiebel
Ein Rasenmäherrennen
Der Raum mit dem komischen Geräusch
Der Wille zum Mittagessen
Ein Blind Date mit meinem Cousin
Eine Wurst mit Diplom
`);
