/**
 * A card's one-tap next step (0.7.4): the question is sent to the conversation as the person's own message, through
 * ChatGPT's sendFollowUpMessage first, then MCP Apps' ui/message. A refusal, a timeout or a host with neither leaves
 * the card to offer the words to copy. The panels share it, so every card sends a question the same way.
 */
import { createContext } from 'preact';

export type FollowUpResult = 'sent' | 'unavailable';
/** What a card calls to send a question; null where the panel has no host to send to. */
export type FollowUp = (text: string) => Promise<FollowUpResult>;
export const FollowUpContext = createContext<FollowUp | null>(null);

/** How long a host has to take the message before the card offers the words instead. */
export const FOLLOW_UP_TIMEOUT_MS = 10_000;

export interface FollowUpHost {
  sendFollowUpMessage?: (message: { prompt: string }) => Promise<void> | void;
}

/**
 * Sends `text` as the person's own message. `host` is ChatGPT's window.openai, when there is one; `request` sends an
 * MCP Apps request once the panel's ui/initialize has been answered (`ready`).
 */
export async function sendFollowUp(
  host: FollowUpHost | undefined,
  request: (method: string, params: unknown) => Promise<any>,
  ready: boolean,
  text: string,
): Promise<FollowUpResult> {
  if (typeof host?.sendFollowUpMessage === 'function') {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        host.sendFollowUpMessage({ prompt: text }),
        new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('The assistant did not respond.')), FOLLOW_UP_TIMEOUT_MS); }),
      ]);
      return 'sent';
    } finally { clearTimeout(timer); }
  }
  if (!ready) return 'unavailable';
  const result = await request('ui/message', { role: 'user', content: [{ type: 'text', text }] });
  return result && !result.isError ? 'sent' : 'unavailable';
}
