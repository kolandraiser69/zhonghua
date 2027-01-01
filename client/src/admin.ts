import type { AdminAction, AdminAnswers, AdminError } from 'shared';

/** Fragt das Adminpanel des Servers. Der prüft die Rechte jedes Mal selbst. */
export async function ask<A extends AdminAction>(action: A, input: object = {}): Promise<AdminAnswers[A] | { error: AdminError }> {
  try {
    const response = await fetch(`/api/admin/${action}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    });
    return (await response.json()) as AdminAnswers[A] | { error: AdminError };
  } catch {
    return { error: 'offline' };
  }
}
