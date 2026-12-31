import { describe, expect, it } from 'vitest';
import { parseReadyRemoteChart, savedChartFromRemote } from './remote-chart';
import { computeChart } from '../engine/full';
import { selfChartPutWire } from './chart-wire';

const BODY = Array.from({ length: 12 }, (_, index) => index * 20);

function response(): Record<string, unknown> {
  return {
    outcome: 'ready',
    chart_id: '11111111-1111-4111-8111-111111111111',
    label: 'My chart',
    subject_kind: 'self',
    subject_attestation: 'self_declared_v1',
    revision: 3,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-02T00:00:00.000Z',
    derived: {
      positions: { b: BODY, a: [42, 140], h: 'w', v: '1.2.3' },
      time_known: true,
      sun_sign: 'aries',
      engine_version: '1.2.3',
      house_system: 'whole',
    },
    birth: {
      date: '1990-01-01',
      time: '12:34',
      timeKnown: true,
      place: {
        name: 'Bangkok', admin1: 'Bangkok', country: 'TH',
        lat: 13.7563, lon: 100.5018, tz: 'Asia/Bangkok',
      },
    },
  };
}

describe('decrypted account chart projection', () => {
  it.each(['05:30', '06:30'])('restores the repeated hour at %s UTC using the existing wire shape', async (time) => {
    const source = response();
    const date = '1990-10-28';
    const place = { name: 'New York', admin1: 'New York', country: 'US', lat: 40.7128, lon: -74.006, tz: 'America/New_York' };
    const birth = { date, time: '01:30', timeKnown: true, place };
    const utc = new Date(`${date}T${time}:00Z`);
    const chart = computeChart({ utc, latitude: place.lat, longitude: place.lon, timeKnown: true, houseSystem: 'whole', flags: ['dst-fold'] });
    const wire = selfChartPutWire({
      id: String(source.chart_id), name: 'My chart', createdAt: String(source.created_at), updatedAt: String(source.updated_at),
      relationship: 'self', birth,
      summary: { engineVersion: chart.engineVersion, utcISO: utc.toISOString(), angles: chart.angles, bodies: chart.bodies,
        houseSystem: 'whole', flags: chart.flags },
    }, 'device', 'mutation', 0);
    expect(wire?.birth).toEqual(birth);
    const restored = await savedChartFromRemote({
      ...source, birth: wire!.birth,
      derived: { positions: wire!.derived.positions, time_known: true, sun_sign: wire!.derived.sunSign,
        engine_version: chart.engineVersion, house_system: 'whole' },
    });
    expect(restored?.chart.summary.utcISO).toBe(utc.toISOString());
    expect(restored?.chart.summary.flags).toContain('dst-fold');
  });

  it('does not identify either pass when the saved angles match neither', async () => {
    const source = response();
    source.birth = {
      date: '1990-10-28', time: '01:30', timeKnown: true,
      place: { name: 'New York', admin1: 'New York', country: 'US', lat: 40.7128, lon: -74.006, tz: 'America/New_York' },
    };
    const restored = await savedChartFromRemote(source);
    expect(restored?.chart.summary.angles).toEqual({ asc: 42, mc: 140 });
    expect(restored?.chart.summary.flags).not.toContain('dst-fold');
  });

  it('accepts only the self-attested ready shape and omits encrypted internals', () => {
    expect(parseReadyRemoteChart(response())).toMatchObject({
      chartId: '11111111-1111-4111-8111-111111111111',
      revision: 3,
      birth: { date: '1990-01-01' },
    });
    expect(JSON.stringify(parseReadyRemoteChart(response()))).not.toContain('ciphertext');
    expect(parseReadyRemoteChart({ ...response(), encrypted_source: {} })).toBeNull();
    expect(parseReadyRemoteChart({ ...response(), subject_kind: 'other' })).toBeNull();
  });

  it('rejects birth/derived time mismatches and extra private fields', () => {
    const mismatch = response();
    mismatch.derived = { ...(mismatch.derived as object), time_known: false };
    expect(parseReadyRemoteChart(mismatch)).toBeNull();
    const extra = response();
    extra.birth = { ...(extra.birth as object), email: 'private@example.com' };
    expect(parseReadyRemoteChart(extra)).toBeNull();
  });

  it('uses the upload protocol code-point and UTF-8 limits for restored labels', () => {
    expect(parseReadyRemoteChart({ ...response(), label: '🪐'.repeat(100) })).not.toBeNull();
    expect(parseReadyRemoteChart({ ...response(), label: 'a'.repeat(121) })).toBeNull();

    const byteOverflow = '🪐'.repeat(121);
    expect(new TextEncoder().encode(byteOverflow).byteLength).toBeGreaterThan(480);
    expect(parseReadyRemoteChart({ ...response(), label: byteOverflow })).toBeNull();
  });
});
