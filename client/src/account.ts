import type { About, AccountError, AccountState, Look, ProfileCard, TrophyState } from 'shared';
import { lobby } from './lobby.ts';
import { adoptProfile, onProfile } from './profile.ts';
import { saveAccount, savedAccount } from './storage.ts';

type Answer = { ok?: true };

async function post<T = Answer>(action: string, body: object = {}): Promise<{ data: T } | { error: AccountError }> {
  try {
    const response = await fetch(`/api/account/${action}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = (await response.json()) as T & { error?: AccountError };
    if (response.ok) return { data };
    return { error: response.status >= 500 ? 'offline' : (data.error ?? 'invalid') };
  } catch {
    return { error: 'offline' };
  }
}
const errorOf = async (answer: ReturnType<typeof post>): Promise<AccountError | null> => {
  const result = await answer;
  return 'error' in result ? result.error : null;
};

/** Nach An- oder Abmeldung: neu verbinden, damit der Server am Tisch das Konto kennt. */
async function changed(answer: ReturnType<typeof post>, signedIn: boolean): Promise<AccountError | null> {
  const error = await errorOf(answer);
  if (error) return error;
  saveAccount(signedIn);
  lobby.reconnect();
  return null;
}

export const account = {
  /** `null`: keine Antwort. Ein Konto bringt Name und Avatar auf dieses Gerät mit. */
  load: async (): Promise<AccountState | null> => {
    try {
      const response = await fetch('/api/account');
      if (!response.ok) return null;
      const state = (await response.json()) as AccountState;
      if (state.enabled && !state.offline) saveAccount(state.account !== null);
      if (state.account) adoptProfile(state.account);
      return state;
    } catch {
      return null;
    }
  },
  signUp: (username: string, password: string, profile: { name: string; avatar: string }) =>
    changed(post('signup', { ...profile, username, password }), true),
  signIn: (username: string, password: string) => changed(post('signin', { username, password }), true),
  signOut: () => changed(post('signout'), false),
  remove: (password: string) => changed(post('delete', { password }), false),
  trophies: async (): Promise<TrophyState | null> => {
    const answer = await post<TrophyState>('trophies');
    return 'data' in answer ? answer.data : null;
  },
  card: async (): Promise<ProfileCard | null> => {
    const answer = await post<ProfileCard | null>('card');
    return 'data' in answer ? answer.data : null;
  },
  setAbout: ({ banner, pronouns, bio, numbers }: About) => errorOf(post('about', { banner, pronouns, bio, numbers })),
  wear: (look: Look) => errorOf(post('look', { ...look })),
  setPassword: (password: string, next: string) => errorOf(post('password', { password, next })),
  reset: (token: string, next: string) => errorOf(post('reset', { token, next })),
};

/** Wer angemeldet ist, nimmt Name und Avatar mit auf andere Geräte. */
onProfile((profile) => {
  if (!savedAccount() || !profile.name) return;
  void errorOf(post('profile', profile)).then((error) => {
    if (error === 'signedOut') saveAccount(false);
  });
});

/** Schlüssel aus einem Link zum Zurücksetzen. */
export const resetToken = (): string | null => /^#reset=([\w-]{8,100})$/.exec(location.hash)?.[1] ?? null;
