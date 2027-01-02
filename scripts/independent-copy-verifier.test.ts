import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import dailyPublication from '../src/data/daily-publication.json';
import dailyManifest from '../src/data/daily-publication-manifest.json';
import horoscopeProgram from '../src/data/horoscope-program.json';
import constitution from '../src/lib/editorial-policy/constitution.v1.json';
import {
  HOUSE_SHORT_NAMES,
  HOUSE_THEMES,
  independentWordCount,
  verifyDailyPublicationCopy,
  verifyHoroscopeProgramCopy,
} from './independent-copy-verifier';

function ruleIds(failures: ReturnType<typeof verifyDailyPublicationCopy>): string[] {
  return failures.map((failure) => failure.ruleId);
}

type BackReferenceProgram = {
  evidence: Array<Record<string, unknown>>;
  signs: Array<{
    sign: string;
    readings: Record<string, {
      passages: Array<{ text: string; evidenceRefs: string[] }>;
      text: string;
      wordCount: number;
    }>;
  }>;
};

/** A copy of the committed program, mutated through the given reading's passages. */
function backReferenceCase(
  signIndex: number,
  surface: string,
  mutate: (passages: BackReferenceProgram['signs'][number]['readings'][string]['passages'], program: BackReferenceProgram) => void,
): { failures: ReturnType<typeof verifyHoroscopeProgramCopy>; path: string } {
  const program = structuredClone(horoscopeProgram) as unknown as BackReferenceProgram;
  const reading = program.signs[signIndex].readings[surface];
  mutate(reading.passages, program);
  reading.text = reading.passages.map((passage) => passage.text).join('\n\n');
  reading.wordCount = independentWordCount(reading.text);
  return { failures: verifyHoroscopeProgramCopy(program), path: `program.signs[${signIndex}].readings.${surface}` };
}

/** All distinct solar houses a passage cites for its own sign, in citation order. */
function citedHouses(program: BackReferenceProgram, refs: readonly string[]): number[] {
  const byId = new Map(program.evidence.map((candidate) => [String(candidate.id), candidate]));
  const houses = refs
    .map((id) => byId.get(id))
    .filter((candidate): candidate is Record<string, unknown> => Boolean(candidate) && candidate?.kind === 'solar-house')
    .map((candidate) => Number(candidate.house));
  return [...new Set(houses)];
}

/** The solar house a passage cites for its own sign (the first, when it cites several). */
function citedHouse(program: BackReferenceProgram, refs: readonly string[]): number {
  return citedHouses(program, refs)[0];
}

const firstSentence = (text: string): string => text.split(/(?<=[.!?])\s/u, 1)[0];

const themeFailuresAt = (failures: ReturnType<typeof verifyHoroscopeProgramCopy>, path: string): string[] => (
  failures
    .filter((failure) => failure.path === path && ['COPY-EVIDENCE-THEME', 'COPY-EVIDENCE-SEMANTIC'].includes(failure.ruleId))
    .map((failure) => failure.ruleId)
);

describe('independent copy verifier', () => {
  it('accepts the committed daily and multi-surface packages', () => {
    expect(verifyDailyPublicationCopy(dailyPublication)).toEqual([]);
    expect(verifyHoroscopeProgramCopy(horoscopeProgram)).toEqual([]);
  });

  it('records independent copy approval separately from same-renderer replay', () => {
    const copyRole = constitution.roles.find((role) => role.id === 'copy-verifier');
    expect(copyRole?.kind).toBe('independent-serialized-copy-policy');
    expect(dailyManifest.verification.copyVerifierIndependentFromGenerator).toBe(true);
    expect(dailyManifest.verification.astronomyAudit).toMatchObject({
      kind: 'site-engine-parity-and-event-physics',
      sourceOfTruth: '@zodiacs/engine',
      independentFromSnapshotBuilder: true,
      independentAstronomyImplementation: false,
      status: 'passed',
    });
    expect(dailyManifest.verification.copyCheck).toMatchObject({
      implementation: 'zodiacs.independent-copy-verifier.v1',
      independentImplementation: true,
      status: 'passed',
    });
    expect(dailyManifest.verification.deterministicReplay).toMatchObject({
      independentImplementation: false,
      status: 'passed',
    });
  });

  it('fails closed on malformed roots', () => {
    expect(ruleIds(verifyDailyPublicationCopy(null))).toContain('COPY-STRUCT-ROOT');
    expect(ruleIds(verifyHoroscopeProgramCopy([]))).toContain('COPY-STRUCT-ROOT');
  });

  it('independently catches daily structure, evidence, length, voice, and duplication', () => {
    const tampered = structuredClone(dailyPublication) as unknown as {
      signs: Array<{
        headline: string;
        lines: Array<{ text: string; evidenceRefs: string[] }>;
      }>;
    };
    tampered.signs[0].headline = 'Too short';
    tampered.signs[0].lines[0].text += ' Delve!';
    tampered.signs[0].lines[0].evidenceRefs = ['missing:fact'];
    tampered.signs[1].headline = tampered.signs[2].headline;
    tampered.signs[1].lines[1].text = tampered.signs[2].lines[1].text;

    const ids = ruleIds(verifyDailyPublicationCopy(tampered));
    expect(ids).toContain('COPY-LENGTH-WORDS');
    expect(ids).toContain('COPY-VOICE-ai-delve');
    expect(ids).toContain('COPY-VOICE-EXCLAMATION');
    expect(ids).toContain('COPY-EVIDENCE-UNKNOWN');
    expect(ids).toContain('COPY-DIST-EXACT');
  });

  it('independently catches program evidence, declared length, voice, and distinctness', () => {
    const tampered = structuredClone(horoscopeProgram) as unknown as {
      signs: Array<{
        sign: string;
        readings: Record<string, {
          sign: string;
          passages: Array<{ text: string; evidenceRefs: string[] }>;
          text: string;
          wordCount: number;
        }>;
      }>;
    };
    const ariesToday = tampered.signs[0].readings.today;
    ariesToday.passages[0].evidenceRefs[0] = 'missing:fact';
    ariesToday.passages[0].text += ' Delve!';
    ariesToday.text = ariesToday.passages.map((passage) => passage.text).join('\n\n');
    ariesToday.wordCount = independentWordCount(ariesToday.text);

    const geminiToday = tampered.signs[2].readings.today;
    tampered.signs[1].readings.today = structuredClone(geminiToday);
    tampered.signs[1].readings.today.sign = tampered.signs[1].sign;
    tampered.signs[1].readings.tomorrow.wordCount = 1;

    const ids = ruleIds(verifyHoroscopeProgramCopy(tampered));
    expect(ids).toContain('COPY-EVIDENCE-UNKNOWN');
    expect(ids).toContain('COPY-LENGTH-DECLARATION');
    expect(ids).toContain('COPY-VOICE-BANNED');
    expect(ids).toContain('COPY-VOICE-EXCLAMATION');
    expect(ids).toContain('COPY-DIST-EXACT');
  });

  it('caps exact sentence reuse across signs and surfaces', () => {
    type MutableProgram = {
      signs: Array<{
        readings: Record<string, {
          passages: Array<{ text: string }>;
          text: string;
          wordCount: number;
        }>;
      }>;
    };
    const addSharedSentence = (program: MutableProgram, signCount: number): void => {
      for (const signProgram of program.signs.slice(0, signCount)) {
        const reading = signProgram.readings.today;
        reading.passages[0].text = `Write one concrete next step before noon. ${reading.passages[0].text}`;
        reading.text = reading.passages.map((passage) => passage.text).join('\n\n');
        reading.wordCount = independentWordCount(reading.text);
      }
    };

    const allowed = structuredClone(horoscopeProgram) as unknown as MutableProgram;
    addSharedSentence(allowed, 3);
    expect(ruleIds(verifyHoroscopeProgramCopy(allowed)))
      .not.toContain('COPY-DIST-SENTENCE-REUSE');

    const blocked = structuredClone(horoscopeProgram) as unknown as MutableProgram;
    addSharedSentence(blocked, 4);
    expect(ruleIds(verifyHoroscopeProgramCopy(blocked)))
      .toContain('COPY-DIST-SENTENCE-REUSE');
  });

  it('rejects near-duplicate actions inside one short-form reading', () => {
    const tampered = structuredClone(horoscopeProgram) as unknown as {
      signs: Array<{
        sign: string;
        readings: Record<string, {
          passages: Array<{ text: string }>;
          text: string;
          wordCount: number;
        }>;
      }>;
    };
    const reading = tampered.signs.find((entry) => entry.sign === 'aquarius')?.readings.today;
    expect(reading).toBeDefined();
    if (!reading) return;
    // Duplicate the last passage's canonical action clause into the middle passage so
    // both Moon-led and sky-first daily structures trigger intra-reading action checks.
    const repeatedAction = reading.passages[2].text.match(/^[^.]+\./u)?.[0];
    expect(repeatedAction).toBeDefined();
    reading.passages[1].text = reading.passages[1].text.replace(
      /^[^.]+\./u,
      repeatedAction ?? '',
    );
    reading.text = reading.passages.map((passage) => passage.text).join('\n\n');
    reading.wordCount = independentWordCount(reading.text);

    expect(ruleIds(verifyHoroscopeProgramCopy(tampered)))
      .toContain('COPY-DIST-INTRA-ACTION');
  });

  it('rejects a tomorrow edition that merely relabels today', () => {
    const tampered = structuredClone(horoscopeProgram) as unknown as {
      signs: Array<{
        sign: string;
        readings: Record<string, {
          passages: Array<{ text: string }>;
          text: string;
          wordCount: number;
        }>;
      }>;
    };
    const signProgram = tampered.signs.find((entry) => entry.sign === 'aries');
    expect(signProgram).toBeDefined();
    if (!signProgram) return;
    const today = signProgram.readings.today;
    const tomorrow = signProgram.readings.tomorrow;
    tomorrow.passages = structuredClone(today.passages);
    tomorrow.passages[0].text = tomorrow.passages[0].text.replace(/^Today,/u, 'Tomorrow,');
    tomorrow.text = tomorrow.passages.map((passage) => passage.text).join('\n\n');
    tomorrow.wordCount = independentWordCount(tomorrow.text);

    expect(ruleIds(verifyHoroscopeProgramCopy(tampered)))
      .toContain('COPY-DIST-TODAY-TOMORROW');
  });

  it('independently reconciles prose claims to phase, sign, aspect, house, and event receipts', () => {
    const tampered = structuredClone(horoscopeProgram) as unknown as {
      evidence: Array<Record<string, unknown>>;
      signs: Array<{
        readings: Record<string, {
          passages: Array<{ text: string; evidenceRefs: string[] }>;
          text: string;
          wordCount: number;
        }>;
      }>;
    };
    const reading = tampered.signs[0].readings.today;
    const readingRefs = new Set(reading.passages.flatMap((passage) => passage.evidenceRefs));
    const moon = tampered.evidence.find((receipt) => (
      readingRefs.has(String(receipt.id))
      && receipt.kind === 'body-position'
      && receipt.body === 'Moon'
    ));
    const signedBody = tampered.evidence.find((receipt) => (
      readingRefs.has(String(receipt.id))
      && receipt.kind === 'body-position'
      && receipt.body !== 'Moon'
      && typeof receipt.sign === 'string'
    ));
    const derived = tampered.evidence.find((receipt) => (
      reading.passages[0].evidenceRefs.includes(String(receipt.id))
      && receipt.kind === 'solar-house'
      && typeof receipt.house === 'number'
    ));
    const referencedIds = new Set(tampered.signs.flatMap((entry) => (
      Object.values(entry.readings).flatMap((candidate) => (
        candidate.passages.flatMap((passage) => passage.evidenceRefs)
      ))
    )));
    const skyEvent = tampered.evidence.find((receipt) => (
      referencedIds.has(String(receipt.id))
      && receipt.kind === 'sky-event'
      && typeof receipt.sign === 'string'
    ));

    expect(moon).toBeDefined();
    expect(signedBody).toBeDefined();
    expect(derived).toBeDefined();
    expect(skyEvent).toBeDefined();
    if (!moon || !signedBody || !derived || !skyEvent) return;

    moon.moonPhase = moon.moonPhase === 'Full Moon' ? 'New Moon' : 'Full Moon';
    signedBody.sign = signedBody.sign === 'aries' ? 'taurus' : 'aries';
    derived.house = (Number(derived.house) % 12) + 1;
    skyEvent.sign = skyEvent.sign === 'aries' ? 'taurus' : 'aries';

    const ids = ruleIds(verifyHoroscopeProgramCopy(tampered));
    expect(ids).toContain('COPY-EVIDENCE-CLAIM');
    expect(ids).toContain('COPY-EVIDENCE-THEME');
    expect(ids).toContain('COPY-EVIDENCE-DERIVATION');
  });

  describe('house back-references in a dated reading', () => {
    // Pick a dated reading whose first passage introduces one solar house and whose second
    // passage introduces a different house. Today opens with two houses on sky-first aspect
    // days, so fall back to tomorrow (also a dated surface) when today opens with two houses.
    const program = horoscopeProgram as unknown as BackReferenceProgram;
    const singleHouseSurface = citedHouses(program, program.signs[0].readings.today.passages[0].evidenceRefs).length === 1
      ? 'today'
      : 'tomorrow';
    const distinctIndex = program.signs.findIndex((entry) => {
      const [first, second] = entry.readings[singleHouseSurface].passages;
      const firstHouses = citedHouses(program, first.evidenceRefs);
      const secondHouses = citedHouses(program, second.evidenceRefs);
      return firstHouses.length === 1 && secondHouses.some((house) => !firstHouses.includes(house));
    });

    it('accepts a back-reference once an earlier passage introduced the house', () => {
      const { failures, path } = backReferenceCase(0, singleHouseSurface, (passages) => {
        passages[1].evidenceRefs = [...passages[0].evidenceRefs];
        passages[1].text = `${firstSentence(passages[1].text)} In this reading, the same area stays in view.`;
      });
      expect(themeFailuresAt(failures, `${path}.passages[1].text`)).toEqual([]);
    });

    it('rejects a back-reference when no earlier passage introduced the house', () => {
      const { failures, path } = backReferenceCase(0, singleHouseSurface, (passages) => {
        passages[1].evidenceRefs = [...passages[0].evidenceRefs];
        passages[1].text = `${firstSentence(passages[1].text)} In this reading, the same area stays in view.`;
        passages[0].text = 'Today, pick the one thing that matters. The same area is in view.';
      });
      expect(themeFailuresAt(failures, `${path}.passages[0].text`)).toContain('COPY-EVIDENCE-THEME');
      expect(themeFailuresAt(failures, `${path}.passages[1].text`)).toContain('COPY-EVIDENCE-THEME');
    });

    it('rejects a back-reference that points at a house the reading has not named', () => {
      expect(distinctIndex).toBeGreaterThanOrEqual(0);
      const { failures, path } = backReferenceCase(distinctIndex, singleHouseSurface, (passages, mutable) => {
        const house = citedHouse(mutable, passages[1].evidenceRefs);
        expect(passages[1].text).toContain(HOUSE_THEMES[house]);
        passages[1].text = passages[1].text.replace(HOUSE_THEMES[house], 'the same area');
      });
      expect(themeFailuresAt(failures, `${path}.passages[1].text`)).toContain('COPY-EVIDENCE-THEME');
    });

    it('accepts the short name and "both areas" after their introduction, and neither before it', () => {
      const introduced = backReferenceCase(distinctIndex, singleHouseSurface, (passages, mutable) => {
        const house = citedHouse(mutable, passages[0].evidenceRefs);
        passages[2].evidenceRefs = [...passages[0].evidenceRefs, ...passages[1].evidenceRefs];
        passages[2].text = `Keep both areas in one plan, starting with ${HOUSE_SHORT_NAMES[house]}.`;
      });
      expect(themeFailuresAt(introduced.failures, `${introduced.path}.passages[2].text`)).toEqual([]);

      const shortName = backReferenceCase(distinctIndex, singleHouseSurface, (passages, mutable) => {
        const house = citedHouse(mutable, passages[0].evidenceRefs);
        passages[2].evidenceRefs = [...passages[0].evidenceRefs];
        passages[2].text = `Keep ${HOUSE_SHORT_NAMES[house]} in view.`;
      });
      expect(themeFailuresAt(shortName.failures, `${shortName.path}.passages[2].text`)).toEqual([]);

      const unintroduced = backReferenceCase(distinctIndex, singleHouseSurface, (passages, mutable) => {
        const house = citedHouse(mutable, passages[0].evidenceRefs);
        passages[2].evidenceRefs = [...passages[0].evidenceRefs];
        passages[2].text = `Keep ${HOUSE_SHORT_NAMES[house]} in view.`;
        passages[0].text = 'Today, pick the one thing that matters most.';
      });
      expect(themeFailuresAt(unintroduced.failures, `${unintroduced.path}.passages[2].text`)).toContain('COPY-EVIDENCE-THEME');

      const oneArea = backReferenceCase(distinctIndex, singleHouseSurface, (passages) => {
        passages[2].evidenceRefs = [...passages[1].evidenceRefs];
        passages[2].text = 'Keep both areas in one plan.';
        passages[0].text = 'Today, pick the one thing that matters most.';
      });
      expect(themeFailuresAt(oneArea.failures, `${oneArea.path}.passages[2].text`)).toContain('COPY-EVIDENCE-THEME');
    });

    it('keeps the weekly reading strict even after its first passage named the house', () => {
      const { failures, path } = backReferenceCase(0, 'weekly', (passages) => {
        // The opening passage names all three Moon houses, the midweek one among them.
        passages[2].text = 'By midweek, the same area stays in view.';
      });
      expect(themeFailuresAt(failures, `${path}.passages[2].text`)).toContain('COPY-EVIDENCE-THEME');
    });

    it('needs two introduced houses before "both areas" refers back', () => {
      const { failures, path } = backReferenceCase(0, singleHouseSurface, (passages) => {
        passages[1].evidenceRefs = [...passages[0].evidenceRefs];
        passages[1].text = `${firstSentence(passages[1].text)} Both areas stay in view.`;
      });
      expect(themeFailuresAt(failures, `${path}.passages[1].text`)).toContain('COPY-EVIDENCE-THEME');
    });
  });

  it('has no renderer, builder, or generator-validator dependency', () => {
    const source = readFileSync(new URL('./independent-copy-verifier.ts', import.meta.url), 'utf8');
    expect(source).not.toMatch(/from\s+['"][^'"]*(?:daily-publication|horoscope-program)['"]/u);
    expect(source).not.toMatch(/\bbuild(?:DailyPublication|HoroscopeProgram)\b/u);
    expect(source).not.toMatch(/\bvalidate(?:DailyPublication|HoroscopeProgram)\b/u);
  });
});
