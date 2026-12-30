import type { Rules } from './de.ts';

export const gsw: Rules = {
  blackjack: [
    ['Ziil', 'Chumm nöcher a 21 als de Dealer, aber nöd drüber. Alli spiled nur gäge de Dealer.'],
    ['Chartewärt', 'Zahle zelled iren Wärt, Bueb, Dame und König 10, es Ass 1 oder 11.'],
    ['Din Zug', 'Charte: no eini zieh. Stah: fertig. Verdopple: Iisatz verdopple und gnau ei Charte übercho. Teile: zwei gliichwärtigi Charte werded zwei Händ, höchschtens vier. Teilti Ass überchömed je ei Charte.'],
    ['Uszahlig', 'De Dealer zieht bis 17. En Sieg zahlt 1:1, en Blackjack us de erschte zwei Charte 3:2. Bi Gliichstand überchunsch de Iisatz zrugg.'],
  ],
  poker: [
    ['Ziil', 'Gwünn de Pot mit de beschte Hand us foif Charte, oder bring alli andere zum Passe.'],
    ['Ablauf', 'Jede überchunnt zwei verdeckti Charte. I d Mitti chömed zerscht drü, denn eini, denn no eini. Vor und nach jedem Schritt wird gsetzt. D zeigt de Dealer, di zwei Plätz denaa zahled d Blinds.'],
    ['Din Zug', 'Schiebe: nüt setze. Mitgah: de Iisatz usgliiche. Erhöhe: meh setze. Passe: usstiige. All-in: alles setze.'],
    ['Rangfolg', 'Vo schwach zu starch: Höchi Charte, Paar, Zwei Paar, Drilling, Strass, Flush, Full House, Vierling, Straight Flush.'],
  ],
  baccarat: [
    ['Ziil', 'Tipp, weli Siite nöcher a 9 chunnt: Spieler oder Bank. Beides sind nur Näme, niemer spilt si sälber.'],
    ['Chartewärt', 'Ass zellt 1, 2 bis 9 iren Wärt, 10 und Bilder 0. Vo de Summe zellt nur di letscht Ziffere: 7 und 8 sind 15, also 5.'],
    ['Ablauf', 'Beidi Siite überchömed zwei Charte. Öb e dritti chunnt, regled feschti Tabälle. Bi 8 oder 9 us zwei Charte isch sofort Schluss.'],
    ['Uszahlig', 'Spieler und Bank zahled 1:1, d Bank bi emene Sieg mit 6 nur d Hälfti. Unentschide zahlt 8:1, Iisätz uf Spieler und Bank gits denn zrugg.'],
  ],
  race: [
    ['Ziil', 'Setz uf s Ross, wo als erschts is Ziil chunnt.'],
    ['Quote', 'D Zahl hinder em Ross isch d Quote. Bi × 3,5 überchunsch für 10 Chips 35 zrugg, de Iisatz isch det debii. Chliini Quote heisst: gwünnt öfter.'],
    ['Ablauf', 'Ross aatippe, denn Chips. Du dörfsch uf mehreri Ross setze. Sobald alli gsetzt händ, startet s Ränne.'],
  ],
  lastcard: [
    ['Ziil', 'Wird als Erschte alli Charte los.'],
    ['Din Zug', 'Leg e Charte mit de gliiche Farb oder em gliiche Wärt. Öb e Charte passt, muesch sälber gseh. Suscht zieh e Charte. Passt si, dörfsch si sofort lege.'],
    ['Bsunderi Charte', 'Kreis mit Strich: De Nächscht setzt us.\nPfiil: D Richtig wächslet, zu zweit setzt de ander us.\n+2: De Nächscht zieht zwei und setzt us.\nVier Farbe: Du wählsch d Farb.\n+4: Farb wähle, de Nächscht zieht vier und setzt us. Nur erlaubt, wenn du di gültig Farb nöd häsch.'],
    ['«Letschti Charte» rüefe und verwütsche', 'Häsch nur no ei Charte, tipp sofort uf «Letschti Charte!». Wer das vergisst, cha verwütscht werde: Tippt öpper vor em nächschte Zug uf «Verwütsche», ziehsch zwei Strafcharte.'],
    ['Pünkt', 'Wer e Rundi gwünnt, überchunnt Pünkt für alli Charte, wo di andere no händ: Zahle iren Wärt, Ussetze, Richtigswächsel und +2 je 20, Farbwahl und +4 je 50. D Pünkt zelled über alli Runde zäme.'],
  ],
  songs: [
    ['Ziil', 'Finded zäme de bescht Song zumene Thema.'],
    ['Iireiche', 'Jede füegt ein oder zwei YouTube-Links ii. Wer was iigreicht het, bliibt bis zum Schluss ghäim.'],
    ['Duell', 'Immer zwei Songs träted aa, denn stimmed alli ab, au Zueschauer. De Sieger chunnt wiiter, bis eine übrig isch. Bi Gliichstand entscheidet s Los. Bi unggrader Zahl chunnt en Song ohni Duell wiiter.'],
    ['Host', 'Nur de Host schaltet wiiter.'],
  ],
  world: [
    ['Ziil', 'Erfüll din gheime Uftrag oder erober di ganz Wält, je nach Iistellig. De Uftrag zellt nur i dim eigene Zug.'],
    ['Truppe setze', 'Am Aafang vo dim Zug überchunsch en Drittel vo dine Gebiet als Truppe, mindeschtens 3. En ganze Kontinent bringt extra, d Zahl staht uf de Charte.'],
    ['Aagriife', 'Griif vomene Gebiet mit mindeschtens 2 Truppe es Nachbergebiet aa. Du würflisch mit bis zu 3, d Verteidigung mit bis zu 2 Würfel. Di höchschte werded vergliche, de tüüfer verlüürt e Truppe. Bi Gliichstand gwünnt d Verteidigung.'],
    ['Zug beände', 'Eimal dörfsch Truppe über zämehängendi eigeni Gebiet verschiebe. Das beändet de Zug.'],
    ['Charte', 'Häsch öppis eroberet, überchunsch e Charte. Drü gliichi oder drü verschideni Zeiche bringed Truppe: 4, 6, 8, 10, 12, 15, denaa je 5 meh. Mit foif Charte muesch tuusche.'],
  ],
  chess: [
    ['Ziil', 'Setz de gägnerisch König matt: Er wird aagriffe und cha nüm furt.'],
    ['Din Zug', 'Tipp e Figur aa, denn es markierts Fäld. Chunnt en Buur i di letscht Reihe, wird er umgwandlet.'],
    ['Remis', 'Ohni Sieger isch fertig bi Patt, drümal gliicher Stellig, 50 Züg ohni Schlah oder Buurezug, z wenig Figure oder wenn ihr eu einiged.'],
    ['Uhr', 'D Uhr lauft ab em erschte Zug vo Wiiss. Wer kei Ziit meh het, verlüürt.'],
  ],
  backgammon: [
    ['Ziil', 'Bring alli 15 Stei i dis Heimfäld und würfle si denn use.'],
    ['Din Zug', 'Würfle und zieh für jede Würfel en Stei. En Pasch zellt viermal. Wo zwei oder meh gägnerischi Stei stönd, dörfsch nöd hii. Du muesch so vill Würfel bruuche wie möglich.'],
    ['Schlah', 'En einzelne Stei cha gschlage werde. Er landet i de Mitti und mues zerscht zrugg is Spiil.'],
    ['Schluss', 'Usewürfle dörfsch erscht, wenn alli Stei im Heimfäld sind. Bis «Fertig» chasch Züg zruggnää.'],
  ],
  go: [
    ['Ziil', 'Umschlüss meh Flächi als dis Gägenüber.'],
    ['Din Zug', 'Tipp en Schnittpunkt aa und bestätig. Stei werded nöd bewegt. Verlüürt e Gruppe ire letscht freie Nachberpunkt, wird si gschlage.'],
    ['Verbote', 'Du dörfsch dich nöd sälber schlah und kei früeneri Stellig widerhole.'],
    ['Schluss und Pünkt', 'Passed beidi nachenand, markiered ihr toti Stei. Jede Stei und jede umschlossni Punkt zellt 1. Wiiss überchunnt zuesätzlich Komi, will Schwarz aafangt.'],
  ],
  shogi: [
    ['Ziil', 'Setz de gägnerisch König matt.'],
    ['Din Zug', 'Tipp e Figur aa, denn es markierts Fäld. D Läsehilf zeigt Buechstabe zu de Schriftzeiche.'],
    ['Iisetze', 'Gschlagni Figure ghöred dir. Statt z zieh, dörfsch eini devo uf es freis Fäld setze. Nie zwei eigeni Buure i de gliiche Spalte, und kes Matt dur en iigsetzte Buur.'],
    ['Umwandle', 'I de letschte drü Reihe dörfed di meischte Figure umgwandlet werde. Si werded rot und ziehnd andersch.'],
    ['Schluss', 'Viermal di gliich Stellig isch remis, mit Duurschach verlüürt, wer Schach git.'],
  ],
  mahjong: [
    ['Ziil', 'Sammle vier Sätz und es Paar. En Satz isch e Folg us drü Zahle vo einere Farb, en Drilling oder en Vierling.'],
    ['Din Zug', 'Du ziehsch en Ziegel und wirfsch ein ab: aatippe, nomal aatippe.'],
    ['Aasäge', 'De abgworfni Ziegel dörfsch nää: Chow für e Folg (nur vom Platz vor dir), Pong für drü gliichi, Kong für vier gliichi. Die Sätz liged denn offe.'],
    ['Gwünne', 'Du bruuchsch mindeschtens 3 Faan. Faan gits für bsunderi Händ, zum Biispiil nur Folge 1, nur Drilling 3, ei Farb mit Ehreziegel 3, reini Farb 7. Drachedrilling und din eigene Wind zelled je 1.'],
    ['Zahle', 'Je meh Faan, desto meh Chips. Wer de Siegziegel abgworfe het, zahlt dopplet. Ziehsch en sälber, zahled alli dopplet.'],
  ],
};
