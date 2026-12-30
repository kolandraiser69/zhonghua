import type { Rules } from './de.ts';

export const it: Rules = {
  blackjack: [
    ['Obiettivo', 'Avvicinati a 21 più del banco, senza superarlo. Tutti giocano solo contro il banco.'],
    ['Valore delle carte', 'I numeri valgono il loro valore, fante, donna e re 10, l’asso 1 o 11.'],
    ['Il tuo turno', 'Carta: ne prendi un’altra. Stare: hai finito. Raddoppiare: raddoppi la puntata e ricevi una sola carta. Dividere: due carte di pari valore diventano due mani, al massimo quattro. Gli assi divisi ricevono una carta ciascuno.'],
    ['Pagamenti', 'Il banco pesca fino a 17. La vittoria paga 1:1, un blackjack con le prime due carte 3:2. In caso di pareggio riprendi la puntata.'],
  ],
  poker: [
    ['Obiettivo', 'Vinci il piatto con la migliore mano di cinque carte, oppure fai passare tutti gli altri.'],
    ['Svolgimento', 'Ognuno riceve due carte coperte. Al centro arrivano prima tre carte, poi una, poi un’altra. Prima e dopo ogni passo si punta. D indica il mazziere, i due posti dopo pagano i bui.'],
    ['Il tuo turno', 'Check: non punti. Vedere: pareggi la puntata. Rilanciare: punti di più. Passare: lasci la mano. All-in: punti tutto.'],
    ['Punteggi', 'Dal più debole al più forte: carta alta, coppia, doppia coppia, tris, scala, colore, full, poker, scala colore.'],
  ],
  baccarat: [
    ['Obiettivo', 'Indovina quale lato si avvicina di più a 9: giocatore o banco. Sono solo nomi, nessuno li gioca davvero.'],
    ['Valore delle carte', 'L’asso vale 1, da 2 a 9 il loro valore, 10 e figure 0. Della somma conta solo l’ultima cifra: 7 e 8 fanno 15, cioè 5.'],
    ['Svolgimento', 'I due lati ricevono due carte. Regole fisse decidono se arriva la terza. Con 8 o 9 in due carte si chiude subito.'],
    ['Pagamenti', 'Giocatore e banco pagano 1:1, il banco solo la metà se vince con 6. Il pareggio paga 8:1 e le puntate su giocatore e banco tornano indietro.'],
  ],
  race: [
    ['Obiettivo', 'Punta sul cavallo che arriva primo.'],
    ['Quote', 'Il numero dopo il cavallo è la quota. Con × 3,5 per 10 fiches ne ricevi 35, puntata compresa. Quota bassa vuol dire che vince più spesso.'],
    ['Svolgimento', 'Tocca un cavallo, poi le fiches. Puoi puntare su più cavalli. Quando tutti hanno puntato, si parte.'],
  ],
  lastcard: [
    ['Obiettivo', 'Resta senza carte prima degli altri.'],
    ['Il tuo turno', 'Gioca una carta dello stesso colore o valore. Devi vedere da solo se una carta va bene. Altrimenti pesca una carta: se va bene, puoi giocarla subito.'],
    ['Carte speciali', 'Cerchio barrato: il prossimo salta il turno.\nFrecce: cambia il giro, in due salta l’altro.\n+2: il prossimo pesca due carte e salta.\nQuattro colori: scegli tu il colore.\n+4: scegli il colore, il prossimo pesca quattro carte e salta. Solo se non hai il colore valido.'],
    ['Dire “ultima carta” e farsi beccare', 'Quando ti resta una carta, tocca subito “Ultima carta!”. Chi se ne dimentica può essere beccato: se qualcuno tocca “Beccato” prima della mossa successiva, peschi due carte.'],
    ['Punti', 'Chi vince il turno riceve punti per le carte rimaste agli altri: i numeri il loro valore, salto, cambio giro e +2 20 ciascuno, scelta colore e +4 50 ciascuno. I punti si sommano in tutte le partite.'],
  ],
  songs: [
    ['Obiettivo', 'Trovate insieme la canzone migliore per un tema.'],
    ['Proposte', 'Ognuno inserisce uno o due link di YouTube. Chi ha proposto cosa resta segreto fino alla fine.'],
    ['Duelli', 'Si sfidano due canzoni alla volta, poi votano tutti, anche gli spettatori. Chi vince va avanti, finché ne resta una. In parità decide la sorte. Se sono dispari, una canzone passa senza duello.'],
    ['Host', 'Solo l’host passa al punto successivo.'],
  ],
  world: [
    ['Obiettivo', 'Completa la tua missione segreta o conquista tutto il mondo, secondo l’impostazione. La missione vale solo nel tuo turno.'],
    ['Piazzare le truppe', 'All’inizio del turno ricevi un terzo dei tuoi territori in truppe, almeno 3. Un continente intero dà un extra, il numero è sulla mappa.'],
    ['Attaccare', 'Da un territorio con almeno 2 truppe attacca un vicino. Tu tiri fino a 3 dadi, la difesa fino a 2. Si confrontano i più alti, il più basso perde una truppa. In parità vince la difesa.'],
    ['Finire il turno', 'Una volta puoi spostare truppe tra territori tuoi collegati. Poi il turno finisce.'],
    ['Carte', 'Se hai conquistato qualcosa, ricevi una carta. Tre simboli uguali o tre diversi danno truppe: 4, 6, 8, 10, 12, 15, poi 5 in più ogni volta. Con cinque carte devi scambiare.'],
  ],
  chess: [
    ['Obiettivo', 'Dai scacco matto al re avversario: è attaccato e non può più salvarsi.'],
    ['Il tuo turno', 'Tocca un pezzo, poi una casella segnata. Un pedone che arriva in fondo viene promosso.'],
    ['Patta', 'Finisce pari con lo stallo, tre volte la stessa posizione, 50 mosse senza catture né pedoni, pochi pezzi o di comune accordo.'],
    ['Orologio', 'Parte con la prima mossa del bianco. Chi finisce il tempo perde.'],
  ],
  backgammon: [
    ['Obiettivo', 'Porta tutte le 15 pedine nella tua casa e poi falle uscire.'],
    ['Il tuo turno', 'Tira e muovi una pedina per ogni dado. Un doppio vale quattro volte. Non puoi andare dove ci sono due o più pedine avversarie. Devi usare più dadi possibile.'],
    ['Colpire', 'Una pedina sola può essere colpita. Va al centro e deve rientrare per prima.'],
    ['Fine', 'Puoi far uscire le pedine solo quando sono tutte in casa. Fino a “Fatto” puoi annullare.'],
  ],
  go: [
    ['Obiettivo', 'Circonda più spazio del tuo avversario.'],
    ['Il tuo turno', 'Tocca un incrocio e conferma. Le pietre non si muovono. Un gruppo senza più punti liberi vicini viene catturato.'],
    ['Vietato', 'Non puoi catturarti da solo né ripetere una posizione già vista.'],
    ['Fine e punti', 'Quando passate entrambi di seguito, segnate le pietre morte. Ogni pietra e ogni punto circondato vale 1. Il bianco riceve anche il komi, perché inizia il nero.'],
  ],
  shogi: [
    ['Obiettivo', 'Dai scacco matto al re avversario.'],
    ['Il tuo turno', 'Tocca un pezzo, poi una casella segnata. L’aiuto alla lettura mostra le lettere.'],
    ['Rimettere in gioco', 'I pezzi catturati sono tuoi. Invece di muovere puoi metterne uno su una casella libera. Mai due tuoi pedoni nella stessa colonna, e niente matto con un pedone rimesso in gioco.'],
    ['Promozione', 'Nelle ultime tre file quasi tutti i pezzi possono essere promossi. Diventano rossi e si muovono in modo diverso.'],
    ['Fine', 'Quattro volte la stessa posizione è patta, ma con scacco continuo perde chi dà scacco.'],
  ],
  mahjong: [
    ['Obiettivo', 'Raccogli quattro combinazioni e una coppia. Una combinazione è una scala di tre numeri dello stesso seme, un tris o un poker.'],
    ['Il tuo turno', 'Peschi una tessera e ne scarti una: toccala, poi toccala di nuovo.'],
    ['Chiamate', 'Puoi prendere la tessera scartata: chow per una scala (solo dal posto prima di te), pong per tre uguali, kong per quattro uguali. Queste combinazioni restano scoperte.'],
    ['Vincere', 'Servono almeno 3 faan. Si ottengono con mani speciali, per esempio solo scale 1, solo tris 3, un seme con onori 3, un solo seme 7. Tris di draghi e del tuo vento valgono 1 ciascuno.'],
    ['Pagare', 'Più faan, più fiches. Chi ha scartato la tessera vincente paga il doppio. Se la peschi tu, tutti pagano il doppio.'],
  ],
};
