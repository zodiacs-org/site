import { describe, expect, it } from 'vitest';
import { h } from 'preact';
import { render } from 'preact-render-to-string';
import Wheel from './Wheel';
import LocalizedWheel from './LocalizedWheel';
import { wheelSignNames } from './sign-labels';
import frida from '../../data/demo-chart-frida.json';
import { computeChart } from '../engine/full';
import { buildSceneModel } from '../scene/build';
import { emphasisFor } from '../scene/emphasis';

type FixtureBody = { body: string; lon: number; retrograde: boolean };

const ENGLISH = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
];

/** The twelve sign names, in zodiac order, spelled as each language spells them. */
const EXPECTED: Record<string, string[]> = {
  es: ['Aries', 'Tauro', 'Géminis', 'Cáncer', 'Leo', 'Virgo', 'Libra', 'Escorpio', 'Sagitario', 'Capricornio', 'Acuario', 'Piscis'],
  pt: ['Áries', 'Touro', 'Gêmeos', 'Câncer', 'Leão', 'Virgem', 'Libra', 'Escorpião', 'Sagitário', 'Capricórnio', 'Aquário', 'Peixes'],
  fr: ['Bélier', 'Taureau', 'Gémeaux', 'Cancer', 'Lion', 'Vierge', 'Balance', 'Scorpion', 'Sagittaire', 'Capricorne', 'Verseau', 'Poissons'],
  it: ['Ariete', 'Toro', 'Gemelli', 'Cancro', 'Leone', 'Vergine', 'Bilancia', 'Scorpione', 'Sagittario', 'Capricorno', 'Acquario', 'Pesci'],
  ru: ['Овен', 'Телец', 'Близнецы', 'Рак', 'Лев', 'Дева', 'Весы', 'Скорпион', 'Стрелец', 'Козерог', 'Водолей', 'Рыбы'],
  de: ['Widder', 'Stier', 'Zwillinge', 'Krebs', 'Löwe', 'Jungfrau', 'Waage', 'Skorpion', 'Schütze', 'Steinbock', 'Wassermann', 'Fische'],
  tr: ['Koç', 'Boğa', 'İkizler', 'Yengeç', 'Aslan', 'Başak', 'Terazi', 'Akrep', 'Yay', 'Oğlak', 'Kova', 'Balık'],
};

function wheelProps() {
  return {
    bodies: (frida.bodies as FixtureBody[]).filter((b) => b.body !== 'South Node'),
    asc: frida.angles.asc,
    mc: frida.angles.mc,
    cusps: frida.houses.cusps,
    aspects: [{ a: 'Sun', b: 'Moon', type: 'sextile' }],
  };
}

/** The accessible name of each sign disc, in the order the wheel draws them. */
function discTitles(markup: string): string[] {
  return [...markup.matchAll(/<image\b[^>]*>\s*<title>([^<]*)<\/title>/g)].map((m) => m[1]);
}

describe('LocalizedWheel sign names', () => {
  it('draws the wheel with the twelve English names when asked for none', () => {
    expect(discTitles(render(h(Wheel as any, wheelProps())))).toEqual(ENGLISH);
  });

  for (const [locale, names] of Object.entries(EXPECTED)) {
    it(`names the twelve sign discs in ${locale}`, () => {
      const markup = render(h(LocalizedWheel as any, { ...wheelProps(), locale }));
      expect(discTitles(markup)).toEqual(names);
      // Nothing else on the wheel changes: swapping the names back gives the English markup.
      let restored = markup;
      names.forEach((name, i) => {
        restored = restored.replace(`<title>${name}</title>`, `<title>${ENGLISH[i]}</title>`);
      });
      expect(restored).toBe(render(h(Wheel as any, wheelProps())));
    });
  }

  it('leaves English byte for byte as the wheel draws it', () => {
    const plain = render(h(Wheel as any, wheelProps()));
    expect(render(h(LocalizedWheel as any, wheelProps()))).toBe(plain);
    expect(render(h(LocalizedWheel as any, { ...wheelProps(), locale: 'en' }))).toBe(plain);
  });

  it('keeps the English names for a locale with no sign names yet', () => {
    const plain = render(h(Wheel as any, wheelProps()));
    for (const locale of ['ar', 'zh-hans', 'xx', '']) {
      expect(render(h(LocalizedWheel as any, { ...wheelProps(), locale }))).toBe(plain);
    }
  });

  it('reads regional tags and any letter case', () => {
    const pt = render(h(LocalizedWheel as any, { ...wheelProps(), locale: 'pt-BR' }));
    expect(discTitles(pt)).toEqual(EXPECTED.pt);
    const de = render(h(LocalizedWheel as any, { ...wheelProps(), locale: 'DE-at' }));
    expect(discTitles(de)).toEqual(EXPECTED.de);
  });

  it('names the discs of the interactive wheel too, and keeps its own label', () => {
    const chart = computeChart({
      utc: new Date('1907-07-06T15:06:36.000Z'),
      latitude: 19.35,
      longitude: -99.16,
      houseSystem: 'whole',
      timeKnown: true,
      flags: ['lmt'],
    });
    const scene = buildSceneModel(chart);
    const interactive = {
      scene,
      selection: null,
      emphasis: emphasisFor(scene, null),
      onSelect: () => {},
      label: 'Select a chart element',
    };
    const plain = render(h(Wheel as any, { ...wheelProps(), interactive }));
    const localized = render(h(LocalizedWheel as any, { ...wheelProps(), interactive, locale: 'fr' }));
    expect(discTitles(localized)).toEqual(EXPECTED.fr);
    expect(discTitles(plain)).toEqual(ENGLISH);
    expect(localized).toContain('<title>Bélier</title>');
  });

  it('keeps the caller’s accessible name for the whole wheel', () => {
    const markup = render(h(LocalizedWheel as any, { ...wheelProps(), locale: 'es', ariaLabel: 'Rueda de la carta natal' }));
    expect(markup).toContain('aria-label="Rueda de la carta natal"');
  });
});

describe('wheelSignNames', () => {
  it('is empty for English and for no locale', () => {
    expect(wheelSignNames(undefined).size).toBe(0);
    expect(wheelSignNames('en').size).toBe(0);
  });

  it('maps every English name that changes to its local spelling', () => {
    const tr = wheelSignNames('tr');
    expect([...tr.keys()]).toEqual(ENGLISH);
    expect(tr.get('Aries')).toBe('Koç');
    // Spanish spells Leo, Virgo and Libra as English does, so they need no entry.
    expect(wheelSignNames('es').has('Leo')).toBe(false);
  });
});
