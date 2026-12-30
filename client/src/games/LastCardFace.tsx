import type { ReactElement } from 'react';
import type { LastCard, LastCardColor } from 'shared';
import { useI18n } from '../i18n/index.ts';

export const LAST_CARD_COLORS: LastCardColor[] = ['r', 'b', 'g', 'y'];
const FILL: Record<LastCardColor, string> = {
  r: 'var(--red)',
  b: 'var(--blue)',
  g: 'var(--green)',
  y: 'var(--yellow)',
};
/** Jede Farbe hat ein Zeichen, damit man sie auch ohne Farbsehen erkennt. */
const SIGN: Record<LastCardColor, string> = {
  r: 'M0-5a5 5 0 1 0 .01 0Z',
  b: 'M-4.5-4.5h9v9h-9Z',
  g: 'M0-5.5 5.5 4.5h-11Z',
  y: 'M0-6 6 0 0 6-6 0Z',
};
const textOn = (color: LastCardColor): string => (color === 'y' ? 'var(--ink)' : 'var(--piece)');

export function ColorSign({ color }: { color: LastCardColor }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden>
      <rect width="48" height="48" rx="12" fill={FILL[color]} stroke="var(--piece)" strokeWidth="2" />
      <path transform="translate(24 24) scale(2)" d={SIGN[color]} fill={textOn(color)} />
    </svg>
  );
}

function symbol(value: string, color: string): ReactElement {
  if (value === 'S') {
    return (
      <g fill="none" stroke={color} strokeWidth="5">
        <circle cx="30" cy="46" r="13" />
        <path d="m21 55 18-18" />
      </g>
    );
  }
  if (value === 'R') {
    return (
      <g fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M19 40h20l-6-7M41 53H21l6 7" />
      </g>
    );
  }
  return (
    <text x="30" y="58" textAnchor="middle" fontSize="36" fontWeight="600" fill={color}>
      {value === 'D' ? '+2' : value}
    </text>
  );
}

/** `chosen` färbt eine Farbwahl, sobald sie gespielt ist. */
export function LastCardFace({ card, chosen }: { card: LastCard; chosen?: LastCardColor }) {
  const name = useLastCardName();
  const wild = card === 'W' || card === 'F';
  const color = wild ? chosen : (card[0] as LastCardColor);
  return (
    <svg className="lastCard" viewBox="0 0 60 84" role="img" aria-label={name(card)}>
      <rect width="60" height="84" rx="10" fill="var(--piece)" />
      {color ? (
        <>
          <rect x="3" y="3" width="54" height="78" rx="8" fill={FILL[color]} />
          <path transform="translate(13 14)" d={SIGN[color]} fill={textOn(color)} />
          {wild ? card === 'F' && symbol('+4', textOn(color)) : symbol(card[1]!, textOn(color))}
        </>
      ) : (
        <>
          {LAST_CARD_COLORS.map((c, i) => (
            <g key={c} transform={`translate(${i % 2 ? 31 : 5} ${i > 1 ? 43 : 5})`}>
              <rect width="24" height="36" rx="5" fill={FILL[c]} />
              {card === 'W' && <path transform="translate(12 18)" d={SIGN[c]} fill={textOn(c)} />}
            </g>
          ))}
          {card === 'F' && (
            <>
              <rect x="9" y="27" width="42" height="30" rx="8" fill="var(--piece)" />
              <text x="30" y="51" textAnchor="middle" fontSize="25" fontWeight="600" fill="var(--ink)">
                +4
              </text>
            </>
          )}
        </>
      )}
    </svg>
  );
}

export function LastCardBack() {
  return (
    <svg className="lastCard" viewBox="0 0 60 84" aria-hidden>
      <rect width="60" height="84" rx="10" fill="var(--piece)" />
      <rect x="6" y="6" width="48" height="72" rx="6" fill="var(--muted)" />
      <rect x="21" y="33" width="18" height="18" rx="4" fill="var(--piece)" transform="rotate(45 30 42)" />
    </svg>
  );
}

export function useLastCardName() {
  const { t } = useI18n();
  return (card: LastCard): string => {
    if (card === 'W') return t('lcWild');
    if (card === 'F') return t('lcWild4');
    const color = t(`color.${card[0] as LastCardColor}`);
    const special = { S: 'lcSkip', R: 'lcReverse', D: 'lcDraw2' } as const;
    const key = special[card[1] as keyof typeof special];
    return key ? t(key, { color }) : `${color} ${card[1]}`;
  };
}
