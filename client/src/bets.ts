import type { BetAction, BetAnswers, BetError } from 'shared';

export async function askBets<K extends BetAction>(action: K, body: object = {}): Promise<{ data: BetAnswers[K] } | { error: BetError }> {
  try {
    const response = await fetch(`/api/bets/${action}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = (await response.json()) as BetAnswers[K] & { error?: BetError };
    if (response.ok) return { data };
    return { error: response.status >= 500 ? 'offline' : (data.error ?? 'invalid') };
  } catch {
    return { error: 'offline' };
  }
}
