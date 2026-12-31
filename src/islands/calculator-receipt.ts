// Load the export helper with the result so a download can run in the original tap.
import { computeCalculatorReceipt } from '../lib/engine/calculator-receipt';
import { PortableChartError } from '../lib/engine/portable';
import { serveReceipt } from './calculator-receipt.worker';
export { computeCalculatorReceipt };
export { downloadCalculationReceipt } from '../lib/receipt-download';

type Receipt = ReturnType<typeof computeCalculatorReceipt>;
let spare: { worker: Worker; ready: boolean; take: () => void } | undefined;

// Use this same lazy ES module as the worker entry, so Vite emits a single
// calculation shared by both contexts. Only a dedicated worker accepts input.
if (typeof DedicatedWorkerGlobalScope !== 'undefined' && self instanceof DedicatedWorkerGlobalScope) {
  serveReceipt(self);
}

/** Warm code only on form intent. An unused worker holds no user data. */
export function warmPhoneCalculator() {
  if (spare || typeof Worker === 'undefined') return;
  let worker: Worker;
  try {
    worker = new Worker(import.meta.url, { type: 'module' });
  } catch { return; }
  const take = () => {
    clearTimeout(timer);
    window.removeEventListener('pagehide', discard);
    if (spare?.worker === worker) spare = undefined;
  };
  const discard = () => { take(); worker.terminate(); };
  const timer = setTimeout(discard, 90_000);
  spare = { worker, ready: false, take };
  window.addEventListener('pagehide', discard, { once: true });
  worker.onmessage = ({ data }) => {
    if (spare?.worker === worker && data === 'ready') spare.ready = true;
    else discard();
  };
  worker.onerror = (event) => { event.preventDefault(); discard(); };
  worker.onmessageerror = discard;
}

/** Never wait for a code download or retry a failed calculation. A prepared
 * worker runs the same SDK as the main thread and is disposed after one use. */
export async function computePhoneReceipt(...args: Parameters<typeof computeCalculatorReceipt>): Promise<Receipt> {
  if (!spare?.ready) return computeCalculatorReceipt(...args);
  const { worker, take } = spare;
  take();
  try {
    return await new Promise<Receipt>((resolve, reject) => {
      const fail = () => { clearTimeout(timer); reject(new PortableChartError()); };
      const timer = setTimeout(fail, 8_000);
      worker.onmessage = ({ data }: MessageEvent<{ ok: true; result: Receipt } | { ok: false }>) => {
        clearTimeout(timer);
        if (data?.ok) resolve(data.result);
        else fail();
      };
      worker.onerror = (event) => { event.preventDefault(); fail(); };
      worker.onmessageerror = fail;
      try { worker.postMessage(args); }
      catch { fail(); }
    });
  } finally {
    worker.terminate();
  }
}
