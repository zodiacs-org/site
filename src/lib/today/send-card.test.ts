import { describe, expect, it, vi } from 'vitest';
import { HOROSCOPE_SHARE_PATH as SITE_SHARE_PATH, horoscopeQuery, horoscopeShareUrl, parseHoroscopeShare } from '../../ai-tools/share-links';
import { HOROSCOPE_SHARE_STORY_PATH } from '../../server/result-preview';
import { SIGNS } from '../signs';
import {
  HOROSCOPE_SHARE_PATH,
  HOROSCOPE_STORY_PATH,
  SEND_SIGNS,
  SEND_STATUS,
  dayWords,
  sendCard,
  shareLink,
  shareText,
  sheetWords,
  signName,
  storyFilename,
  storyPath,
} from './send-card.js';

const DATE = '2026-12-10';

describe('Send today\'s card: what travels', () => {
  it('knows the twelve signs as the site does', () => {
    expect(SEND_SIGNS.map(([slug, name, hue]) => ({ slug, name, hue })))
      .toEqual(SIGNS.map(({ slug, name, hue }) => ({ slug, name, hue })));
  });

  it('sends the horoscope share page\'s own link, with the sign and the date and nothing else', () => {
    expect(HOROSCOPE_SHARE_PATH).toBe(SITE_SHARE_PATH);
    for (const { slug } of SIGNS) {
      const link = shareLink('https://zodiacs.org', slug, DATE);
      expect(link).toBe(horoscopeShareUrl('https://zodiacs.org', { sign: slug, date: DATE, week: false, focus: 'general' }));
      const url = new URL(link);
      expect([...url.searchParams.keys()]).toEqual(['s', 'd']);
      expect(parseHoroscopeShare(url.searchParams)).toEqual({ sign: slug, date: DATE, period: 'day', focus: 'general', ref: null });
    }
  });

  it('fetches the picture the share page offers as its story, and saves it under the same name', () => {
    expect(HOROSCOPE_STORY_PATH).toBe(HOROSCOPE_SHARE_STORY_PATH);
    expect(storyPath('leo', DATE)).toBe(`${HOROSCOPE_SHARE_STORY_PATH}?${horoscopeQuery({ sign: 'leo', date: DATE, period: 'day', focus: 'general', ref: null })}`);
    expect(storyFilename('leo')).toBe('zodiacs-leo-horoscope-story.jpg');
  });

  it('refuses anything that is not a sign and a date', () => {
    expect(() => shareLink('https://zodiacs.org', 'ophiuchus', DATE)).toThrow();
    expect(() => storyPath('leo', '10 December')).toThrow();
    expect(signName('leo')).toBe('Leo');
    expect(signName('ophiuchus')).toBeNull();
  });
});

describe('Send today\'s card: the words', () => {
  it('names the day as the picture does', () => {
    expect(dayWords(DATE)).toBe('Thursday 10 December');
    expect(dayWords('2027-01-01')).toBe('Friday 1 January');
    expect(shareText('leo', DATE)).toBe('Leo, Thursday 10 December. Yours is at');
  });

  it('says what the picture shows and that it carries nothing about the sender', () => {
    expect(sheetWords('leo')).toEqual({
      title: 'Send today’s card',
      line: 'A picture of today’s Leo reading. It shows a sign and a date, nothing about you.',
      alt: 'The Leo picture: the Leo painting, the date and a line of the reading.',
    });
    expect(sheetWords('aries', 'December 10, 2026')).toEqual({
      title: 'Send this card',
      line: 'A picture of the Aries reading for December 10, 2026. It shows a sign and a date, nothing about you.',
      alt: 'The Aries picture: the Aries painting, the date and a line of the reading.',
    });
  });

  it('has no em or en dash anywhere it speaks', () => {
    const words = [
      ...Object.values(sheetWords('leo')),
      ...Object.values(sheetWords('leo', 'December 10, 2026')),
      ...Object.values(SEND_STATUS),
      shareText('sagittarius', DATE),
    ];
    for (const text of words) expect(text).not.toMatch(/[—–]/u);
  });
});

describe('Send today\'s card: how it sends', () => {
  const what = (file: File | null) => ({ file, link: 'https://zodiacs.org/share/horoscope/?s=leo&d=2026-12-10', text: shareText('leo', DATE), title: 'Leo, Thursday 10 December' });
  const picture = () => new File([new Uint8Array([0xff, 0xd8, 0xff])], 'zodiacs-leo-horoscope-story.jpg', { type: 'image/jpeg' });
  const abort = () => Object.assign(new Error('closed'), { name: 'AbortError' });
  const refuse = () => Object.assign(new Error('no'), { name: 'NotAllowedError' });

  it('shares the picture file with the link where the browser can share files', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const file = picture();
    const nav = { canShare: vi.fn().mockReturnValue(true), share, clipboard: { writeText: vi.fn() } } as unknown as Navigator;
    expect(await sendCard(nav, what(file))).toBe('shared');
    expect(share).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledWith({ files: [file], title: 'Leo, Thursday 10 December', text: 'Leo, Thursday 10 December. Yours is at https://zodiacs.org/share/horoscope/?s=leo&d=2026-12-10' });
  });

  it('shares the link where the browser cannot share files', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const nav = { canShare: vi.fn().mockReturnValue(false), share, clipboard: { writeText: vi.fn() } } as unknown as Navigator;
    expect(await sendCard(nav, what(picture()))).toBe('shared');
    expect(share).toHaveBeenCalledWith({ title: 'Leo, Thursday 10 December', text: 'Leo, Thursday 10 December. Yours is at', url: 'https://zodiacs.org/share/horoscope/?s=leo&d=2026-12-10' });
    // Without a picture (it did not load) the link is shared all the same.
    const linkOnly = vi.fn().mockResolvedValue(undefined);
    expect(await sendCard({ share: linkOnly } as unknown as Navigator, what(null))).toBe('shared');
    expect(linkOnly.mock.calls[0][0]).not.toHaveProperty('files');
  });

  it('copies the link where the browser has no share sheet', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    expect(await sendCard({ clipboard: { writeText } } as unknown as Navigator, what(picture()))).toBe('copied');
    expect(writeText).toHaveBeenCalledWith('https://zodiacs.org/share/horoscope/?s=leo&d=2026-12-10');
    expect(await sendCard({} as Navigator, what(null))).toBe('failed');
  });

  it('stops when the reader closes the share sheet, and falls through when the browser refuses', async () => {
    const closed = { canShare: () => true, share: vi.fn().mockRejectedValue(abort()), clipboard: { writeText: vi.fn() } } as unknown as Navigator;
    expect(await sendCard(closed, what(picture()))).toBe('cancelled');
    expect(closed.clipboard.writeText).not.toHaveBeenCalled();
    const share = vi.fn().mockRejectedValueOnce(refuse()).mockResolvedValueOnce(undefined);
    const refused = { canShare: () => true, share, clipboard: { writeText: vi.fn() } } as unknown as Navigator;
    expect(await sendCard(refused, what(picture()))).toBe('shared');
    expect(share).toHaveBeenCalledTimes(2);
    expect(share.mock.calls[1][0]).toHaveProperty('url');
    const writeText = vi.fn().mockResolvedValue(undefined);
    const neither = { canShare: () => true, share: vi.fn().mockRejectedValue(refuse()), clipboard: { writeText } } as unknown as Navigator;
    expect(await sendCard(neither, what(picture()))).toBe('copied');
  });
});
