import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  comparisonResultSource,
  pairHasMinor,
  pairSaveIsComplete,
  plainResultSendCard,
  shownRelationship,
  type SlotState,
} from './SynastryCalculator';

describe('compatibility save progression', () => {
  it('offers saving only until the comparison is stored', () => {
    expect(pairSaveIsComplete('idle', false)).toBe(false);
    expect(pairSaveIsComplete('full', false)).toBe(false);
    expect(pairSaveIsComplete('error', false)).toBe(false);
    expect(pairSaveIsComplete('saved', false)).toBe(true);
    expect(pairSaveIsComplete('exists', false)).toBe(true);
    expect(pairSaveIsComplete('idle', true)).toBe(true);
  });
});

describe('invitation result provenance', () => {
  it('distinguishes a fresh completion from a positions-only saved restore', () => {
    expect(comparisonResultSource('positions', true, 'form')).toBe('invite');
    expect(comparisonResultSource('positions', false, 'positions')).toBe('invite-restored');
    expect(comparisonResultSource('saved', false, 'form')).toBe('plain');
  });
});

describe('the send card under a plain result', () => {
  it('goes back to the inviter when the first side came in a private invite, else to the second side', () => {
    expect(plainResultSendCard(true, 'Taurus Sun')).toEqual({ variant: 'reply', label: '' });
    expect(plainResultSendCard(false, 'Sam')).toEqual({ variant: 'share', label: 'Sam' });
  });

  it('marks a private invite link\'s side when it arrives and reads that mark when the comparison is made', () => {
    const source = readFileSync(new URL('./SynastryCalculator.tsx', import.meta.url), 'utf8');
    expect(source).toContain("positions: { chart, label: t(locale, 'sharedChart'), privateInvite: true }");
    expect(source).toContain("fromPrivateInvite: sideA.source === 'positions' && sideA.positions?.privateInvite === true,");
    expect(source).toContain('const send = plainResultSendCard(result.fromPrivateInvite === true, result.b.label);');
    expect(source).toMatch(/<sendBackMod\.SendBackCard\s+variant=\{send\.variant\}[\s\S]*?inviterLabel=\{send\.label\}/u);
    // A side restored from a saved pair is never taken for an invitation.
    expect(source).toContain("positions: { chart: side.chart, label: side.label },");
  });
});

describe('how a comparison is read, and when either person is under 18', () => {
  const now = new Date('2026-12-10T12:00:00Z');
  const city = { name: 'Bangkok', lat: 13.75, lon: 100.5, tz: 'Asia/Bangkok' } as SlotState['city'];
  const form = (date: string): SlotState => ({
    source: 'form', savedId: '', name: '', date, time: '', timeKnown: false, city, link: null, positions: null,
  });
  const invite: SlotState = {
    source: 'positions', savedId: '', name: '', date: '', time: '', timeKnown: true, city: null, link: null,
    positions: { chart: { bodies: [], angles: null, houseSystem: 'whole', engineVersion: 'test' } as never, label: 'Shared chart', privateInvite: true },
  };
  const saved = (date: string) => ({ id: `chart-${date}`, birth: { date } }) as never;

  it('reads partners as chosen for adults, and never as partners when either is under 18', () => {
    expect(shownRelationship('partners', false)).toBe('partners');
    expect(shownRelationship('colleagues', false)).toBe('colleagues');
    expect(shownRelationship('partners', true)).toBe('friends');
    expect(shownRelationship('family', true)).toBe('family');
    expect(shownRelationship('colleagues', true)).toBe('colleagues');
  });

  it('finds an under-18 birth date on either side, typed, saved or received', () => {
    expect(pairHasMinor([form('1990-05-03'), form('1988-01-01')], [], now)).toBe(false);
    expect(pairHasMinor([form('2010-06-01'), form('1988-01-01')], [], now)).toBe(true);
    expect(pairHasMinor([form('1990-05-03'), form('2009-01-01')], [], now)).toBe(true);
    expect(pairHasMinor([form('1990-05-03'), { ...form(''), source: 'saved', savedId: 'chart-2011-02-02' }], [saved('2011-02-02')], now)).toBe(true);
    const link = { ...form(''), source: 'link' as const, link: { input: { date: '2012-03-03' } as never, label: 'Them', received: true } };
    expect(pairHasMinor([form('1990-05-03'), link], [], now)).toBe(true);
  });

  it('reads a private invite with no birth date by the other side alone', () => {
    // The invite carries positions, never a birth date: the reader's own under-18 date still decides.
    expect(pairHasMinor([invite, form('2010-06-01')], [], now)).toBe(true);
    expect(pairHasMinor([invite, form('1990-05-03')], [], now)).toBe(false);
    expect(pairHasMinor([invite, invite], [], now)).toBe(false);
  });

  it('still refuses under 13 before any reading, ahead of the under-18 rule', () => {
    const source = readFileSync(new URL('./SynastryCalculator.tsx', import.meta.url), 'utf8');
    const refusal = source.indexOf("const refusedA = birthDateRefusal(slotBirthDate(sideA, charts) ?? '');");
    const minor = source.indexOf('const minor = pairHasMinor([sideA, sideB], charts);');
    expect(refusal).toBeGreaterThan(0);
    expect(minor).toBeGreaterThan(refusal);
    expect(source.slice(refusal, minor)).toContain('if (refusedA || refusedB) {');
  });
});


describe('the saved-comparison words a result shows', () => {
  const source = readFileSync(new URL('./SynastryCalculator.tsx', import.meta.url), 'utf8');

  it('arrive with the result module, in every language, and stay out of the first load', async () => {
    const { PAIR_RESULT_COPY } = await import('./synastry/pairResultCopy');
    expect(Object.keys(PAIR_RESULT_COPY)).toEqual(['en', 'es', 'pt', 'fr', 'it', 'ru']);
    for (const copy of Object.values(PAIR_RESULT_COPY)) {
      expect(Object.keys(copy)).toEqual(Object.keys(PAIR_RESULT_COPY.en));
      for (const text of Object.values(copy)) expect(text.length).toBeGreaterThan(0);
    }
    expect(PAIR_RESULT_COPY.en.savePair).toBe('Save this comparison');
    expect(source).not.toContain('Save this comparison');
    expect(readFileSync(new URL('./synastry/RelationshipWheel.tsx', import.meta.url), 'utf8'))
      .toContain("export { PAIR_RESULT_COPY } from './pairResultCopy';");
  });

  it('are in place before either kind of result is set', () => {
    const fromCompare = source.indexOf('pairResultCopy = mod.PAIR_RESULT_COPY;');
    const fromReturn = source.indexOf('pairResultCopy = wheel.PAIR_RESULT_COPY;');
    expect(fromCompare).toBeGreaterThan(0);
    expect(fromReturn).toBeGreaterThan(0);
    expect(source.indexOf('setResult({', fromCompare)).toBeGreaterThan(fromCompare);
    expect(source.indexOf('setResult({', fromReturn)).toBeGreaterThan(fromReturn);
    // Only those two places set a result that is not null.
    expect(source.match(/setResult\(\{/gu)).toHaveLength(2);
  });

  it('withholds the couple-oriented SendBackCard for friends, family and colleagues readings', () => {
    expect(source).toContain("result.source === 'plain' && sendBackMod && !result.minor && !friendly");
    const inviteBranch = source.indexOf("(result.source === 'invite' || result.source === 'invite-restored')");
    const inviteEnd = source.indexOf('InvitationConversionCard', inviteBranch);
    expect(inviteBranch).toBeGreaterThan(0);
    expect(source.slice(inviteBranch, inviteEnd)).toContain('{!friendly && (');
  });
});
