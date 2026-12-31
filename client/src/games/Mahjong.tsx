import { Prohibit, Rows, SquaresFour, Stack } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import type { MahjongView, Tile } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Button, Round, Sheet } from '../ui/controls.tsx';
import { Fly, rememberTap } from './Fly.tsx';
import { MahjongTile, useTileName } from './MahjongTile.tsx';
import { Seat } from './Seat.tsx';
import { Bubble, Status, useTable } from './useTable.tsx';
import { Press } from '../ui/Press.tsx';

const WINDS = ['east', 'south', 'west', 'north'] as const;
type SeatView = MahjongView['seats'][number];

export function Mahjong({ view }: { view: MahjongView }) {
  const { t, number } = useI18n();
  const { you, members, memberOf, send, busy } = useTable();
  const tileName = useTileName();
  const [picked, setPicked] = useState<number | null>(null);
  const [open, setOpen] = useState<'chow' | 'kong' | null>(null);
  const { offer, result } = view;

  const index = view.seats.findIndex((s) => s.id === you);
  const mine = view.seats[index];
  // Reihenfolge am Tisch: zuerst, wer nach dir dran ist.
  const others = index < 0 ? view.seats : [1, 2, 3].map((n) => view.seats[(index + n) % 4]!);
  const hand = arrange(mine?.tiles ?? [], view.drawn);

  // Eine Auswahl gilt nur für die Hand, in der sie getroffen wurde.
  const signature = hand.join();
  useEffect(() => {
    setPicked(null);
    setOpen(null);
  }, [signature, view.mayPass, view.hand]);

  const kong = () => (view.kongs.length > 1 ? setOpen('kong') : send({ type: 'kong', tile: view.kongs[0] }));
  const chow = () => (view.chows.length > 1 ? setOpen('chow') : send({ type: 'chow', tiles: view.chows[0] }));
  const discard = () => picked !== null && send({ type: 'discard', tile: hand[picked] });

  const present = view.seats.filter((s) => memberOf(s.id)).length;
  const spare = members.filter((p) => p.role === 'player' && p.connected && !view.seats.some((s) => s.id === p.id)).length;
  const complete = present + spare >= 4;
  const pickedTile = picked === null ? undefined : hand[picked];

  const note = result
    ? !complete
      ? t('needFour')
      : null
    : view.phase === 'claim'
      ? t(view.mayPass ? 'claimAsk' : 'claimWait')
      : view.short !== null
        ? t('shortFaan', { n: view.short, min: view.minFaan })
        : pickedTile && view.mayDiscard
          ? `${t('yourTurn')}. ${tileName(pickedTile)}`
          : null;
  const act = view.mayDiscard || view.mayPass;

  return (
    <>
      <ul className="members">
        {others.map((seat) => (
          <Seat key={seat.id} id={seat.id} active={view.turn === seat.id} mark={t(WINDS[seat.wind]!)}>
            <span className="muted tabular">{number(memberOf(seat.id)?.chips ?? 0)}</span>
            <Exposed seat={seat} />
          </Seat>
        ))}
      </ul>

      <section className="pool">
        {result ? (
          <Result view={view} />
        ) : (
          <>
            <p className="small muted tabular">
              {t('roundOf', { wind: t(WINDS[view.roundWind]!) })}, {t('wallLeft', { n: view.wall })}
            </p>
            <div className="discards">
              {[...view.pool, ...(offer ? [offer.tile] : [])].map((tile, i, all) => (
                <Fly
                  key={i}
                  className={i === all.length - 1 ? 'latest' : ''}
                  from={offer?.from === you ? 'tap' : (offer?.from ?? 'pile')}
                  sound="place"
                >
                  <MahjongTile tile={tile} />
                </Fly>
              ))}
            </div>
          </>
        )}
      </section>

      <section className="own" aria-label={t('you')}>
        <Bubble id={you} />
        {/* Gewinnt man selbst, steht die Hand schon in der Mitte. */}
        {mine && result?.winner !== you && (
          <>
            <div className="ownLine">
              <span className="mark inline">{t(WINDS[mine.wind]!)}</span>
              <span className="tabular">{number(memberOf(you)?.chips ?? 0)}</span>
              <Exposed seat={mine} />
            </div>
            <div className="rack">
              {hand.map((tile, i) => (
                <Press
                  kind="play"
                  key={i}
                  className={`${i === picked ? 'picked' : ''}${view.drawn && i === hand.length - 1 ? ' drawn' : ''}`}
                  disabled={!view.mayDiscard || busy}
                  aria-pressed={i === picked}
                  onClick={(e) => {
                    rememberTap(e.currentTarget);
                    if (i === picked) discard();
                    else setPicked(i);
                  }}
                >
                  <MahjongTile tile={tile} />
                </Press>
              ))}
            </div>
          </>
        )}
      </section>

      <Status turn={view.phase === 'claim' && view.mayPass ? you : view.turn} note={note} />

      {act && (
        <div className="actions">
          {view.mayPass && (
            <Round icon={Prohibit} label={t('skip')} busy={busy} onClick={() => send({ type: 'pass' })} />
          )}
          {view.chows.length > 0 && <Round icon={Rows} label={t('chow')} busy={busy} onClick={chow} />}
          {view.mayPong && (
            <Round icon={Stack} label={t('pong')} busy={busy} onClick={() => send({ type: 'pong' })} />
          )}
          {view.kongs.length > 0 && <Round icon={SquaresFour} label={t('kong')} busy={busy} onClick={kong} />}
          {view.mayWin && (
            <Button main busy={busy} onClick={() => send({ type: 'win' })}>
              {t('declareWin')}
            </Button>
          )}
          {view.mayDiscard && (
            <Button main={!view.mayWin} busy={busy || picked === null} onClick={discard}>
              {t('discard')}
            </Button>
          )}
        </div>
      )}
      {result && complete && memberOf(you)?.role === 'player' && (
        <div className="actions">
          <Button main busy={busy} onClick={() => send({ type: 'next' })}>
            {t('nextHand')}
          </Button>
        </div>
      )}

      {open === 'chow' && offer && (
        <Pick
          title={t('chooseChow')}
          options={view.chows.map((pair) => [...pair, offer.tile].sort())}
          onPick={(i) => send({ type: 'chow', tiles: view.chows[i] })}
          onClose={() => setOpen(null)}
        />
      )}
      {open === 'kong' && (
        <Pick
          title={t('chooseKong')}
          options={view.kongs.map((tile) => [tile])}
          onPick={(i) => send({ type: 'kong', tile: view.kongs[i] })}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}

/** Der gezogene Ziegel steht am Ende, damit man ihn sofort findet. */
function arrange(tiles: Tile[], drawn: Tile | null): Tile[] {
  if (!drawn) return tiles;
  const rest = [...tiles];
  rest.splice(rest.indexOf(drawn), 1);
  return [...rest, drawn];
}

/** Offene Sätze und Blumen, für alle sichtbar. */
function Exposed({ seat }: { seat: SeatView }) {
  if (seat.melds.length === 0 && seat.bonus.length === 0) return null;
  return (
    <span className="exposed">
      {seat.melds.map((meld, i) => (
        <span key={i} className="meld">
          {meld.tiles.map((tile, n) => (
            <MahjongTile key={n} tile={tile} />
          ))}
        </span>
      ))}
      {seat.bonus.length > 0 && (
        <span className="meld">
          {seat.bonus.map((tile) => (
            <MahjongTile key={tile} tile={tile} />
          ))}
        </span>
      )}
    </span>
  );
}

function Result({ view }: { view: MahjongView }) {
  const { t, number } = useI18n();
  const { you, nameOf } = useTable();
  const result = view.result!;
  const winner = view.seats.find((s) => s.id === result.winner);
  if (!winner) return <h2>{t(result.reason === 'draw' ? 'wallEmpty' : 'handLeft')}</h2>;
  const signed = (n: number) => (n > 0 ? `+${number(n)}` : number(n));
  return (
    <div className="mahjongResult">
      <h2>
        {winner.id === you
          ? t('youWinFaan', { n: result.faan })
          : t('winFaan', { name: nameOf(winner.id), n: result.faan })}
      </h2>
      <div className="shown">
        {winner.melds.map((meld, i) => (
          <span key={i} className="meld">
            {meld.tiles.map((tile, n) => (
              <MahjongTile key={n} tile={tile} />
            ))}
          </span>
        ))}
        <span className="meld">
          {arrange(winner.tiles ?? [], result.tile).map((tile, i, all) => (
            <span key={i} className={i === all.length - 1 ? 'latest' : undefined}>
              <MahjongTile tile={tile} />
            </span>
          ))}
        </span>
      </div>
      <dl>
        {result.items.map(({ kind, faan }) => (
          <div key={kind}>
            <dt>{t(`faan.${kind}`)}</dt>
            <dd className="tabular">{faan}</dd>
          </div>
        ))}
      </dl>
      <p className="muted tabular">
        {view.seats.map((s) => `${nameOf(s.id)} ${signed(result.changes[s.id] ?? 0)}`).join(', ')}
      </p>
    </div>
  );
}

interface PickProps {
  title: string;
  options: Tile[][];
  onPick: (index: number) => void;
  onClose: () => void;
}

function Pick({ title, options, onPick, onClose }: PickProps) {
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="promotions">
        {options.map((tiles, i) => (
          <Press
            kind="play"
            key={i}
            className="meld"
            onClick={() => {
              onPick(i);
              onClose();
            }}
          >
            {tiles.map((tile, n) => (
              <MahjongTile key={n} tile={tile} />
            ))}
          </Press>
        ))}
      </div>
    </Sheet>
  );
}
