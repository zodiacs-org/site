/// <reference lib="webworker" />
import { computeCalculatorReceipt } from '../lib/engine/calculator-receipt';

// One chart per worker. Only the calculation inputs cross this on-device
// boundary. No name, profile, DOM, storage or remote service is needed.
export function serveReceipt(scope: DedicatedWorkerGlobalScope) {
  scope.onmessage = ({ data }: MessageEvent<Parameters<typeof computeCalculatorReceipt>>) => {
    try {
      scope.postMessage({ ok: true, result: computeCalculatorReceipt(...data) });
    } catch {
      scope.postMessage({ ok: false });
    }
  };
  scope.postMessage('ready');
}
