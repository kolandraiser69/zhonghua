import { Confetti, HandsClapping, Lamp, type Icon } from '@phosphor-icons/react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { EFFECT_MS, REACTIONS, TINTS, TWIST_GAMES, type EffectShown, type EffectWish, type LobbyView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { lobby, onEffect, serverNow, type Problem } from '../lobby.ts';
import { play } from '../sound.ts';
import { calm, setTint } from '../theme.ts';
import { Button, Sheet, Toggle } from '../ui/controls.tsx';
import { pin } from '../ui/pin.ts';
import { Press } from '../ui/Press.tsx';
import { REACTION_ICONS } from '../ui/reactions.ts';
import './effects.css';

/** In Turnieren und wenn ein Admin sie abgeschaltet hat, gibt es keine Effekte. */
export const effectsPossible = (view: LobbyView): boolean => !view.event?.match && !view.off.includes('effects');

/** Steht im Spiel bei allen, sobald der Host etwas erlaubt. So weiß jede Person, dass Zuschauer mitmischen können. */
export function EffectsButton({ view }: { view: LobbyView }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const { calm: soft, twists, vote } = view.effects;
  if (!soft && !twists) return null;
  return (
    <>
      <Press kind="icon" className="quiet gear chatButton" aria-label={t('fxTitle')} onClick={() => setOpen(true)}>
        <Confetti size={22} aria-hidden />
        {!!vote?.yes && <span className="unread tabular">{vote.yes}</span>}
      </Press>
      {open && <EffectsSheet view={view} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Zeitpunkt des letzten eigenen Effekts, auch wenn das Blatt dazwischen zu war. */
let sentAt = -Infinity;

export function EffectsSheet({ view, onClose }: { view: LobbyView; onClose: () => void }) {
  const { t } = useI18n();
  const [problem, setProblem] = useState<Problem | null>(null);
  const rest = useRest();
  const { calm: soft, twists, unranked } = view.effects;
  const host = view.hostId === view.youId;
  const watching = view.members.find((m) => m.id === view.youId)?.role === 'spectator';
  const allow = (calmly: boolean) => (on: boolean) => void lobby.allowEffects(calmly, on).then(setProblem);
  const send = async (wish: EffectWish) => {
    const result = await lobby.sendEffect(wish);
    if (result) return setProblem(result);
    sentAt = Date.now();
    onClose();
  };
  const ready = watching && soft && !!view.table;
  return (
    <Sheet title={t('fxTitle')} onClose={onClose}>
      {host ? (
        <>
          <Toggle label={t('fxCalm')} text={t('fxCalmText')} on={soft} onChange={allow(true)} />
          {!view.event && <Toggle label={t('fxTwist')} text={t('fxTwistText')} on={twists} onChange={allow(false)} />}
        </>
      ) : (
        !ready && (
          <>
            {soft && <p>{t('fxCalmText')}</p>}
            {twists && <p>{t('fxTwistText')}</p>}
          </>
        )
      )}
      {!watching && !host && <p className="small muted">{t('fxPlayers')}</p>}
      {watching && !view.table && <p className="small muted">{t('fxStart')}</p>}
      {ready && (
        <>
          {rest > 0 && (
            <p className="small muted tabular" role="status">
              {t('fxWait', { n: Math.ceil(rest / 1000) })}
            </p>
          )}
          <fieldset className="fxGroup" disabled={rest > 0}>
            <legend>{t('fxRain')}</legend>
            <div className="reactions">
              {REACTIONS.map((reaction) => {
                const Sign = REACTION_ICONS[reaction];
                return (
                  <Press key={reaction} kind="side" onClick={() => void send({ type: 'rain', reaction })}>
                    <Sign size={22} aria-hidden />
                    <span>{t(`react.${reaction}`)}</span>
                  </Press>
                );
              })}
            </div>
          </fieldset>
          <fieldset className="fxGroup" disabled={rest > 0}>
            <legend>{t('fxTint')}</legend>
            <div className="fxTints">
              {TINTS.map((tint) => (
                <Press key={tint} kind="side" className={`fxTint ${tint}`} onClick={() => void send({ type: 'tint', tint })}>
                  {t(`tint.${tint}`)}
                </Press>
              ))}
            </div>
          </fieldset>
          <fieldset className="fxGroup" disabled={rest > 0}>
            <legend>{t('fxCheer')}</legend>
            <div className="options">
              {view.members
                .filter((m) => m.role === 'player')
                .map((m) => (
                  <Press key={m.id} kind="side" className="fxName" onClick={() => void send({ type: 'cheer', to: m.id })}>
                    {m.name}
                  </Press>
                ))}
            </div>
          </fieldset>
          <div className="fxPair">
            <Button busy={rest > 0} onClick={() => void send({ type: 'applause' })}>
              {t('fxApplause')}
            </Button>
            <Button busy={rest > 0} onClick={() => void send({ type: 'lanterns' })}>
              {t('fxLanterns')}
            </Button>
          </div>
        </>
      )}
      {twists && watching && view.table && <Twist view={view} setProblem={setProblem} />}
      {unranked && <p className="small muted">{t('fxUnranked')}</p>}
      {problem && <p role="alert">{t(`error.${problem}`)}</p>}
    </Sheet>
  );
}

/** Abstimmung über den Eingriff, den das laufende Spiel kennt. */
function Twist({ view, setProblem }: { view: LobbyView; setProblem: (p: Problem | null) => void }) {
  const { t } = useI18n();
  const game = view.table!.game;
  const { vote } = view.effects;
  if (game !== 'lastcard' && game !== 'fives') {
    const [a, b] = TWIST_GAMES;
    return <p className="small muted">{t('fxOnly', { a: t(`game.${a!}`), b: t(`game.${b!}`) })}</p>;
  }
  return (
    <section className="fxTwist">
      <h3>{t(`twist.${game}`)}</h3>
      <p>{t(`twistText.${game}`)}</p>
      <p className="small muted tabular" role="status">
        {vote ? t('fxVotes', { n: vote.yes, of: vote.needed }) : t('fxNotNow')}
      </p>
      <Button busy={!vote} onClick={() => void lobby.vote(!vote!.mine).then(setProblem)}>
        {t(vote?.mine ? 'fxUnvote' : 'fxVote')}
      </Button>
    </section>
  );
}

/** Millisekunden, bis man wieder einen Effekt auslösen darf. */
function useRest(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  return Math.max(0, sentAt + EFFECT_MS + 200 - now);
}

const SHOW_MS = 4_800;
type Shown = EffectShown & { key: number };
let count = 0;

/** Zeigt die Effekte. Nichts davon fängt Tipper ab oder liegt über Karten und Knöpfen. */
export function EffectsLayer({ view }: { view: LobbyView }) {
  const [shown, setShown] = useState<Shown[]>([]);
  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const stop = onEffect((effect) => {
      const key = ++count;
      setShown((all) => [...all.slice(-3), { ...effect, key }]);
      if (effect.type === 'applause') play('clap');
      if (effect.type === 'twist') play('call');
      timers.add(setTimeout(() => setShown((all) => all.filter((e) => e.key !== key)), SHOW_MS));
    });
    return () => {
      stop();
      timers.forEach(clearTimeout);
    };
  }, []);

  const { tint } = view.effects;
  const [color, until] = [tint?.tint ?? null, tint?.until ?? 0];
  useEffect(() => {
    setTint(color);
    const timer = color && setTimeout(() => setTint(null), Math.max(0, until - serverNow()));
    return () => void (timer && clearTimeout(timer));
  }, [color, until]);
  useEffect(() => () => setTint(null), []);

  const still = calm();
  return shown.map((e) => {
    if (e.type === 'cheer') return <Cheer key={e.key} view={view} by={e.by} to={e.to} />;
    if (e.type === 'rain' && !still) return <Rain key={e.key} sign={REACTION_ICONS[e.reaction]} />;
    if (e.type === 'lanterns' && !still) return <Lanterns key={e.key} />;
    return <Sign key={e.key} view={view} effect={e} />;
  });
}

/** Streut gleichmäßig genug und auf jedem Gerät gleich. */
const scatter = (i: number): number => (i * 0.618034) % 1;
const RAIN = Array.from({ length: 16 }, (_, i) => i);

function Rain({ sign: Drop }: { sign: Icon }) {
  return (
    <div className="fxBehind" aria-hidden>
      {RAIN.map((i) => (
        <span key={i} className="fxDrop" style={{ left: `${3 + scatter(i) * 91}%`, '--wait': `${scatter(i * 5 + 2) * 600}ms` } as CSSProperties}>
          <Drop size={22 + (i % 3) * 7} />
        </span>
      ))}
    </div>
  );
}

const LANTERNS = Array.from({ length: 8 }, (_, i) => i);
function Lanterns() {
  return (
    <div className="fxBehind" aria-hidden>
      {LANTERNS.map((i) => {
        const inset = `${1 + scatter(i + 1) * 9}%`;
        return (
          <span key={i} className="fxLantern" style={{ [i % 2 ? 'right' : 'left']: inset, '--wait': `${i * 170}ms` } as CSSProperties}>
            <svg viewBox="0 0 24 34" width={22 + (i % 3) * 5}>
              <path className="cap" d="M8 3h8v3H8zM8 25h8v3H8zM11.4 0h1.2v3h-1.2zM11.4 28h1.2v6h-1.2z" />
              <rect className={i % 3 === 1 ? 'paper warm' : 'paper'} x="2" y="6" width="20" height="19" rx="8" />
              <path className="rib" d="M9 6.3v18.4M15 6.3v18.4" />
            </svg>
          </span>
        );
      })}
    </div>
  );
}

/** Ein ruhiges Zeichen am Rand: bei Applaus und Eingriffen immer, sonst nur ohne Animationen. */
function Sign({ view, effect }: { view: LobbyView; effect: Exclude<EffectShown, { type: 'cheer' }> }) {
  const { t } = useI18n();
  const twist = effect.type === 'twist' ? effect.game : null;
  const Mark = effect.type === 'rain' ? REACTION_ICONS[effect.reaction] : effect.type === 'applause' ? HandsClapping : effect.type === 'lanterns' ? Lamp : Confetti;
  const by = effect.type === 'twist' ? t('fxCrowd') : effect.by === view.youId ? t('you') : view.members.find((m) => m.id === effect.by)?.name;
  const what =
    twist === 'lastcard' || twist === 'fives'
      ? `${t(`twist.${twist}`)}. ${t(`twistText.${twist}`)}`
      : effect.type === 'rain'
        ? t(`react.${effect.reaction}`)
        : t(effect.type === 'applause' ? 'fxApplause' : 'fxLanterns');
  return (
    <div className="shout note fxSign" role="status">
      <Mark size={22} aria-hidden />
      <span>
        <strong>{by}</strong> {what}
      </span>
    </div>
  );
}

function Cheer({ view, by, to }: { view: LobbyView; by: string; to: string }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => void (ref.current && pin(ref.current, to, true)), [to]);
  const nameOf = (id: string) => view.members.find((m) => m.id === id)?.name ?? '';
  const you = view.youId;
  return (
    <div ref={ref} className="shout" role="status">
      <span>
        {to === you
          ? t('fxCheerYou', { name: nameOf(by) })
          : by === you
            ? t('fxCheerMine', { other: nameOf(to) })
            : t('fxCheerOther', { name: nameOf(by), other: nameOf(to) })}
      </span>
    </div>
  );
}
