import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  comparisonResultSource,
  pairSaveIsComplete,
  plainResultSendCard,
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
