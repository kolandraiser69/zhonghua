import type { IncomingMessage, ServerResponse } from 'node:http';
import { LEAGUES, type BetError } from 'shared';
import type { Accounts } from '../account/accounts.ts';
import { json, readJson } from '../http.ts';
import { sameOrigin } from '../net/origin.ts';
import type { Bets } from './bets.ts';

const STATUS: Record<BetError, number> = { invalid: 400, signedOut: 401, offline: 503, switchedOff: 403, tooFast: 429, noKey: 404, oddsChanged: 409, started: 409, poor: 409, tooMany: 409 };

/** Alles unter `/api/bets`, nur mit Konto. */
export async function betRoute(req: IncomingMessage, res: ServerResponse, action: string, { bets, accounts, closed }: { bets: Bets; accounts: Accounts; closed: () => boolean }): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  const fail = (error: BetError) => json(res, STATUS[error], { error });
  if (req.method !== 'POST' || !sameOrigin(req) || !req.headers['content-type']?.startsWith('application/json')) return fail('invalid');
  if (!bets.enabled || !accounts.enabled) return fail('noKey');
  if (closed()) return fail('switchedOff');
  if (!(await accounts.reachable())) return fail('offline');
  const me = await accounts.of(req.headers.cookie);
  if (!me || me.blocked) return fail('signedOut');
  const body = await readJson(req);
  if (!body) return fail('invalid');
  const league = LEAGUES.find((l) => l === body.league);
  const answer =
    action === 'mine' ? await bets.mine(me.id)
    : action === 'board' && league ? await bets.board(league)
    : action === 'ranks' ? await bets.ranks(me.id)
    : action === 'place' ? await bets.place(me.id, body)
    : { error: 'invalid' as const };
  if ('error' in answer) return fail(answer.error);
  json(res, 200, answer.data);
}
