/// <reference lib="webworker" />
import { computeCalculatorReceipt } from '../lib/engine/calculator-receipt';

// One chart per worker. Only the calculation inputs cross this on-device
// boundary. No name, profile, DOM, storage or remote service is needed.
self.onmessage = ({ data }: MessageEvent<Parameters<typeof computeCalculatorReceipt>>) => {
  try {
    self.postMessage({ ok: true, result: computeCalculatorReceipt(...data) });
  } catch {
    self.postMessage({ ok: false });
  }
};
self.postMessage('ready');
