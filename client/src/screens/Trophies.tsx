import { useEffect, useState } from 'react';
import { ADMIN_TITLE, FRIEND_TITLE, rewardOf, TROPHY_IDS, TROPHY_PEOPLE, winsEach, type AccountError, type Look, type Title, type TrophyId, type TrophyState } from 'shared';
import { account } from '../account.ts';
import { useI18n } from '../i18n/index.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { Choice } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';
import { TrophyTile } from '../ui/TrophyTile.tsx';

/** Alle Trophäen und was man davon trägt. Was zählt, entscheidet der Server. */
export function Trophies({ avatar }: { avatar: string }) {
  const { t, number } = useI18n();
  const [state, setState] = useState<TrophyState | null>(null);
  const [error, setError] = useState<AccountError | null>(null);
  useEffect(() => {
    void account.trophies().then((next) => (next ? setState(next) : setError('offline')));
  }, []);
  const problem = error && (
    <p role="alert" className="accProblem">
      {t(`accError.${error}`)}
    </p>
  );
  if (!state) return problem || <p className="muted">{t('accLoading')}</p>;

  const { won, have, people, look, all, friend } = state;
  /** Was man tragen darf. */
  const open = all ? TROPHY_IDS : TROPHY_IDS.filter((id) => id in won);
  const mine = TROPHY_IDS.filter((id) => id in won);
  const wear = (change: Partial<Look>) => {
    const next = { ...look, ...change };
    setState({ ...state, look: next });
    setError(null);
    void account.wear(next).then((failed) => {
      if (!failed) return;
      setState((now) => now && { ...now, look });
      setError(failed);
    });
  };
  const pick = <K extends keyof Look>(key: K, label: string, options: { value: NonNullable<Look[K]>; label: string }[]) =>
    options.length > 0 && (
      <Choice<string>
        label={label}
        value={look[key] ?? ''}
        onChange={(value) => wear({ [key]: value || null })}
        options={[{ value: '', label: t('trNone') }, ...options]}
      />
    );
  const rewards = open.map(rewardOf);
  const frames = rewards.flatMap(({ frame }) => frame ?? []);
  const extra = (id: TrophyId) => {
    const { frame, felt } = rewardOf(id);
    return frame ? `${t('trFrame')} ${t(`frame.${frame}`)}` : felt ? `${t('trCloth')} ${t(`felt.${felt}`)}` : null;
  };
  return (
    <>
      {(open.length > 0 || friend) && (
        <>
          <div className="trophyLook">
            <Avatar seed={avatar} frame={look.frame} size={88} />
            <span>{look.title ? t(`trophy.${look.title}`) : ' '}</span>
          </div>
          <label className="field">
            <span>{t('trName')}</span>
            <select value={look.title ?? ''} onChange={(event) => wear({ title: (event.target.value || null) as Title | null })}>
              <option value="">{t('trNone')}</option>
              {all && <option value={ADMIN_TITLE}>{t(`trophy.${ADMIN_TITLE}`)}</option>}
              {(all || friend) && <option value={FRIEND_TITLE}>{t(`trophy.${FRIEND_TITLE}`)}</option>}
              {open.map((id) => (
                <option key={id} value={id}>
                  {t(`trophy.${id}`)}
                </option>
              ))}
            </select>
          </label>
          {frames.length > 0 && (
            <fieldset className="options">
              <legend>{t('trFrame')}</legend>
              <div className="framePick">
                {[null, ...frames].map((frame) => (
                  <Press kind="side" key={frame} className="framed" aria-pressed={look.frame === frame} onClick={() => wear({ frame })}>
                    <Avatar seed={avatar} frame={frame} size={56} />
                    {t(frame ? `frame.${frame}` : 'trNone')}
                  </Press>
                ))}
              </div>
            </fieldset>
          )}
          {all && <p className="small muted">{t('trAdmin')}</p>}
          {pick('felt', t('trFelt'), rewards.flatMap(({ felt }) => (felt ? [{ value: felt, label: t(`felt.${felt}`) }] : [])))}
        </>
      )}
      {problem}
      <p className="small muted">{t('trNote')}</p>
      {people < TROPHY_PEOPLE && <p>{t('trPeople', { n: TROPHY_PEOPLE, have: people })}</p>}
      <h2>{t('trAll', { n: mine.length, all: TROPHY_IDS.length })}</h2>
      <ul className="trophies">
        {[...mine, ...TROPHY_IDS.filter((id) => !(id in won))].map((id) => {
          const { need } = rewardOf(id);
          const more = extra(id);
          return (
            <li key={id}>
              <TrophyTile id={id} won={id in won} />
              <strong>{t(`trophy.${id}`)}</strong>
              <span className="small muted tabular">{id in won ? t('trWon') : `${number(Math.min(have[id], need))}/${number(need)}`}</span>
              <span className="trophyHow small muted">
                {t(`trHow.${id}`, { n: winsEach(need) })} {more && t('trExtra', { what: more })}
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
}
