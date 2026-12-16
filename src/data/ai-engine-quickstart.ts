/**
 * The ten-line quickstart /developers/ai/ publishes, and the output it prints.
 *
 * It uses the same made-up moment and round public place as the engine page's
 * worked example (src/lib/engine-demo.ts). On engine 3.0.0 it prints the two
 * signs its comments name, with or without useDe440(), and it type-checks under
 * strict TypeScript. `scripts/engine-demo.test.mjs` runs it.
 */
export const AI_ENGINE_QUICKSTART_SOURCE = `import { natalChart, signForLongitude } from "@zodiacs/engine";

const chart = natalChart({
  utc: "1990-06-15T13:30:00Z",
  latitude: 51.5074,
  longitude: -0.1278,
});

console.log(chart.bodies.find((p) => p.body === "Sun")?.sign); // gemini
console.log(chart.angles && signForLongitude(chart.angles.asc).slug); // libra`;

/** Standard output of the quickstart above, asserted by the test. */
export const AI_ENGINE_QUICKSTART_OUTPUT = 'gemini\nlibra\n';
