import { Prohibit, TrendUp } from '@phosphor-icons/react';
import { useState } from 'react';
import { handNeeds, type PokerView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Button, Confirm, Round, Sheet } from '../ui/controls.tsx';
import { Tick } from './Fly.tsx';
import { PlayingCard } from './PlayingCard.tsx';
import { Seat } from './Seat.tsx';
import { Bubble, Status, useRemaining, useTable } from './useTable.tsx';
import { Press } from '../ui/Press.tsx';
import { fromYou, pokerScene } from '../three/scene.ts';
import { Table3D } from '../three/Table3D.tsx';
import { useThree } from '../three/three.ts';
import { ChipStack } from './Chip.tsx';

export function Poker({ view }: { view: PokerView }) {
  const { t, number } = useI18n();
  const { you, members, nameOf, memberOf, send, busy } = useTable();
  const [open, setOpen] = useState<'raise' | 'call' | null>(null);
  const remaining = useRemaining(view.deadline);
  const mine = view.seats.find((s) => s.id === you);
  const others = fromYou(view.seats, you).filter((s) => s.id !== you);
  const { actions } = view;
  const { Stage, level } = useThree();
  const callsAll = actions !== null && mine !== undefined && actions.call > 0 && actions.call === mine.stack;

  const needs = view.phase === 'done' ? handNeeds(members) : null;
  const away = members.filter((m) => m.role === 'player' && !m.connected && m.chips > 0);
  const hint =
    needs === 'chips' ? t('handBroke') : needs ? t('handAway', { name: away.map((m) => m.name).join(', ') }) : null;

  const winners = view.seats.filter((s) => s.won > 0);
  const note =
    view.phase === 'done'
      ? winners
          .map((s) => {
            const text =
              s.id === you
                ? t('youWinPot', { n: number(s.won) })
                : t('winsPot', { name: nameOf(s.id), n: number(s.won) });
            return s.rank ? `${text} (${t(`rank.${s.rank}`)})` : text;
          })
          .join(', ')
      : remaining !== null && view.turn
        ? `${view.turn === you ? t('yourTurn') : t('turnOf', { name: nameOf(view.turn) })}, ${Math.ceil(remaining / 1000)}`
        : null;

  return (
    <>
      {Stage ? (
        <Table3D
          key={you}
          Stage={Stage}
          level={level}
          scene={pokerScene(view, you)}
          spoken={`${t('pot')}: ${number(view.pot)}. ${view.board.join(' ') || t('threeNone')}. ${t('you')}: ${mine?.cards.join(' ') ?? t('threeNone')}`}
          seats={others.map((seat) => (
            <Seat key={seat.id} id={seat.id} active={view.turn === seat.id} faded={seat.folded} mark={view.button === seat.id && 'D'}>
              <span className="muted tabular"><Tick>{number(seat.stack)}</Tick></span>
              {seat.bet > 0 && view.phase === 'play' && <span className="wager tabular">{number(seat.bet)}</span>}
            </Seat>
          ))}
          middle={<>{t('pot')} <Tick>{number(view.pot)}</Tick></>}
        />
      ) : (
        <>
          <ul className="members">
            {others.map((seat) => (
              <Seat
                key={seat.id}
                id={seat.id}
                active={view.turn === seat.id}
                faded={seat.folded}
                mark={view.button === seat.id && 'D'}
              >
                <span className="muted tabular"><Tick>{number(seat.stack)}</Tick></span>
                {!seat.folded && (
                  <span className="mini fixed">
                    {/* Verdeckte Karten sagen nichts aus, gezeigte schon. */}
                    {seat.cards.map((card, i) => card && <PlayingCard key={`${view.hand}-${i}`} card={card} order={i} />)}
                    {seat.bet > 0 && view.phase === 'play' && (
                      <span className="wager tabular">
                        <ChipStack amount={seat.bet} />
                        {number(seat.bet)}
                      </span>
                    )}
                  </span>
                )}
              </Seat>
            ))}
          </ul>

          <section className="felt" aria-label={t('pot')}>
            <div className="cards board">
              {Array.from({ length: 5 }, (_, i) => (
                <span key={i} className="slot">
                    {view.board[i] && (
                      <PlayingCard key={`${view.hand}-${i}`} card={view.board[i]} order={i < 3 ? i : 0} />
                    )}
                </span>
              ))}
            </div>
            <p className="muted tabular potLine">
              <ChipStack amount={view.pot} />
              {t('pot')} <Tick>{number(view.pot)}</Tick>
            </p>
          </section>
        </>
      )}

      <section className="hands" aria-label={t('you')}>
        <Bubble id={you} />
        {mine && (
          <div className={mine.folded ? 'hand idle' : 'hand'}>
            {!Stage && (
              <div className="cards">
                {mine.cards.map((card, i) => (
                  <PlayingCard key={`${view.hand}-${i}`} card={card} order={i} />
                ))}
              </div>
            )}
            <p className="tabular">
              <strong><Tick>{number(mine.stack)}</Tick></strong> <span className="muted">{t('chips')}</span>
              {view.button === you && <span className="mark inline">D</span>}
              {mine.bet > 0 && view.phase === 'play' && (
                <span className="wager">
                  <ChipStack amount={mine.bet} />
                  {number(mine.bet)}
                </span>
              )}
            </p>
          </div>
        )}
        {!mine && memberOf(you)?.role === 'player' && <p className="muted">{t(memberOf(you)?.chips ? 'nextHandOnly' : 'noChips')}</p>}
      </section>

      <Status turn={view.turn} note={note} />
      {hint && (
        <p className="status muted small" role="status">
          {hint}
        </p>
      )}

      {actions && (
        <div className="actions">
          {!actions.check && (
            <Round icon={Prohibit} label={t('fold')} busy={busy} onClick={() => send({ type: 'fold' })} />
          )}
          <Button
            main
            busy={busy}
            onClick={() => (callsAll ? setOpen('call') : send({ type: actions.check ? 'check' : 'call' }))}
          >
            <span className="tabular">
              {actions.check ? t('check') : callsAll ? t('allIn') : `${t('call')} ${number(actions.call)}`}
            </span>
          </Button>
          {actions.raise && (
            <Round icon={TrendUp} label={t('raise')} busy={busy} onClick={() => setOpen('raise')} />
          )}
        </div>
      )}
      {view.phase === 'done' && memberOf(you)?.role === 'player' && (
        <div className="actions">
          <Button main busy={busy || needs !== null} onClick={() => send({ type: 'next' })}>
            {t('nextHand')}
          </Button>
        </div>
      )}

      {open === 'call' && actions && (
        <Confirm
          title={t('allInTitle')}
          text={t('allInText', { n: number(actions.call) })}
          action={t('allIn')}
          onConfirm={() => send({ type: 'call' })}
          onClose={() => setOpen(null)}
        />
      )}
      {open === 'raise' && actions?.raise && mine && (
        <Raise
          {...actions.raise}
          // Pot-Erhöhung: erst mitgehen, dann den ganzen Pot drauflegen.
          pot={mine.bet + actions.call + view.pot + actions.call}
          half={mine.bet + actions.call + Math.round((view.pot + actions.call) / 2)}
          stack={mine.stack}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}

interface RaiseProps {
  min: number;
  max: number;
  pot: number;
  half: number;
  stack: number;
  onClose: () => void;
}

function Raise({ min, max, pot, half, stack, onClose }: RaiseProps) {
  const { t, number } = useI18n();
  const { send } = useTable();
  const [to, setTo] = useState(min);
  const [sure, setSure] = useState(false);
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const quick = [
    { label: t('minimum'), value: min },
    { label: t('halfPot'), value: clamp(half) },
    { label: t('pot'), value: clamp(pot) },
    { label: t('allIn'), value: max },
  ];
  const submit = () => {
    if (to === max && !sure) return setSure(true);
    send({ type: 'raise', to });
    onClose();
  };
  if (sure) {
    return (
      <Sheet title={t('allInTitle')} onClose={onClose}>
        <p>{t('allInText', { n: number(stack) })}</p>
        <Button onClick={submit}>{t('allIn')}</Button>
      </Sheet>
    );
  }
  return (
    <Sheet title={t('raise')} onClose={onClose}>
      <p className="amount tabular">{number(to)}</p>
      <label className="field">
        <input
          type="range"
          aria-label={t('raise')}
          min={min} max={max} value={to} onChange={(e) => setTo(Number(e.target.value))} />
      </label>
      <div className="options">
        {quick.map(({ label, value }) => (
          <Press kind="side" key={label} onClick={() => setTo(value)}>
            {label}
          </Press>
        ))}
      </div>
      <Button main onClick={submit}>
        <span className="tabular">{to === max ? t('allIn') : t('raiseTo', { n: number(to) })}</span>
      </Button>
    </Sheet>
  );
}
