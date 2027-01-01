import { afterEach, expect, it, vi } from 'vitest';
import { combined, MAX_PAYOUT, payoutOf } from 'shared';
import { migrate, open, type Database } from '../account/database.ts';
import { Bets, parseBet, rate, settle, weekOf } from './bets.ts';
import { Feed, readFixture, readScore } from './feed.ts';

const HOUR = 3_600_000;
const START = Date.parse('2027-01-08T19:30:00Z');
const game = (id: string, home: string, away: string, prices: [number, number, number], at = START) => ({
  id, home_team: home, away_team: away, commence_time: new Date(at).toISOString(),
  bookmakers: [0.9, 1, 1.1].map((f) => ({ markets: [{ key: 'h2h', outcomes: [{ name: home, price: prices[0] * f }, { name: 'Draw', price: prices[1] * f }, { name: away, price: prices[2] * f }] }] })),
});
const done = (id: string, home: string, away: string, h: string, a: string) => ({ id, completed: true, home_team: home, away_team: away, scores: [{ name: away, score: a }, { name: home, score: h }] });
const answer = (data: unknown, left = '400') => new Response(JSON.stringify(data), { headers: { 'x-requests-remaining': left } });
afterEach(() => vi.restoreAllMocks());

it('rechnet Quoten, Kombis und Ergebnisse richtig', () => {
  expect(combined([200, 185])).toBe(370);
  expect(combined([110, 110])).toBe(121);
  expect(payoutOf(1_000, 999_999)).toBe(MAX_PAYOUT);
  const f = (homeScore: number | null, awayScore: number | null, status = 'done') => ({ status, homeScore, awayScore });
  const soccer = (side: string, r: ReturnType<typeof f>) => rate({ side, league: 'premier' }, r);
  expect([soccer('home', f(2, 1)), soccer('draw', f(1, 1)), soccer('away', f(2, 1)), soccer('home', f(null, null, 'void')), soccer('home', f(null, null, 'open'))]).toEqual(['won', 'won', 'lost', 'void', 'open']);
  expect(rate({ side: 'home', league: 'nfl' }, f(20, 20))).toBe('void');
  const leg = (odds: number, result: 'won' | 'lost' | 'void' | 'open') => ({ odds, result });
  expect(settle(100, [leg(200, 'won'), leg(150, 'void')])).toEqual({ status: 'won', paid: 200 });
  expect(settle(100, [leg(200, 'open'), leg(150, 'lost')])).toEqual({ status: 'lost', paid: 0 });
  expect(settle(100, [leg(200, 'void')])).toEqual({ status: 'void', paid: 100 });
  expect(settle(100, [leg(200, 'open'), leg(150, 'won')]).status).toBe('open');
});

it('liest die Antworten der Quelle vorsichtig', () => {
  expect(readFixture(game('x', 'A', 'B', [2, 3, 4]), 'premier')).toEqual({ id: 'x', league: 'premier', home: 'A', away: 'B', startsAt: START, odds: { home: 200, draw: 300, away: 400 } });
  for (const bad of [null, {}, { ...game('x', 'A', 'B', [2, 3, 4]), bookmakers: [] }, { ...game('x', 'A', 'B', [2, 3, 4]), commence_time: 'bald' }]) expect(readFixture(bad, 'premier')).toBeNull();
  expect(readScore(done('x', 'A', 'B', '2', '1'))).toEqual({ id: 'x', home: 2, away: 1 });
  for (const bad of [{ ...done('x', 'A', 'B', '2', '1'), completed: false }, done('x', 'A', 'B', 'zwei', '1'), { id: 'x', completed: true, home_team: 'A', away_team: 'B', scores: null }]) expect(readScore(bad)).toBeNull();
});

it('wechselt die Woche am Montag in Zürich', () => {
  const week = (iso: string) => weekOf(Date.parse(iso));
  expect(week('2027-01-04T00:30:00+01:00') - week('2027-01-03T23:30:00+01:00')).toBe(1);
  expect(week('2027-01-10T23:00:00+01:00')).toBe(week('2027-01-04T01:00:00+01:00'));
});

it('weist krumme Wetten ab', () => {
  const pick = { fixture: 'a', side: 'home', odds: 200 };
  expect(parseBet({ stake: 50, picks: [pick] })).not.toBeNull();
  for (const bad of [{ stake: 5, picks: [pick] }, { stake: 10.5, picks: [pick] }, { stake: 5_000, picks: [pick] }, { stake: -50, picks: [pick] }, { stake: 50, picks: [] }, { stake: 50, picks: [pick, pick] }, { stake: 50, picks: [{ ...pick, side: 'toString' }] }, { stake: 50 }, { stake: 50, picks: [null] }]) expect(parseBet(bad)).toBeNull();
});

it('verrät den Schlüssel nie und spart Abfragen', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const load = vi.fn((url: string) => Promise.reject<Response>(new Error(`kaputt ${url}`)));
  const feed = new Feed('geheim', undefined, load);
  expect(await feed.odds('nfl')).toBeNull();
  expect(load.mock.calls[0]![0]).toContain('apiKey=geheim');
  expect(JSON.stringify(log.mock.calls)).not.toContain('geheim');
  load.mockImplementation(() => Promise.resolve(answer([], '100')));
  expect(await feed.odds('nfl')).toEqual([]);
  expect(await feed.odds('nfl')).toBeNull();
  expect(await feed.scores('nfl')).toEqual([]);
  expect(load).toHaveBeenCalledTimes(3);
  expect(new Feed(undefined).enabled).toBe(false);
});

it('führt Konto und Scheine von der Quote bis zur Auszahlung', async () => {
  const db = await open('pglite:');
  await migrate(db);
  for (const id of ['a', 'b']) await person(db, id);
  let now = START - 24 * HOUR;
  let scores: unknown[] = [];
  const load = vi.fn((url: string) => Promise.resolve(answer(url.includes('/odds/') ? [game('m1', 'Ost', 'West', [2, 3, 4]), game('m2', 'Nord', 'Süd', [1.5, 4, 6]), game('alt', 'Alt', 'Neu', [2, 3, 4], now - HOUR)] : scores)));
  const bets = new Bets(async () => db, new Feed('k', undefined, load), () => now);
  const won = vi.fn();
  bets.onWon = won;
  const data = async <T>(work: Promise<{ data: T } | { error: string }>) => { const r = await work; if ('error' in r) throw new Error(r.error); return r.data; };

  expect(await data(bets.mine('a'))).toEqual({ coins: 1_000, topUp: 0, slips: [] });
  const [one, two] = await Promise.all([data(bets.board('premier')), data(bets.board('premier'))]);
  expect(one.fixtures.map((f) => f.id)).toEqual(['m2', 'm1']);
  expect(two).toEqual(one);
  expect(load).toHaveBeenCalledTimes(1);

  const pick = (fixture: string, side: string, odds: number) => ({ fixture, side, odds });
  expect(await bets.place('a', { stake: 100, picks: [pick('m1', 'home', 999)] })).toEqual({ error: 'oddsChanged' });
  expect(await bets.place('a', { stake: 100, picks: [pick('weg', 'home', 200)] })).toEqual({ error: 'invalid' });
  expect((await data(bets.mine('a'))).coins).toBe(1_000);
  await data(bets.place('a', { stake: 100, picks: [pick('m1', 'home', 200), pick('m2', 'draw', 400)] }));
  await data(bets.place('a', { stake: 200, picks: [pick('m1', 'away', 400)] }));
  // Zwei gleichzeitige Wetten über das ganze Guthaben: nur eine geht durch.
  const both = await Promise.all([1, 2].map(() => bets.place('b', { stake: 1_000, picks: [pick('m2', 'home', 150)] })));
  expect(both.map((r) => ('error' in r ? r.error : 'ok')).sort()).toEqual(['ok', 'poor']);
  expect((await data(bets.ranks('a'))).ranks.map((r) => [r.id, r.coins, r.you])).toEqual([['a', 1_000, true], ['b', 1_000, false]]);

  now = START + 1;
  expect(await bets.place('a', { stake: 10, picks: [pick('m1', 'home', 200)] })).toEqual({ error: 'started' });
  now = START + 3 * HOUR;
  scores = [done('m1', 'Ost', 'West', '2', '0')];
  const half = await data(bets.mine('a'));
  expect(half.coins).toBe(700);
  expect(half.slips.map((s) => s.status).sort()).toEqual(['lost', 'open']);
  expect(half.slips.find((s) => s.status === 'open')!.legs.map((l) => l.result)).toEqual(['won', 'open']);
  now += 3 * HOUR;
  scores = [done('m1', 'Ost', 'West', '2', '0'), done('m2', 'Nord', 'Süd', '1', '1')];
  await Promise.all([bets.mine('a'), bets.mine('b'), bets.mine('a')]);
  const end = await data(bets.mine('a'));
  expect(end.coins).toBe(1_500);
  expect(end.slips.find((s) => s.status === 'won')).toMatchObject({ paid: 800, odds: 800 });
  expect(won).toHaveBeenCalledTimes(1);
  expect((await data(bets.mine('b'))).coins).toBe(0);

  // Neue Woche: einmal Nachschub, nicht öfter.
  now += 4 * 24 * HOUR;
  expect(await data(bets.mine('b'))).toMatchObject({ coins: 200, topUp: 200 });
  expect(await data(bets.mine('b'))).toMatchObject({ coins: 200, topUp: 0 });
  await db.destroy();
}, 60_000);

it('gibt den Einsatz zurück, wenn nie ein Ergebnis kommt', async () => {
  const db = await open('pglite:');
  await migrate(db);
  await person(db, 'a');
  let now = START - HOUR;
  const bets = new Bets(async () => db, new Feed('k', undefined, (url) => Promise.resolve(answer(url.includes('/odds/') ? [game('m1', 'Ost', 'West', [2, 3, 4])] : []))), () => now);
  await bets.board('premier');
  expect(await bets.place('a', { stake: 100, picks: [{ fixture: 'm1', side: 'home', odds: 200 }] })).toEqual({ data: { coins: 900 } });
  now = START + 97 * HOUR;
  const mine = await bets.mine('a');
  expect(mine).toMatchObject({ data: { slips: [{ status: 'void', paid: 100 }] } });
  if ('data' in mine) expect(mine.data.coins - mine.data.topUp).toBe(1_000);
  await db.deleteFrom('user').where('id', '=', 'a').execute();
  expect(await db.selectFrom('slip').selectAll().execute()).toEqual([]);
  await db.destroy();
}, 60_000);

const person = (db: Database, id: string) =>
  db.insertInto('user').values({ id, email: `${id}@konto.invalid`, emailVerified: false, name: id, username: `${id}aa`, avatar: 'a' } as never).execute();
