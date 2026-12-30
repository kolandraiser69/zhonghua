import type { Rules } from './de.ts';

export const bs: Rules = {
  blackjack: [
    ['Cilj', 'Budi bliže 21 nego djelitelj, ali ne preko. Svi igraju samo protiv djelitelja.'],
    ['Vrijednost karata', 'Brojevi vrijede koliko piše, žandar, dama i kralj 10, as 1 ili 11.'],
    ['Tvoj potez', 'Karta: uzmi još jednu. Stani: gotovo. Udvostruči: udvostruči ulog i dobij tačno jednu kartu. Podijeli: dvije karte iste vrijednosti postaju dvije ruke, najviše četiri. Podijeljeni asovi dobiju po jednu kartu.'],
    ['Isplata', 'Djelitelj vuče do 17. Pobjeda plaća 1:1, blackjack iz prve dvije karte 3:2. Kod izjednačenja dobijaš ulog nazad.'],
  ],
  poker: [
    ['Cilj', 'Osvoji pot najboljom rukom od pet karata ili natjeraj sve ostale da odustanu.'],
    ['Tok igre', 'Svako dobije dvije skrivene karte. Na sredinu dolaze prvo tri, pa jedna, pa još jedna karta. Prije i poslije svakog koraka se ulaže. D označava djelitelja, dva mjesta iza njega plaćaju blindove.'],
    ['Tvoj potez', 'Čekaj: ne ulažeš ništa. Prati: izjednači ulog. Povisi: uloži više. Odustani: izlaziš iz ruke. All-in: uloži sve.'],
    ['Jačina ruku', 'Od slabije ka jačoj: visoka karta, par, dva para, tri iste, skala, boja, full house, četiri iste, skala u boji.'],
  ],
  baccarat: [
    ['Cilj', 'Pogodi koja strana je bliža 9: igrač ili banka. To su samo nazivi, niko ih ne igra sam.'],
    ['Vrijednost karata', 'As vrijedi 1, od 2 do 9 koliko piše, 10 i slike 0. Od zbira se računa samo zadnja cifra: 7 i 8 su 15, dakle 5.'],
    ['Tok igre', 'Obje strane dobiju dvije karte. Da li dolazi treća, određuju stalna pravila. Sa 8 ili 9 iz dvije karte odmah je kraj.'],
    ['Isplata', 'Igrač i banka plaćaju 1:1, banka samo pola ako pobijedi sa 6. Neriješeno plaća 8:1, a ulozi na igrača i banku se tada vraćaju.'],
  ],
  race: [
    ['Cilj', 'Uloži na konja koji prvi stigne na cilj.'],
    ['Kvote', 'Broj iza konja je kvota. Kod × 3,5 za 10 žetona dobiješ 35 nazad, ulog je uračunat. Mala kvota znači da češće pobjeđuje.'],
    ['Tok igre', 'Dodirni konja, pa žetone. Možeš uložiti na više konja. Kad svi ulože, trka počinje.'],
  ],
  lastcard: [
    ['Cilj', 'Riješi se svih karata prije ostalih.'],
    ['Tvoj potez', 'Baci kartu iste boje ili iste vrijednosti. Sam/a moraš vidjeti da li karta odgovara. Inače vuci jednu kartu. Ako odgovara, možeš je odmah baciti.'],
    ['Posebne karte', 'Precrtani krug: sljedeći preskače.\nStrelice: mijenja se smjer, udvoje drugi preskače.\n+2: sljedeći vuče dvije i preskače.\nČetiri boje: ti biraš boju.\n+4: biraš boju, sljedeći vuče četiri i preskače. Samo ako nemaš važeću boju.'],
    ['Reci „zadnja karta“ i uhvati druge', 'Kad ti ostane jedna karta, odmah dodirni „Zadnja karta!“. Ko zaboravi, može biti uhvaćen: ako neko prije sljedećeg poteza dodirne „Uhvati“, vučeš dvije kaznene karte.'],
    ['Bodovi', 'Ko dobije rundu, dobija bodove za sve karte koje su ostale drugima: brojevi koliko piše, preskakanje, promjena smjera i +2 po 20, izbor boje i +4 po 50. Bodovi se sabiraju kroz sve runde.'],
  ],
  songs: [
    ['Cilj', 'Zajedno nađite najbolju pjesmu na neku temu.'],
    ['Prijava', 'Svako doda jedan ili dva YouTube linka. Ko je šta prijavio, ostaje tajna do kraja.'],
    ['Dueli', 'Uvijek se takmiče dvije pjesme, onda svi glasaju, i gledaoci. Pobjednik ide dalje dok ne ostane jedna. Kod izjednačenja odlučuje žrijeb. Kod neparnog broja jedna pjesma prolazi bez duela.'],
    ['Host', 'Samo host nastavlja dalje.'],
  ],
  world: [
    ['Cilj', 'Ispuni svoj tajni zadatak ili osvoji cijeli svijet, zavisno od postavke. Zadatak se računa samo u tvom potezu.'],
    ['Postavljanje trupa', 'Na početku poteza dobijaš trećinu broja svojih teritorija u trupama, najmanje 3. Cijeli kontinent donosi dodatak, broj piše na karti.'],
    ['Napad', 'S teritorije sa najmanje 2 trupe napadni susjednu. Ti bacaš do 3 kocke, odbrana do 2. Porede se najveće, manja gubi jednu trupu. Kod istog broja pobjeđuje odbrana.'],
    ['Kraj poteza', 'Jednom smiješ premjestiti trupe preko povezanih svojih teritorija. Time se potez završava.'],
    ['Karte', 'Ako si nešto osvojio/la, dobijaš kartu. Tri ista ili tri različita znaka donose trupe: 4, 6, 8, 10, 12, 15, zatim po 5 više. S pet karata moraš zamijeniti.'],
  ],
  chess: [
    ['Cilj', 'Matiraj protivničkog kralja: napadnut je i ne može pobjeći.'],
    ['Tvoj potez', 'Dodirni figuru, pa označeno polje. Kad pješak stigne do zadnjeg reda, pretvara se.'],
    ['Remi', 'Bez pobjednika je kod pata, tri puta iste pozicije, 50 poteza bez uzimanja ili pješaka, premalo figura ili po dogovoru.'],
    ['Sat', 'Sat teče od prvog poteza bijelog. Ko ostane bez vremena, gubi.'],
  ],
  backgammon: [
    ['Cilj', 'Dovedi svih 15 kamenčića u svoje polje i zatim ih iznesi.'],
    ['Tvoj potez', 'Baci kocke i za svaku pomjeri kamenčić. Dupli broj vrijedi četiri puta. Ne smiješ tamo gdje su dva ili više protivničkih. Moraš iskoristiti što više kocki.'],
    ['Udaranje', 'Usamljen kamenčić može biti udaren. Ide na sredinu i mora se prvi vratiti u igru.'],
    ['Kraj', 'Iznositi smiješ tek kad su svi u tvom polju. Do „Gotovo“ možeš vratiti poteze.'],
  ],
  go: [
    ['Cilj', 'Opkoli više prostora od protivnika.'],
    ['Tvoj potez', 'Dodirni raskrsnicu i potvrdi. Kamenje se ne pomjera. Grupa koja izgubi zadnju slobodnu susjednu tačku je zarobljena.'],
    ['Zabranjeno', 'Ne smiješ zarobiti sam/a sebe niti ponoviti raniju poziciju.'],
    ['Kraj i bodovi', 'Kad oboje zaredom kažete dalje, označite mrtvo kamenje. Svaki kamen i svaka opkoljena tačka vrijede 1. Bijeli dobija i komi, jer crni počinje.'],
  ],
  shogi: [
    ['Cilj', 'Matiraj protivničkog kralja.'],
    ['Tvoj potez', 'Dodirni figuru, pa označeno polje. Pomoć za čitanje pokazuje slova.'],
    ['Ubacivanje', 'Zarobljene figure su tvoje. Umjesto poteza smiješ jednu staviti na slobodno polje. Nikad dva svoja pješaka u istoj koloni i nema mata ubačenim pješakom.'],
    ['Pretvaranje', 'U zadnja tri reda većina figura se može pretvoriti. Postaju crvene i kreću se drugačije.'],
    ['Kraj', 'Četiri puta ista pozicija je remi, a kod stalnog šaha gubi onaj ko daje šah.'],
  ],
  mahjong: [
    ['Cilj', 'Skupi četiri grupe i par. Grupa je niz od tri broja iste boje, tri iste ili četiri iste pločice.'],
    ['Tvoj potez', 'Vučeš pločicu i jednu odbacuješ: dodirni je, pa još jednom.'],
    ['Najave', 'Odbačenu pločicu smiješ uzeti: chow za niz (samo s mjesta prije tebe), pong za tri iste, kong za četiri iste. Te grupe su onda otvorene.'],
    ['Pobjeda', 'Treba ti najmanje 3 faana. Dobijaju se za posebne ruke, na primjer samo nizovi 1, samo trojke 3, jedna boja s počasnim 3, čista boja 7. Trojke zmajeva i tvog vjetra vrijede po 1.'],
    ['Plaćanje', 'Više faana, više žetona. Ko je odbacio pobjedničku pločicu, plaća duplo. Ako je sam/a izvučeš, svi plaćaju duplo.'],
  ],
};
