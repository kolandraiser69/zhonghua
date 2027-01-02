import { ArrowsClockwise, GearSix, PaintBrush, UserCircle } from '@phosphor-icons/react';
import { lazy, Suspense, useState } from 'react';
import { cleanName, NAME_MAX } from 'shared';
import { LANGUAGE_IDS, LANGUAGES, useI18n, type Language } from '../i18n/index.ts';
import { setProfile, useProfile } from '../profile.ts';
import { musicOn, setMusic, setSound, soundOn } from '../sound.ts';
import { randomSeed, savedMotion, savedProfile, savedTheme, type Motion, type Theme } from '../storage.ts';
import { setMotion, setTheme } from '../theme.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Choice, Quiet, Sheet } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';

/** Kommt mit dem Zeichner, damit der Start klein bleibt. */
const AvatarEditor = lazy(() => import('../ui/AvatarEditor.tsx').then((f) => ({ default: f.AvatarEditor })));

const AccountSheet = lazy(() => import('./Account.tsx').then((f) => ({ default: f.AccountSheet })));

/** Das Zahnrad oben rechts, auf jedem Screen an derselben Stelle. */
export function SettingsButton() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Press kind="icon" className="quiet gear" aria-label={t('settings')} onClick={() => setOpen(true)}>
        <GearSix size={22} aria-hidden />
      </Press>
      {open && <Settings onClose={() => setOpen(false)} />}
    </>
  );
}

/** Alles gilt sofort und bleibt auf diesem Gerät gespeichert. */
function Settings({ onClose }: { onClose: () => void }) {
  const { t, language, setLanguage } = useI18n();
  const { name, avatar } = useProfile();
  const [text, setText] = useState(name);
  const [editing, setEditing] = useState(false);
  const [inAccount, setInAccount] = useState(false);
  const [theme, pickTheme] = useState(savedTheme);
  const [motion, pickMotion] = useState(savedMotion);
  const [sound, pickSound] = useState(soundOn);
  const [music, pickMusic] = useState(musicOn);

  if (editing) {
    return (
      <Suspense>
        <AvatarEditor avatar={avatar} onChange={(next) => setProfile({ avatar: next })} onClose={() => setEditing(false)} />
      </Suspense>
    );
  }
  if (inAccount) {
    return (
      <Suspense>
        <AccountSheet
          onClose={() => {
            setText(savedProfile().name);
            setInAccount(false);
          }}
        />
      </Suspense>
    );
  }
  return (
    <Sheet title={t('settings')} onClose={onClose}>
      <div className="profile">
        <Avatar seed={avatar} size={72} />
        <div>
          <Quiet icon={ArrowsClockwise} label={t('otherAvatar')} onClick={() => setProfile({ avatar: randomSeed() })} />
          <Quiet icon={PaintBrush} label={t('avatarEdit')} onClick={() => setEditing(true)} />
          <Quiet icon={UserCircle} label={t('account')} onClick={() => setInAccount(true)} />
        </div>
      </div>
      <label className="field">
        <span>{t('yourName')}</span>
        <input
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setProfile({ name: event.target.value });
          }}
          onBlur={() => setText(name)}
          maxLength={NAME_MAX * 2}
          autoComplete="nickname"
          enterKeyHint="done"
        />
      </label>
      {!cleanName(text) && name && <p role="alert">{t('error.nameNeeded')}</p>}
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
      <Choice<Language>
        label={t('language')}
        value={language}
        onChange={setLanguage}
        options={LANGUAGE_IDS.map((id) => ({ value: id, label: LANGUAGES[id].name, lang: id }))}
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
      {sound && (language === 'bar' || language === 'bs') && (
        <Choice
          label={t('music')}
          value={music ? 1 : 0}
          onChange={(next) => {
            setMusic(next === 1);
            pickMusic(next === 1);
          }}
          options={[
            { value: 1, label: t('on') },
            { value: 0, label: t('off') },
          ]}
        />
      )}
    </Sheet>
  );
}
