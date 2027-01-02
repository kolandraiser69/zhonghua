import { plainWord, WORD_LANGUAGES, type WordCategory, type WordLanguage } from '../words.ts';

/** Eine Zeile pro Begriff: Deutsch, Schweizerdeutsch, Chinesisch, Japanisch, Italienisch, Bosnisch, Kajkavisch, Englisch (Atlanta). `-` zeigt, wo ein langes Wort trennen darf. */
const TABLE: Record<WordCategory, string> = {
  animals: `
Hund|Hund|狗|犬|Cane|Pas|Pes|Dog
Katze|Chatz|猫|猫|Gatto|Mačka|Mačka|Cat
Pferd|Ross|马|馬|Cavallo|Konj|Konj|Horse
Elefant|Elefant|大象|象|Elefante|Slon|Slon|Elephant
Pinguin|Pinguin|企鹅|ペンギン|Pinguino|Pingvin|Pingvin|Penguin
Schlange|Schlange|蛇|蛇|Serpente|Zmija|Kača|Snake
Biene|Biendli|蜜蜂|蜂|Ape|Pčela|Čmela|Bee
Frosch|Frosch|青蛙|カエル|Rana|Žaba|Žaba|Frog
Löwe|Löi|狮子|ライオン|Leone|Lav|Lav|Lion
Eule|Üüle|猫头鹰|フクロウ|Gufo|Sova|Sova|Owl
Hai|Hai|鲨鱼|サメ|Squalo|Ajkula|Morski pes|Shark
Schnecke|Schnägg|蜗牛|カタツムリ|Lumaca|Puž|Puž|Snail
Affe|Aff|猴子|猿|Scimmia|Majmun|Majmun|Monkey
Schmetter-ling|Summer-vogel|蝴蝶|蝶|Farfalla|Leptir|Metul|Butter-fly`,
  food: `
Brot|Brot|面包|パン|Pane|Hljeb|Kruh|Bread
Käse|Chäs|奶酪|チーズ|Formag-gio|Sir|Sir|Cheese
Apfel|Öpfel|苹果|りんご|Mela|Jabuka|Jabuka|Apple
Schoko-lade|Schoggi|巧克力|チョコレート|Ciocco-lato|Čokolada|Čokolada|Choco-late
Ei|Ei|鸡蛋|卵|Uovo|Jaje|Jajce|Egg
Honig|Honig|蜂蜜|はちみつ|Miele|Med|Med|Honey
Salz|Salz|盐|塩|Sale|So|Sol|Salt
Suppe|Suppe|汤|スープ|Zuppa|Supa|Juha|Soup
Zitrone|Zitrone|柠檬|レモン|Limone|Limun|Limun|Lemon
Kaffee|Kafi|咖啡|コーヒー|Caffè|Kafa|Kava|Coffee
Reis|Riis|米饭|ご飯|Riso|Riža|Riža|Rice
Eis|Glacé|冰淇淋|アイスクリーム|Gelato|Sladoled|Sladoled|Ice cream
Nuss|Nuss|坚果|ナッツ|Noce|Orah|Oreh|Nut
Pilz|Pilz|蘑菇|きのこ|Fungo|Gljiva|Gliva|Mush-room`,
  home: `
Schlüs-sel|Schlüs-sel|钥匙|鍵|Chiave|Ključ|Kluč|Key
Spiegel|Spiegel|镜子|鏡|Specchio|Ogledalo|Zrcalo|Mirror
Lampe|Lampe|台灯|ランプ|Lampada|Lampa|Lampa|Lamp
Bett|Bett|床|ベッド|Letto|Krevet|Postela|Bed
Fenster|Fän-schter|窗户|窓|Finestra|Prozor|Oblok|Window
Treppe|Stäge|楼梯|階段|Scala|Stepe-nice|Štenge|Stairs
Löffel|Löffel|勺子|スプーン|Cuc-chiaio|Kašika|Žlica|Spoon
Messer|Mässer|刀|ナイフ|Coltello|Nož|Nož|Knife
Uhr|Uhr|时钟|時計|Orologio|Sat|Vura|Clock
Teppich|Teppich|地毯|じゅうたん|Tappeto|Tepih|Tepih|Rug
Seife|Seife|肥皂|石けん|Sapone|Sapun|Žajfa|Soap
Kerze|Cherze|蜡烛|ろうそく|Candela|Svijeća|Sveča|Candle
Stuhl|Stuel|椅子|椅子|Sedia|Stolica|Stolec|Chair
Kühl-schrank|Chüel-schrank|冰箱|冷蔵庫|Frigo-rifero|Frižider|Frižider|Fridge`,
  places: `
Schule|Schuel|学校|学校|Scuola|Škola|Škola|School
Strand|Strand|海滩|浜辺|Spiaggia|Plaža|Plaža|Beach
Mu-seum|Mu-seum|博物馆|博物館|Museo|Muzej|Muzej|Museum
Bahnhof|Bahnhof|火车站|駅|Stazione|Stanica|Kolodvor|Train station
Kranken-haus|Spital|医院|病院|Ospedale|Bolnica|Bolnica|Hospital
Kirche|Chile|教堂|教会|Chiesa|Crkva|Cirkva|Church
Schloss|Schloss|城堡|城|Castello|Dvorac|Dvorec|Castle
Markt|Märt|市场|市場|Mercato|Pijaca|Plac|Market
Insel|Insle|岛|島|Isola|Ostrvo|Otok|Island
Brücke|Brugg|桥|橋|Ponte|Most|Most|Bridge
Kino|Kino|电影院|映画館|Cinema|Kino|Kino|Movies
Gefäng-nis|Gfängnis|监狱|刑務所|Prigione|Zatvor|Zatvor|Jail
Biblio-thek|Biblio-thek|图书馆|図書館|Biblio-teca|Biblio-teka|Knjiž-nica|Library
Zoo|Zoo|动物园|動物園|Zoo|Zoološki vrt|Zoološki vrt|Zoo`,
  nature: `
Berg|Bärg|山|山|Montagna|Planina|Breg|Mountain
Fluss|Fluss|河流|川|Fiume|Rijeka|Reka|River
Wald|Wald|森林|森|Bosco|Šuma|Šuma|Forest
Regen|Räge|雨|雨|Pioggia|Kiša|Dežđ|Rain
Schnee|Schnee|雪|雪|Neve|Snijeg|Sneg|Snow
Blitz|Blitz|闪电|稲妻|Fulmine|Munja|Blisk|Light-ning
Mond|Mond|月亮|月|Luna|Mjesec|Mesec|Moon
Sonne|Sunne|太阳|太陽|Sole|Sunce|Sunce|Sun
Stern|Stärn|星星|星|Stella|Zvijezda|Zvezda|Star
Wüste|Wüeschti|沙漠|砂漠|Deserto|Pustinja|Pustinja|Desert
Vulkan|Vulkan|火山|火山|Vulcano|Vulkan|Vulkan|Volcano
Rose|Rose|玫瑰|バラ|Rosa|Ruža|Roža|Rose
Nebel|Näbel|雾|霧|Nebbia|Magla|Megla|Fog
Höhle|Höhli|洞穴|洞窟|Grotta|Pećina|Špilja|Cave`,
  jobs: `
Arzt|Dokter|医生|医者|Medico|Doktor|Doktor|Doctor
Lehrer|Lehrer|老师|先生|Inse-gnante|Učitelj|Vučitel|Teacher
Polizist|Poli-zischt|警察|警察官|Poli-ziotto|Poli-cajac|Poli-cajec|Cop
Koch|Choch|厨师|料理人|Cuoco|Kuhar|Kuvar|Chef
Pilot|Pilot|飞行员|パイロット|Pilota|Pilot|Pilot|Pilot
Bauer|Puur|农民|農家|Conta-dino|Seljak|Paver|Farmer
Richter|Richter|法官|裁判官|Giudice|Sudija|Sudec|Judge
Maler|Maler|画家|画家|Pittore|Slikar|Slikar|Painter
Detektiv|Detektiv|侦探|探偵|Detec-tive|Detektiv|Detektiv|Detec-tive
Pirat|Pirat|海盗|海賊|Pirata|Gusar|Gusar|Pirate
König|Chünig|国王|王様|Re|Kralj|Kral|King
Clown|Clown|小丑|ピエロ|Paglia-ccio|Klaun|Klaun|Clown
Friseur|Coiffeur|理发师|美容師|Parruc-chiere|Frizer|Frizer|Barber
Feuerwehr-mann|Füürwehr-maa|消防员|消防士|Pompiere|Vatro-gasac|Vatro-gasec|Fire-fighter`,
  leisure: `
Fußball|Fuess-ball|足球|サッカー|Calcio|Fudbal|Nogomet|Soccer
Tanz|Tanz|舞蹈|ダンス|Ballo|Ples|Ples|Dance
Gitarre|Gitarre|吉他|ギター|Chitarra|Gitara|Gitara|Guitar
Klavier|Klavier|钢琴|ピアノ|Piano-forte|Klavir|Klavir|Piano
Buch|Buech|书|本|Libro|Knjiga|Knjiga|Book
Karte|Charte|扑克牌|トランプ|Carta|Karta|Karta|Card
Würfel|Würfel|骰子|サイコロ|Dado|Kocka|Kocka|Dice
Zelt|Zält|帐篷|テント|Tenda|Šator|Šator|Tent
Angel|Angle|钓鱼竿|釣り竿|Canna da pesca|Štap za pecanje|Ribička palica|Fishing rod
Ski|Schii|滑雪板|スキー|Sci|Skije|Skije|Skis
Geschenk|Gschänk|礼物|プレゼント|Regalo|Poklon|Dar|Gift
Ball|Balle|球|ボール|Palla|Lopta|Lopta|Ball
Puppe|Bäbi|洋娃娃|人形|Bambola|Lutka|Lutka|Doll
Zauberei|Zauberei|魔术|手品|Magia|Magija|Čaranje|Magic`,
  travel: `
Auto|Auto|汽车|車|Auto|Auto|Auto|Car
Flugzeug|Flugzüg|飞机|飛行機|Aereo|Avion|Avion|Plane
Schiff|Schiff|船|船|Nave|Brod|Brod|Ship
Fahrrad|Velo|自行车|自転車|Bici-cletta|Bicikl|Bicikl|Bike
Zug|Zug|火车|電車|Treno|Voz|Vlak|Train
Rakete|Ragete|火箭|ロケット|Razzo|Raketa|Raketa|Rocket
Bus|Bus|公共汽车|バス|Autobus|Autobus|Autobus|Bus
Koffer|Koffer|行李箱|スーツケース|Valigia|Kofer|Kofer|Suit-case
Kamera|Kamera|照相机|カメラ|Foto-camera|Kamera|Kamera|Camera
Kompass|Kompass|指南针|コンパス|Bussola|Kompas|Kompas|Compass
Hotel|Hotel|酒店|ホテル|Hotel|Hotel|Hotel|Hotel
Straße|Strass|马路|道路|Strada|Cesta|Cesta|Street
Ampel|Ample|红绿灯|信号|Semaforo|Semafor|Semafor|Traffic light
Motor|Motor|发动机|エンジン|Motore|Motor|Motor|Engine`,
  body: `
Auge|Aug|眼睛|目|Occhio|Oko|Oko|Eye
Hand|Hand|手|手|Mano|Ruka|Ruka|Hand
Herz|Härz|心脏|心臓|Cuore|Srce|Srce|Heart
Nase|Nase|鼻子|鼻|Naso|Nos|Nos|Nose
Zahn|Zah|牙齿|歯|Dente|Zub|Zub|Tooth
Haar|Haar|头发|髪|Capelli|Kosa|Lasi|Hair
Brille|Brülle|眼镜|眼鏡|Occhiali|Naočale|Očale|Glasses
Hut|Huet|帽子|帽子|Cappello|Šešir|Škrlak|Hat
Schuh|Schueh|鞋子|靴|Scarpa|Cipela|Cipela|Shoe
Ring|Ring|戒指|指輪|Anello|Prsten|Prsten|Ring
Tasche|Täsche|包|かばん|Borsa|Torba|Torba|Bag
Kleid|Chleid|连衣裙|ドレス|Vestito|Haljina|Oprava|Dress
Hand-schuh|Händsche|手套|手袋|Guanto|Rukavica|Rukavica|Glove
Bart|Bart|胡子|ひげ|Barba|Brada|Brada|Beard`,
  things: `
Gold|Gold|黄金|金|Oro|Zlato|Zlato|Gold
Geld|Gäld|钱|お金|Denaro|Novac|Penezi|Money
Telefon|Telefon|电话|電話|Telefono|Telefon|Telefon|Phone
Roboter|Roboter|机器人|ロボット|Robot|Robot|Robot|Robot
Brief|Brief|信|手紙|Lettera|Pismo|Pismo|Letter
Bombe|Bombe|炸弹|爆弾|Bomba|Bomba|Bomba|Bomb
Drache|Drache|龙|竜|Drago|Zmaj|Zmaj|Dragon
Geist|Geischt|鬼|幽霊|Fantasma|Duh|Duh|Ghost
Schatten|Schatte|影子|影|Ombra|Sjenka|Senka|Shadow
Traum|Traum|梦|夢|Sogno|San|Senja|Dream
Magnet|Magnet|磁铁|磁石|Calamita|Magnet|Magnet|Magnet
Hammer|Hammer|锤子|ハンマー|Martello|Čekić|Kladivo|Hammer
Flasche|Fläsche|瓶子|瓶|Botti-glia|Flaša|Flaša|Bottle
Krone|Chrone|王冠|王冠|Corona|Kruna|Kruna|Crown`,
};

/** `rows[i]` meint in jeder Sprache denselben Begriff. */
const ROWS = Object.entries(TABLE).flatMap(([category, lines]) =>
  lines
    .trim()
    .split('\n')
    .map((line) => ({ category: category as WordCategory, words: line.split('|') })),
);
export const WORD_COUNT = ROWS.length;

export const word = (row: number, language: WordLanguage): string => ROWS[row]!.words[WORD_LANGUAGES.indexOf(language)]!.replace('-', '\u00AD');
export const categoryOf = (row: number): WordCategory => ROWS[row]!.category;

/** Kleinschreibung ohne Akzente, Katakana wie Hiragana. Umlaute einmal als Grundbuchstabe und einmal ausgeschrieben. */
function spellings(text: string): string[] {
  const low = text.toLocaleLowerCase('de').normalize('NFKC');
  const long = low.replaceAll('ä', 'ae').replaceAll('ö', 'oe').replaceAll('ü', 'ue').replaceAll('ß', 'ss');
  return [low.replaceAll('ß', 'ss'), long].map((t) =>
    plainWord(t.normalize('NFD').replace(/[\u0300-\u036F]/g, '')).replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60)),
  );
}

/** Höchstens ein Tippfehler: ein Buchstabe zu viel, zu wenig, vertauscht oder falsch. */
function nearly(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
  return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

/** Meint der geschriebene Text dieses Wort? Artikel, Akzente und ein Tippfehler in langen Wörtern stören nicht, jede Sprache der Liste gilt. */
export function guessesWord(text: string, row: number, language: WordLanguage): boolean {
  const tries = [text, text.trim().split(/\s+/).at(-1)!].flatMap(spellings);
  const hits = (at: number, fits: (a: string, b: string) => boolean) => spellings(word(at, language)).some((w) => tries.some((t) => fits(t, w)));
  if (WORD_LANGUAGES.some((id) => spellings(word(row, id)).some((w) => tries.includes(w)))) return true;
  // Ein Tippfehler darf kein anderes Wort der Liste treffen.
  if (ROWS.some((_, i) => i !== row && hits(i, (a, b) => a === b))) return false;
  return hits(row, (a, b) => b.length >= 5 && nearly(a, b));
}
