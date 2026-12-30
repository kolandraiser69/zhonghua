import { useState } from 'react';
import { useI18n } from '../i18n/index.ts';
import { setSound, soundOn } from '../sound.ts';
import { savedMotion, savedTheme, type Motion, type Theme } from '../storage.ts';
import { setMotion, setTheme } from '../theme.ts';
import { Choice } from '../ui/controls.tsx';

/** Gilt nur auf diesem Gerät. */
export function Preferences() {
  const { t } = useI18n();
  const [theme, pickTheme] = useState(savedTheme);
  const [motion, pickMotion] = useState(savedMotion);
  const [sound, pickSound] = useState(soundOn);
  return (
    <>
      <Choice<Theme>
        label={t('theme')}
        value={theme}
        onChange={(next) => {
          setTheme(next);
          pickTheme(next);
        }}
        options={[
          { value: 'auto', label: t('themeAuto') },
          { value: 'light', label: t('themeLight') },
          { value: 'dark', label: t('themeDark') },
        ]}
      />
      <Choice<Motion>
        label={t('motion')}
        value={motion}
        onChange={(next) => {
          setMotion(next);
          pickMotion(next);
        }}
        options={[
          { value: 'auto', label: t('themeAuto') },
          { value: 'on', label: t('on') },
          { value: 'off', label: t('off') },
        ]}
      />
      <Choice
        label={t('sound')}
        value={sound ? 1 : 0}
        onChange={(next) => {
          setSound(next === 1);
          pickSound(next === 1);
        }}
        options={[
          { value: 1, label: t('on') },
          { value: 0, label: t('off') },
        ]}
      />
    </>
  );
}
