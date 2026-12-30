import { domAnimation, LazyMotion, MotionConfig } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { I18nContext, pickLanguage, translator } from './i18n/index.ts';
import { useLobby } from './lobby.ts';
import { Lobby } from './screens/Lobby.tsx';
import { Ended, Join, Resuming, Start } from './screens/Simple.tsx';
import { savedLanguage, saveLanguage } from './storage.ts';

export function App() {
  const [language, setLanguage] = useState(() => pickLanguage(savedLanguage(), navigator.languages));
  const i18n = useMemo(
    () => ({
      ...translator(language),
      setLanguage: (next: typeof language) => {
        saveLanguage(next);
        setLanguage(next);
      },
    }),
    [language],
  );
  // Bestimmt auch, ob Schriftzeichen in chinesischer oder japanischer Form erscheinen.
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  return (
    <I18nContext value={i18n}>
      <MotionConfig reducedMotion="user">
        <LazyMotion features={domAnimation} strict>
          <Screen />
        </LazyMotion>
      </MotionConfig>
    </I18nContext>
  );
}

function Screen() {
  const { phase, code, view, connected } = useLobby();
  switch (phase) {
    case 'start':
      return <Start />;
    case 'join':
      return code ? <Join key={code} code={code} /> : <Start />;
    case 'resuming':
      return <Resuming />;
    case 'lobby':
      return view ? <Lobby view={view} connected={connected} /> : <Resuming />;
    case 'gone':
    case 'released':
    case 'elsewhere':
      return <Ended reason={phase} />;
  }
}
