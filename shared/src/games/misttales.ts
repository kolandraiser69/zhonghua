import type { MistFoeId, MistPlaceId, MistTaleId, Stat } from '../mist.ts';

/** Vorschlag für eine Probe. Auch wer scheitert, kommt weiter, nur teurer. */
export interface TaleCheck {
  stat: Stat;
  need: 6 | 8 | 10 | 12;
  what: string;
  good: string;
  bad: string;
}
export interface TaleScene {
  title: string;
  place: MistPlaceId;
  /** Zum Vorlesen. */
  read: string;
  /** Nur für die Leitung. */
  notes: readonly string[];
  checks: readonly TaleCheck[];
  /** Art, Spalte, Reihe, und ab wie vielen Helden dieser Gegner dabei ist. */
  foes: readonly (readonly [foe: MistFoeId, x: number, y: number, from: number])[];
}

/**
 * Drei eigene Abenteuer, vorerst nur auf Deutsch. Diese Datei darf nicht in den Client:
 * `vite.config.ts` lässt sie dort weg, `mist.ts` schickt sie Szene für Szene nur an die Leitung.
 */
export const MIST_TALES: Record<MistTaleId, readonly TaleScene[]> = {
  bell: [
    {
      title: 'Zum nassen Hut',
      place: 'tavern',
      read: 'Seit drei Nächten läutet in Krähenfurt keine Nebelglocke mehr, und seit drei Nächten geht der Nebel nicht mehr weg. Im Gasthaus „Zum nassen Hut“ sitzt das halbe Dorf und redet leise. Wirtin Odra stellt euch ungefragt Suppe hin. „Ihr seht aus wie Leute, die noch irgendwohin gehen“, sagt sie. „Jemand hat unsere Glocke gestohlen. Bringt sie zurück, und ihr esst hier umsonst, solange ich lebe.“',
      notes: [
        'Die Glocke hat Ilvar genommen, der alte Totengräber. Er will niemandem schaden. Das erfährt die Gruppe erst in Szene 5.',
        'Fährmann Pell sitzt betrunken am Fenster. Er hat nachts jemanden mit einer Karre in den Wald gehen sehen und schämt sich, dass er nichts getan hat.',
        'Aus der Vorratskammer oben links kommen Kratzgeräusche. Wer nachsieht, findet Nebelratten. Der Nebel lockt sie an.',
        'Weiter geht es, sobald die Gruppe vom Wald weiß. Findet sie nichts heraus, erzählt Odra von den Karrenspuren.',
      ],
      checks: [
        { stat: 'heart', need: 8, what: 'Pell zum Reden bringen', good: 'Er beschreibt die Karre und einen Mann, der dabei geweint hat.', bad: 'Er murmelt nur „Wald“ und schläft ein.' },
        { stat: 'wit', need: 8, what: 'Den leeren Glockenstuhl untersuchen', good: 'Die Seile sind sauber gelöst, nicht zerschnitten. Hier kannte sich jemand aus.', bad: 'Ihr findet nur Lehm, wie er am Waldrand liegt.' },
      ],
      foes: [['rat', 1, 1, 1], ['rat', 2, 2, 2], ['rat', 1, 2, 3], ['rat', 2, 1, 4]],
    },
    {
      title: 'Karrenspuren',
      place: 'wood',
      read: 'Hinter dem letzten Zaun beginnt der Nebelwald. Zwei Karrenspuren ziehen sich durch nasses Laub, tief und gleichmäßig. Die Bäume stehen so still, als würden sie zuhören. Dann hört ihr es: ein Knurren, und es kommt nicht nur aus einer Richtung.',
      notes: [
        'Die Wölfe sind hungrig, weil der Nebel ihr Wild vertrieben hat. Essen lenkt sie ab, dann gibt es keinen Kampf.',
        'Oben rechts tanzt ein Irrlicht. Es führt in die falsche Richtung, aber genau dort liegt Ilvars verlorener Handschuh, bestickt mit einem Spaten.',
        'Der Handschuh hilft in Szene 5: Wer ihn zurückgibt, hat Ilvars Vertrauen schon halb gewonnen.',
      ],
      checks: [
        { stat: 'nimble', need: 8, what: 'An den Wölfen vorbeischleichen', good: 'Ihr kommt ungesehen vorbei. Nimm die Wölfe von der Karte.', bad: 'Ein Ast knackt. Die Wölfe greifen an.' },
        { stat: 'wit', need: 10, what: 'Das Irrlicht durchschauen', good: 'Es kreist um etwas am Boden: einen Handschuh.', bad: 'Ihr lauft im Kreis. Alle verlieren 1 Leben.' },
      ],
      foes: [['wolf', 3, 4, 1], ['wisp', 6, 1, 2], ['wolf', 5, 4, 2], ['wolf', 2, 4, 3], ['wolf', 4, 3, 4], ['wolf', 1, 4, 5]],
    },
    {
      title: 'Brückenzoll',
      place: 'bridge',
      read: 'Die Spuren führen zur alten Brücke. Auf der anderen Seite brennt ein Feuer, und jemand pfeift, ziemlich falsch. Ein Schild hängt am Geländer, frisch gemalt: „Brücke neu. Kostet jetzt was.“ Die Brücke ist eindeutig nicht neu.',
      notes: [
        'Die Bande führt Brack, laut und eitel. Den Brückenzoll hat sie gestern erfunden.',
        'Brack hat die Karre durchgelassen, weil ihr der Mann leidtat. Das gibt sie nur ungern zu. Die Karre fuhr zur Höhle.',
        'Zahlen geht auch: ein guter Witz, ein Lied oder die Hälfte des Proviants reichen ihr.',
      ],
      checks: [
        { stat: 'heart', need: 8, what: 'Mit Brack verhandeln', good: 'Sie lässt euch durch und verrät, wohin die Karre fuhr.', bad: 'Sie verdoppelt den Zoll und greift nach ihrem Knüppel.' },
        { stat: 'might', need: 8, what: 'Brack im Armdrücken schlagen', good: 'Die Bande johlt, ihr dürft durch.', bad: 'Euer Arm tut weh, 1 Leben weg. Brack mag euch trotzdem ein bisschen.' },
      ],
      foes: [['bandit', 3, 2, 1], ['scout', 6, 1, 2], ['bandit', 4, 2, 2], ['bandit', 2, 1, 3], ['scout', 1, 1, 3], ['bandit', 5, 2, 4], ['bandit', 1, 2, 5]],
    },
    {
      title: 'Was unter der Erde wächst',
      place: 'cave',
      read: 'Vor der Höhle steht die Karre, leer. Drinnen tropft es, langsam und im Takt, fast wie Schritte. Aus den Wänden ragen Wurzeln, dick wie Arme. Eine davon bewegt sich gerade zurück in den Schatten.',
      notes: [
        'Die Wurzelknechte hören auf Erschütterungen. Wer stehen bleibt und schweigt, den bemerken sie lange nicht.',
        'In der großen Kammer oben liegt Ilvars Lager: eine Decke, kalter Tee und ein Heft. Darin steht: „Sie wachen auf, wenn sie läutet. Jede Nacht einer mehr.“',
        'Das Heft ist der wichtigste Hinweis im Abenteuer: Die Glocke vertreibt den Nebel, aber sie weckt auch die Toten der alten Ruine.',
      ],
      checks: [
        { stat: 'nimble', need: 8, what: 'Lautlos durch die Höhle', good: 'Die Wurzeln bleiben ruhig. Setz einen Wurzelknecht weniger ein.', bad: 'Ein Stein fällt. Alle Wurzeln drehen sich zu euch.' },
        { stat: 'wit', need: 8, what: 'Ilvars Heft entziffern', good: 'Ihr versteht, warum er die Glocke genommen hat.', bad: 'Die Schrift ist verwischt. Lesbar ist nur: „Ruine“.' },
      ],
      foes: [['root', 5, 4, 1], ['rat', 1, 5, 2], ['root', 2, 4, 2], ['rat', 4, 1, 3], ['root', 3, 2, 3], ['root', 4, 2, 4], ['root', 1, 4, 5]],
    },
    {
      title: 'Die stille Glocke',
      place: 'ruin',
      read: 'Die Ruine war einmal ein Friedhof mit einer Kapelle. In der Mitte hängt die Nebelglocke an einem krummen Gerüst, mit Decken umwickelt. Davor steht ein alter Mann mit einem Spaten. „Bitte nicht läuten“, sagt er. „Ich habe sie alle selbst begraben. Sie haben sich das Ausruhen verdient.“ Hinter ihm scharrt etwas über den Stein.',
      notes: [
        'Der Mann ist Ilvar. Er kämpft nicht. Er steht nicht auf der Karte, erzähl ihn einfach dazu.',
        'Die Grabwachen sind schon wach. Ilvar kann sie nur noch kurz beruhigen.',
        'Ende A: Die Gruppe besiegt die Wachen und nimmt die Glocke mit. Der Nebel geht, aber Ilvar bleibt allein zurück.',
        'Ende B: Die Gruppe findet eine Lösung, etwa einen Klöppel aus Holz. Die Glocke klingt dann leise genug, der Nebel geht und die Toten schlafen. Belohne jede gute Idee.',
        'Zum Schluss: Odra hält Wort. Die Suppe ist allerdings jeden Tag dieselbe.',
      ],
      checks: [
        { stat: 'heart', need: 8, what: 'Ilvar überzeugen (mit Handschuh leicht, ab 6)', good: 'Er hilft euch. Nimm eine Grabwache von der Karte.', bad: 'Er weicht zurück und stößt gegen die Glocke. Ein leiser Ton genügt.' },
        { stat: 'wit', need: 10, what: 'Eine Glocke bauen, die nur den Nebel weckt', good: 'Ein Klöppel aus Holz. Ende B ist möglich.', bad: 'Es klingt schief, aber ihr wisst, was noch fehlt. Ein zweiter Versuch ist leicht.' },
      ],
      foes: [['grave', 2, 5, 1], ['grave', 5, 2, 2], ['grave', 2, 3, 3], ['grave', 6, 2, 4], ['wisp', 1, 1, 4], ['grave', 3, 1, 5]],
    },
  ],
  ferry: [
    {
      title: 'Das leere Boot',
      place: 'harbour',
      read: 'Jeden Abend legt in Salzkehl die Fähre ab, voll mit Leuten. Seit einer Woche kommt sie jeden Morgen zurück, und niemand ist an Bord. Auf den Bänken liegen noch die Hüte. Hafenmeisterin Runa zählt sie euch vor. „Elf“, sagt sie. „Ich will keinen zwölften.“',
      notes: [
        'Die Wahrheit: Niemand ist tot. Schmuggler locken die Fähre mit falschen Lichtern in eine Höhle und lassen die Leute dort Kisten schleppen.',
        'Der Kopf dahinter ist Wirt Tamme aus dem Gasthaus. Er gibt sich besonders hilfsbereit.',
        'Verstreue drei Hinweise, bevor du weitergehst: Lampenöl an der Reling, ein Hut mit der Notiz „Tamme schuldet mir 5“, und die Fähre liegt tiefer im Wasser als früher.',
        'Im Lagerhaus oben haben sich Nebelratten eingenistet. Dort steht auch eine Kiste mit Tammes Zeichen, einem Krug.',
      ],
      checks: [
        { stat: 'wit', need: 8, what: 'Die Fähre untersuchen', good: 'Lampenöl an der Reling, obwohl die Fähre keine Lampe hat.', bad: 'Es riecht nach Öl. Mehr fällt euch nicht auf.' },
        { stat: 'heart', need: 6, what: 'Runa beruhigen', good: 'Sie erzählt, dass Tamme allen Fahrgästen vorher einen Tee ausgibt.', bad: 'Sie schickt euch ins Gasthaus, sie müsse zählen.' },
      ],
      foes: [['rat', 1, 1, 1], ['rat', 3, 1, 2], ['rat', 6, 1, 3], ['wisp', 4, 1, 4]],
    },
    {
      title: 'Tee aufs Haus',
      place: 'tavern',
      read: 'Im Gasthaus ist es warm, und Wirt Tamme freut sich über jeden Gast. „Ihr sucht die Verschwundenen? Furchtbar. Ganz furchtbar. Setzt euch, der Tee geht aufs Haus.“ Er stellt für jeden von euch eine Tasse hin. Er selbst trinkt nichts.',
      notes: [
        'Der Tee macht müde. Wer trinkt, hat im nächsten Kampf 2 Leben weniger. Zieh sie an der Figur ab.',
        'Im Hinterzimmer oben rechts liegen Seekarten mit einer eingezeichneten Höhle und dem Wort „Brücke“.',
        'Fliegt Tamme auf, flieht er durch die Küche, und seine Leute halten euch auf. Er taucht in Szene 5 wieder auf.',
      ],
      checks: [
        { stat: 'wit', need: 8, what: 'Am Tee riechen', good: 'Schlafkraut. Ihr könnt so tun, als würdet ihr trinken.', bad: 'Riecht nach Minze. Schmeckt auch so.' },
        { stat: 'nimble', need: 8, what: 'Ins Hinterzimmer schleichen', good: 'Ihr findet die Seekarte, bevor jemand etwas merkt.', bad: 'Die Tür quietscht. Tammes Leute stehen auf.' },
      ],
      foes: [['bandit', 5, 2, 1], ['bandit', 2, 2, 2], ['scout', 6, 1, 2], ['bandit', 1, 1, 3], ['scout', 4, 2, 4], ['bandit', 2, 1, 5]],
    },
    {
      title: 'Falsche Lichter',
      place: 'bridge',
      read: 'Von der alten Brücke aus seht ihr das Wasser. Draußen im Nebel blinken Lichter, ruhig und regelmäßig, wie ein Hafen. Nur ist dort kein Hafen. Am anderen Ufer bewegen sich Schatten zwischen den Bäumen, und die Lichter folgen ihnen.',
      notes: [
        'Die Irrlichter sind eingefangen und hängen in Laternen. Die Schmuggler führen sie am Ufer entlang.',
        'Lässt die Gruppe die Irrlichter frei, sind sie dankbar: In Szene 5 blenden sie die Gegner. Nimm dort einen Gegner heraus.',
        'Heute Nacht fährt die nächste Fähre. Das sorgt für Eile, aber nicht für Strafe: Sie kommt genau dann an, wenn es spannend wird.',
      ],
      checks: [
        { stat: 'heart', need: 8, what: 'Den Irrlichtern zeigen, dass ihr helfen wollt', good: 'Sie greifen nicht an. Nimm alle Irrlichter von der Karte.', bad: 'Sie flackern wild und blenden euch.' },
        { stat: 'nimble', need: 10, what: 'Über das Geländer klettern und die Wachen umgehen', good: 'Ihr steht schon drüben, bevor sie euch sehen.', bad: 'Ihr landet im Wasser. Kalt, 1 Leben weg.' },
      ],
      foes: [['wisp', 3, 2, 1], ['scout', 6, 1, 2], ['bandit', 4, 1, 2], ['wisp', 1, 1, 3], ['bandit', 2, 2, 3], ['wisp', 7, 0, 4], ['scout', 7, 2, 5]],
    },
    {
      title: 'Die Höhle der Kisten',
      place: 'cave',
      read: 'Die Höhle riecht nach Lampenöl und nasser Wolle. Aus der Tiefe hört ihr Stimmen: müde, aber lebendig. Jemand zählt Kisten, jemand anderes hustet. Dann bellt etwas, das kein Hund ist.',
      notes: [
        'In der großen Kammer oben sitzen die elf Vermissten. Sie stehen nicht auf der Karte.',
        'Moorwölfe an langen Ketten bewachen sie. Die Ketten reichen bis zum Wasser.',
        'Die Vermissten wissen: Tamme wartet am Hafen auf die nächste Fähre. Er will heute mit allem verschwinden.',
        'Ruth, eine der Vermissten, war Kartografin. Sie kennt einen schnellen Weg zurück zum Hafen.',
      ],
      checks: [
        { stat: 'might', need: 8, what: 'Die Ketten der Vermissten sprengen', good: 'Mit einem Ruck sind alle frei.', bad: 'Es klappt beim dritten Versuch, und es ist laut.' },
        { stat: 'heart', need: 8, what: 'Den Vermissten Mut machen', good: 'Sie helfen mit. Alle bekommen 2 Leben dazu.', bad: 'Sie wollen nur nach Hause. Verständlich.' },
      ],
      foes: [['wolf', 5, 4, 1], ['bandit', 2, 4, 2], ['wolf', 1, 5, 2], ['wolf', 3, 1, 3], ['bandit', 4, 2, 3], ['wolf', 5, 1, 4], ['wolf', 1, 2, 5]],
    },
    {
      title: 'Nummer zwölf',
      place: 'harbour',
      read: 'Als ihr den Hafen erreicht, legt gerade die Fähre an, und Tamme steht am Steg, mit zwei Koffern und einem sehr freundlichen Lächeln. Es verschwindet, als er euch sieht. „Nun“, sagt er, „dann eben ohne Tee.“ Hinter ihm gehen die Türen vom Lagerhaus auf.',
      notes: [
        'Tamme ist der Armbrustschütze. Fällt er oder gibt er auf, hören alle anderen auf zu kämpfen. Nutze „Kampf abbrechen“.',
        'Haben die Helden die Irrlichter befreit, nimm jetzt einen Wegelagerer von der Karte.',
        'Ende: Runa zählt die Hüte noch einmal und gibt sie zurück. Einer bleibt übrig, er gehört Tamme. Der Gruppe gehört jetzt eine Fähre, wenn sie will.',
        'Offen für später: In Tammes Koffer liegt ein Brief, unterschrieben nur mit einer Möwe.',
      ],
      checks: [
        { stat: 'heart', need: 10, what: 'Tammes Leute umstimmen', good: 'Zwei legen die Waffen weg. Nimm einen Wegelagerer von der Karte.', bad: 'Sie lachen, aber einer wird unsicher.' },
        { stat: 'might', need: 8, what: 'Die Fähre am Seil festhalten', good: 'Tamme kann nicht fliehen.', bad: 'Das Seil rutscht, ihr habt nur wenig Zeit.' },
      ],
      foes: [['scout', 5, 3, 1], ['rat', 4, 1, 1], ['bandit', 2, 3, 2], ['bandit', 6, 4, 2], ['wolf', 0, 3, 3], ['bandit', 1, 1, 4], ['scout', 3, 1, 4], ['wolf', 7, 4, 5], ['bandit', 4, 3, 5]],
    },
  ],
  giant: [
    {
      title: 'Hundert Jahre Hunger',
      place: 'tavern',
      read: 'In Unterwald hängen Girlanden, aber niemand lacht. Alle hundert Jahre kommt der Riese aus den Bergen, und alle hundert Jahre kocht das Dorf für ihn das große Fest. Heute Abend ist es so weit. Es gibt nur ein Problem: Der Koch ist weg. Und der Kuchen auch. Die Bürgermeisterin Jorid sieht euch an, als hättet ihr gerade unterschrieben.',
      notes: [
        'Der Ton ist hier leichter als in den anderen Abenteuern. Alberne Ideen dürfen klappen.',
        'Koch Benno ist nicht entführt. Er hat Lampenfieber und ist mit dem Kuchen in den Wald gelaufen.',
        'In der Küche oben streiten sich Nebelratten um die Reste. Besiegt die Gruppe sie, findet sie Bennos Zettel: „Es ist nicht gut genug.“',
        'Der Riese heißt Mumm und ist gar nicht wegen des Essens hier. Das erfährt die Gruppe erst in Szene 5.',
      ],
      checks: [
        { stat: 'wit', need: 6, what: 'Die Küche untersuchen', good: 'Krümel führen zur Hintertür und Richtung Wald.', bad: 'Ihr findet Krümel und esst sie aus Versehen.' },
        { stat: 'heart', need: 8, what: 'Das Dorf beruhigen', good: 'Alle packen an und backen Brot. Das hilft in Szene 5.', bad: 'Jemand ruft „Wir werden alle gegessen!“, und es wird nicht besser.' },
      ],
      foes: [['rat', 2, 1, 1], ['rat', 5, 2, 2], ['rat', 6, 2, 3], ['rat', 1, 2, 4], ['rat', 6, 1, 5]],
    },
    {
      title: 'Der Krümelpfad',
      place: 'wood',
      read: 'Die Krümel führen tief in den Nebelwald. Alle paar Schritte liegt eine kandierte Kirsche. Offenbar war es ein sehr großer Kuchen. Ihr seid nicht die Einzigen, die ihm folgen: Zwischen den Bäumen schmatzt etwas.',
      notes: [
        'Die Moorwölfe haben Zuckerguss an der Schnauze und bewegen sich etwas träge. Wer ihnen Süßes gibt, hat neue Freunde.',
        'Benno sitzt ganz oben auf einem Baum, mit dem halben Kuchen. Er kommt nur herunter, wenn jemand ehrlich nett zu ihm ist.',
        'Er sagt: Ohne Sternbeeren ist der Kuchen wertlos. Die wachsen nur in der alten Ruine.',
      ],
      checks: [
        { stat: 'heart', need: 8, what: 'Benno vom Baum locken', good: 'Er klettert herunter und kommt mit.', bad: 'Er wirft mit Kirschen. Redet weiter, beim nächsten Mal klappt es.' },
        { stat: 'nimble', need: 8, what: 'Den Kuchen auffangen, der gerade fällt', good: 'Gerettet, fast ohne Fingerabdrücke.', bad: 'Gerettet, aber jetzt ist er eher ein Auflauf.' },
      ],
      foes: [['wolf', 4, 4, 1], ['rat', 2, 4, 2], ['wolf', 6, 3, 2], ['wolf', 1, 4, 3], ['rat', 4, 5, 4], ['wolf', 3, 5, 5]],
    },
    {
      title: 'Sternbeeren',
      place: 'ruin',
      read: 'Zwischen den Mauern der alten Ruine leuchtet es blau: Sternbeeren, ganze Büsche voll. Davor steht eine Rüstung und rührt sich nicht. An ihr hängt ein Schild, sauber beschriftet: „Pflücken verboten. Seit 412 Jahren.“ Dann dreht die Rüstung den Kopf.',
      notes: [
        'Die Grabwachen nehmen Regeln sehr ernst. Im Kampf sind sie zäh, aber ein gutes Argument zählt auch.',
        'Auf dem Schild steht klein: „Ausgenommen sind Feste.“ Das kann jeder lesen, der genau hinsieht.',
        'Genug Beeren gibt es nur in der Kammer oben links.',
      ],
      checks: [
        { stat: 'wit', need: 8, what: 'Das Kleingedruckte finden', good: '„Ausgenommen sind Feste.“ Die Wachen treten zur Seite. Nimm sie von der Karte.', bad: 'Ihr lest nur „Verboten“, und die Wachen werden ungeduldig.' },
        { stat: 'nimble', need: 10, what: 'Beeren klauen, ohne dass es jemand merkt', good: 'Ein ganzer Hut voll.', bad: 'Die Beeren leuchten durch die Tasche. Das merkt jeder.' },
      ],
      foes: [['grave', 2, 5, 1], ['wisp', 1, 2, 2], ['grave', 5, 5, 2], ['grave', 3, 2, 3], ['wisp', 6, 2, 4], ['grave', 6, 1, 5]],
    },
    {
      title: 'Die Konkurrenz',
      place: 'bridge',
      read: 'Ihr müsst nur noch über die Brücke. Auf der Mitte steht ein Mann mit sehr hoher Kochmütze und verschränkten Armen. „Kuchen für den Riesen?“, ruft er. „Dieses Jahr kocht Oberwald! Übergebt die Beeren!“ Seine Küchenhilfen haben Nudelhölzer. Und Armbrüste.',
      notes: [
        'Der Mann ist Meister Quentin aus dem Nachbardorf. Oberwald wurde seit 300 Jahren nicht zum Fest eingeladen. Das kränkt ihn.',
        'Lädt die Gruppe Oberwald ein, endet der Streit sofort, und Quentin kocht eine gute Soße dazu.',
        'Kommt es zum Kampf, geben die Küchenhilfen auf, sobald die Hälfte am Boden liegt. Nutze „Kampf abbrechen“.',
      ],
      checks: [
        { stat: 'heart', need: 8, what: 'Quentin zum Fest einladen', good: 'Er weint ein bisschen. Dann fragt er, ob noch Soße fehlt.', bad: 'Er glaubt euch nicht. Zeigt ihm, dass ihr es ernst meint.' },
        { stat: 'wit', need: 10, what: 'Quentin im Rezeptwissen schlagen', good: 'Er zieht die Mütze. Ihr dürft durch.', bad: 'Ihr sagt „Prise“, er sagt „Messerspitze“. Es eskaliert.' },
      ],
      foes: [['bandit', 3, 2, 1], ['scout', 6, 1, 2], ['bandit', 1, 2, 2], ['scout', 1, 1, 3], ['bandit', 5, 2, 3], ['bandit', 4, 1, 4], ['scout', 7, 1, 5]],
    },
    {
      title: 'Ein Fest für Mumm',
      place: 'wood',
      read: 'Der Boden zittert, erst leise, dann klirren die Teller. Über den Baumwipfeln erscheint ein Kopf, so groß wie ein Haus, mit sehr müden Augen. Der Riese Mumm sieht die Tische, die Girlanden und dann euch. Er beugt sich herunter. „Ist“, sagt er, und alle Kerzen gehen aus, „ist noch Platz?“',
      notes: [
        'Mumm hat keinen Hunger. Er ist einsam und kommt alle hundert Jahre, weil dann jemand mit ihm isst. Bisher sind immer alle weggelaufen.',
        'Greift die Gruppe an, wehrt er sich. Setzt sie sich zu ihm, gibt es keinen Kampf, und das ist das schönste Ende. Gegen einen einzelnen Helden startet er mit nur 7 Leben, weil ihn der Weg müde gemacht hat.',
        'Mumm hat außerdem einen Dorn im Fuß, seit dem letzten Fest. Wer ihn zieht, hat einen Freund fürs Leben.',
        'Jede gute Tat zählt: Brot aus Szene 1, Benno, die Sternbeeren, Gäste aus Oberwald. Erzähl, wie alles auf dem Tisch landet.',
        'Ende: Mumm fragt, ob hundert Jahre nicht etwas lang sind. Nächste Woche hätte er Zeit.',
      ],
      checks: [
        { stat: 'heart', need: 8, what: 'Sitzen bleiben und Mumm begrüßen', good: 'Er setzt sich, sehr vorsichtig. Nur ein Tisch geht kaputt.', bad: 'Eure Stimme zittert. Er hält es für Kälte und gibt euch seinen Schal.' },
        { stat: 'might', need: 10, what: 'Den Dorn aus dem Fuß ziehen', good: 'Er ist so lang wie ein Speer. Mumm seufzt, zwei Dächer wackeln.', bad: 'Er steckt fest. Mit mehr Händen klappt es, alle ziehen mit.' },
      ],
      foes: [['giant', 4, 2, 1], ['wolf', 5, 4, 3], ['wolf', 2, 4, 4], ['root', 1, 1, 4], ['wolf', 5, 3, 5]],
    },
  ],
};
