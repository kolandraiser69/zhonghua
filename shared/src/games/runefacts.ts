/**
 * Fragen zur Welt von Runeterra, selbst geschrieben, nur auf Deutsch. Inoffiziell, ohne Bilder oder Texte von Riot Games.
 * Frage | richtige Antwort | drei falsche
 */
const LINES = `
Aus welcher Region stammt Garen? | Demacia | Noxus ; Piltover ; Ionia
Wie heißt Garens Schwester? | Lux | Quinn ; Fiora ; Shyvana
Was muss Lux in Demacia lange verbergen? | Ihre Magie | Ihre Herkunft aus Noxus ; Ihren Adler ; Eine Krankheit
Welches Gestein nutzt Demacia, um Magie zu dämpfen? | Petrizit | Wahres Eis ; Hextech-Kristall ; Basalt
Wer führt in Demacia den Aufstand der Magier an? | Sylas | Ryze ; Galio ; Swain
Wessen Blut trägt Shyvana in sich? | Das eines Drachen | Das eines Wolfs ; Das eines Dämons ; Das eines Riesen
Wer tötete Vaynes Eltern? | Eine Dämonin | Ein Werwolf ; Soldaten aus Noxus ; Ein Vampir
Wie heißt Quinns Adler? | Valor | Skaarl ; Tibbers ; Willump
Womit kämpft Fiora? | Mit einem Rapier | Mit einer Axt ; Mit einer Armbrust ; Mit einem Kriegshammer
Was ist Galio? | Ein steinerner Koloss | Ein Golem aus Eis ; Ein Drache ; Ein Geisterritter
Was weckt Galio zum Leben? | Magie in seiner Nähe | Vollmond ; Ein Hornsignal ; Blut
Wer war Poppys alter Freund Orlon? | Ein Anführer der ersten Demacianer | Ein Pirat aus Bilgewasser ; Ein Koch aus Piltover ; Ein Uhrmacher aus Zhaun
Was sucht Poppy? | Einen Helden für ihren Hammer | Ihren Bruder ; Eine Weltrune ; Den Weg zum Mond
Wer stürzte Boram Darkwill und übernahm die Macht in Noxus? | Swain | Darius ; Sion ; Vladimir
Wer trägt den Titel „Hand von Noxus“? | Darius | Draven ; Swain ; Kled
Wer ist der Bruder von Darius? | Draven | Talon ; Garen ; Sion
Wofür ist Draven in Noxus berühmt? | Für Hinrichtungen als Schau | Für seine Gedichte ; Für Kochkunst ; Für Brückenbau
Welcher Vogel gehört zu Swain? | Der Rabe | Der Adler ; Die Eule ; Der Geier
Wer ist Katarinas Schwester? | Cassiopeia | LeBlanc ; Riven ; Samira
In welches Wesen wurde Cassiopeia halb verwandelt? | In eine Schlange | In eine Spinne ; In eine Katze ; In einen Fisch
Was trägt Riven zerbrochen bei sich? | Ihr Runenschwert | Ihren Schild ; Eine Krone ; Eine Laterne
Welchem Geheimbund gehört LeBlanc an? | Der Schwarzen Rose | Den Solari ; Dem Orden der Schatten ; Den Kinkou
Wie heißt Kleds Reittier? | Skaarl | Valor ; Borstig ; Pix
Wer wurde nach seinem Tod von Noxus wiedererweckt, um weiterzukämpfen? | Sion | Darius ; Urgot ; Talon
Welche Magie beherrscht Vladimir? | Blutmagie | Eismagie ; Windmagie ; Zeitmagie
Was war Urgot, bevor er nach Zhaun kam? | Henker in Noxus | Fischer in Bilgewasser ; Priester in Targon ; Händler in Piltover
Wer errichtete die Unsterbliche Bastion? | Mordekaiser | Azir ; Viego ; Jarvan III.
Wie heißt Annies Bär? | Tibbers | Willump ; Volibear ; Bruno
Wonach giert Briar? | Nach Blut | Nach Gold ; Nach Büchern ; Nach Schlaf
Wer ist Mels Mutter in der Serie „Arcane“? | Ambessa | Cassandra ; Grayson ; Babette
Wen soll Yasuo ermordet haben, obwohl er unschuldig war? | Den Ältesten Souma | Den Schattenmeister Zed ; Den Ninja Shen ; Den Mönch Lee Sin
Wie heißt Yasuos Bruder? | Yone | Zed ; Kayn ; Jhin
Welches Element lenkt Yasuo? | Wind | Feuer ; Wasser ; Erde
Woraus gewinnt Irelia die Kunst, mit der sie Klingen lenkt? | Aus einem alten Tanz | Aus einem Zauberbuch ; Aus Hextech ; Aus einem Pakt mit Dämonen
Welchem Orden gehören Shen und Kennen an? | Den Kinkou | Den Lunari ; Der Schwarzen Rose ; Den Solari
Wer führt den Orden der Schatten? | Zed | Shen ; Talon ; Yone
Von welcher Zahl ist Jhin besessen? | Vier | Sieben ; Drei ; Dreizehn
Als was sieht Jhin seine Morde? | Als Kunst | Als Opfergabe ; Als Arbeit ; Als Rache
Wie viele Schwänze hat Ahri? | Neun | Sieben ; Drei ; Zwölf
Zu welchem Volk gehören Xayah und Rakan? | Zu den Vastaya | Zu den Yordles ; Zu den Trollen ; Zu den Eisgeborenen
Welche Schwertkunst lehrt Master Yi? | Wuju | Kinkou ; Iaido ; Hextech
Wer ist Wukongs Lehrer? | Master Yi | Lee Sin ; Shen ; Udyr
Welchen Sinn hat Lee Sin verloren? | Das Augenlicht | Das Gehör ; Den Geruch ; Den Geschmack
Was leitet Sett in Ionia? | Kampfgruben | Ein Kloster ; Eine Bibliothek ; Eine Werft
Wie heißt die lebende Sense, mit der Kayn ringt? | Rhaast | Aatrox ; Varus ; Naafiri
Wozu gehören Aatrox, Varus und Rhaast? | Zu den Düsteren | Zu den Aspekten ; Zu den Yordles ; Zu den Halbgöttern
In welcher Waffe war Varus gefangen? | In einem Bogen | In einem Schwert ; In einem Speer ; In einer Axt
In welche Tiere fuhr Naafiri? | In Hunde der Wüste | In Raben ; In Ratten ; In Haie
Womit zaubert Hwei? | Mit Farbe und Pinsel | Mit einer Flöte ; Mit Würfeln ; Mit Spiegeln
Was ist Lillia? | Halb Mädchen, halb Reh | Halb Mädchen, halb Fuchs ; Ein Geist im Spiegel ; Eine Puppe
Wie heißt die Schwester von Vi? | Jinx | Caitlyn ; Ekko ; Seraphine
Wie hieß Jinx als Kind? | Powder | Ruby ; Sky ; Mylo
Wer zieht Jinx in der Serie „Arcane“ groß, nachdem sie Vi verliert? | Silco | Vander ; Singed ; Viktor
Wie heißt die Droge in der Serie „Arcane“? | Schimmer | Nebel ; Funken ; Traumstaub
Aus welcher Familie stammt Caitlyn? | Kiramman | Ferros ; Medarda ; Laurent
Was trägt Vi an den Händen? | Hextech-Handschuhe | Eiserne Krallen ; Zwei Pistolen ; Ringe aus Eis
Welche Stadt liegt unter Piltover? | Zhaun | Bilgewasser ; Icathia ; Nazumah
Was kann Ekko mit seiner Erfindung? | Die Zeit zurückdrehen | Unsichtbar werden ; Fliegen ; Gedanken lesen
Wer machte Warwick zum Ungeheuer? | Singed | Heimerdinger ; Dr. Mundo ; Jayce
Welchem Volk gehört Heimerdinger an? | Den Yordles | Den Vastaya ; Den Menschen ; Den Trollen
In was verwandelt sich Jayces Hammer? | In eine Kanone | In einen Schild ; In ein Boot ; In eine Säge
Für welche Familie arbeitet Camille? | Ferros | Kiramman ; Medarda ; Glasc
Was ersetzte nach und nach Oriannas Körper? | Ein Uhrwerk | Kristall ; Eis ; Holz
Aus welcher Region stammt der magische Handschuh von Ezreal? | Shurima | Freljord ; Ionia ; Ixtal
Womit verbinden die Menschen in Zhaun Janna? | Mit frischem Wind | Mit Regen ; Mit Feuer ; Mit Schlaf
Was ist Twitch? | Eine Ratte | Ein Maulwurf ; Ein Marder ; Eine Fledermaus
Woraus besteht Zac? | Aus Schleim | Aus Schrott ; Aus Sand ; Aus Rauch
Wofür hält sich Dr. Mundo? | Für einen Arzt | Für einen König ; Für einen Künstler ; Für einen Gott
Womit beschäftigt sich Ziggs am liebsten? | Mit Bomben | Mit Gift ; Mit Uhren ; Mit Blumen
Wer ist die letzte Überlebende der drei Schwestern aus dem Freljord? | Lissandra | Avarosa ; Serylda ; Sejuani
Welchen Stamm führt Ashe? | Die Avarosa | Die Winterklaue ; Die Frostwächter ; Die Ursinen
Welchen Stamm führt Sejuani? | Die Winterklaue | Die Avarosa ; Die Frostwächter ; Die Solari
Auf welchem Tier reitet Sejuani? | Auf einem Keiler | Auf einem Bären ; Auf einem Wolf ; Auf einem Elch
Mit wem ist Ashe verheiratet? | Mit Tryndamere | Mit Braum ; Mit Olaf ; Mit Udyr
Was benutzt Braum als Schild? | Eine Tür | Ein Wagenrad ; Einen Tisch ; Einen Ambos
Was ist Anivia? | Ein Vogel aus Eis, der wiedergeboren wird | Eine Eule aus Stein ; Ein Drache aus Schnee ; Ein Geist im Gletscher
Was ist die Leidenschaft des Halbgotts Ornn? | Schmieden | Singen ; Jagen ; Segeln
Welche Gestalt hat Volibear? | Die eines Bären | Die eines Wolfs ; Die eines Widders ; Die eines Adlers
Was sucht Olaf? | Einen ruhmreichen Tod im Kampf | Einen Schatz ; Seinen Sohn ; Das Ende der Welt
Was ist Nunus Freund Willump? | Ein Yeti | Ein Bär ; Ein Troll ; Ein Schneemann
Über wen herrscht Trundle? | Über die Trolle | Über die Yordles ; Über die Yetis ; Über die Riesen
Was hielt Gnar lange Zeit gefangen? | Eis | Bernstein ; Ein Käfig ; Ein Spiegel
Welcher Kaiser wollte ganz Shurima zu neuem Glanz führen und erstand aus dem Sand auf? | Azir | Xerath ; Nasus ; Viego
Wer verriet Azir bei seinem Aufstieg? | Xerath | Renekton ; Sivir ; Malzahar
Wie heißt der Bruder von Nasus? | Renekton | Azir ; Rammus ; Amumu
Wem gleicht der Kopf von Nasus? | Einem Schakal | Einem Löwen ; Einem Falken ; Einem Stier
Welchem Tier gleicht Renekton? | Einem Krokodil | Einer Schlange ; Einem Nashorn ; Einem Skorpion
Wer stammt von Azir ab? | Sivir | Taliyah ; Samira ; Qiyana
Was formt Taliyah mit ihrer Magie? | Stein | Wasser ; Glas ; Licht
Was ist Amumu? | Eine einsame Mumie | Ein verlorener Prinz aus Eis ; Ein Sandgeist ohne Namen ; Ein schlafender Golem
Was wünscht sich Amumu am meisten? | Einen Freund | Eine Krone ; Ewigen Schlaf ; Rache
Aus welcher Stadt stammt K'Sante? | Nazumah | Icathia ; Zhaun ; Ixaocan
Aus welcher Region stammt Qiyana? | Ixtal | Shurima ; Targon ; Noxus
In welches Tier verwandelt sich Nidalee? | In einen Puma | In einen Wolf ; In einen Bären ; In eine Schlange
Wen jagt Rengar seit ihrem ersten Kampf? | Kha'Zix | Nidalee ; Warwick ; Kog'Maw
Was beherrscht Zyra? | Pflanzen | Insekten ; Schatten ; Sand
Welche Fähigkeit hat Neeko? | Sie nimmt fremde Gestalten an | Sie atmet Feuer ; Sie hält die Zeit an ; Sie spricht mit Toten
Welchen Aspekt verkörperte Pantheon? | Den Krieg | Den Mond ; Den Schutz ; Das Zwielicht
Welchem Orden gehört Leona an? | Den Solari | Den Lunari ; Den Kinkou ; Der Schwarzen Rose
Was verehren die Lunari? | Den Mond | Die Sonne ; Den Wind ; Das Meer
Wie heißt die Zwillingsschwester von Aphelios? | Alune | Diana ; Isolde ; Senna
Was erschafft Aurelion Sol? | Sterne | Stürme ; Inseln ; Menschen
Wovon ist Zoe der Aspekt? | Vom Zwielicht | Vom Krieg ; Von der Sonne ; Vom Schlaf
Was ist Soraka? | Ein Wesen von den Sternen | Eine Meerjungfrau ; Eine Yordle ; Ein Baumgeist
Wer ist Kayles Schwester? | Morgana | Diana ; Leona ; Vayne
Was hat Morgana mit ihren Flügeln getan? | Sie in Ketten gelegt | Sie verbrannt ; Sie verkauft ; Sie vergoldet
Wie hießen die Schatteninseln vor ihrem Untergang? | Die Gesegneten Inseln | Die Goldenen Inseln ; Die Stillen Inseln ; Die Inseln der Sonne
Wen wollte Viego ins Leben zurückholen? | Seine Frau Isolde | Seine Tochter ; Seinen Bruder ; Seine Lehrerin
Was war Gwen, bevor sie zum Leben erwachte? | Eine Puppe | Eine Schere ; Eine Statue ; Ein Gemälde
Worin fängt Thresh Seelen? | In einer Laterne | In einem Spiegel ; In einem Krug ; In einem Buch
Wer ist Lucians Frau? | Senna | Vayne ; Kalista ; Irelia
Wer hielt Sennas Seele gefangen? | Thresh | Karthus ; Hecarim ; Yorick
Was wurde aus Hecarim? | Ein Geisterreiter, mit seinem Pferd verschmolzen | Ein Baum, der laufen kann ; Ein Skelett am Steuer ; Ein Schwert ohne Träger
Was ist Maokai? | Ein lebender Baum | Ein Felsen ; Ein Moor ; Ein Hirsch
Worum bitten Menschen Kalista? | Um Rache | Um Reichtum ; Um Regen ; Um Schlaf
Was tut Yorick auf den Schatteninseln? | Er begräbt die Toten | Er baut Schiffe ; Er hütet Schafe ; Er zählt Münzen
Wer tötete die Mutter von Miss Fortune? | Gangplank | Pyke ; Graves ; Nautilus
Wer war lange der Partner von Graves? | Twisted Fate | Gangplank ; Lucian ; Jhin
Welcher Gottheit dient Illaoi? | Nagakabouros | Vilemaw ; Avarosa ; Janna
Welche Waffe schleppt Nautilus mit sich? | Einen Anker | Eine Harpune ; Ein Steuerrad ; Eine Kanone
Was führt Pyke bei sich? | Eine Liste mit Namen | Eine Schatzkarte ; Einen Kompass ; Ein Logbuch ohne Seiten
Womit wirft Twisted Fate? | Mit Spielkarten | Mit Münzen ; Mit Messern ; Mit Würfeln
Was ist Tahm Kench? | Ein Dämon | Ein Yordle ; Ein Pirat ; Ein Aspekt
Was hilft laut Gangplank gegen Skorbut? | Orangen | Rum ; Fisch ; Salz
Wer ist Kai'Sas Vater? | Kassadin | Malzahar ; Jax ; Ryze
Aus welcher untergegangenen Stadt stammt Jax? | Icathia | Nazumah ; Zhaun ; Ixaocan
Wem dient Malzahar als Prophet? | Der Leere | Der Sonne ; Den Aspekten ; Den Düsteren
Was ist Bel'Veth? | Die Kaiserin der Leere | Die Mutter der Drachen ; Die Königin der Trolle ; Die Hüterin der Weltrunen
Was treibt Kog'Maw an? | Hunger | Rache ; Neugier auf Musik ; Heimweh nach Ionia
Was sucht Vel'Koz? | Wissen | Gold ; Freunde ; Schlaf
Was sammelt Ryze, damit sie niemand missbraucht? | Weltrunen | Seelen ; Hextech-Kristalle ; Drachenschuppen
Wie hieß Brand, bevor er zum Feuerwesen wurde? | Kegan Rodhe | Sahn-Uzal ; Khada Jhin ; Tobias Felix
Wovon zehrt Fiddlesticks? | Von Angst | Von Freude ; Von Blut ; Von Sonnenlicht
Was ist Nocturne? | Ein lebender Albtraum | Ein verfluchter König ; Ein Vampir ; Ein Schatten aus Ionia
Aus welchen zwei Gestalten besteht Kindred? | Aus Lamm und Wolf | Aus Fuchs und Rabe ; Aus Hirsch und Eule ; Aus Katze und Maus
Wofür steht Kindred? | Für den Tod | Für die Liebe ; Für den Krieg ; Für den Winter
Wie heißen Bards kleine Begleiter? | Meeps | Poros ; Yordles ; Funkel
Wie heißt Lulus Begleiter? | Pix | Tibbers ; Skaarl ; Norra
Wo leben die Yordles? | In Bandle | In Nazumah ; In Icathia ; In Demacia
Was ist Teemo von Beruf? | Späher | Koch ; Bäcker ; Richter
Wen sucht die Katze Yuumi? | Ihre Herrin Norra | Den Kater Rengar ; Ihre Schwester ; Den Magier Ryze
Was will Veigar unbedingt sein? | Ein großer Bösewicht | Ein Held ; Ein Händler ; Ein Riese aus Stein
Womit kämpft Rumble? | Mit einem selbst gebauten Roboter | Mit einem Drachen ; Mit einem Luftschiff ; Mit einem Zauberbuch
Was ist Smolder? | Ein junger Drache | Ein Feuergeist ; Ein Yordle ; Ein Phönix
Welches flauschige Tier lebt im Freljord und frisst gern Kekse? | Der Poro | Der Meep ; Der Wombat ; Der Kobold
Wer war Sahn-Uzal? | Mordekaiser zu Lebzeiten | Nasus vor dem Aufstieg ; Der letzte König der Trolle ; Der Gründer von Piltover
Welches Gefühl macht Evelynn stark? | Schmerz | Hoffnung ; Langeweile ; Mitleid
`;
export interface RuneFact {
  question: string;
  truth: string;
  wrong: readonly string[];
}
export const RUNE_FACTS: readonly RuneFact[] = LINES.trim()
  .split('\n')
  .map((line) => {
    const [question = '', truth = '', wrong = ''] = line.split('|').map((part) => part.trim());
    return { question, truth, wrong: wrong.split(';').map((part) => part.trim()) };
  });
