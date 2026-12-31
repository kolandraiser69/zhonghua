/**
 * Fragen für das Lügenquiz, nur auf Deutsch.
 * Frage | richtige Antwort | Stichwörter, an denen eine erfundene Antwort als richtig erkannt wird | zwei Ersatzlügen
 */
const LINES = `
Was ist das Nationaltier von Schottland? | Das Einhorn | einhorn | Der Dachs ; Das Hochlandrind
Welche Form hat der Kot von Wombats? | Würfel | würfel, eckig, quadrat | Spiralen ; Herzen
Welches Lebensmittel verdirbt praktisch nie? | Honig | honig | Knäckebrot ; Senf
Als was wurde Ketchup um 1830 in den USA verkauft? | Als Medizin | medizin, arznei, medikament, heilmittel | Als Haarkur ; Als Lederfarbe
Was ist die Banane botanisch gesehen? | Eine Beere | beere | Eine Wurzel ; Ein Gras
Was ist die Erdbeere botanisch gesehen? | Eine Sammelnussfrucht | nuss | Eine Rübe ; Eine Blüte
Welches Tier hat blaues Blut, das die Medizin für Tests auf Bakteriengifte nutzt? | Der Pfeilschwanzkrebs | pfeilschwanz | Der Blauwal ; Der Eisvogel
Wovor fürchtet man sich bei Coulrophobie? | Vor Clowns | clown | Vor Gardinen ; Vor Farben
Wovor fürchtet man sich bei Trypophobie? | Vor Löchern | loch, löcher | Vor Tropfen ; Vor Dreiecken
Wovor fürchtet man sich bei Triskaidekaphobie? | Vor der Zahl 13 | 13, dreizehn | Vor Fahrrädern ; Vor Freitagen
Wovor fürchtet man sich bei Arachibutyrophobie? | Vor Erdnussbutter am Gaumen | erdnuss | Vor Spinnen im Bett ; Vor weicher Butter
Wovor fürchtet man sich bei Pogonophobie? | Vor Bärten | bart, bärte | Vor Hüpfbällen ; Vor Ponys
Wovor fürchtet man sich bei Hippopotomonstrosesquippedaliophobie? | Vor langen Wörtern | wort, wörter | Vor Nilpferden ; Vor Monstern
Welche Farbe hat die Haut von Eisbären unter dem Fell? | Schwarz | schwarz | Rosa ; Hellblau
Gegen wen führte das australische Militär 1932 einen Krieg, den es verlor? | Gegen Emus | emu | Gegen Kaninchen ; Gegen Neuseeland
Wovon wimmelt es auf der japanischen Insel Okunoshima? | Von Kaninchen | kaninchen, hase | Von Füchsen ; Von Schlangen
Wovon wimmelt es auf der japanischen Insel Aoshima? | Von Katzen | katze | Von Affen ; Von Krabben
Was überflutete 1919 die Straßen von Boston? | Melasse | melasse, sirup | Milch ; Tinte
Was überflutete 1814 mehrere Straßen in London? | Bier | bier | Gin ; Kleister
Was verlor ein Frachtschiff 1992 im Pazifik, sodass es jahrelang an Strände gespült wurde? | Badeenten | ente | Turnhosen ; Gartenzwerge
Warum schossen Leute in englischen Städten früher Erbsen an fremde Fenster? | Um die Bewohner zu wecken | weck, aufwach, aufsteh | Um Tauben zu füttern ; Um einen Antrag zu machen
Was befiel 1518 Hunderte Menschen in Straßburg? | Die Tanzwut | tanz | Der Lachkrampf ; Der Dauerschluckauf
Womit wuschen die alten Römer ihre Wäsche? | Mit Urin | urin, pipi, pisse | Mit Olivenöl ; Mit Wein
Womit radierte man, bevor es Radiergummis gab? | Mit Brot | brot | Mit Käserinde ; Mit Bienenwachs
Wofür war Luftpolsterfolie ursprünglich gedacht? | Als Tapete | tapete, wand | Als Schwimmhilfe ; Als Regenmantel
Was schmolz einem Ingenieur in der Tasche und brachte ihn auf die Mikrowelle? | Ein Schokoriegel | schoko | Ein Käsebrot ; Eine Kerze
Was machen Seeotter oft beim Schlafen? | Sie halten Pfötchen | pfötchen, pfote, hände, händchen, hand | Sie schnarchen im Chor ; Sie drehen sich im Kreis
Was schenkt ein Eselspinguin seiner Angebeteten? | Einen Kieselstein | stein, kiesel | Einen Tintenfisch ; Eine Feder
Womit schmecken Schmetterlinge? | Mit den Füßen | fuß, füße, füßen, bein | Mit den Flügeln ; Mit den Augen
Womit können manche Schildkröten unter Wasser zusätzlich atmen? | Mit dem Hintern | hintern, popo, arsch, after, kloake | Mit dem Panzer ; Mit den Ohren
Wofür klettert ein Faultier etwa einmal pro Woche vom Baum? | Für den Gang aufs Klo | klo, kack, kot, geschäft, toilette, scheiß | Zum Baden ; Zum Streiten
Welche Farbe hat die Zunge eines Chow-Chows? | Blau | blau | Weiß ; Gelb
Welches Tier hat Fingerabdrücke, die denen von Menschen zum Verwechseln ähneln? | Der Koala | koala | Der Waschbär ; Der Maulwurf
Welches Land hat als einziges keine viereckige Flagge? | Nepal | nepal | Bhutan ; Tonga
Auf der Flagge welches Landes ist ein Sturmgewehr zu sehen? | Mosambik | mosambik | Paraguay ; Turkmenistan
Welches Land hat mehr Pyramiden als Ägypten? | Sudan | sudan | Peru ; Libyen
Wie heißt die Hauptstadt von Burkina Faso? | Ouagadougou | ouagadougou, wagadugu | Bobo-Bassa ; Timbakunda
Wie heißt die Hauptstadt von Palau? | Ngerulmud | ngerulmud | Palikoro ; Balalau
Wovon darf man in der Schweiz nicht nur eines halten, weil es sonst einsam wird? | Meerschweinchen | meerschwein, meersau | Murmeltiere ; Goldhamster
Was darf man seit 1992 nicht nach Singapur einführen? | Kaugummi | kaugummi | Trillerpfeifen ; Konfetti
Womit bezahlten die Azteken? | Mit Kakaobohnen | kakao | Mit Papageienfedern ; Mit Chilischoten
Was nimmt eine italienische Bank als Sicherheit für Kredite an? | Parmesan | parmesan, käse | Olivenbäume ; Vespas
Nach wem ist die Funktechnik Bluetooth benannt? | Nach einem Wikingerkönig | wikinger, könig, harald | Nach einem Zahnarzt ; Nach einem Hai
Was bedeutet das Wort Karaoke wörtlich? | Leeres Orchester | orchester | Mutiger Vogel ; Geliehene Stimme
Was bedeutet Orang-Utan wörtlich? | Waldmensch | wald | Roter Onkel ; Langer Arm
Was bedeutet Vermicelli wörtlich? | Würmchen | wurm, würm | Engelshaar ; Fädchen
Was bedeutet Tiramisu wörtlich? | Zieh mich hoch | hoch, zieh | Süßer Traum ; Noch ein Stück
Wie heißt der große Panda auf Chinesisch wörtlich? | Große Bärenkatze | katze | Dicker Bambusmönch ; Schwarzweißer Onkel
Wie heißt der Computer auf Chinesisch wörtlich? | Elektrisches Gehirn | gehirn, hirn | Rechnende Kiste ; Kluger Blitz
Wie heißt die Giraffe auf Chinesisch wörtlich? | Langhalshirsch | hirsch, reh | Turmpferd ; Wolkenkuh
Wie heißt der Truthahn auf Chinesisch wörtlich? | Feuerhuhn | feuer | Kaiserente ; Donnervogel
Was macht man beim japanischen Tsundoku? | Bücher kaufen und nie lesen | buch, bücher | Im Stehen schlafen ; Fremde Hunde streicheln
Was bedeutet das japanische Wort kuchisabishii wörtlich? | Einsamer Mund | mund | Müder Löffel ; Trauriger Reis
Was essen viele in Japan an Weihnachten? | Frittiertes Hähnchen | hähnchen, huhn, hühn, chicken, poulet | Pizza mit Mais ; Kalte Würstchen
Welches Obst ist in vielen Hotels in Südostasien verboten, weil es so stinkt? | Durian | durian, stinkfrucht | Papaya ; Brotfrucht
Welches Tier war das Maskottchen der Winterspiele 1984 in Sarajevo? | Ein Wolf | wolf | Ein Bär ; Ein Steinbock
Worauf wurde bei Olympia 1900 geschossen? | Auf lebende Tauben | taube | Auf Melonen ; Auf Zylinderhüte
Wofür gab es bei Olympia bis 1948 ebenfalls Medaillen? | Für Kunst | kunst, malerei, malen, gemälde, musik, literatur, architektur, bildhauer | Für Kochen ; Für Schach
Welches Kinderspiel war bis 1920 olympisch? | Tauziehen | tauziehen, seilziehen | Sackhüpfen ; Verstecken
Auf welchem Planeten dauert ein Tag länger als ein Jahr? | Venus | venus | Uranus ; Mars
Wonach riecht der Weltraum laut Astronauten? | Nach verbranntem Steak | steak, fleisch, metall, grill | Nach nassem Hund ; Nach Zimt
Was regnet es vermutlich auf Neptun? | Diamanten | diamant | Glasperlen ; Rost
Welcher Planet würde im Wasser schwimmen? | Saturn | saturn | Merkur ; Mars
Welche Tiere flogen 1947 als erste ins Weltall? | Fruchtfliegen | fliege | Mäuse ; Goldfische
Was schmuggelte ein Astronaut 1965 mit ins All? | Ein Sandwich | sandwich, brot | Eine Maus ; Eine Mundharmonika
Welche drei Tiere flogen 1783 im Heißluftballon? | Schaf, Ente und Hahn | schaf | Hund, Katze und Maus ; Ziege, Gans und Igel
Welches Tier hat waagerechte, fast rechteckige Pupillen? | Die Ziege | ziege | Der Gecko ; Die Eule
Wo sitzen bei Grillen die Ohren? | An den Vorderbeinen | bein | Am Hinterleib ; Unter den Flügeln
Was spritzt die Krötenechse Angreifern aus den Augen? | Blut | blut | Säure ; Klebstoff
Was machen manche Seegurken, wenn sie angegriffen werden? | Sie schleudern ihre Eingeweide heraus | eingeweide, innereien, darm, organe | Sie pfeifen ; Sie stellen sich als Stein vor
Was haben Kühe laut einer britischen Studie? | Beste Freunde | freund | Lieblingslieder ; Heimweh
Was tun Ratten, wenn man sie kitzelt? | Sie lachen | lach, kicher | Sie niesen ; Sie schlafen ein
Welches Gemüse wuchs 1995 als erstes im Weltall? | Die Kartoffel | kartoffel | Die Gurke ; Der Kohlrabi
Welche Farbe hatten viele der frühen angebauten Möhren? | Lila | lila, violett, purpur | Weiß ; Blau
Was überwachte die erste Webcam der Welt? | Eine Kaffeemaschine | kaffee | Einen Goldfisch ; Einen Parkplatz
Welches Tier steckte 1947 in einem Computer und wurde als Bug ins Logbuch geklebt? | Eine Motte | motte, falter | Eine Kakerlake ; Eine Spinne
Wie heißt die Plastikspitze am Schnürsenkel? | Pinke | pinke, benadelung | Zwickel ; Stöpsling
Wie nennt man den Geruch von Regen auf trockener Erde? | Petrichor | petrichor | Humidor ; Pluvium
Wie heißt die kleine Rinne zwischen Nase und Oberlippe? | Philtrum | philtrum | Labiolus ; Nasalin
Wie heißt Magenknurren in der Fachsprache? | Borborygmus | borborygm | Gastrofonie ; Rumoritis
Welcher Buchstabe kommt in keinem Namen eines US-Bundesstaats vor? | Q | q | X ; Z
Was zeigt ein bekanntes Museum in Zagreb? | Andenken an zerbrochene Beziehungen | beziehung, trennung, ex, liebe, herz | Misslungene Kuchen ; Verlorene Handschuhe
Was sammelt ein Museum in Reykjavik? | Penisse | penis, phallus, schwanz, pimmel, glied | Vulkanasche in Dosen ; Elfenmützen
Was trägt man bei einer berühmten Weltmeisterschaft in Finnland? | Die Ehefrau | frau | Einen Elch ; Einen Saunaofen
Was wirft man bei einer anderen Weltmeisterschaft in Finnland? | Handys | handy, telefon, mobiltelefon | Gefrorene Fische ; Gummienten
Was rollt jedes Jahr einen Hügel in England hinunter, und alle rennen hinterher? | Ein Käselaib | käse | Ein Bierfass ; Ein Traktorreifen
Womit bewerfen sich die Leute jedes Jahr im spanischen Buñol? | Mit Tomaten | tomate | Mit Mehl ; Mit Paella
Womit bewerfen sich die Leute beim Karneval im italienischen Ivrea? | Mit Orangen | orange | Mit Spaghetti ; Mit Mozzarella
Welches Tier war jahrelang Ehrenbürgermeister von Talkeetna in Alaska? | Eine Katze | katze, kater | Ein Elch ; Ein Schlittenhund
Welches Tier hat einen hohen Rang in der norwegischen Königsgarde? | Ein Pinguin | pinguin | Ein Rentier ; Ein Lachs
Welches Tier wurde 1386 in Frankreich vor Gericht gestellt und verurteilt? | Ein Schwein | schwein, sau | Ein Hahn ; Ein Maulwurf
`;

export interface QuizFact {
  question: string;
  truth: string;
  keys: string[];
  spare: string[];
}
export const QUIZ_FACTS: readonly QuizFact[] = LINES.trim()
  .split('\n')
  .map((line) => {
    const [question, truth, keys, spare] = line.split('|').map((part) => part.trim());
    return { question: question!, truth: truth!, keys: keys!.split(',').map((k) => k.trim()), spare: spare!.split(';').map((s) => s.trim()) };
  });
