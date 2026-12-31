import { useEffect, useMemo, useRef, useState } from 'react';
import { GameScreen } from './games/GameScreen.tsx';
import { I18nContext, loadTranslator, type Language, type Translator } from './i18n/index.ts';
import { useLobby } from './lobby.ts';
import { Lobby } from './screens/Lobby.tsx';
import { Device } from './screens/Device.tsx';
import { Ended, Join, Resuming, Start } from './screens/Simple.tsx';
import { saveLanguage } from './storage.ts';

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
    document.documentElement.lang = language;
  }, [language]);

  return (
    <I18nContext value={i18n}>
      <Screen />
    </I18nContext>
  );
}

function Screen() {
  const { phase, code, view, connected, device } = useLobby();
  const waited = useRef(false);
  useEffect(() => {
    if (view) waited.current = !view.table;
  }, [view]);
  switch (phase) {
    case 'start':
      return <Start />;
    case 'join':
      return code ? <Join key={code} code={code} /> : <Start />;
    case 'resuming':
      return <Resuming />;
    case 'lobby':
      if (!view) return <Resuming />;
      return view.table ? (
        <GameScreen key={view.table.game} view={view} table={view.table} connected={connected} fresh={waited.current} />
      ) : (
        <Lobby view={view} connected={connected} />
      );
    case 'device':
      return view && device ? <Device view={view} info={device} /> : <Start />;
    case 'gone':
    case 'released':
    case 'elsewhere':
      return <Ended reason={phase} />;
  }
}
