import { List } from '@phosphor-icons/react';
import { Suspense, useEffect, useState } from 'react';
import type { LobbyView, MemberView, TableView } from 'shared';
import { device as local } from '../device.ts';
import { useI18n } from '../i18n/index.ts';
import { lobby, serverNow, type DeviceInfo } from '../lobby.ts';
import { ChatButton } from '../screens/ChatButton.tsx';
import { EffectsButton, EffectsLayer } from '../screens/Effects.tsx';
import { PrankLayer } from '../screens/Troll.tsx';
import { SettingsButton } from '../screens/Settings.tsx';
import { setFelt } from '../theme.ts';
import { Button, Quiet, Sheet } from '../ui/controls.tsx';
import { Loading } from '../ui/Loading.tsx';
import * as Games from './load.ts';
import { GameMenu } from './GameMenu.tsx';
import { TableProvider, useTableState } from './useTable.tsx';

interface GameScreenProps {
  view: LobbyView;
  table: TableView;
  connected: boolean;
  /** Das Spiel begann, während diese Person schon in der Lobby war. */
  fresh: boolean;
  /** Nur, wenn alle an diesem Gerät spielen. */
  device?: DeviceInfo;
}

export function GameScreen({ view, table, connected, fresh, device }: GameScreenProps) {
  const { t, number } = useI18n();
  const [menu, setMenu] = useState(false);
  const state = useTableState(view, fresh, device?.flat);
  const duel = ['chess', 'go', 'shogi', 'backgammon', 'checkers', 'connect', 'tictactoe', 'ships', 'mill', 'xiangqi', 'lantern'].includes(table.game);
  const bets = ['blackjack', 'baccarat', 'race', 'roulette', 'gems', 'rings', 'chicken', 'pegs'].includes(table.game);
  const you = view.members.find((m) => m.id === view.youId);
  const match = view.event?.match;
  useEffect(() => {
    setFelt(view.felt);
    return () => setFelt(null);
  }, [view.felt]);
  return (
    <TableProvider value={state}>
      <main className={duel ? `screen game duel ${table.game}` : `screen game ${table.game}`}>
        <header>
          <Quiet icon={List} label={t('menu')} onClick={() => setMenu(true)} />
          {device?.hold ? (
            <span className="handOver">
              <Button main onClick={local.cover}>
                {t('dvPass', { name: device.hold })}
              </Button>
            </span>
          ) : match?.over ? (
            <span className="handOver">
              <Button main onClick={() => void lobby.leave()}>
                {t('evBack')}
              </Button>
            </span>
          ) : (
          <p className="muted tabular title" role="status">
            {!connected
              ? t('reconnecting')
              : match?.againAt
                ? <Again at={match.againAt} />
              : bets && you?.role === 'player'
                ? `${device?.many ? `${you.name}, ` : ''}${number(you.chips)} ${t('chips')}`
                : t(`game.${table.game}`)}
          </p>
          )}
          {!device && <EffectsButton view={view} />}
          {!device && <ChatButton view={view} />}
          <SettingsButton />
        </header>
        <Suspense fallback={<Loading text={t('loadingGame')} />}>
          <Game table={table} />
          <Loaded onLoaded={state.onLoaded} />
        </Suspense>
        {!device && <EffectsLayer view={view} />}
      </main>
      {!device && <PrankLayer view={view} />}
      {you && you.nudgedUntil !== null && <StillThere key={you.nudgedUntil} you={you} until={you.nudgedUntil} />}
      {menu && <GameMenu view={view} device={device} onClose={() => setMenu(false)} />}
    </TableProvider>
  );
}

/** Jemand hat nachgefragt. Ohne Antwort wird der Platz frei. */
function StillThere({ you, until }: { you: MemberView; until: number }) {
  const { t } = useI18n();
  const [left, setLeft] = useState(() => until - serverNow());
  const [shut, setShut] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => setLeft(until - serverNow()), 250);
    return () => clearInterval(timer);
  }, [until]);
  if (shut) return null;
  const close = () => {
    setShut(true);
    if (!you.mustMove) void lobby.here();
  };
  return (
    <Sheet title={t('hereTitle')} onClose={close}>
      <p className="tabular">{t(you.mustMove ? 'hereMove' : 'hereText', { n: Math.max(0, Math.ceil(left / 1000)) })}</p>
      {!you.mustMove && (
        <Button main onClick={close}>
          {t('here')}
        </Button>
      )}
    </Sheet>
  );
}

/** Nach einem Remis im Baum spielen die beiden gleich noch einmal. */
function Again({ at }: { at: number }) {
  const { t } = useI18n();
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const timer = setInterval(() => setNow(serverNow()), 250);
    return () => clearInterval(timer);
  }, []);
  return t('evAgain', { n: Math.max(0, Math.ceil((at - now) / 1000)) });
}

/** Meldet, wann die Spieldatei da ist. */
function Loaded({ onLoaded }: { onLoaded: () => void }) {
  useEffect(onLoaded, [onLoaded]);
  return null;
}

function Game({ table }: { table: TableView }) {
  switch (table.game) {
    case 'blackjack':
      return <Games.Blackjack view={table.view} />;
    case 'poker':
      return <Games.Poker view={table.view} />;
    case 'chess':
      return <Games.ChessGame view={table.view} />;
    case 'go':
      return <Games.GoGame view={table.view} />;
    case 'shogi':
      return <Games.ShogiGame view={table.view} />;
    case 'mahjong':
      return <Games.Mahjong view={table.view} />;
    case 'baccarat':
      return <Games.Baccarat view={table.view} />;
    case 'race':
      return <Games.Race view={table.view} />;
    case 'lastcard':
      return <Games.LastCardGame view={table.view} />;
    case 'songs':
      return <Games.SongBattle view={table.view} />;
    case 'clues':
      return <Games.CluesGame view={table.view} />;
    case 'impostor':
      return <Games.ImpostorGame view={table.view} />;
    case 'wolves':
      return <Games.WolvesGame view={table.view} />;
    case 'blanks':
      return <Games.BlanksGame view={table.view} />;
    case 'world':
      return <Games.WorldGame view={table.view} />;
    case 'backgammon':
      return <Games.BackgammonGame view={table.view} />;
    case 'connect':
    case 'tictactoe':
      return <Games.LinesGame view={table.view} falls={table.game === 'connect'} />;
    case 'checkers':
      return <Games.CheckersGame view={table.view} />;
    case 'ships':
      return <Games.ShipsGame view={table.view} />;
    case 'code':
      return <Games.CodeGame view={table.view} />;
    case 'fives':
      return <Games.FivesGame view={table.view} />;
    case 'roulette':
      return <Games.RouletteGame view={table.view} />;
    case 'gems':
      return <Games.GemsGame view={table.view} />;
    case 'rings':
      return <Games.RingsGame view={table.view} />;
    case 'chicken':
      return <Games.ChickenGame view={table.view} />;
    case 'pegs':
      return <Games.PegsGame view={table.view} />;
    case 'beans':
      return <Games.BeansGame view={table.view} />;
    case 'life':
      return <Games.LifeGame view={table.view} />;
    case 'isles':
      return <Games.IslesGame view={table.view} />;
    case 'streets':
      return <Games.StreetsGame view={table.view} />;
    case 'doodles':
    case 'tales':
      return <Games.ChainGame key={table.game} game={table.game} view={table.view} />;
    case 'songspy':
      return <Games.SongspyGame view={table.view} />;
    case 'sketch':
      return <Games.SketchGame view={table.view} />;
    case 'city':
      return <Games.CityGame view={table.view} />;
    case 'flags':
    case 'runes':
      return <Games.QuizGame key={table.game} view={table.view} />;
    case 'bluff':
      return <Games.BluffGame view={table.view} />;
    case 'memes':
      return <Games.MemesGame view={table.view} />;
    case 'whoami':
      return <Games.WhoamiGame view={table.view} />;
    case 'fortune':
      return <Games.FortuneGame view={table.view} />;
    case 'mill':
      return <Games.MillGame view={table.view} />;
    case 'xiangqi':
      return <Games.XiangqiGame view={table.view} />;
    case 'lantern':
      return <Games.LanternGame view={table.view} />;
    case 'mist':
      return <Games.MistGame view={table.view} />;
    case 'halma':
      return <Games.HalmaGame view={table.view} />;
    case 'ludo':
      return <Games.LudoGame view={table.view} />;
    case 'pairs':
      return <Games.PairsGame view={table.view} />;
    case 'lock':
      return <Games.LockGame view={table.view} />;
    case 'sudoku':
      return <Games.SudokuGame view={table.view} />;
    case 'watten':
      return <Games.WattenGame view={table.view} />;
    case 'skat':
      return <Games.SkatGame view={table.view} />;
    case 'wires':
      return <Games.WiresGame view={table.view} />;
    case 'chase':
      return <Games.ChaseGame view={table.view} />;
    case 'pablo':
      return <Games.PabloGame view={table.view} />;
    case 'thread':
      return <Games.ThreadGame view={table.view} />;
    case 'fever':
      return <Games.FeverGame view={table.view} />;
    case 'drakes':
      return <Games.DrakesGame view={table.view} />;
    case 'canasta':
      return <Games.CanastaGame view={table.view} />;
    case 'jade':
      return <Games.JadeGame view={table.view} />;
  }
}
