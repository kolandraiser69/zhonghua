import { CHIP_COLORS, chipsFor } from './chipValues.ts';

const fill = (value: number) => `var(${CHIP_COLORS[value] ?? '--ink'})`;

/** Casinochip von oben: farbiger Rand mit sechs hellen Kerben, in der Mitte der Wert. */
export function ChipFace({ value, text = value }: { value: number; text?: number | string }) {
  return (
    <svg className="chipFace" viewBox="0 0 48 48" aria-hidden>
      <circle cx="24" cy="24" r="23.5" fill={fill(value)} />
      <circle cx="24" cy="24" r="20" fill="none" stroke="var(--piece)" strokeWidth="7" strokeDasharray="9 11.944" strokeDashoffset="4.5" />
      <circle cx="24" cy="24" r="23.5" fill="none" stroke="var(--ink)" strokeOpacity="0.35" />
      <circle cx="24" cy="24" r="15.5" fill="var(--piece)" />
      <circle cx="24" cy="24" r="13.8" fill="none" stroke={fill(value)} strokeWidth="1" strokeDasharray="2 1.6" />
      <text x="24" y="28.4" textAnchor="middle" fontSize={String(text).length > 3 ? 10 : 12.5}>
        {text}
      </text>
    </svg>
  );
}

/** Der größte Chip, den ein Betrag hergibt, für die Farbe eines einzelnen Chips. */
export const chipOf = (amount: number): number => [500, 200, 100, 50, 20].find((value) => amount >= value) ?? 10;

const TOWER = 5;

/** Kleiner Stapel von der Seite. Die genaue Zahl steht immer daneben. */
export function ChipStack({ amount }: { amount: number }) {
  const chips = chipsFor(amount, TOWER * 3, false);
  if (chips.length === 0) return null;
  const towers = Math.ceil(chips.length / TOWER);
  const height = Math.min(chips.length, TOWER) * 4 + 1;
  return (
    <svg className="chipStack" viewBox={`0 0 ${towers * 19 - 1} ${height}`} style={{ width: `${(towers * 19 - 1) / 14}em` }} aria-hidden>
      {chips.map((value, i) => {
        const x = Math.floor(i / TOWER) * 19;
        const y = height - 4.5 - (i % TOWER) * 4;
        return (
          <g key={i}>
            <rect x={x + 0.5} y={y} width="17" height="4" rx="1.4" fill={fill(value)} stroke="var(--piece)" strokeOpacity="0.55" strokeWidth="0.5" />
            <path d={`M${x + 4} ${y + 2}h2.6M${x + 11.4} ${y + 2}h2.6`} stroke="var(--piece)" strokeWidth="2.4" />
          </g>
        );
      })}
    </svg>
  );
}
