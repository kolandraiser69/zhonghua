/** Ein Eimer pro Schlüssel, der sich gleichmäßig wieder füllt. */
export class Limiter {
  private readonly buckets = new Map<string, { left: number; at: number }>();

  constructor(
    private readonly burst: number,
    private readonly perSecond: number,
    private readonly now: () => number = Date.now,
  ) {}

  private bucket(key: string): { left: number; at: number } {
    const now = this.now();
    const old = this.buckets.get(key);
    const left = old ? Math.min(this.burst, old.left + ((now - old.at) / 1000) * this.perSecond) : this.burst;
    const bucket = { left, at: now };
    this.buckets.set(key, bucket);
    if (this.buckets.size > 5_000) this.prune();
    return bucket;
  }

  /** Nimmt einen Versuch. `false` heißt: zu viele. */
  take(key: string): boolean {
    const bucket = this.bucket(key);
    if (bucket.left < 1) return false;
    bucket.left--;
    return true;
  }

  /** Schaut nur nach. Für Versuche, die erst zählen, wenn sie scheitern. */
  has(key: string): boolean {
    return this.bucket(key).left >= 1;
  }

  /** Volle Eimer verraten nichts mehr, also weg damit. */
  private prune(): void {
    const now = this.now();
    for (const [key, { left, at }] of this.buckets) if (left + ((now - at) / 1000) * this.perSecond >= this.burst) this.buckets.delete(key);
  }
}
