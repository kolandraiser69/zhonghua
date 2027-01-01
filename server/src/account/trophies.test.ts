import { expect, it } from 'vitest';
import { mayWear, PLAIN, TROPHIES, TROPHY_DAILY, TROPHY_IDS, type GameId } from 'shared';
import { migrate, open, type Database } from './database.ts';
import { parseLook, progress, Trophies, worn, type Played } from './trophies.ts';

const DAY = 86_400_000;
let clock = 0;
const match = (more: Partial<Played> & { vs?: string[] } = {}): Played => {
  const { vs = ['b'], ...rest } = more;
  return { game: 'chess', players: vs.length + 1, endedAt: (clock += DAY), event: null, won: true, draw: false, change: null, others: vs.map((id) => ({ id, lost: true })), ...rest };
};
const many = (n: number, make: (i: number) => Played) => Array.from({ length: n }, (_, i) => make(i));

it('lässt sich mit einem Zweitkonto nicht farmen', () => {
  const { have } = progress(many(500, () => match()));
  expect(have.ten).toBe(4);
  expect(have.fifty).toBe(17);
  expect(have.thinker).toBe(4);
  // Auch am selben Tag ist irgendwann Schluss.
  expect(progress(many(50, () => match({ endedAt: DAY * 9.5 }))).have.regular).toBe(TROPHY_DAILY);
});

it('verteilt Siege auf die Besiegten', () => {
  const { have, people } = progress(many(12, (i) => match({ vs: [['b', 'c'], ['b'], ['d']][i % 3]! })));
  expect(people).toBe(3);
  expect(have.ten).toBeGreaterThanOrEqual(10);
});

it('zählt Spiele gegen das Haus nur als gespielt', () => {
  const { have } = progress([match({ game: 'roulette' }), match({ game: 'poker' }), match({ game: 'lock', won: false })]);
  expect(have).toMatchObject({ first: 3, winner: 1, shark: 1, detective: 0, curious: 3, allround: 1, nights: 3 });
});

it('kennt Serien, Comebacks, Remis und Erzrivalen', () => {
  const lost = { won: false, others: [{ id: 'b', lost: false }] };
  const three = (n: number) => many(n, (i) => match({ vs: [['b'], ['c'], ['d']][i % 3]! }));
  expect(progress(many(9, () => match())).have).toMatchObject({ streak: 2, duel: 7, rival: 9 });
  expect(progress([...three(6), match(lost), ...three(3)]).have).toMatchObject({ streak: 6, comeback: 0, brave: 1 });
  expect(progress([match(lost), match(lost), match(lost), match()]).have).toMatchObject({ comeback: 1, brave: 3, streak: 1 });
  expect(progress(['b', 'b', 'c'].map((id) => match({ won: false, draw: true, others: [{ id, lost: false }] }))).have).toMatchObject({ peace: 2, brave: 0 });
  expect(progress([match({ game: 'watten' }), match({ game: 'mahjong', change: 1200 }), match({ game: 'pegs', change: 50 })]).have).toMatchObject({ stammtisch: 1, dragon: 1, jackpot: 1, gambler: 1 });
});

it('kennt Uhrzeit, Wochenende und Tage am Stück', () => {
  // Samstag, 2. Januar 2027, in Zürich.
  const at = (iso: string) => match({ endedAt: Date.parse(iso) });
  const { have } = progress([at('2027-01-02T07:30:00+01:00'), at('2027-01-03T20:00:00+01:00'), at('2027-01-05T01:00:00+01:00'), at('2027-01-09T12:00:00+01:00')]);
  expect(have).toMatchObject({ early: 1, weekend: 3, midnight: 1, faithful: 3, nights: 4 });
});

it('lässt den Titel der Verwaltung nur Admins', async () => {
  const look = { ...PLAIN, title: 'developer' as const };
  expect(parseLook(look)).toEqual(look);
  expect(mayWear(look, [...TROPHY_IDS])).toBe(false);
  expect([worn(look, true, false).title, worn(look, false, true).title]).toEqual(['developer', null]);
  const friend = { ...PLAIN, title: 'friend' as const };
  expect([worn(friend, false, true).title, worn(friend, false, false).title]).toEqual(['friend', null]);
});

it('kennt volle Tische und eine lange Nacht', () => {
  const night = [match({ endedAt: DAY + DAY / 24 * 23 }), match({ endedAt: 2 * DAY + DAY / 24 * 2 })];
  expect(progress(night).have.nights).toBe(1);
  expect(progress([match({ vs: ['b', 'c'], players: 6 })]).have.party).toBe(0);
  expect(progress([match({ vs: ['b', 'c', 'd'], players: 6 })]).have.party).toBe(1);
});

it('vergibt genau einmal, nur mit genug Leuten, und lässt nur Verdientes tragen', async () => {
  const db = await open('pglite:');
  await migrate(db);
  for (const id of ['a', 'b', 'c', 'd']) await person(db, id);
  const trophies = new Trophies(async () => db);
  let n = 0;
  const play = async (ids: string[], more: { game?: GameId; fair?: boolean; event?: string } = {}) => {
    const id = `m${++n}`;
    const at = new Date(DAY * 30 + n * 60_000);
    await db.insertInto('match').values({ id, game: more.game ?? 'ludo', players: ids.length, startedAt: at, endedAt: at, event: more.event ?? null }).execute();
    await db.insertInto('matchPlayer').values(ids.map((userId, i) => ({ matchId: id, userId, result: i ? 'loss' as const : 'win' as const, change: null, fair: more.fair ?? true }))).execute();
  };
  await play(['a', 'b']);
  await play(['a', 'c'], { fair: false });
  expect((await trophies.check(['a', 'b'])).size).toBe(0);
  expect(await trophies.wear('a', { ...PLAIN, title: 'first' })).toBe(false);
  await play(['a', 'c']);
  expect([...(await trophies.check(['a', 'b', 'niemand']))]).toEqual([['a', ['first', 'winner']]]);
  expect((await trophies.check(['a'])).size).toBe(0);
  expect(await trophies.wear('a', { title: 'first', frame: null, felt: 'lattice' })).toBe(true);
  expect(await trophies.wear('a', { title: null, frame: 'laurel', felt: null })).toBe(false);
  expect(await trophies.state('a', PLAIN)).toMatchObject({ people: 2, have: { first: 2, champion: 0 } });

  // Ein Turnier zählt erst mit vier Konten und zwei gespielten Siegen.
  await db.insertInto('event').values({ code: 'ABCDEF', hostId: 'a', startsAt: new Date(), status: 'done', data: '{"mode":"knockout"}' }).execute();
  await db.insertInto('eventPlayer').values(['a', 'b', 'c', 'd'].map((userId, i) => ({ eventCode: 'ABCDEF', userId, place: i + 1 }))).execute();
  await play(['a', 'b'], { event: 'ABCDEF' });
  expect((await trophies.check(['a'])).size).toBe(0);
  await play(['a', 'd'], { event: 'ABCDEF' });
  expect((await trophies.check(['a'])).get('a')).toEqual(['champion']);

  // Mit dem Konto sind auch die Trophäen weg.
  await db.deleteFrom('user').where('id', '=', 'a').execute();
  expect(await db.selectFrom('trophy').selectAll().execute()).toEqual([]);
  await db.destroy();
}, 60_000);

it('nimmt nur bekannte Zier an und hat jede Belohnung genau einmal', () => {
  expect(parseLook({ title: 'first', frame: null, felt: null })).toEqual({ ...PLAIN, title: 'first' });
  for (const bad of [{}, { title: 'chef', frame: null, felt: null }, { title: 'toString', frame: null, felt: null }, { title: null, frame: 1, felt: null }]) expect(parseLook(bad)).toBeNull();
  const extras = TROPHY_IDS.flatMap((id) => { const t = TROPHIES[id]; return ['frame' in t ? t.frame : '', 'felt' in t ? t.felt : ''].filter(Boolean); });
  expect(new Set(extras).size).toBe(extras.length);
});

const person = (db: Database, id: string) =>
  db.insertInto('user').values({ id, email: `${id}@konto.invalid`, emailVerified: false, name: id, username: `${id}aa`, avatar: 'a' } as never).execute();
