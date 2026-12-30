import { WORD_LANGUAGES, type WordCategory, type WordLanguage } from '../words.ts';

/** Eine Zeile pro Begriff: Deutsch, Schweizerdeutsch, Chinesisch, Japanisch, Italienisch, Bosnisch. `-` zeigt, wo ein langes Wort trennen darf. */
const TABLE: Record<WordCategory, string> = {
  animals: `
Hund|Hund|狗|犬|Cane|Pas
Katze|Chatz|猫|猫|Gatto|Mačka
Pferd|Ross|马|馬|Cavallo|Konj
Elefant|Elefant|大象|象|Elefante|Slon
Pinguin|Pinguin|企鹅|ペンギン|Pinguino|Pingvin
Schlange|Schlange|蛇|蛇|Serpente|Zmija
Biene|Biendli|蜜蜂|蜂|Ape|Pčela
Frosch|Frosch|青蛙|カエル|Rana|Žaba
Löwe|Löi|狮子|ライオン|Leone|Lav
Eule|Üüle|猫头鹰|フクロウ|Gufo|Sova
Hai|Hai|鲨鱼|サメ|Squalo|Ajkula
Schnecke|Schnägg|蜗牛|カタツムリ|Lumaca|Puž
Affe|Aff|猴子|猿|Scimmia|Majmun
Schmetter-ling|Summer-vogel|蝴蝶|蝶|Farfalla|Leptir`,
  food: `
Brot|Brot|面包|パン|Pane|Hljeb
Käse|Chäs|奶酪|チーズ|Formag-gio|Sir
Apfel|Öpfel|苹果|りんご|Mela|Jabuka
Schoko-lade|Schoggi|巧克力|チョコレート|Ciocco-lato|Čokolada
Ei|Ei|鸡蛋|卵|Uovo|Jaje
Honig|Honig|蜂蜜|はちみつ|Miele|Med
Salz|Salz|盐|塩|Sale|So
Suppe|Suppe|汤|スープ|Zuppa|Supa
Zitrone|Zitrone|柠檬|レモン|Limone|Limun
Kaffee|Kafi|咖啡|コーヒー|Caffè|Kafa
Reis|Riis|米饭|ご飯|Riso|Riža
Eis|Glacé|冰淇淋|アイスクリーム|Gelato|Sladoled
Nuss|Nuss|坚果|ナッツ|Noce|Orah
Pilz|Pilz|蘑菇|きのこ|Fungo|Gljiva`,
  home: `
Schlüs-sel|Schlüs-sel|钥匙|鍵|Chiave|Ključ
Spiegel|Spiegel|镜子|鏡|Specchio|Ogledalo
Lampe|Lampe|台灯|ランプ|Lampada|Lampa
Bett|Bett|床|ベッド|Letto|Krevet
Fenster|Fän-schter|窗户|窓|Finestra|Prozor
Treppe|Stäge|楼梯|階段|Scala|Stepe-nice
Löffel|Löffel|勺子|スプーン|Cuc-chiaio|Kašika
Messer|Mässer|刀|ナイフ|Coltello|Nož
Uhr|Uhr|时钟|時計|Orologio|Sat
Teppich|Teppich|地毯|じゅうたん|Tappeto|Tepih
Seife|Seife|肥皂|石けん|Sapone|Sapun
Kerze|Cherze|蜡烛|ろうそく|Candela|Svijeća
Stuhl|Stuel|椅子|椅子|Sedia|Stolica
Kühl-schrank|Chüel-schrank|冰箱|冷蔵庫|Frigo-rifero|Frižider`,
  places: `
Schule|Schuel|学校|学校|Scuola|Škola
Strand|Strand|海滩|浜辺|Spiaggia|Plaža
Mu-seum|Mu-seum|博物馆|博物館|Museo|Muzej
Bahnhof|Bahnhof|火车站|駅|Stazione|Stanica
Kranken-haus|Spital|医院|病院|Ospedale|Bolnica
Kirche|Chile|教堂|教会|Chiesa|Crkva
Schloss|Schloss|城堡|城|Castello|Dvorac
Markt|Märt|市场|市場|Mercato|Pijaca
Insel|Insle|岛|島|Isola|Ostrvo
Brücke|Brugg|桥|橋|Ponte|Most
Kino|Kino|电影院|映画館|Cinema|Kino
Gefäng-nis|Gfängnis|监狱|刑務所|Prigione|Zatvor
Biblio-thek|Biblio-thek|图书馆|図書館|Biblio-teca|Biblio-teka
Zoo|Zoo|动物园|動物園|Zoo|Zoološki vrt`,
  nature: `
Berg|Bärg|山|山|Montagna|Planina
Fluss|Fluss|河流|川|Fiume|Rijeka
Wald|Wald|森林|森|Bosco|Šuma
Regen|Räge|雨|雨|Pioggia|Kiša
Schnee|Schnee|雪|雪|Neve|Snijeg
Blitz|Blitz|闪电|稲妻|Fulmine|Munja
Mond|Mond|月亮|月|Luna|Mjesec
Sonne|Sunne|太阳|太陽|Sole|Sunce
Stern|Stärn|星星|星|Stella|Zvijezda
Wüste|Wüeschti|沙漠|砂漠|Deserto|Pustinja
Vulkan|Vulkan|火山|火山|Vulcano|Vulkan
Rose|Rose|玫瑰|バラ|Rosa|Ruža
Nebel|Näbel|雾|霧|Nebbia|Magla
Höhle|Höhli|洞穴|洞窟|Grotta|Pećina`,
  jobs: `
Arzt|Dokter|医生|医者|Medico|Doktor
Lehrer|Lehrer|老师|先生|Inse-gnante|Učitelj
Polizist|Poli-zischt|警察|警察官|Poli-ziotto|Poli-cajac
Koch|Choch|厨师|料理人|Cuoco|Kuhar
Pilot|Pilot|飞行员|パイロット|Pilota|Pilot
Bauer|Puur|农民|農家|Conta-dino|Seljak
Richter|Richter|法官|裁判官|Giudice|Sudija
Maler|Maler|画家|画家|Pittore|Slikar
Detektiv|Detektiv|侦探|探偵|Detec-tive|Detektiv
Pirat|Pirat|海盗|海賊|Pirata|Gusar
König|Chünig|国王|王様|Re|Kralj
Clown|Clown|小丑|ピエロ|Paglia-ccio|Klaun
Friseur|Coiffeur|理发师|美容師|Parruc-chiere|Frizer
Feuerwehr-mann|Füürwehr-maa|消防员|消防士|Pompiere|Vatro-gasac`,
  leisure: `
Fußball|Fuess-ball|足球|サッカー|Calcio|Fudbal
Tanz|Tanz|舞蹈|ダンス|Ballo|Ples
Gitarre|Gitarre|吉他|ギター|Chitarra|Gitara
Klavier|Klavier|钢琴|ピアノ|Piano-forte|Klavir
Buch|Buech|书|本|Libro|Knjiga
Karte|Charte|扑克牌|トランプ|Carta|Karta
Würfel|Würfel|骰子|サイコロ|Dado|Kocka
Zelt|Zält|帐篷|テント|Tenda|Šator
Angel|Angle|钓鱼竿|釣り竿|Canna da pesca|Štap za pecanje
Ski|Schii|滑雪板|スキー|Sci|Skije
Geschenk|Gschänk|礼物|プレゼント|Regalo|Poklon
Ball|Balle|球|ボール|Palla|Lopta
Puppe|Bäbi|洋娃娃|人形|Bambola|Lutka
Zauberei|Zauberei|魔术|手品|Magia|Magija`,
  travel: `
Auto|Auto|汽车|車|Auto|Auto
Flugzeug|Flugzüg|飞机|飛行機|Aereo|Avion
Schiff|Schiff|船|船|Nave|Brod
Fahrrad|Velo|自行车|自転車|Bici-cletta|Bicikl
Zug|Zug|火车|電車|Treno|Voz
Rakete|Ragete|火箭|ロケット|Razzo|Raketa
Bus|Bus|公共汽车|バス|Autobus|Autobus
Koffer|Koffer|行李箱|スーツケース|Valigia|Kofer
Kamera|Kamera|照相机|カメラ|Foto-camera|Kamera
Kompass|Kompass|指南针|コンパス|Bussola|Kompas
Hotel|Hotel|酒店|ホテル|Hotel|Hotel
Straße|Strass|马路|道路|Strada|Cesta
Ampel|Ample|红绿灯|信号|Semaforo|Semafor
Motor|Motor|发动机|エンジン|Motore|Motor`,
  body: `
Auge|Aug|眼睛|目|Occhio|Oko
Hand|Hand|手|手|Mano|Ruka
Herz|Härz|心脏|心臓|Cuore|Srce
Nase|Nase|鼻子|鼻|Naso|Nos
Zahn|Zah|牙齿|歯|Dente|Zub
Haar|Haar|头发|髪|Capelli|Kosa
Brille|Brülle|眼镜|眼鏡|Occhiali|Naočale
Hut|Huet|帽子|帽子|Cappello|Šešir
Schuh|Schueh|鞋子|靴|Scarpa|Cipela
Ring|Ring|戒指|指輪|Anello|Prsten
Tasche|Täsche|包|かばん|Borsa|Torba
Kleid|Chleid|连衣裙|ドレス|Vestito|Haljina
Hand-schuh|Händsche|手套|手袋|Guanto|Rukavica
Bart|Bart|胡子|ひげ|Barba|Brada`,
  things: `
Gold|Gold|黄金|金|Oro|Zlato
Geld|Gäld|钱|お金|Denaro|Novac
Telefon|Telefon|电话|電話|Telefono|Telefon
Roboter|Roboter|机器人|ロボット|Robot|Robot
Brief|Brief|信|手紙|Lettera|Pismo
Bombe|Bombe|炸弹|爆弾|Bomba|Bomba
Drache|Drache|龙|竜|Drago|Zmaj
Geist|Geischt|鬼|幽霊|Fantasma|Duh
Schatten|Schatte|影子|影|Ombra|Sjenka
Traum|Traum|梦|夢|Sogno|San
Magnet|Magnet|磁铁|磁石|Calamita|Magnet
Hammer|Hammer|锤子|ハンマー|Martello|Čekić
Flasche|Fläsche|瓶子|瓶|Botti-glia|Flaša
Krone|Chrone|王冠|王冠|Corona|Kruna`,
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
/** Alle Zeilen einer Kategorie. */
export const rowsOf = (category: WordCategory): number[] => ROWS.flatMap((r, i) => (r.category === category ? [i] : []));
