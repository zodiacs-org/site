import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import {
  FUTURE_BIRTH_DATE_SENTENCE,
  UNDER_13_SENTENCE,
  birthDateRefusal,
  birthDateRefusalLang,
  birthDateRefusalText,
} from '../lib/birth-date-policy';
import { calendarInPlay } from './BirthFields';

/*
 * The birth chart form and the "someone else" form refuse a birth date less
 * than 13 years ago, or one still to come, as soon as it is entered, before
 * the time or the birthplace is asked for (the C-7 audit finding: the refusal
 * used to wait until both were filled in and the birthplace looked up). These
 * tests run the islands' own lines, read from their source.
 */
const read = (name: string) => readFileSync(new URL(`./${name}`, import.meta.url), 'utf8');

/** The named const declarations of a file, in source order, run with the given names in scope. */
function constants(file: string, wanted: readonly string[]) {
  const source = read(file);
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isVariableStatement(node) && node.declarationList.declarations.some((d) => wanted.includes(d.name.getText(ast)))) {
      found.push(node.getText(ast));
    }
    ts.forEachChild(node, visit);
  };
  visit(ast);
  expect(found, file).toHaveLength(wanted.length);
  const body = ts.transpile(`${found.join('\n')}\nreturn { ${wanted.join(', ')} };`, { target: ts.ScriptTarget.ES2022 });
  return (scope: Record<string, unknown>) => new Function('scope', `with (scope) { ${body} }`)({
    calendarInPlay, birthDateRefusal, birthDateRefusalText, ...scope,
  }) as Record<string, string | null>;
}

const NOW = new Date();
const yearsAgo = (years: number) => new Date(NOW.getTime() - years * 365.25 * 86_400_000).toISOString().slice(0, 10);
const CHILD = yearsAgo(12);
const ADULT = '1990-06-15';
const FUTURE = `${NOW.getUTCFullYear() + 2}-01-01`;

describe('the birth chart form', () => {
  const run = constants('ChartCalculator.tsx', ['enteredRefusal', 'refusalText', 'refusalAtDate', 'formMessage']);
  const at = (date: string, locale = 'en', error = '', calendar = 'gregorian') => run({ date, locale, error, calendar });

  it('says so at the date on an English page as soon as a child’s date is entered', () => {
    expect(at(CHILD)).toMatchObject({ refusalAtDate: UNDER_13_SENTENCE, formMessage: '' });
    expect(at(FUTURE)).toMatchObject({ refusalAtDate: FUTURE_BIRTH_DATE_SENTENCE, formMessage: '' });
    expect(at(ADULT)).toMatchObject({ refusalAtDate: '', formMessage: '' });
    expect(at('')).toMatchObject({ refusalAtDate: '', formMessage: '' });
  });

  it('says it once after a submit, in the form’s message that takes focus', () => {
    expect(at(CHILD, 'en', UNDER_13_SENTENCE)).toMatchObject({ refusalAtDate: '', formMessage: UNDER_13_SENTENCE });
    // Another message in the form leaves the date's own refusal in place.
    expect(at(CHILD, 'en', 'Something went wrong.')).toMatchObject({ refusalAtDate: UNDER_13_SENTENCE, formMessage: 'Something went wrong.' });
  });

  it.each(['es', 'fr', 'it', 'pt', 'ru'])('says so in the form’s message on a %s page, marked as English', (locale) => {
    const shown = at(CHILD, locale);
    expect(shown).toMatchObject({ refusalAtDate: '', formMessage: UNDER_13_SENTENCE });
    expect(birthDateRefusalLang(shown.formMessage)).toBe('en');
    expect(at(ADULT, locale).formMessage).toBe('');
  });

  it('leaves a date before 1924 to its conversion on submit', () => {
    expect(at('1900-01-01', 'en', '', 'julian')).toMatchObject({ enteredRefusal: null, refusalAtDate: '' });
  });

  it('puts the refusal at the date before the date’s other messages, and the message in the form', () => {
    const source = read('ChartCalculator.tsx');
    expect(source).toContain("dateError={fieldErrors.calendar ?? (refusalAtDate || (fieldErrors.date === 'range'");
    expect(source).toContain('{formMessage && <p class="calc__error" role="alert" tabIndex={-1} ref={errorRef} lang={birthDateRefusalLang(formMessage)}>{formMessage}</p>}');
    // Submitting refuses before the time, the birthplace or the date's own checks are read.
    const compute = source.slice(source.indexOf('function compute('), source.indexOf('function requestChartControls('));
    const refusal = compute.indexOf('if (!calendarInPlay(date, calendar) && birthDateRefusal(date)) {');
    expect(refusal).toBeGreaterThan(0);
    expect(refusal).toBeLessThan(compute.indexOf('const nextFieldErrors'));
    expect(compute.slice(refusal)).toMatch(/^[^}]*setFieldErrors\(\{\}\);\s*void runChart\(\{ date \} as RunInput, true\);\s*return;/u);
  });
});

describe('the someone else form', () => {
  const run = constants('SomeoneElseChart.tsx', ['dateRefusal', 'enteredRefusal']);

  it('says so at the date as soon as their date is entered', () => {
    expect(run({ date: CHILD, calendar: 'gregorian' }).enteredRefusal).toBe(UNDER_13_SENTENCE);
    expect(run({ date: FUTURE, calendar: 'gregorian' }).enteredRefusal).toBe(FUTURE_BIRTH_DATE_SENTENCE);
    expect(run({ date: ADULT, calendar: 'gregorian' }).enteredRefusal).toBe('');
    expect(run({ date: '', calendar: 'gregorian' }).enteredRefusal).toBe('');
    expect(run({ date: '1900-01-01', calendar: 'julian' }).enteredRefusal).toBe('');
  });

  it('shows it at the date field, English only, beside the submit’s own check', () => {
    const source = read('SomeoneElseChart.tsx');
    expect(source).toContain('dateError={dateError || enteredRefusal || undefined}');
    expect(source).toContain('locale="en"');
    // The submit still checks the converted Gregorian date before anything is handed off.
    expect(source).toContain('const refusal = birthDateRefusal(entry.date);');
  });
});
