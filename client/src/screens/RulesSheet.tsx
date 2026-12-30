import { useEffect, useState } from 'react';
import { LAST_CARD_RULES, type GameId, type LastCardRules } from 'shared';
import { LANGUAGES, useI18n } from '../i18n/index.ts';
import type { Rules } from '../i18n/rules/de.ts';
import { Sheet } from '../ui/controls.tsx';

interface RulesSheetProps {
  game: GameId;
  /** Eingeschaltete Sonderregeln der laufenden Partie. */
  extra?: LastCardRules | undefined;
  onClose: () => void;
}

export function RulesSheet({ game, extra, onClose }: RulesSheetProps) {
  const { t, language } = useI18n();
  const [rules, setRules] = useState<Rules | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    LANGUAGES[language]
      .rules()
      .then((all) => active && setRules(all))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [language]);
  return (
    <Sheet title={`${t('rules')}: ${t(`game.${game}`)}`} onClose={onClose}>
      {failed && <p role="alert">{t('error.offline')}</p>}
      <div className="rules">
        {rules?.[game].map(([title, text]) => (
          <section key={title}>
            <h3>{title}</h3>
            <p className="read">{text}</p>
          </section>
        ))}
        {game === 'lastcard' &&
          LAST_CARD_RULES.map((rule) => (
            <section key={rule}>
              <h3>
                {t(`lcRule.${rule}`)} <span className="muted">({extra?.[rule] ? t('on') : extra ? t('off') : t('lcOptional')})</span>
              </h3>
              <p className="read">{t(`lcRuleText.${rule}`)}</p>
            </section>
          ))}
      </div>
    </Sheet>
  );
}
