/**
 * Oroscopi per periodo in italiano: domani, settimana, mese, amore, lavoro e anno.
 * Scritto in italiano a partire dai fatti (./types.ts), non tradotto da un'altra
 * lingua. Registro: del tu, frasi piane, niente enfasi; nessuna promessa su
 * salute, denaro o destino. Niente lineette lunghe o medie.
 */
import { signBySlug, signName } from '../../signs';
import { aspectLabel, planetLabel } from '../../i18n/astrology';
import { aspectMeaning } from './fresh';
import { cap, dayMonth, dayMonthYear, loveByPlanet, monthName, monthYear, pick, utcClock, weekday, workSky } from './format';
import type {
  EventFact,
  Fact,
  HoroscopeLocaleModule,
  LocalizedPassage,
  MonthlyContext,
  PeriodContext,
  PeriodSurface,
  PositionFact,
} from './types';

const L = 'it' as const;
const SIGN_ORDER = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
const idx = (slug: string) => SIGN_ORDER.indexOf(slug);

const sign = (slug: string) => signName(signBySlug(slug), L);
const planet = (body: string) => planetLabel(L, body);
/** Il Sole e la Luna vogliono l'articolo; i pianeti, in astrologia, no. */
const subject = (body: string) => (body === 'Sun' ? 'il Sole' : body === 'Moon' ? 'la Luna' : planet(body));
/** Venere è femminile: "Venere retrograda", ma "Mercurio retrogrado". */
const retro = (body: string) => (body === 'Venus' ? 'retrograda' : 'retrogrado');

// ── Preposizioni articolate ──

const CONTRACT: Record<string, Record<string, string>> = {
  di: { il: 'del', lo: 'dello', la: 'della', 'l’': 'dell’', i: 'dei', gli: 'degli', le: 'delle' },
  a: { il: 'al', lo: 'allo', la: 'alla', 'l’': 'all’', i: 'ai', gli: 'agli', le: 'alle' },
  da: { il: 'dal', lo: 'dallo', la: 'dalla', 'l’': 'dall’', i: 'dai', gli: 'dagli', le: 'dalle' },
  in: { il: 'nel', lo: 'nello', la: 'nella', 'l’': 'nell’', i: 'nei', gli: 'negli', le: 'nelle' },
  su: { il: 'sul', lo: 'sullo', la: 'sulla', 'l’': 'sull’', i: 'sui', gli: 'sugli', le: 'sulle' },
};

/** "in" + "la casa" = "nella casa"; "a" + "l’8 novembre" = "all’8 novembre"; senza articolo resta com'è. */
export function prep(p: keyof typeof CONTRACT, phrase: string): string {
  const match = /^(il|lo|la|i|gli|le) (.*)$/s.exec(phrase);
  if (match) return `${CONTRACT[p][match[1]]} ${match[2]}`;
  if (phrase.startsWith('l’')) return `${CONTRACT[p]['l’']}${phrase.slice(2)}`;
  return `${p} ${phrase}`;
}

/** La preposizione ripetuta davanti a ogni voce di un elenco: "alla casa, alla famiglia e alla tua vita privata". */
function prepList(p: keyof typeof CONTRACT, list: string): string {
  const items = list.split(/, | e /);
  if (items.length === 1) return prep(p, list);
  const last = items.pop()!;
  return `${items.map((item) => prep(p, item)).join(', ')} e ${prep(p, last)}`;
}

/** I segni con il loro articolo: "l’Ariete", "lo Scorpione", "i Gemelli". */
const SIGN_ARTICLE: Record<string, string> = {
  Ariete: 'l’Ariete', Toro: 'il Toro', Gemelli: 'i Gemelli', Cancro: 'il Cancro',
  Leone: 'il Leone', Vergine: 'la Vergine', Bilancia: 'la Bilancia', Scorpione: 'lo Scorpione',
  Sagittario: 'il Sagittario', Capricorno: 'il Capricorno', Acquario: 'l’Acquario', Pesci: 'i Pesci',
};
export const withArticle = (name: string) => SIGN_ARTICLE[name] ?? name;

// ── Date ──

/** "il 9 novembre", "l’8 novembre", "l’11 novembre", "il 1° novembre". */
function theDay(at: string, withMonth = true): string {
  const day = Number(at.slice(8, 10));
  const article = day === 8 || day === 11 ? 'l’' : 'il ';
  const number = day === 1 ? '1°' : String(day);
  const month = withMonth ? ` ${dayMonth(L, at).replace(/^\d+°?\s+/, '')}` : '';
  return `${article}${number}${month}`;
}
const date = (at: string) => dayMonth(L, at).replace(/^1 /, '1° ');
/** "1° dicembre 2026" il primo del mese, come le altre date della pagina. */
const dateYear = (at: string) => dayMonthYear(L, at).replace(/^1 /, '1° ');
/** "dal 2 all’8 novembre", oppure "dal 30 novembre al 6 dicembre". */
const range = (from: string, through: string) => (from.slice(0, 7) === through.slice(0, 7)
  ? `${prep('da', theDay(from, false))} ${prep('a', theDay(through))}`
  : `${prep('da', theDay(from))} ${prep('a', theDay(through))}`);
const tidy = (text: string) => text.replace(/\s+/g, ' ').replace(/\s+([.,:;])/g, '$1').trim();

const ORDINAL = ['', 'prima', 'seconda', 'terza', 'quarta', 'quinta', 'sesta', 'settima', 'ottava', 'nona', 'decima', 'undicesima', 'dodicesima'];

/** I temi di ogni casa solare, con l'articolo. */
export const THEME: Record<number, string> = {
  1: 'la tua immagine, i nuovi inizi e il modo in cui ti presenti',
  2: 'i tuoi valori, ciò che possiedi e ciò che ti dà stabilità',
  3: 'i messaggi, le commissioni e le persone che hai vicino',
  4: 'l’ambiente domestico, la famiglia e la tua vita privata',
  5: 'il piacere, l’amore e ciò che crei per il gusto di farlo',
  6: 'le incombenze di ogni giorno, le abitudini e le routine',
  7: 'la coppia, i soci e gli accordi a due',
  8: 'il denaro in comune, i debiti e la fiducia più intima',
  9: 'i viaggi, lo studio e le tue convinzioni',
  10: 'la carriera, la reputazione e ciò che gli altri vedono di te',
  11: 'le amicizie, i gruppi e i progetti per il futuro',
  12: 'il riposo, i momenti di solitudine e ciò che si muove dentro di te',
};

/** Lo stesso tema in breve, con l'articolo, per le frasi che ne nominano due. */
const FOCUS: Record<number, string> = {
  1: 'la tua immagine',
  2: 'i tuoi valori',
  3: 'i messaggi e le commissioni',
  4: 'la casa e la famiglia',
  5: 'il piacere e la creatività',
  6: 'le routine quotidiane',
  7: 'la coppia e gli accordi a due',
  8: 'le risorse in comune',
  9: 'lo studio e i viaggi',
  10: 'la carriera',
  11: 'le amicizie e i gruppi',
  12: 'il riposo e la vita interiore',
};

/** Titoli brevi per i capitoli dell'anno. */
const SHORT: Record<number, string> = {
  1: 'Immagine e nuovi inizi',
  2: 'Valori e stabilità',
  3: 'Messaggi e ambiente vicino',
  4: 'Casa e famiglia',
  5: 'Piacere e creatività',
  6: 'Routine e lavoro quotidiano',
  7: 'Coppia e accordi a due',
  8: 'Ciò che si condivide',
  9: 'Studio e orizzonti',
  10: 'Carriera e reputazione',
  11: 'Amicizie e progetti',
  12: 'Riposo e vita interiore',
};

/** Un primo passo concreto per ogni casa. */
const ADVICE: Record<number, string> = {
  1: 'Di’ che cosa vuoi avviare prima di reagire a quello che propongono gli altri.',
  2: 'Chiediti che cosa ti fa sentire davvero al sicuro e dagli il primo posto nella giornata.',
  3: 'Rispondi al messaggio rimasto in sospeso e metti per iscritto quello che si è deciso.',
  4: 'Chiediti di che cosa hai bisogno a casa e trova il tempo per occupartene.',
  5: 'Ritagliati un’ora per qualcosa che fai solo per piacere, senza pensare al risultato.',
  6: 'Riordina la lista della giornata e togli un compito che non spetta a te.',
  7: 'Parla chiaro con l’altra persona e fai domande invece di dare le cose per scontate.',
  8: 'Tieni distinto ciò che è tuo, ciò che è in comune e ciò che è dovuto.',
  9: 'Leggi, chiedi o progetta un viaggio: qualcosa che ti porti fuori dai soliti pensieri.',
  10: 'Porta a termine ciò che gli altri vedranno e fai capire chi ci ha lavorato.',
  11: 'Scrivi a quell’amico o a quel gruppo e fissa una data.',
  12: 'Tieniti un’ora senza schermi e lascia che la giornata rallenti.',
};

/** Un secondo sguardo sulla stessa casa, per non ripetere il consiglio. */
const REFINE: Record<number, string> = {
  1: 'Un piccolo cambiamento nel modo in cui ti presenti dice più di un grande annuncio.',
  2: 'Guarda che cosa conta davvero per te in questo momento e lascia andare ciò che tieni solo per abitudine.',
  3: 'Rileggi quello che mandi: una parola fuori posto può costarti un pomeriggio.',
  4: 'Sistema una cosa precisa in casa invece di progettare di rifare tutto.',
  5: 'Lascia che il gioco resti un gioco: non tutto deve diventare un progetto.',
  6: 'Guarda un’abitudine diventata automatica e decidi se vale la pena tenerla.',
  7: 'Un accordo è equo quando tutti e due sanno che cosa spetta a ciascuno.',
  8: 'Una conversazione scomoda su soldi o fiducia ti risparmia parecchi sospetti.',
  9: 'Un’idea nuova vale di più quando la metti alla prova in qualcosa di pratico.',
  10: 'Scegli un obiettivo visibile e misura i progressi con i fatti, non con le impressioni.',
  11: 'Guarda quali gruppi ti danno davvero qualcosa e quali frequenti per abitudine.',
  12: 'Anche dormire bene e chiudere ciò che è rimasto in sospeso è un modo di andare avanti.',
};

/**
 * Il lato affettivo di ogni casa. La pagina dell'amore lo legge accanto alla
 * frase del segno (KIND_LOVE): nessuna riga riprende una parola di quella
 * frase, come "spazio" per l'Ariete o "costanza" per il Toro (ZOD-492).
 */
const LOVE: Record<number, string> = {
  1: 'Mostrati come sei: in questo momento conta la spontaneità più della messa in scena.',
  2: 'Quello che provi si vede nei fatti: un pensiero, un aiuto, una cena preparata con cura.',
  3: 'Una conversazione semplice vale più di una grande dichiarazione.',
  4: 'La calma in casa è la base: prenditi cura di ciò che condividete.',
  5: 'C’è voglia di divertirsi: proponi un programma che vi faccia ridere.',
  6: 'Dividere i compiti senza tenere il conto è anche un modo di volersi bene.',
  7: 'Il rapporto chiede di stare alla pari: ascolta prima di rispondere.',
  8: 'La fiducia cresce quando parli di ciò che ti sta davvero a cuore.',
  9: 'Apri la relazione a qualcosa di nuovo: un luogo, un’idea, un argomento diverso.',
  10: 'Fai in modo che il lavoro non si prenda le serate che spettano a voi due.',
  11: 'Ora le serate in compagnia fanno bene anche al rapporto.',
  12: 'Certe cose si dicono meglio in privato e senza fretta.',
};

/**
 * Il lato professionale di ogni casa. La pagina del lavoro lo legge subito
 * dopo il tema della stessa casa o accanto alla frase del segno: nessuna riga
 * riprende una parola dell'uno o dell'altra (ZOD-492).
 */
const WORK: Record<number, string> = {
  1: 'Prendi l’iniziativa su un compito che porti il tuo nome.',
  2: 'Chiarisci che cosa offri e quali condizioni chiedi in cambio.',
  3: 'Email, telefonate e pratiche chiedono ordine e risposte rapide.',
  4: 'Sistema il posto da cui lavori, così non ti porta via energia.',
  5: 'Un progetto a cui tieni o una proposta tua merita l’ora migliore della giornata.',
  6: 'Metti ordine in procedure e calendario: la costanza porta più lontano dello sforzo occasionale.',
  7: 'Con chi lavora con te, metti le condizioni nero su bianco.',
  8: 'Controlla i conti condivisi e ciò che dipende da altri.',
  9: 'Formarti, scrivere o allargare il tuo pubblico dà i suoi frutti nel lungo periodo.',
  10: 'Conta ciò che consegni: chiudi per primo l’incarico più in vista.',
  11: 'I contatti e le collaborazioni aprono porte.',
  12: 'Lavora su ciò che ancora non si vede e non cercare applausi prima del tempo.',
};

/** Una seconda riga di lavoro per la stessa casa, così la pagina del lavoro non ripete un consiglio. */
const WORK_MORE: Record<number, string> = {
  1: 'Presenta il tuo lavoro con parole tue, senza aspettare che lo faccia qualcun altro.',
  2: 'Punta su ciò che regge nel tempo, prima che su ciò che soddisfa subito.',
  3: 'Una risposta chiara a un collega oggi evita tre chiarimenti domani.',
  4: 'Se lavori da casa, separa con un gesto preciso l’inizio e la fine della giornata.',
  5: 'Lascia spazio a un’idea tua, anche piccola, dentro un compito di routine.',
  6: 'Stima i tempi con onestà: un piano realistico regge meglio di uno ambizioso.',
  7: 'Prima di chiudere una trattativa, ripeti a voce alta che cosa avete deciso.',
  8: 'Chiarisci chi fa che cosa nei progetti che dipendono da più persone.',
  9: 'Dedica un’ora a imparare qualcosa che ti servirà nel prossimo incarico.',
  10: 'Fai sapere a chi di dovere a che punto sei, senza aspettare la scadenza.',
  11: 'Un messaggio a un ex collega o a un contatto può riaprire una porta utile.',
  12: 'Chiudi una pratica arretrata prima di aprirne una nuova.',
};

/** Come lavora meglio ogni segno, in una frase. */
const KEY: Record<string, string> = {
  aries: 'Per l’Ariete vale più un primo passo pulito che una corsa disordinata.',
  taurus: 'Il Toro avanza meglio al proprio passo, senza cedere ciò che gli dà una sicurezza vera.',
  gemini: 'Per i Gemelli la chiarezza sta nello scegliere una conversazione e portarla fino in fondo.',
  cancer: 'Per il Cancro prendersi cura degli altri non vuol dire caricarsi di tutto: contano anche i propri bisogni.',
  leo: 'Il Leone fa più effetto quando dietro la scena la sostanza è già pronta.',
  virgo: 'Alla Vergine basta fare bene una cosa sola, senza correggere tutto il resto.',
  libra: 'Per la Bilancia l’equilibrio arriva quando dice che cosa preferisce, invece di indovinare che cosa vogliono gli altri.',
  scorpio: 'La forza dello Scorpione sta nel sapere che cosa tenere e che cosa lasciar andare, senza drammi.',
  sagittarius: 'Al Sagittario serve più una direzione chiara che dieci strade aperte.',
  capricorn: 'Per il Capricorno il progresso si misura in passi che si possono reggere nel tempo.',
  aquarius: 'Per l’Acquario un’idea vale quando trova un posto concreto in cui mettersi alla prova.',
  pisces: 'Per i Pesci i confini chiari proteggono la sensibilità, non la spengono.',
};

/** Il filo dell'anno per ogni segno. */
const YEAR: Record<string, string> = {
  aries: 'Quest’anno premia l’iniziativa che dura: cominciare ti viene facile, il valore sta nel finire.',
  taurus: 'Quest’anno ti chiede di capire che cosa ti dà sicurezza davvero e di lasciare ciò che è solo abitudine.',
  gemini: 'Quest’anno ruota intorno alle scelte: meno fronti aperti e più conversazioni che portano da qualche parte.',
  cancer: 'Quest’anno parla di prenderti cura degli altri senza consumarti, e di una casa che sia un rifugio e non un obbligo.',
  leo: 'Quest’anno ti chiede di distinguere tra essere visto ed essere conosciuto, e di dare valore a ciò che avrebbe senso anche senza applausi.',
  virgo: 'Quest’anno chiede ordine senza perfezionismo: migliorare ciò che conta e lasciar correre il resto.',
  libra: 'Quest’anno mette alla prova i tuoi accordi: quali sono equi e quali tieni in piedi solo per evitare uno scontro.',
  scorpio: 'Quest’anno parla di fiducia: a chi la dai, che cosa condividi e che cosa scegli di tenere per te.',
  sagittarius: 'Quest’anno ti invita a trasformare la curiosità in un piano con delle date precise.',
  capricorn: 'Quest’anno conferma ciò che hai costruito e ti mostra quale struttura non ti serve più.',
  aquarius: 'Quest’anno mette le tue idee accanto alle persone giuste: i progetti crescono in compagnia.',
  pisces: 'Quest’anno ti aiuta a dare forma a ciò che intuisci, con confini che ti proteggano.',
};

/**
 * L’ultima frase dell’anno, diversa per ogni segno: le tre date del punto
 * finale sono le stesse per i dodici segni, il compito no (ZOD-492).
 */
const YEAR_CLOSE: Record<string, string> = {
  aries: 'L’esercizio dell’anno per l’Ariete: partire da ciò che si può fare davvero e lasciar perdere il gesto eclatante.',
  taurus: 'L’esercizio dell’anno per il Toro: conservare ciò che regge e cambiare solo la parte che non funziona più.',
  gemini: 'L’esercizio dell’anno per i Gemelli: scrivere la domanda prima di raccogliere un altro parere.',
  cancer: 'L’esercizio dell’anno per il Cancro: distinguere ciò che va protetto da ciò che è solo familiare.',
  leo: 'L’esercizio dell’anno per il Leone: curare ciò che fai più del modo in cui viene guardato.',
  virgo: 'L’esercizio dell’anno per la Vergine: sistemare l’errore che si ripete e fermarsi prima che la precisione diventi severità.',
  libra: 'L’esercizio dell’anno per la Bilancia: fare una proposta giusta una volta sola, poi ascoltare la risposta.',
  scorpio: 'L’esercizio dell’anno per lo Scorpione: partire dai fatti noti prima di dare un significato a ciò che resta nascosto.',
  sagittarius: 'L’esercizio dell’anno per il Sagittario: legare la grande idea a un appuntamento, a una bozza o a un passo misurabile.',
  capricorn: 'L’esercizio dell’anno per il Capricorno: definire la base indispensabile prima di accettare un altro impegno.',
  aquarius: 'L’esercizio dell’anno per l’Acquario: spiegare il proprio esperimento in modo che un altro possa ripeterlo.',
  pisces: 'L’esercizio dell’anno per i Pesci: tradurre ciò che senti in una richiesta, uno schizzo o una pausa.',
};

const KIND_LOVE: Record<string, string> = {
  aries: 'In amore l’Ariete ha bisogno di franchezza e di spazio per muoversi.',
  taurus: 'In amore il Toro dà più peso alla costanza che alle promesse.',
  gemini: 'In amore i Gemelli cercano dialogo e sorpresa in parti uguali.',
  cancer: 'In amore il Cancro si apre quando si sente al sicuro.',
  leo: 'In amore il Leone dà il meglio quando l’ammirazione è reciproca.',
  virgo: 'In amore la Vergine si esprime con attenzioni che vanno a segno.',
  libra: 'In amore la Bilancia cerca reciprocità, non soltanto armonia.',
  scorpio: 'In amore lo Scorpione ha bisogno di verità prima che di intensità.',
  sagittarius: 'In amore il Sagittario vuole condividere la strada senza perdere la propria libertà.',
  capricorn: 'In amore il Capricorno si fida di ciò che si dimostra con il tempo.',
  aquarius: 'In amore l’Acquario ha bisogno di amicizia dentro la coppia.',
  pisces: 'In amore i Pesci danno molto; conviene che imparino anche a ricevere.',
};

const KIND_WORK: Record<string, string> = {
  aries: 'Sul lavoro l’Ariete rende al meglio quando può aprire la strada.',
  taurus: 'Sul lavoro il Toro rende con scadenze realistiche e risorse chiare.',
  gemini: 'Sul lavoro i Gemelli rendono quando possono spiegare e mettere in contatto le persone.',
  cancer: 'Sul lavoro il Cancro rende quando la squadra si sente seguita.',
  leo: 'Sul lavoro la visibilità aiuta il Leone quando ciò che c’è sotto è già pronto.',
  virgo: 'Sul lavoro la Vergine rende quando può migliorare un processo preciso.',
  libra: 'Sul lavoro la Bilancia rende quando media e tiene in equilibrio interessi diversi.',
  scorpio: 'Sul lavoro lo Scorpione rende quando può andare a fondo delle cose.',
  sagittarius: 'Sul lavoro il Sagittario rende quando vede l’obiettivo.',
  capricorn: 'Sul lavoro il Capricorno rende con obiettivi misurabili.',
  aquarius: 'Sul lavoro l’Acquario rende quando propone un modo diverso di fare le cose.',
  pisces: 'Sul lavoro i Pesci rendono quando ciò che fanno ha un senso chiaro.',
};

/** Il primo elemento di un tema breve: "la casa" da "la casa e la famiglia". */
const firstFocus = (house: number) => FOCUS[house].split(' e ')[0];

/**
 * La cornice di un aspetto: le case che collega. Ogni forma comincia con
 * parole diverse, così gli aspetti dello stesso mese non si aprono uguali.
 */
const ASPECT_FRAMES = (h1: number, h2: number) => [
  `Mette in relazione due ambiti: da una parte ${FOCUS[h1]}, dall’altra ${FOCUS[h2]}.`,
  `L’aspetto collega ${FOCUS[h1]} ${prepList('a', FOCUS[h2])}.`,
  `In gioco, da un lato, ${FOCUS[h1]}; dall’altro, ${FOCUS[h2]}.`,
  `Il legame passa tra ${firstFocus(h1)} e ${firstFocus(h2)}.`,
];
/** I due corpi nella stessa casa. */
const ASPECT_FRAMES_ONE = (h: number) => [
  `L’aspetto resta in un solo ambito: ${THEME[h]}.`,
  `Tutto si gioca dentro un ambito solo: ${THEME[h]}.`,
  `È coinvolto un solo ambito: ${THEME[h]}.`,
];
/** Il tono di ogni tipo di aspetto, in tre forme che stanno in piedi da sole. */
const ASPECT_TONES: Record<string, string[]> = {
  conjunction: [
    'Le due spinte si sommano.',
    'Le forze lavorano insieme, nella stessa direzione.',
    'Un solo gesto può valere doppio.',
  ],
  sextile: [
    'È un’occasione tranquilla: coglila con un passo piccolo e concreto.',
    'Si apre uno spiraglio: basta un gesto concreto per approfittarne.',
    'Un’opportunità discreta chiede solo un primo passo.',
  ],
  square: [
    'C’è attrito: aggiusta una cosa prima di forzarne un’altra.',
    'Una tensione chiede una regolazione, non uno strappo.',
    'Meglio correggere un dettaglio che spingere più forte.',
  ],
  trine: [
    'Le cose scorrono: buon momento per avanzare senza strappi.',
    'Tutto procede con meno fatica del solito: approfittane per andare avanti.',
    'Il terreno è favorevole: uno sforzo piccolo rende molto.',
  ],
  opposition: [
    'Due spinte tirano in direzioni opposte: cerca il punto di equilibrio.',
    'Serve un equilibrio tra due richieste contrarie.',
    'Invece di scegliere una parte, cerca ciò che va bene a entrambe.',
  ],
};

const ASPECT_ARTICLE: Record<string, string> = { sextile: 'un', square: 'una', trine: 'un' };

function houseIn(house: number): string {
  return `nella tua ${ORDINAL[house]} casa`;
}

/** "la Luna è in Scorpione, nella tua quarta casa" */
function positionClause(fact: PositionFact): string {
  const rx = fact.retrograde ? ` ${retro(fact.body)}` : '';
  return `${subject(fact.body)}${rx} è in ${sign(fact.sign)}, ${houseIn(fact.house)}`;
}

/** L'evento in una frase, senza la data. */
function eventClause(fact: EventFact): string {
  const where = fact.sign ? sign(fact.sign) : '';
  switch (fact.eventKind) {
    case 'ingress':
      return `${subject(fact.body!)} entra in ${where}`;
    case 'station':
      return fact.eventType === 'retrograde'
        ? `${subject(fact.body!)} diventa ${retro(fact.body!)} in ${where}`
        : `${subject(fact.body!)} torna ${fact.body === 'Venus' ? 'diretta' : 'diretto'} in ${where}`;
    case 'lunation':
      return fact.eventType === 'full' ? `arriva la Luna piena in ${where}` : `arriva la Luna nuova in ${where}`;
    case 'eclipse':
      return fact.eventType === 'solar' ? `c’è un’eclissi di Sole in ${where}` : `c’è un’eclissi di Luna in ${where}`;
    case 'aspect': {
      const a = subject(fact.a!);
      const b = subject(fact.b!);
      const type = fact.eventType ?? 'conjunction';
      if (type === 'conjunction') return `${a} si congiunge ${prep('a', b)}`;
      if (type === 'opposition') return `${a} si oppone ${prep('a', b)}`;
      return `${a} forma ${ASPECT_ARTICLE[type] ?? 'un'} ${aspectLabel(L, type)} con ${b}`;
    }
  }
}

/** I corpi veloci: un loro ingresso dura settimane, non anni. */
const FAST = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars'];

/** L'ordine dei corpi, per variare la frase quando due eventi cadono in date vicine. */
const BODY_ORDER = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];

/**
 * Le varianti di ciò che l'evento vuol dire nella casa in cui cade. La prima
 * dipende dal giorno; eventMeaning passa alla successiva quando la frase è già
 * sulla pagina, così un paragrafo non ripete la stessa frase per due eventi.
 */
function meaningVariants(fact: EventFact): string[] {
  const h = fact.houses[0];
  if (!h) return [];
  const theme = THEME[h];
  switch (fact.eventKind) {
    case 'ingress':
      return FAST.includes(fact.body ?? '')
        ? [
          `Per le prossime settimane l’attenzione va ${prepList('a', THEME[h])}.`,
          `Fino al prossimo cambio di segno, in primo piano ci sono ${theme}.`,
          `Nel mese che segue conviene guardare ${prepList('a', FOCUS[h])}.`,
          `In queste settimane conviene dare più spazio ${prepList('a', FOCUS[h])}.`,
          `Per un po’ si parla soprattutto ${prepList('di', FOCUS[h])}.`,
        ]
        : [
          `Si apre una fase lunga per ${theme}.`,
          `Comincia un capitolo nuovo che riguarda ${theme}.`,
          `Da quel giorno cambia ritmo tutto ciò che riguarda ${theme}.`,
        ];
    case 'station':
      return fact.eventType === 'retrograde'
        ? [
          `È il momento di rivedere ${theme}, prima di impegnarti in qualcosa di nuovo.`,
          `Conviene riprendere in mano con calma ${theme}.`,
          `Rallenta il passo per ${theme}: meglio verificare che accelerare.`,
          `Torna utile fare il punto ${prepList('su', FOCUS[h])} e correggere quello che serve.`,
        ]
        : [
          `Quello che era rimasto in sospeso torna a muoversi, a cominciare ${prepList('da', FOCUS[h])}.`,
          `Riprende slancio tutto ciò che riguarda ${theme}.`,
          `Si sblocca qualcosa che riguarda ${FOCUS[h]}.`,
          `Le decisioni rimandate ${prepList('su', FOCUS[h])} possono andare avanti.`,
        ];
    case 'lunation':
      return fact.eventType === 'full'
        ? [
          `Giunge a maturazione ciò che cresceva da tempo intorno ${prepList('a', theme)}.`,
          `Si chiude un cerchio per ${theme}.`,
        ]
        : [
          `È un buon inizio per ${theme}.`,
          `Si apre un ciclo nuovo per ${theme}.`,
        ];
    case 'eclipse':
      return [
        `Segna una svolta per ${theme}; meglio non forzare decisioni proprio quel giorno.`,
        `Per tradizione un’eclissi accelera i cambiamenti, e questa tocca ${theme}.`,
        `È un passaggio deciso per ${theme}: lascia passare qualche giorno prima di scegliere.`,
      ];
    case 'aspect':
      // La cornice e il tono si scelgono a parte (aspectMeaningFor).
      return [];
  }
}

/** La variante che dà il giorno, spostata dal corpo, così due eventi vicini non partono dalla stessa. */
const variantSeed = (fact: EventFact) => Number(fact.at.slice(8, 10)) + Number(fact.at.slice(5, 7))
  + Math.max(BODY_ORDER.indexOf(fact.body ?? fact.a ?? ''), 0);

/** La forma di una variante, senza la casa: due eventi dello stesso genere non la ripetono. */
const variantKey = (fact: EventFact, index: number) => `${fact.eventKind}:${fact.eventKind === 'ingress'
  ? (FAST.includes(fact.body ?? '') ? 'fast' : 'slow')
  : fact.eventKind === 'eclipse' ? 'any' : fact.eventType}:${index}`;

/** Un aspetto: la cornice (le sue case) e il tono (il suo tipo), ciascuno in una forma non ancora letta sulla pagina. */
function aspectMeaningFor(fact: EventFact, used?: Set<string>): string {
  const [h1, h2] = fact.houses;
  if (!h1) return '';
  const two = Boolean(h2 && h2 !== h1);
  const type = fact.eventType ?? 'conjunction';
  return aspectMeaning(two ? ASPECT_FRAMES(h1, h2) : ASPECT_FRAMES_ONE(h1), ASPECT_TONES[type] ?? [], type, two, variantSeed(fact), used);
}

/** Che cosa vuol dire l'evento; con `used`, in una forma non ancora letta sulla pagina, altrimenti niente: basta il fatto datato. */
function eventMeaning(fact: EventFact, used?: Set<string>): string {
  if (fact.eventKind === 'aspect') return aspectMeaningFor(fact, used);
  const variants = meaningVariants(fact);
  if (!variants.length) return '';
  const seed = variantSeed(fact);
  if (!used) return pick(variants, seed);
  for (let k = 0; k < variants.length; k += 1) {
    const index = (seed + k) % variants.length;
    const key = variantKey(fact, index);
    if (!used.has(key)) {
      used.add(key);
      return variants[index];
    }
  }
  return '';
}

function factSentence(fact: Fact, when: 'tomorrow' | 'dated', used?: Set<string>): string {
  if (fact.kind === 'position') {
    const lead = when === 'tomorrow' ? 'domani ' : '';
    return `${cap(`${lead}${positionClause(fact)}`)}.`;
  }
  const clock = fact.eventKind === 'lunation' || fact.eventKind === 'eclipse' || fact.eventKind === 'aspect' ? ` alle ${utcClock(fact.at)}` : '';
  return `${cap(theDay(fact.at))}${clock} ${eventClause(fact)}. ${eventMeaning(fact, used)}`.trim();
}

const firstHouse = (facts: Fact[]) => facts.find((fact) => fact.kind === 'position')?.house
  ?? (facts.find((fact) => fact.kind === 'event') as EventFact | undefined)?.houses[0] ?? 1;

// ── Le pagine per periodo ──

/**
 * Il tema del giorno nella pagina di domani, subito prima del consiglio della
 * stessa casa: THEME, tranne dove THEME e quel consiglio hanno una parola in
 * comune ("il piacere" e poi "per piacere", "ciò che gli altri vedono" e poi
 * "ciò che gli altri vedranno"). Settimana e mese restano su THEME (ZOD-492).
 */
const DAY_THEME: Record<number, string> = {
  ...THEME,
  3: 'le commissioni, le conversazioni e le persone che hai vicino',
  5: 'l’amore, la creatività e il tempo libero',
  8: 'il denaro condiviso, i debiti e la fiducia più intima',
  9: 'lo studio, le tue convinzioni e gli orizzonti lontani',
  10: 'la carriera, la reputazione e il tuo ruolo pubblico',
  11: 'le reti di contatti e i progetti per il futuro',
};

/** Una voce per ambito, per legare due posizioni già dette senza riprendere il consiglio accanto. */
const LINK: Record<number, string> = {
  1: 'la tua immagine', 2: 'i tuoi valori', 3: 'le persone vicine', 4: 'la famiglia', 5: 'la creatività', 6: 'le routine quotidiane',
  7: 'la coppia', 8: 'il denaro condiviso', 9: 'lo studio', 10: 'la carriera', 11: 'i progetti per il futuro', 12: 'il riposo',
};

const CLOSE_TOMORROW = [
  'Prepara stasera il primo passo: domani la giornata partirà più leggera.',
  'Annota oggi quello che non vuoi dimenticare domani.',
  'Ciò che può aspettare dopodomani aspetterà.',
  'Comincia da ciò che dipende solo da te.',
];

/**
 * Le frasi di domani: ogni posizione si dice una volta sola, e "domani" apre
 * solo la prima della pagina, non la prima di ogni passaggio: il titolo dice
 * già di che giorno si tratta (ZOD-492).
 */
function tomorrowSentences(facts: Fact[], stated: Set<string>): string[] {
  const key = (fact: Fact) => (fact.kind === 'position' ? `${fact.body}:${fact.at}` : `${fact.eventKind}:${fact.at}`);
  const fresh = facts.filter((fact) => !stated.has(key(fact)));
  const repeated = facts.filter((fact) => fact.kind === 'position' && stated.has(key(fact))) as PositionFact[];
  const out: string[] = [];
  for (const fact of fresh) {
    if (fact.kind === 'position') {
      const lead = !stated.has('opened');
      out.push(`${cap(`${lead ? 'domani ' : ''}${positionClause(fact)}`)}.`);
      stated.add('opened');
    } else {
      out.push(factSentence(fact, 'dated'));
    }
    stated.add(key(fact));
  }
  // Le posizioni già dette si richiamano in breve, senza ripeterne il tema intero né la parola "domani" (ZOD-492).
  const houses = [...new Set(repeated.map((fact) => fact.house))];
  if (houses.length > 1) out.unshift(`Per finire, cerca un equilibrio tra ${LINK[houses[0]]} e ${LINK[houses[1]]}.`);
  else if (houses.length === 1) out.unshift(`Il tema resta lo stesso: ${LINK[houses[0]]}.`);
  return out;
}

function tomorrow(ctx: PeriodContext): LocalizedPassage[] {
  const s = ctx.sign;
  const used = new Map<number, number>();
  const stated = new Set<string>();
  return ctx.passages.map(({ facts, index }) => {
    const h = firstHouse(facts);
    const seen = used.get(h) ?? 0;
    const advice = seen === 0 ? ADVICE[h] : seen === 1 ? REFINE[h] : '';
    used.set(h, seen + 1);
    const sentences = tomorrowSentences(facts, stated);
    if (index === 0) {
      // "Al centro", non "in primo piano": il consiglio della seconda casa dice già "il primo posto" (ZOD-492).
      return { text: `${sentences.join(' ')} Al centro ci sono ${DAY_THEME[h]}. ${advice} ${KEY[s]}` };
    }
    if (index === ctx.passages.length - 1) {
      return { text: `${sentences.join(' ')} ${advice} ${pick(CLOSE_TOMORROW, idx(s))}` };
    }
    return { text: `${sentences.join(' ')} ${advice}` };
  });
}

const CLOSE_WEEK = [
  'Per il bilancio della domenica, tieni a mente una cosa che ha funzionato e una che cambieresti.',
  'Prima che cominci la settimana nuova, decidi che cosa non vuoi ripetere.',
  'Chiudi la settimana con qualcosa di finito, anche se piccolo.',
];

function weekly(ctx: PeriodContext): LocalizedPassage[] {
  const s = ctx.sign;
  const used = new Map<number, number>();
  const stated = new Set<string>();
  const last = ctx.passages.length - 1;
  return ctx.passages.map(({ facts, index }) => {
    const moons = facts.filter((fact): fact is PositionFact => fact.kind === 'position');
    if (index === 0 && moons.length >= 2) {
      const [start, ...rest] = moons;
      const end = rest.at(-1)!;
      const mid = rest.length > 1 ? rest[0] : undefined;
      // Posizioni di mezzogiorno UTC, non l’ora del cambio di segno: dicono dove si trova la Luna quel giorno, mai il giorno in cui entra.
      // Una frase per tratto, con la Luna come soggetto; i temi in breve, i passaggi successivi li sviluppano.
      const midText = mid ? ` Entro ${weekday(L, mid.at)} è già passata nel settore ${prepList('di', FOCUS[mid.house])}.` : '';
      return {
        text: `La settimana ${range(ctx.from, ctx.through)} comincia con la Luna in ${sign(start.sign)}, nel settore ${prepList('di', FOCUS[start.house])}.${midText} A fine settimana la Luna illumina il settore ${prepList('di', FOCUS[end.house])}. ${KEY[s]}`,
      };
    }
    const h = firstHouse(facts);
    const seen = used.get(h) ?? 0;
    const advice = seen === 0 ? ADVICE[h] : seen === 1 ? REFINE[h] : '';
    used.set(h, seen + 1);
    const event = facts.find((fact): fact is EventFact => fact.kind === 'event');
    if (event) return { text: factSentence(event, 'dated', stated) };
    if (index === 1) return { text: `Nei primi giorni contano soprattutto ${THEME[h]}. ${advice}` };
    if (index === last) return { text: `La settimana si chiude con un tema in primo piano: ${THEME[h]}. ${advice} ${pick(CLOSE_WEEK, idx(s))}` };
    return { text: `A metà settimana l’attenzione si sposta ${prepList('su', THEME[h])}. ${advice}` };
  });
}

const LOVE_CLOSE = [
  'Una domanda sincera chiarisce più di una supposizione.',
  'Guarda che cosa rende più sereno il tempo che passate insieme.',
  'Non serve risolvere tutto oggi: basta non nascondere nulla.',
  'Di’ di che cosa hai bisogno con una frase semplice.',
];

function love(ctx: PeriodContext): LocalizedPassage[] {
  const s = ctx.sign;
  return loveByPlanet(ctx.passages, (facts, venus) => {
    const h = firstHouse(facts);
    const sentences = facts.map((fact) => factSentence(fact, 'dated')).join(' ');
    if (venus) return { text: `${sentences} ${LOVE[h]} ${KIND_LOVE[s]}` };
    return { text: `${sentences} Il clima affettivo si sposta verso ${THEME[h]}. ${pick(LOVE_CLOSE, idx(s))}` };
  });
}

function career(ctx: PeriodContext): LocalizedPassage[] {
  const s = ctx.sign;
  const firstWork = firstHouse(ctx.passages[0]?.facts ?? []);
  return ctx.passages.map(({ facts, index }) => {
    const h = firstHouse(facts);
    const sentences = workSky(facts, (fact) => factSentence(fact, 'dated'), (sun, other) =>
      `Il Sole e ${subject(other.body)}${other.retrograde ? ` ${retro(other.body)}` : ''} sono in ${sign(sun.sign)}, ${houseIn(sun.house)}.`);
    if (index === 0) return { text: `${sentences} ${WORK[h]} ${KIND_WORK[s]}` };
    const line = h === firstWork ? WORK_MORE[h] : WORK[h];
    // Prima "Anche il lavoro risente di…", che diceva il lavoro due volte e un ambito "secondo" anche quando era lo stesso (ZOD-492).
    const focus = h === firstWork
      ? `Lo stesso ambito resta al centro: ${THEME[h]}.`
      : `Entra in gioco anche un secondo ambito: ${THEME[h]}.`;
    return { text: `${sentences} ${focus} ${line}` };
  });
}

// ── L'anno ──

const QUARTERS: Array<[number, number]> = [[1, 3], [4, 6], [7, 9], [10, 12]];

/** Le case di un gruppo di fatti, dalla più presente alla meno presente. */
function rankedHouses(facts: Fact[]): number[] {
  const counts = new Map<number, number>();
  for (const fact of facts) {
    const houses = fact.kind === 'position' ? [fact.house] : fact.houses;
    for (const house of houses) counts.set(house, (counts.get(house) ?? 0) + 1);
  }
  return [...counts.entries()].sort((left, right) => right[1] - left[1] || left[0] - right[0]).map(([house]) => house);
}

/**
 * Dove cade un evento dell'anno, in breve e in quattro forme che si alternano
 * sulla pagina. Il tema intero si dice una volta sola, in apertura del
 * trimestre; un evento nel settore appena nominato dice "nello stesso
 * settore" invece di ripeterlo (ZOD-492).
 */
const SECTOR_TAILS: Array<(house: number) => string> = [
  (house) => `, nel settore ${prepList('di', FOCUS[house])}`,
  (house) => `, sul fronte ${prepList('di', FOCUS[house])}`,
  (house) => `: riguarda ${FOCUS[house]}`,
  (house) => `, un passaggio che tocca ${FOCUS[house]}`,
];

/**
 * Che cosa fare in quel settore, senza nominarlo di nuovo: la frase segue la
 * data, che lo ha appena indicato. Ogni riga compare al massimo una volta per
 * pagina; quando il genere dell'evento non ne ha più, bastano la data e il
 * settore (ZOD-492).
 */
const YEAR_ACTIONS: Record<string, string[]> = {
  'station:retrograde': [
    'Prenditi il tempo di tornarci sopra prima di andare avanti.',
    'Meglio verificare che accelerare.',
    'Riprendi con calma ciò che è stato fatto in fretta.',
  ],
  'station:direct': [
    'Ciò che era fermo può sbloccarsi.',
    'Puoi riprendere il filo da dove l’avevi lasciato.',
    'Le decisioni in sospeso ritrovano slancio.',
  ],
  eclipse: [
    'Si prepara una svolta: non serve decidere subito.',
    'Qualche giorno di distanza vale più di una scelta a caldo.',
  ],
  'ingress:jupiter': ['L’accento resta lì per circa un anno.'],
  'ingress:slow': ['Lì l’accento si posa per anni.'],
  'ingress:fast': ['Per qualche settimana l’attenzione va lì.'],
  'lunation:full': ['Una tappa si chiude.'],
  'lunation:new': ['Comincia qualcosa di nuovo.'],
};

const actionKind = (fact: EventFact) => (fact.eventKind === 'ingress'
  ? `ingress:${fact.body === 'Jupiter' ? 'jupiter' : FAST.includes(fact.body ?? '') ? 'fast' : 'slow'}`
  : fact.eventKind === 'eclipse' ? 'eclipse' : `${fact.eventKind}:${fact.eventType}`);

/**
 * Gli eventi di un trimestre: la data, il fatto, il settore in breve e, se ne
 * resta una, una riga d'azione. `named` è la casa che la frase precedente ha
 * appena nominato.
 */
function quarterEvents(events: EventFact[], named: number, used: Set<string>, turn: { n: number }): string {
  let previous = named;
  let same = 0;
  const tailed = new Set<number>();
  let leadBack = 0;
  let again = 0;
  return events.map((fact) => {
    const house = fact.houses[0];
    let where = '';
    if (house && house === previous) {
      // Due volte di fila nello stesso settore: la seconda dice "sempre", non di nuovo "stesso".
      where = same % 2 === 0 ? ', nello stesso settore' : ', sempre in questo settore';
      same += 1;
    } else if (house && house === named) {
      // Il settore che l'apertura del trimestre ha appena descritto: ci si rimanda senza ripeterne le parole.
      where = leadBack === 0 ? ', proprio nel settore del trimestre' : ', ancora nel settore del trimestre';
      leadBack += 1;
    } else if (house && tailed.has(house)) {
      // Un settore già indicato più su nel paragrafo: "di nuovo", non la stessa forma una seconda volta.
      where = again % 2 === 0 ? `, di nuovo nel settore ${prepList('di', FOCUS[house])}` : `, ancora sul fronte ${prepList('di', FOCUS[house])}`;
      again += 1;
    } else if (house) {
      where = SECTOR_TAILS[turn.n % SECTOR_TAILS.length](house);
      turn.n += 1;
      tailed.add(house);
    }
    if (house) previous = house;
    const action = (YEAR_ACTIONS[actionKind(fact)] ?? []).find((line) => !used.has(line));
    if (action) used.add(action);
    return `${cap(theDay(fact.at))} ${eventClause(fact)}${where}.${action ? ` ${action}` : ''}`;
  }).join(' ');
}

/** L'evento tra parentesi: le eclissi e le lunazioni come nomi, il resto come frase. */
function rollItem(fact: EventFact): string {
  const where = fact.sign ? sign(fact.sign) : '';
  if (fact.eventKind === 'eclipse') return `eclissi di ${fact.eventType === 'solar' ? 'Sole' : 'Luna'} in ${where}`;
  if (fact.eventKind === 'lunation') return skyTitle(fact);
  return eventClause(fact);
}

/** "il 6 maggio (Plutone diventa retrogrado in Acquario) e il 2 agosto (eclissi di Sole in Leone)" */
function dateRoll(events: EventFact[]): string {
  const dates = events.map((fact) => `${theDay(fact.at)} (${rollItem(fact)})`);
  return dates.length > 1 ? `${dates.slice(0, -1).join(', ')} e ${dates.at(-1)}` : dates.join('');
}

const THEMED_HEADINGS = [
  'Amore, amicizie e accordi chiari',
  'Lavoro, denaro e autorevolezza duratura',
  'Casa, riposo e vita privata',
  'La tua strada',
];

const THEMED_LEADS = [
  'Nelle relazioni fidati dei fatti: un impegno rispettato, un aiuto concreto, una serata tenuta libera per l’altra persona.',
  'Per carriera e denaro misura le forze, i tempi e ciò che consegni, non solo la voglia di fare.',
  'A casa difendi l’essenziale: sonno, spazio e tempo senza obblighi.',
  'Sul piano personale la crescita serve quando cambia una decisione concreta.',
];

/** L'attacco delle date in ogni capitolo, ciascuno il suo: la stessa formula quattro volte di fila si nota. */
const THEMED_DATES = ['Da segnare', 'In calendario', 'I punti fermi dell’anno', 'Nella tua agenda'];

/** Le case che ogni capitolo tematico ascolta: amore, lavoro, casa, strada personale. */
const THEMED_HOUSES = [[5, 7, 11], [2, 6, 10], [4, 8, 12], [1, 3, 9]];

function yearly(ctx: PeriodContext, year: string): LocalizedPassage[] {
  const s = ctx.sign;
  const name = withArticle(sign(s));
  const usedHouses = new Set<number>();
  const used = new Set<string>();
  const turn = { n: idx(s) };
  return ctx.passages.map(({ facts, index }) => {
    const events = facts.filter((fact): fact is EventFact => fact.kind === 'event');
    if (index === 0) {
      const first = events[0];
      const firstText = first ? ` La prima data da segnare è ${theDay(first.at)}, quando ${eventClause(first)}.` : '';
      return { heading: `Il ${year} ${prep('di', name)}`, text: `${YEAR[s]}${firstText}` };
    }
    if (index >= 1 && index <= 4) {
      const [from, to] = QUARTERS[index - 1];
      const ranked = rankedHouses(facts);
      const fresh = ranked.find((house) => !usedHouses.has(house));
      const h = fresh ?? ranked[0] ?? 1;
      if (fresh) usedHouses.add(fresh);
      const lead = pick([
        `Questo trimestre ruota intorno ${prepList('a', THEME[h])}.`,
        `Nel trimestre l’attenzione va soprattutto ${prepList('a', FOCUS[h])}.`,
        `In questi mesi l’accento cade ${prepList('su', FOCUS[h])}.`,
        `Per tre mesi lo sguardo si posa ${prepList('su', FOCUS[h])}.`,
      ], index, idx(s));
      const short = SHORT[h].toLowerCase();
      return {
        heading: `Da ${monthName(L, from)} a ${monthName(L, to)}: ${fresh ? short : `ancora ${short}`}`,
        text: `${lead} ${quarterEvents(events, h, used, turn)} ${fresh ? REFINE[h] : ''}`,
      };
    }
    if (index >= 5 && index <= 8) {
      const k = index - 5;
      const extra = k === 0 ? KIND_LOVE[s] : k === 1 ? KIND_WORK[s] : k === 3 ? KEY[s] : '';
      const onTopic = events.filter((fact) => fact.houses.some((house) => THEMED_HOUSES[k].includes(house)));
      const roll = onTopic.length ? ` ${THEMED_DATES[k]}: ${dateRoll(onTopic)}.` : '';
      return { heading: THEMED_HEADINGS[k], text: `${THEMED_LEADS[k]} ${extra}${roll}` };
    }
    // Il numero segue le date date: tre nel programma, meno se due coincidono (ZOD-492).
    const one = events.length === 1;
    return {
      heading: events.length === 3 ? 'Tre date per fare il punto sull’anno' : one ? 'Una data per fare il punto sull’anno' : 'Le date per fare il punto sull’anno',
      text: one
        ? `Segnati questa data per vedere come sta andando l’anno: ${dateRoll(events)}. Quel giorno, annota che cosa è cambiato e che cosa vuoi tenere. ${YEAR_CLOSE[s]}`
        : `Segnati queste date per vedere come sta andando l’anno: ${dateRoll(events)}. A ognuna, annota che cosa è cambiato e che cosa vuoi tenere. ${YEAR_CLOSE[s]}`,
    };
  });
}

function periodRaw(ctx: PeriodContext): LocalizedPassage[] {
  switch (ctx.surface) {
    case 'tomorrow': return tomorrow(ctx);
    case 'weekly': return weekly(ctx);
    case 'love': return love(ctx);
    case 'career': return career(ctx);
    case 'yearly-2027': return yearly(ctx, '2027');
  }
}

function period(ctx: PeriodContext): LocalizedPassage[] {
  return periodRaw(ctx).map((passage) => ({ ...passage, text: tidy(passage.text) }));
}

// ── Il mese ──

const CLOSE_MONTH = [
  'A fine mese, scegli una cosa che ha funzionato e portala nel mese successivo.',
  'Prima che cominci il mese nuovo, decidi che cosa non vuoi ripetere.',
  'Chiudi il mese con una faccenda risolta, anche se piccola.',
  'Rileggi a fine mese quello che ti eri segnato all’inizio e guarda che cosa è cambiato.',
];

function monthlyRaw(ctx: MonthlyContext): LocalizedPassage[] {
  const s = ctx.sign;
  const label = monthYear(L, ctx.month);
  const lunations = ctx.events.filter((fact) => fact.eventKind === 'lunation' || fact.eventKind === 'eclipse');
  const stations = ctx.events.filter((fact) => fact.eventKind === 'station');
  const ingresses = ctx.events.filter((fact) => fact.eventKind === 'ingress');
  const aspects = ctx.events.filter((fact) => fact.eventKind === 'aspect').slice(0, 4);
  const lead = lunations[0];
  const used = new Set<string>();
  const passages: LocalizedPassage[] = [{
    text: `${cap(label)} per ${withArticle(sign(s))}. Le case si contano dal tuo segno solare, che fa da prima casa. ${lead ? `Il mese ruota intorno ${prepList('a', THEME[lead.houses[0]])}.` : ''} ${KEY[s]}`,
  }];
  if (lunations.length) passages.push({ heading: 'Le lunazioni del mese', text: lunations.map((fact) => factSentence(fact, 'dated', used)).join(' ') });
  if (stations.length) passages.push({ heading: 'Pianeti che cambiano direzione', text: stations.map((fact) => factSentence(fact, 'dated', used)).join(' ') });
  if (ingresses.length) passages.push({ heading: 'Cambi di segno', text: ingresses.map((fact) => factSentence(fact, 'dated', used)).join(' ') });
  if (aspects.length) passages.push({ heading: 'Aspetti esatti', text: aspects.map((fact) => factSentence(fact, 'dated', used)).join(' ') });
  const close = lead ? ADVICE[lead.houses[0]] : REFINE[1];
  passages.push({ heading: 'Per chiudere il mese', text: `${close} ${pick(CLOSE_MONTH, idx(s))}` });
  return passages;
}

function monthly(ctx: MonthlyContext): LocalizedPassage[] {
  return monthlyRaw(ctx).map((passage) => ({ ...passage, text: tidy(passage.text) }));
}

// ── La pagina ──

type ChromeCtx = { surface: PeriodSurface | 'monthly'; from: string; through: string; month?: string };

function periodPhrase(ctx: ChromeCtx): string {
  switch (ctx.surface) {
    case 'tomorrow': return `di domani, ${date(ctx.from)},`;
    case 'weekly': return `della settimana ${range(ctx.from, ctx.through)}`;
    case 'monthly': return `di ${monthYear(L, ctx.month!)}`;
    // "L’oroscopo dell’amore del 13 dicembre per l’Ariete", senza le virgole che spezzavano la frase (ZOD-492).
    case 'love': return `dell’amore ${prep('di', theDay(ctx.from))}`;
    case 'career': return `del lavoro ${prep('di', theDay(ctx.from))}`;
    case 'yearly-2027': return 'del 2027';
  }
}

/** Una riga dell'elenco del cielo: le lunazioni e le eclissi come nomi, il resto come frase. */
function skyTitle(fact: EventFact): string {
  const where = fact.sign ? sign(fact.sign) : '';
  if (fact.eventKind === 'lunation') return `${fact.eventType === 'full' ? 'Luna piena' : 'Luna nuova'} in ${where}`;
  if (fact.eventKind === 'eclipse') return `${fact.eventType === 'solar' ? 'Eclissi di Sole' : 'Eclissi di Luna'} in ${where}`;
  return cap(eventClause(fact));
}

/** Il titolo intero se resta sotto i 60 caratteri, altrimenti la versione corta. */
const fit = (full: string, short: string) => (full.length < 60 ? full : short);

export const it: HoroscopeLocaleModule = {
  locale: L,
  period,
  monthly,
  chrome: {
    title: (name, ctx) => {
      const who = withArticle(name);
      switch (ctx.surface) {
        case 'tomorrow': return `Oroscopo di domani per ${who}, ${date(ctx.from)}`;
        case 'weekly': return fit(
          `Oroscopo settimanale per ${who}, ${range(ctx.from, ctx.through)}`,
          `Oroscopo per ${who}, settimana ${prep('di', theDay(ctx.from))}`,
        );
        case 'monthly': return `Oroscopo mensile per ${who}: ${monthYear(L, ctx.month!)}`;
        case 'love': return `Oroscopo dell’amore di oggi per ${who}`;
        case 'career': return `Oroscopo del lavoro di oggi per ${who}`;
        case 'yearly-2027': return `Oroscopo 2027 per ${who}`;
      }
    },
    h1: (name, ctx) => {
      const who = withArticle(name);
      switch (ctx.surface) {
        case 'tomorrow': return `Oroscopo di domani per ${who}`;
        case 'weekly': return `Oroscopo settimanale per ${who}`;
        case 'monthly': return `Oroscopo mensile per ${who}`;
        case 'love': return `Oroscopo dell’amore per ${who}`;
        case 'career': return `Oroscopo del lavoro per ${who}`;
        case 'yearly-2027': return `Oroscopo 2027 per ${who}`;
      }
    },
    description: (name, ctx) => tidy(`L’oroscopo ${periodPhrase(ctx)} per ${withArticle(name)}, scritto a partire dal cielo calcolato: posizioni, fasi lunari e date esatte, con le case contate dal tuo segno solare.`),
    periodLabel: {
      today: 'Oggi', tomorrow: 'Domani', weekly: 'Settimana', monthly: 'Mese', love: 'Amore', career: 'Lavoro', 'yearly-2026': '2026', 'yearly-2027': '2027',
    },
    crumbs: 'Oroscopi',
    switchAria: 'Scegli il periodo',
    skyHeading: 'Il cielo dietro questa lettura',
    skyIntro: 'Ogni frase poggia su questi dati, calcolati a mezzogiorno UTC oppure al minuto esatto dell’evento.',
    skyRow: (fact) => (fact.kind === 'position'
      ? `${cap(planet(fact.body))}${fact.retrograde ? ` ${retro(fact.body)}` : ''} in ${sign(fact.sign)}, casa ${fact.house} · ${dateYear(fact.at)}`
      : `${skyTitle(fact)} · ${dateYear(fact.at)}, ${utcClock(fact.at)}`),
    moreHeading: 'Altro per il tuo segno',
    signGuide: (name) => `Guida ${prep('a', withArticle(name))}`,
    pairs: (name) => `Affinità ${prep('di', withArticle(name))}`,
    calculator: 'Calcola il tuo tema natale',
    otherSigns: 'Gli altri segni',
    method: 'Le case si contano dal tuo segno solare (case solari a segno intero). Gli orari sono in UTC.',
    confidence: (value) => `Fiducia della lettura ${value}%`,
    confidenceNote: 'Il numero dice quanto sono dettagliati i dati su cui poggia la lettura (qui, solo il segno solare), non la probabilità che qualcosa accada.',
    faq: (name, surface) => [
      {
        q: `Da dove nasce l’oroscopo ${prep('di', withArticle(name))}?`,
        a: 'Dalle posizioni calcolate dei pianeti e della Luna per queste date. Ogni frase poggia su un dato del cielo, e l’elenco che segue la lettura li riporta tutti; le case si contano dal tuo segno solare.',
      },
      {
        q: surface === 'weekly' ? 'Quale settimana copre?' : surface === 'monthly' ? 'Quale mese copre?'
          : surface === 'yearly-2027' ? 'Quale periodo copre?' : 'Quando si aggiorna?',
        a: surface === 'weekly'
          ? 'La settimana va dal lunedì alla domenica in orario UTC e si rinnova ogni lunedì.'
          : surface === 'monthly'
            ? 'Copre il mese di calendario in UTC; quello del mese successivo esce il primo del mese.'
            // L'oroscopo dell'anno non si ricalcola ogni giorno: la risposta dice l'anno e i suoi limiti (ZOD-492).
            : surface === 'yearly-2027'
              ? 'Tutto il 2027, dal 1° gennaio al 31 dicembre. Date e orari sono in UTC.'
              : 'Si ricalcola ogni giorno con lo stesso cielo dell’edizione quotidiana.',
      },
      {
        q: 'Serve anche se non conosco la mia ora di nascita?',
        a: 'Sì. Questo oroscopo usa solo il segno solare. Con data, ora e luogo di nascita puoi calcolare il tuo tema natale completo e scoprire il tuo ascendente.',
      },
    ],
  },
};
