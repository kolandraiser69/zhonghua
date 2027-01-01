import { ArrowClockwise, Prohibit, Rows, SquaresFour, Stack } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import type { MahjongView, MahjongWin, Suit, Tile } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Button, Round, Sheet } from '../ui/controls.tsx';
import { Fly, rememberTap } from './Fly.tsx';
import { MahjongTile, useTileName } from './MahjongTile.tsx';
import { Seat } from './Seat.tsx';
import { Bubble, Status, useTable } from './useTable.tsx';
import { Press } from '../ui/Press.tsx';
import { isYaku, yakuName } from './yaku.ts';

const SUITS: readonly Suit[] = ['m', 'p', 's'];
const WINDS = ['east', 'south', 'west', 'north'] as const;
type SeatView = MahjongView['seats'][number];

export function Mahjong({ view }: { view: MahjongView }) {
  const { t, number } = useI18n();
  const { you, members, memberOf, nameOf, send, busy } = useTable();
  const tileName = useTileName();
  const [picked, setPicked] = useState<number | null>(null);
  const [open, setOpen] = useState<'chow' | 'kong' | 'riichi' | null>(null);
  const { offer, result } = view;

  const index = view.seats.findIndex((s) => s.id === you);
  const mine = view.seats[index];
  // Reihenfolge am Tisch: zuerst, wer nach dir dran ist.
  const others = index < 0 ? view.seats : view.seats.slice(1).map((_, n) => view.seats[(index + n + 1) % view.seats.length]!);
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
  const complete = present + spare >= view.seats.length;
  const duel = view.seats.length === 2;
  const riichi = view.variant === 'riichi';
  const sichuan = view.variant === 'sichuan';
  const won = view.wins.some((w) => w.id === you);
  /** Beim Sichuan gibt es keine Winde, nur den Dealer. */
  const mark = (seat: SeatView) => (sichuan ? (seat.wind === 0 ? t('dealer') : undefined) : t(WINDS[seat.wind]!));
  const mayPick = (tile: Tile) => view.only === null || view.only.includes(tile);
  const pickedTile = picked === null ? undefined : hand[picked];

  const note = result
    ? !complete
      ? t(duel ? 'needTwo' : 'needFour')
      : null
    : won
      ? t('mjWonOut')
      : view.phase === 'void' && mine
        ? t(mine.chosen ? 'mjVoidWait' : 'mjVoidAsk')
        : view.phase === 'claim'
      ? t(view.mayPass ? 'claimAsk' : 'claimWait')
      : view.short !== null && riichi
        ? t('mjNoYaku')
        : view.short !== null
        ? t('shortFaan', { n: view.short, min: view.minFaan })
        : pickedTile && view.mayDiscard
          ? `${t('yourTurn')}. ${tileName(pickedTile)}`
          : !view.mayDiscard && view.waits.length > 0
            ? t(view.furiten ? 'mjFuriten' : 'mjWaits', { tiles: view.waits.map(tileName).join(', ') })
            : null;
  const act = view.mayDiscard || view.mayPass;

  return (
    <>
      <ul className="members">
        {others.map((seat) => (
          <Seat key={seat.id} id={seat.id} active={view.turn === seat.id} mark={mark(seat)}>
            <span className="muted tabular">{number(memberOf(seat.id)?.chips ?? 0)}</span>
            <Told seat={seat} view={view} />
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
              {!sichuan && `${t('roundOf', { wind: t(WINDS[view.roundWind]!) })}, `}
              {t('wallLeft', { n: view.wall })}
              {view.honba > 0 && `, ${t('mjHonba', { n: view.honba })}`}
            </p>
            {riichi && (
              <p className="doraRow small muted">
                {t('mjDora')}
                {view.dora.map((tile, i) => (
                  <MahjongTile key={i} tile={tile} />
                ))}
              </p>
            )}
            {view.wins.length > 0 && (
              <p className="small">{view.wins.map((w) => t('mjWonWith', { name: nameOf(w.id), n: w.faan })).join(', ')}</p>
            )}
            {view.phase === 'void' && mine && !mine.chosen && (
              <div className="voidPick" role="group" aria-label={t('mjVoidAsk')}>
                {SUITS.map((suit) => (
                  <Press kind="play" key={suit} disabled={busy} onClick={() => send({ type: 'void', suit })}>
                    <MahjongTile tile={`${suit}5`} />
                    <span className="small">{t(`mjSuit.${suit}`)}</span>
                  </Press>
                ))}
              </div>
            )}
            {riichi ? (
              <Rivers view={view} />
            ) : (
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
            )}
          </>
        )}
      </section>

      <section className="own" aria-label={t('you')}>
        <Bubble id={you} />
        {/* Gewinnt man selbst, steht die Hand schon in der Mitte. */}
        {mine && (result?.winner !== you || sichuan) && !(sichuan && result) && (
          <>
            <div className="ownLine">
              {mark(mine) && <span className="mark inline">{mark(mine)}</span>}
              <span className="tabular">{number(memberOf(you)?.chips ?? 0)}</span>
              <Told seat={mine} view={view} />
              <Exposed seat={mine} />
            </div>
            <div className="rack">
              {hand.map((tile, i) => (
                <Press
                  kind="play"
                  key={i}
                  className={`${i === picked ? 'picked' : ''}${view.mayDiscard && !mayPick(tile) ? ' barred' : ''}${view.drawn && i === hand.length - 1 ? ' drawn' : ''}`}
                  disabled={!view.mayDiscard || busy || !mayPick(tile)}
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

      <Status turn={(view.phase === 'claim' && view.mayPass) || (view.phase === 'void' && mine && !mine.chosen) ? you : view.turn} note={note} />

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
          {view.riichi.length > 0 && (
            <Round
              icon={ArrowClockwise}
              label={t('mjRiichi')}
              busy={busy}
              off={pickedTile !== undefined && !view.riichi.includes(pickedTile)}
              onClick={() => (pickedTile ? void send({ type: 'riichi', tile: pickedTile }) : view.riichi.length > 1 ? setOpen('riichi') : void send({ type: 'riichi', tile: view.riichi[0] }))}
            />
          )}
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
      {open === 'riichi' && (
        <Pick
          title={t('mjChooseRiichi')}
          options={view.riichi.map((tile) => [tile])}
          onPick={(i) => send({ type: 'riichi', tile: view.riichi[i] })}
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

/** Was alle über diesen Platz wissen: Riichi, abgewählte Farbe, schon gewonnen. */
function Told({ seat, view }: { seat: SeatView; view: MahjongView }) {
  const { t } = useI18n();
  const won = view.wins.some((w) => w.id === seat.id);
  if (won) return <strong className="small">{t('mjWon')}</strong>;
  if (seat.riichiAt !== null) return <strong className="small">{t('mjRiichi')}</strong>;
  if (view.phase === 'void') return seat.chosen ? <span className="small muted">{t('mjChosen')}</span> : null;
  return seat.away ? <span className="small muted">{t('mjWithout', { suit: t(`mjSuit.${seat.away}`) })}</span> : null;
}

/** Riichi: Jede Person hat ihre eigene Reihe, weil man an fremden Abwürfen sieht, was sicher ist. */
function Rivers({ view }: { view: MahjongView }) {
  const { t } = useI18n();
  const { you, nameOf } = useTable();
  const latest = view.offer?.robbing ? null : view.offer?.from;
  return (
    <div className="rivers">
      {view.seats.map((seat) => (
        <div key={seat.id} role="group" aria-label={nameOf(seat.id)}>
          <span className={`small ${seat.id === you ? '' : 'muted'}`}>{t(WINDS[seat.wind]!)}</span>
          {seat.river.map((tile, i) => (
            <Fly
              key={i}
              className={`${latest === seat.id && i === seat.river.length - 1 ? 'latest' : ''}${seat.taken.includes(i) ? ' taken' : ''}${seat.riichiAt === i ? ' declared' : ''}`}
              from={seat.id === you ? 'tap' : seat.id}
              sound="place"
            >
              <MahjongTile tile={tile} />
            </Fly>
          ))}
        </div>
      ))}
    </div>
  );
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

/** Sichuan: alle Siege der Hand, dann wer nicht fertig wurde. */
function SichuanResult({ view }: { view: MahjongView }) {
  const { t, number } = useI18n();
  const { nameOf } = useTable();
  const result = view.result!;
  const signed = (n: number) => (n > 0 ? `+${number(n)}` : number(n));
  const why = (win: MahjongWin) => win.items.map(({ kind }) => (isYaku(kind) ? '' : t(`faan.${kind}`))).join(', ');
  const only = view.seats.length === 2 ? view.wins[0] : undefined;
  return (
    <div className="mahjongResult">
      <h2>{only ? t('mjWonWith', { name: nameOf(only.id), n: only.faan }) : t(result.reason === 'left' ? 'handLeft' : view.wins.length === 3 ? 'mjThreeWon' : 'mjWallOut')}</h2>
      {view.seats.map((seat) => {
        const win = view.wins.find((w) => w.id === seat.id);
        const tiles = win?.from ? [...(seat.tiles ?? []), win.tile] : (seat.tiles ?? []);
        return (
          <section key={seat.id} className="sichuanHand">
            <p>
              <strong>{nameOf(seat.id)}</strong> <span className="tabular">{signed(result.changes[seat.id] ?? 0)}</span>
              <span className="small muted">
                {win ? `× ${number(win.faan)}, ${why(win)}` : result.ready ? t(result.ready.includes(seat.id) ? 'mjReady' : 'mjNotReady') : ''}
              </span>
            </p>
            {seat.tiles && (
              <div className="shown">
                {[...seat.melds.map((m) => m.tiles), tiles].map((row, i) => (
                  <span key={i} className="meld">
                    {row.map((tile, n) => (
                      <MahjongTile key={n} tile={tile} />
                    ))}
                  </span>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

function Result({ view }: { view: MahjongView }) {
  const { t, number, language } = useI18n();
  const { you, nameOf } = useTable();
  const result = view.result!;
  const winner = view.seats.find((s) => s.id === result.winner);
  const signed = (n: number) => (n > 0 ? `+${number(n)}` : number(n));
  const changes = view.seats.map((s) => `${nameOf(s.id)} ${signed(result.changes[s.id] ?? 0)}`).join(', ');
  if (view.variant === 'sichuan') return <SichuanResult view={view} />;
  if (!winner) {
    return (
      <div className="mahjongResult">
        <h2>{t(result.reason === 'draw' ? 'wallEmpty' : 'handLeft')}</h2>
        {result.ready && (
          <>
            <p>{result.ready.length > 0 ? t('mjTenpai', { names: result.ready.map(nameOf).join(', ') }) : t('mjNoTenpai')}</p>
            <p className="muted tabular">{changes}</p>
          </>
        )}
      </div>
    );
  }
  const han = view.variant === 'riichi';
  return (
    <div className="mahjongResult">
      <h2>
        {winner.id === you
          ? t(han ? 'mjYouWinHan' : 'youWinFaan', { n: result.faan })
          : t(han ? 'mjWinHan' : 'winFaan', { name: nameOf(winner.id), n: result.faan })}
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
            <dt>{isYaku(kind) ? yakuName(kind, language) : t(`faan.${kind}`)}</dt>
            <dd className="tabular">{faan}</dd>
          </div>
        ))}
        {!!result.fu && (
          <div>
            <dt>Fu</dt>
            <dd className="tabular">{result.fu}</dd>
          </div>
        )}
      </dl>
      {view.ura.length > 0 && (
        <p className="doraRow small muted">
          {t('mjUra')}
          {view.ura.map((tile, i) => (
            <MahjongTile key={i} tile={tile} />
          ))}
        </p>
      )}
      <p className="muted tabular">{changes}</p>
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
