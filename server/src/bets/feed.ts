import { hasDraw, type Fixture, type League, type Odds } from 'shared';

const SPORTS: Record<League, string> = {
  bundesliga: 'soccer_germany_bundesliga',
  bundesliga2: 'soccer_germany_bundesliga2',
  champions: 'soccer_uefa_champs_league',
  premier: 'soccer_epl',
  nfl: 'americanfootball_nfl',
};
const BASE = 'https://api.the-odds-api.com';
/** Die freie Stufe hat 500 Abfragen im Monat. Der Rest bleibt für Ergebnisse, sonst hingen offene Wetten fest. */
const RESERVE = 120;
/** Eine Abfrage der Ergebnisse kostet zwei. */
const SCORES_COST = 2;

export interface Score {
  id: string;
  home: number;
  away: number;
}
type Load = (url: string) => Promise<Response>;

/** Quoten und Ergebnisse von The Odds API. Der Schlüssel steckt in der Adresse, darum steht sie nie in einer Meldung. */
export class Feed {
  private left: number | null = null;

  constructor(
    private readonly key: string | undefined,
    private readonly base = BASE,
    private readonly load: Load = (url) => fetch(url, { signal: AbortSignal.timeout(8_000) }),
  ) {}

  get enabled(): boolean {
    return !!this.key;
  }

  /** `null`: gerade nicht zu haben. */
  async odds(league: League): Promise<Fixture[] | null> {
    if (this.left !== null && this.left <= RESERVE) return null;
    const data = await this.ask(league, 'odds', { regions: 'eu', markets: 'h2h', oddsFormat: 'decimal', dateFormat: 'iso' });
    return data && data.flatMap((entry) => readFixture(entry, league) ?? []);
  }

  async scores(league: League): Promise<Score[] | null> {
    if (this.left !== null && this.left < SCORES_COST) return null;
    const data = await this.ask(league, 'scores', { daysFrom: '3', dateFormat: 'iso' });
    return data && data.flatMap((entry) => readScore(entry) ?? []);
  }

  private async ask(league: League, what: 'odds' | 'scores', query: Record<string, string>): Promise<unknown[] | null> {
    if (!this.key) return null;
    try {
      const response = await this.load(`${this.base}/v4/sports/${SPORTS[league]}/${what}/?${new URLSearchParams({ ...query, apiKey: this.key })}`);
      const left = Number(response.headers.get('x-requests-remaining') ?? NaN);
      if (Number.isFinite(left)) this.left = left;
      if (!response.ok) throw new Error(`Status ${response.status}`);
      const data: unknown = await response.json();
      if (!Array.isArray(data)) throw new Error('unlesbar');
      return data;
    } catch (error) {
      const why = error instanceof Error && /^(Status \d+|unlesbar)$/.test(error.message) ? error.message : 'keine Antwort';
      console.error(`Wetten: ${what} für ${league} nicht geladen, ${why}`);
      return null;
    }
  }

  /** Am Monatsanfang gibt es neue Abfragen. Einmal am Tag darf darum eine den Rest neu erfahren. */
  forget(): void {
    this.left = null;
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter(isRecord) : []);
const text = (v: unknown, max = 80): string | null => (typeof v === 'string' && v.length > 0 && v.length <= max ? v : null);

/** Die mittlere Quote aller Buchmacher, in Hundertsteln. */
function median(prices: number[]): number | null {
  const good = prices.filter((p) => p > 1 && p < 1_000).sort((a, b) => a - b);
  if (!good.length) return null;
  const at = good.length >> 1;
  const middle = good.length % 2 ? good[at]! : (good[at - 1]! + good[at]!) / 2;
  return Math.max(101, Math.round(middle * 100));
}

export function readFixture(entry: unknown, league: League): Fixture | null {
  if (!isRecord(entry)) return null;
  const [id, home, away] = [text(entry.id, 64), text(entry.home_team), text(entry.away_team)];
  const startsAt = Date.parse(String(entry.commence_time));
  if (!id || !home || !away || !Number.isFinite(startsAt)) return null;
  const outcomes = list(entry.bookmakers).flatMap((b) => list(b.markets).filter((m) => m.key === 'h2h').flatMap((m) => list(m.outcomes)));
  const price = (name: string) => median(outcomes.flatMap((o) => (o.name === name && typeof o.price === 'number' ? o.price : [])));
  const odds: { [K in keyof Odds]: number | null } = { home: price(home), draw: hasDraw(league) ? price('Draw') : null, away: price(away) };
  if (!odds.home || !odds.away || (hasDraw(league) && !odds.draw)) return null;
  return { id, league, home, away, startsAt, odds: odds as Odds };
}

export function readScore(entry: unknown): Score | null {
  if (!isRecord(entry) || entry.completed !== true) return null;
  const id = text(entry.id, 64);
  const points = (name: unknown) => {
    const found = list(entry.scores).find((s) => s.name === name)?.score;
    const n = typeof found === 'string' && /^\d{1,3}$/.test(found) ? Number(found) : typeof found === 'number' ? found : NaN;
    return Number.isSafeInteger(n) && n >= 0 ? n : null;
  };
  const [home, away] = [points(entry.home_team), points(entry.away_team)];
  return id && home !== null && away !== null ? { id, home, away } : null;
}
