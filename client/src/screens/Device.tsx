import { ArrowLeft, UserPlus, X } from '@phosphor-icons/react';
import { useMemo, useRef, useEffect, useState } from 'react';
import { DEVICE_GAMES, FLAT_BOARDS, MAX_PLAYERS, NAME_MAX, type GameId, type LobbyView } from 'shared';
import { GamePiece } from '../brand/GamePiece.tsx';
import { device } from '../device.ts';
import { GameScreen } from '../games/GameScreen.tsx';
import { preload } from '../games/load.ts';
import { StartSheet } from '../games/StartSheet.tsx';
import { I18nContext, useI18n, type MessageKey } from '../i18n/index.ts';
import type { DeviceInfo } from '../lobby.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Button, Quiet } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';
import { SettingsButton } from './Settings.tsx';
import { GROUPS } from './sheets.tsx';
import { Frame } from './Simple.tsx';

/** Alles, was ohne Server an einem einzigen Gerät läuft. */
export function Device({ view, info }: { view: LobbyView; info: DeviceInfo }) {
  const waited = useRef(false);
  useEffect(() => {
    waited.current = !view.table;
  }, [view]);
  if (!view.table) return <Menu view={view} info={info} />;
  if (info.cover) return <Cover view={view} to={info.cover} />;
  return <Play view={view} info={info} fresh={waited.current} />;
}

/** Am gemeinsamen Gerät ist „Du“ mehrdeutig, darum steht dort der Name. */
function Play({ view, info, fresh }: { view: LobbyView; info: DeviceInfo; fresh: boolean }) {
  const i18n = useI18n();
  const name = view.members.find((m) => m.id === view.youId)?.name ?? '';
  const named = useMemo(() => {
    if (!info.many) return i18n;
    const { t } = i18n;
    const instead = (key: MessageKey, values?: Record<string, string | number>) => {
      if (key === 'you') return name;
      if (key === 'yourTurn') return t('turnOf', { name });
      if (key === 'youWin') return t('wins', { name });
      const text = t(key, values);
      return key === 'youWinPot' || key === 'youWon' || key === 'youLost' || key === 'youEven' ? `${name}: ${text}` : text;
    };
    return { ...i18n, t: instead };
  }, [i18n, info.many, name]);
  // Auf Brettern läuft die Bewegung über den Wechsel hinweg weiter.
  const key = FLAT_BOARDS.includes(view.table!.game) ? view.table!.game : `${view.table!.game}:${view.youId}`;
  return (
    <I18nContext value={named}>
      <GameScreen key={key} view={view} table={view.table!} connected fresh={fresh} device={info} />
    </I18nContext>
  );
}

function Cover({ view, to }: { view: LobbyView; to: string }) {
  const { t } = useI18n();
  const next = view.members.find((m) => m.id === to);
  const name = next?.name ?? '';
  return (
    <Frame
      actions={
        <Button main onClick={device.take}>
          {t('dvReady', { name })}
        </Button>
      }
    >
      <Avatar seed={next?.avatar ?? ''} size={128} />
      <h1>{t('dvGive', { name })}</h1>
      <p className="muted">{t('dvSecret', { name })}</p>
    </Frame>
  );
}

function Menu({ view, info }: { view: LobbyView; info: DeviceInfo }) {
  const { t } = useI18n();
  const [starting, setStarting] = useState(false);
  const people = device.people();
  const choose = (game: GameId) => {
    preload(game);
    device.choose(game);
    setStarting(true);
  };
  const size = ([from, to]: readonly [number, number]) =>
    to === 1 ? t('dvAlone') : to === MAX_PLAYERS ? (from > 2 ? t('dvFrom', { n: from }) : '') : t('dvRange', { from, to });

  return (
    <main className="screen device">
      <header>
        <Quiet icon={ArrowLeft} label={t('back')} onClick={device.close} />
        <SettingsButton />
      </header>
      <div className="deviceTitle">
        <h1>{t('dvTitle')}</h1>
        <p className="muted">{t('dvOffline')}</p>
      </div>
      {info.resumable && (
        <Button main onClick={() => void device.resume()}>
          {t('dvContinue', { game: t(`game.${info.resumable}`) })}
        </Button>
      )}
      <section aria-label={t('dvPeople')}>
        <h2>{t('dvPeople')}</h2>
        <ul className="devicePeople">
          {people.map((p, i) => (
            <li key={p.id}>
              <Avatar seed={p.avatar} size={40} />
              <input
                aria-label={t('dvPerson', { n: i + 1 })}
                placeholder={t('dvPerson', { n: i + 1 })}
                value={p.name}
                maxLength={NAME_MAX}
                autoComplete="off"
                enterKeyHint="done"
                onChange={(event) => device.rename(p.id, event.target.value)}
              />
              {people.length > 1 && (
                <Press kind="icon" aria-label={t('dvRemove', { name: view.members[i]?.name ?? '' })} onClick={() => device.remove(p.id)}>
                  <X size={22} aria-hidden />
                </Press>
              )}
            </li>
          ))}
        </ul>
        {people.length < MAX_PLAYERS && <Quiet icon={UserPlus} label={t('dvAdd')} onClick={device.add} />}
      </section>
      {GROUPS.map(([group, games]) => (
        <section key={group} className="gameGroup" aria-label={t(group)}>
          <h2>{t(group)}</h2>
          <div className="gameList">
            {games.map((game) => {
              const range = DEVICE_GAMES[game];
              if (!range) return null;
              return (
                <Press kind="side" key={game} className="choice" onClick={() => choose(game)}>
                  <GamePiece game={game} />
                  <span>
                    {t(`game.${game}`)}
                    {size(range) && <span className="small muted">{size(range)}</span>}
                  </span>
                </Press>
              );
            })}
          </div>
        </section>
      ))}
      {starting && view.game && <StartSheet key={view.game} game={view.game} view={view} onClose={() => setStarting(false)} />}
    </main>
  );
}
