import { List } from '@phosphor-icons/react';
import { Suspense, useState } from 'react';
import type { LobbyView, TableView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Quiet } from '../ui/controls.tsx';
import * as Games from './load.ts';
import { GameMenu } from './GameMenu.tsx';
import { TableProvider, useTableState } from './useTable.tsx';

interface GameScreenProps {
  view: LobbyView;
  table: TableView;
  connected: boolean;
}

export function GameScreen({ view, table, connected }: GameScreenProps) {
  const { t, number } = useI18n();
  const [menu, setMenu] = useState(false);
  const state = useTableState(view);
  const duel = ['chess', 'go', 'shogi', 'backgammon'].includes(table.game);
  const bets = ['blackjack', 'baccarat', 'race'].includes(table.game);
  const you = view.members.find((m) => m.id === view.youId);
  return (
    <TableProvider value={state}>
      <main className={duel ? 'screen game duel' : `screen game ${table.game}`}>
        <header>
          <Quiet icon={List} label={t('menu')} onClick={() => setMenu(true)} />
          <p className="muted tabular" role="status">
            {!connected
              ? t('reconnecting')
              : bets && you?.role === 'player'
                ? `${number(you.chips)} ${t('chips')}`
                : t(`game.${table.game}`)}
          </p>
        </header>
        <Suspense fallback={<p className="status">{t('loadingGame')}</p>}>
          <Game table={table} />
        </Suspense>
      </main>
      {menu && <GameMenu view={view} onClose={() => setMenu(false)} />}
    </TableProvider>
  );
}

function Game({ table }: { table: TableView }) {
  switch (table.game) {
    case 'blackjack':
      return (
        <Games.MotionScope>
          <Games.Blackjack view={table.view} />
        </Games.MotionScope>
      );
    case 'poker':
      return (
        <Games.MotionScope>
          <Games.Poker view={table.view} />
        </Games.MotionScope>
      );
    case 'chess':
      return <Games.ChessGame view={table.view} />;
    case 'go':
      return <Games.GoGame view={table.view} />;
    case 'shogi':
      return <Games.ShogiGame view={table.view} />;
    case 'mahjong':
      return (
        <Games.MotionScope>
          <Games.Mahjong view={table.view} />
        </Games.MotionScope>
      );
    case 'baccarat':
      return (
        <Games.MotionScope>
          <Games.Baccarat view={table.view} />
        </Games.MotionScope>
      );
    case 'race':
      return <Games.Race view={table.view} />;
    case 'lastcard':
      return (
        <Games.MotionScope>
          <Games.LastCardGame view={table.view} />
        </Games.MotionScope>
      );
    case 'songs':
      return <Games.SongBattle view={table.view} />;
    case 'world':
      return <Games.WorldGame view={table.view} />;
    case 'backgammon':
      return <Games.BackgammonGame view={table.view} />;
  }
}
