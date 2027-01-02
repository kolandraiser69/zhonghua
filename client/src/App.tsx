import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { resetToken } from './account.ts';
import { GameScreen } from './games/GameScreen.tsx';
import { I18nContext, loadTranslator, type Language, type Translator } from './i18n/index.ts';
import { useLobby } from './lobby.ts';
import { Lobby } from './screens/Lobby.tsx';
import { Device } from './screens/Device.tsx';
import { Ended, Join, Resuming, Start } from './screens/Simple.tsx';
import { RevealSheet } from './screens/Troll.tsx';
import { TrophyNote } from './screens/TrophyNote.tsx';
import { saveLanguage } from './storage.ts';
import { applyLook } from './theme.ts';

const WeebLayer = lazy(() => import('./weeb/WeebLayer.tsx').then((f) => ({ default: f.WeebLayer })));
const FolkLayer = lazy(() => import('./folk/FolkLayer.tsx').then((f) => ({ default: f.FolkLayer })));
const Evenings = lazy(() => import('./screens/Evenings.tsx').then((f) => ({ default: f.Evenings })));
const Bets = lazy(() => import('./screens/Bets.tsx').then((f) => ({ default: f.Bets })));
const Evening = lazy(() => import('./screens/Evening.tsx').then((f) => ({ default: f.Evening })));
const ResetPassword = lazy(() => import('./screens/Account.tsx').then((f) => ({ default: f.ResetPassword })));

export function App({ first }: { first: Translator }) {
  const [translator, setTranslator] = useState(first);
  const { language } = translator;
  const i18n = useMemo(
    () => ({
      ...translator,
      setLanguage: (next: Language) => {
        saveLanguage(next);
        void loadTranslator(next).then(setTranslator);
      },
    }),
    [translator],
  );
  // Bestimmt auch, ob Schriftzeichen in chinesischer oder japanischer Form erscheinen.
  useEffect(() => {
    // „bar“ kennt kein Browser. Als Spielart von Deutsch trennt er die Silben richtig.
    document.documentElement.lang = language === 'bar' ? 'de-x-bar' : language;
    applyLook(language);
  }, [language]);

  return (
    <I18nContext value={i18n}>
      <Screen />
      <TrophyNote />
      {language === 'de-x-weeb' && (
        <Suspense>
          <WeebLayer />
        </Suspense>
      )}
      {(language === 'bar' || language === 'bs') && (
        <Suspense>
          <FolkLayer key={language} folk={language} />
        </Suspense>
      )}
    </I18nContext>
  );
}

function Screen() {
  const { phase, code, view, connected, device, eventCode } = useLobby();
  const waited = useRef(false);
  const [token, setToken] = useState(resetToken);
  useEffect(() => {
    if (view) waited.current = !view.table;
  }, [view]);
  switch (phase) {
    case 'start':
      if (!token) return <Start />;
      return (
        <Suspense>
          <ResetPassword
            token={token}
            onDone={() => {
              history.replaceState(null, '', '/');
              setToken(null);
            }}
          />
        </Suspense>
      );
    case 'join':
      return code ? <Join key={code} code={code} /> : <Start />;
    case 'resuming':
      return <Resuming />;
    case 'lobby':
      if (!view) return <Resuming />;
      return (
        <>
          {view.table ? (
            <GameScreen key={view.table.game} view={view} table={view.table} connected={connected} fresh={waited.current} />
          ) : (
            <Lobby view={view} connected={connected} />
          )}
          <RevealSheet view={view} />
        </>
      );
    case 'bets':
      return (
        <Suspense>
          <Bets />
        </Suspense>
      );
    case 'events':
      return (
        <Suspense>
          <Evenings />
        </Suspense>
      );
    case 'event':
      return eventCode ? (
        <Suspense>
          <Evening key={eventCode} />
        </Suspense>
      ) : (
        <Start />
      );
    case 'device':
      return view && device ? <Device view={view} info={device} /> : <Start />;
    case 'gone':
    case 'released':
    case 'elsewhere':
    case 'kicked':
    case 'closed':
    case 'blocked':
      return <Ended reason={phase} />;
  }
}
