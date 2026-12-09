import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import dial from '../data/sign-dial.json';
import { SIGNS } from './signs';
import { signDial, signDialHtml } from './sign-dial';

const slugs = SIGNS.map((sign) => sign.slug);
const asset = (name: string) => existsSync(new URL(`../../public/assets/sign-dial/${name}`, import.meta.url));

describe('the Today card dial', () => {
  it('names the signs in zodiac order, as the site does', () => {
    expect(dial.signs).toEqual(slugs);
  });

  it('has every picture it can ask for', () => {
    for (const slug of slugs) {
      expect(asset(`plate-${slug}.webp`), `plate-${slug}`).toBe(true);
      expect(asset(`fig-${slug}.webp`), `fig-${slug}`).toBe(true);
      expect(asset(`card-${slug}-720.webp`), `card-${slug}`).toBe(true);
    }
    expect(asset('hand.webp')).toBe(true);
    expect(asset('moon.webp')).toBe(true);
  });

  it('keeps the reader’s disc and the Moon’s disc in view for every house', () => {
    expect(dial.plan).toHaveLength(12);
    dial.plan.forEach(([own, moon], ahead) => {
      expect(own, `own disc, Moon ${ahead} signs ahead`).toBeGreaterThanOrEqual(1);
      expect(own).toBeLessThanOrEqual(6);
      expect(moon).toBeGreaterThanOrEqual(1);
      expect(moon).toBeLessThanOrEqual(7);
      // Discs run in zodiac order from the left: the Moon's disc is as many discs on as the Moon is signs ahead.
      expect((moon - own + 12) % 12).toBe(ahead);
      expect(dial.hand.rest).toHaveProperty(String(own));
      expect(dial.moon).toHaveProperty(String(moon));
    });
  });

  it('puts the reader’s sign under the hand and the Moon on its own sign, for all 144 cases', () => {
    for (const [index, slug] of slugs.entries()) {
      for (let house = 1; house <= 12; house++) {
        const styles = signDial(slug, house)!;
        const [own, moon] = dial.plan[house - 1];
        const middle = /plate-([a-z]+)\.webp/.exec(styles.plate)![1];
        const signOnDisc = (slot: number) => slugs[(slugs.indexOf(middle) + slot - dial.middle + 12) % 12];
        expect(signOnDisc(own), `${slug}, house ${house}: the hand's disc`).toBe(slug);
        expect(signOnDisc(moon), `${slug}, house ${house}: the Moon's disc`).toBe(slugs[(index + house - 1) % 12]);
        expect(styles.figure).toContain(`fig-${slug}.webp`);
        expect(styles.moon).not.toBeNull();
      }
    }
  });

  it('draws no Moon when the house is not known, and nothing for an unknown sign', () => {
    expect(signDial('leo')!.moon).toBeNull();
    expect(signDial('leo')!.plate).toContain('plate-leo.webp');
    expect(signDialHtml('leo')).not.toContain('today-dial__moon');
    expect(signDialHtml('leo', 5)).toContain('today-dial__moon');
    expect(signDial('ophiuchus', 1)).toBeNull();
    expect(signDialHtml('ophiuchus', 1)).toBe('');
  });

  it('carries no script, link or text: decoration only', () => {
    const html = signDialHtml('virgo', 4);
    expect(html.startsWith('<span class="today-dial__scene">')).toBe(true);
    expect(html).not.toMatch(/<(?:script|a|img)\b/);
    expect(html.replace(/<[^>]+>/g, '')).toBe('');
  });
});
