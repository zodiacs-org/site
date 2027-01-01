/**
 * What is written on the twelve cards of /astrofolio/, in zodiac order.
 *
 * Every story is retold from one short passage of an ancient book, and every
 * quotation is word for word from a translation in the public domain. The
 * passages and star distances are kept in docs/design/astrofolio-cards/sources.json,
 * and scripts/astrofolio-cards.test.mjs checks the cards against them.
 *
 * scripts/build-app.mjs writes this list into the application and
 * scripts/astrofolio-cards-page.mjs into the page without JavaScript.
 */
const card = (sign, numeral, dates, pride, story, quote, by, star, from = null) =>
  Object.freeze({ sign, numeral, dates, pride, story, quote, by, star: Object.freeze(star), from });

export const ASTROFOLIO_CARDS = Object.freeze([
  card('aries', 'I', '21 March to 19 April',
    'Gave away its own gold.',
    'This is the ram with the golden fleece. It carried Phrixus out of danger, took off the fleece, left it to him as a gift and went up to the stars without it. That is why, the old star books say, its stars look dim.',
    'Midway he treads the mighty heavens',
    'Aratus, Phaenomena 225', { name: 'Hamal', away: '66 light-years' }, 'Hyginus, Astronomica 2.20'),
  card('taurus', 'II', '20 April to 20 May',
    'Look once and you know him.',
    'Most constellations ask for some imagination. The Bull has a face you can find, with an orange star for an eye. Ovid says he is the bull who carried Europa over the sea, and a whole continent still has her name.',
    'Very lifelike are his signs; so clear defined his head',
    'Aratus, Phaenomena 167', { name: 'Aldebaran', away: '67 light-years' }, 'Ovid, Fasti 5.603'),
  card('gemini', 'III', '21 May to 20 June',
    'Would not take heaven without his brother.',
    'Castor was killed and Pollux was carried up to live with the gods. He would not have it while his brother was dead. So Zeus let them share: one day among the gods, the next among us, both of them, always together.',
    'Pollux refused to accept immortality while his brother Castor was dead',
    'Apollodorus, Library 3.11.2', { name: 'Pollux', away: '34 light-years' }),
  card('cancer', 'IV', '21 June to 22 July',
    'Took on Hercules. It was a crab.',
    'Hercules was fighting the Hydra, a monster that grew two heads for each one he smashed. In the middle of it a crab came to help the Hydra, walked up to Hercules and bit him on the foot. It did not win. It went anyway.',
    'A huge crab also came to the help of the hydra by biting his foot.',
    'Apollodorus, Library 2.5.2', { name: 'Praesepe', away: 'about 600 light-years' }),
  card('leo', 'V', '23 July to 22 August',
    'No weapon could mark him.',
    'Hercules shot the Lion of Nemea and saw the arrow do nothing. He had to block one door of its cave, walk in through the other and hold on with his bare arms. Its skin was the prize he had been sent for. Nothing could get through it.',
    'There is the Sun’s hottest summer path.',
    'Aratus, Phaenomena 147', { name: 'Regulus', away: '79 light-years' }, 'Apollodorus, Library 2.5.1'),
  card('virgo', 'VI', '23 August to 22 September',
    'Justice, when she still lived among us.',
    'In the first age, this poem says, she lived on earth, met people face to face and urged them to be fair. Each age was worse, and she came less often. When men forged the first swords she left for the sky, where you can still see her.',
    'mingling with them took her seat, immortal though she was',
    'Aratus, Phaenomena 96', { name: 'Spica', away: 'about 250 light-years' }),
  card('libra', 'VII', '23 September to 22 October',
    'Day and night, weighed equal.',
    'Eleven of the twelve are creatures or people. Libra is a pair of scales. When the sun reached it, Virgil told the farmers, the light and the dark weighed the same, and it was time to sow the barley.',
    'the Balance makes the hours of daytime and sleep equal',
    'Virgil, Georgics 1.208', { name: 'Zubeneschamali', away: 'about 190 light-years' }),
  card('scorpio', 'VIII', '23 October to 21 November',
    'Orion is still running from it.',
    'Orion was a mighty hunter, and he laid hands on the goddess Artemis. She sent a scorpion, and the scorpion won. Look up and it is still going on: when the Scorpion rises in the east, Orion goes down in the west.',
    'at the rising of the Scorpion in the East Orion flees at the Western verge',
    'Aratus, Phaenomena 634', { name: 'Antares', away: 'about 550 light-years' }),
  card('sagittarius', 'IX', '22 November to 21 December',
    'The bow is always drawn.',
    'The Archer stands right behind the Scorpion with his bow pulled back, and he has never let go. A poet described him that way more than 2,200 years ago. The same stars still make the same bow, and it still points the same way.',
    'his great Bow does the Bowman draw close by the Scorpion’s sting',
    'Aratus, Phaenomena 300', { name: 'Kaus Australis', away: 'about 140 light-years' }),
  card('capricorn', 'X', '22 December to 19 January',
    'Where the sun turns back.',
    'In the north, the autumn sun sinks lower every day. At Capricorn it stops, turns round and starts to climb. Sailors were warned to stay ashore, because this was the hardest month of the year. It is also the month the light comes back.',
    'further down, where the mighty Sun turns',
    'Aratus, Phaenomena 282', { name: 'Deneb Algedi', away: '39 light-years' }),
  card('aquarius', 'XI', '20 January to 18 February',
    'Pours for the gods.',
    'Homer says the gods saw Ganymede, a prince of Troy, and took him up to live with them and fill the cup of Zeus. Ovid found him again in these stars, showing himself down to the waist, with the water still running.',
    'pours a stream of water mixed with nectar',
    'Ovid, Fasti 2.145', { name: 'Sadalsuud', away: 'about 540 light-years' }, 'Homer, Iliad 20.232'),
  card('pisces', 'XII', '19 February to 20 March',
    'Carried Love to safety.',
    'The goddess of love was running from a monster with her child in her arms. She reached the Euphrates and jumped. Two fish took them on their backs, and were given the stars for it. A cord still ties them together at the tail.',
    'knit by a single beautiful and great star',
    'Aratus, Phaenomena 239', { name: 'Alrescha', away: 'about 150 light-years' }, 'Ovid, Fasti 2.458'),
]);

export const CARDS_TITLE = 'Which one is yours?';
export const CARDS_LEDE = 'Twelve figures, and a story about each that is about two thousand years old. Turn your card over to read it.';
