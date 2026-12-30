import { List } from '@phosphor-icons/react';
import { useState } from 'react';
import type { LobbyView, TableView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Quiet } from '../ui/controls.tsx';
import { Blackjack } from './Blackjack.tsx';
import { ChessGame } from './ChessGame.tsx';
import { GameMenu } from './GameMenu.tsx';
import { GoGame } from './GoGame.tsx';
import { Mahjong } from './Mahjong.tsx';
import { Poker } from './Poker.tsx';
import { ShogiGame } from './ShogiGame.tsx';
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
  const duel = table.game === 'chess' || table.game === 'go' || table.game === 'shogi';
  const you = view.members.find((m) => m.id === view.youId);
  return (
    <TableProvider value={state}>
      <main className={duel ? 'screen game duel' : `screen game ${table.game}`}>
        <header>
          <Quiet icon={List} label={t('menu')} onClick={() => setMenu(true)} />
          <p className="muted tabular" role="status">
            {!connected
              ? t('reconnecting')
              : table.game === 'blackjack' && you?.role === 'player'
                ? `${number(you.chips)} ${t('chips')}`
                : t(`game.${table.game}`)}
          </p>
        </header>
        <Game table={table} />
      </main>
      {menu && <GameMenu view={view} onClose={() => setMenu(false)} />}
    </TableProvider>
  );
}

function Game({ table }: { table: TableView }) {
  switch (table.game) {
    case 'blackjack':
      return <Blackjack view={table.view} />;
    case 'poker':
      return <Poker view={table.view} />;
    case 'chess':
      return <ChessGame view={table.view} />;
    case 'go':
      return <GoGame view={table.view} />;
    case 'shogi':
      return <ShogiGame view={table.view} />;
    case 'mahjong':
      return <Mahjong view={table.view} />;
  }
}
