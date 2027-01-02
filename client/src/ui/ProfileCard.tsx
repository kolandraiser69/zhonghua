import { useState, type ReactNode } from 'react';
import type { Frame, ProfileCard as Card, Title, TrophyId } from 'shared';
import { datesOf, useI18n } from '../i18n/index.ts';
import { Avatar } from './Avatar.tsx';
import { Press } from './Press.tsx';
import { TrophyTile } from './TrophyTile.tsx';
import './profile.css';

/** So viele Trophäen passen neben den Avatar. */
const SHOWN = 6;

interface Props {
  name: ReactNode;
  avatar: string;
  frame: Frame | null;
  title: Title | null;
  /** `null`: Gast, `undefined`: noch nicht da. */
  card: Card | null | undefined;
}

/** Die Profilkarte: Banner, Avatar, Name und was die Person über sich erzählt. */
export function ProfileCard({ name, avatar, frame, title, card }: Props) {
  const { t, number, language } = useI18n();
  const dates = datesOf(language);
  const [named, setNamed] = useState<TrophyId | null>(null);
  const [all, setAll] = useState(false);
  const trophies = card?.trophies ?? [];
  const shown = all ? trophies : trophies.slice(0, SHOWN);
  const facts = card
    ? [
        [t('pfSince'), new Intl.DateTimeFormat(dates, { month: 'short', year: 'numeric' }).format(card.since)],
        ...(card.played === null ? [] : [[t('accPlayed'), number(card.played)]]),
        ...(card.won === null ? [] : [[t('accWon'), number(card.won)]]),
      ]
    : [];
  return (
    <article className="proCard" data-banner={card?.banner ?? 'none'}>
      <div className="proBanner" aria-hidden />
      <div className="proTop">
        <span className="proFace">
          <Avatar seed={avatar} frame={frame} size={88} />
        </span>
        {shown.length > 0 && (
          <ul className="proBadges">
            {shown.map((id) => (
              <li key={id}>
                <Press kind="icon" aria-label={t(`trophy.${id}`)} aria-pressed={named === id} onClick={() => setNamed(named === id ? null : id)}>
                  <TrophyTile id={id} won />
                </Press>
              </li>
            ))}
            {trophies.length > shown.length && (
              <li>
                <Press kind="icon" className="proMore tabular" aria-label={t('trTitle')} onClick={() => setAll(true)}>
                  +{number(trophies.length - shown.length)}
                </Press>
              </li>
            )}
          </ul>
        )}
      </div>
      <div className="proText">
        {named && (
          <p className="small proNamed" role="status">
            {t(`trophy.${named}`)}
          </p>
        )}
        <h3 className="proName">{name}</h3>
        {(title || card?.pronouns) && (
          <p className="small muted">
            {title && t(`trophy.${title}`)}
            {title && card?.pronouns && ' · '}
            {card?.pronouns}
          </p>
        )}
        {card === null && <p className="small muted">{t('pfGuest')}</p>}
        {card?.bio && (
          <section>
            <h4>{t('pfBio')}</h4>
            <p className="proBio">{card.bio}</p>
          </section>
        )}
        {facts.length > 0 && (
          <dl className="proFacts">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd className="tabular">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {card && card.games.length > 0 && (
          <section>
            <h4>{t('pfGames')}</h4>
            <p>{card.games.map((game) => t(`game.${game}`)).join(', ')}</p>
          </section>
        )}
      </div>
    </article>
  );
}
