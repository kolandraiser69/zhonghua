import { useState } from 'react';
import { useI18n } from '../i18n/index.ts';
import { codeOf, colorOf, countOf, draw, hasHeadwear, isNone, lookOf, type Part } from './avatarDrawing.ts';
import { Button, Sheet } from './controls.tsx';
import { Option, Press } from './Press.tsx';

/** Reihenfolge der Reiter. Farben stehen direkt über den Formen, zu denen sie gehören. */
const TABS = {
  hair: ['hairColor', 'headwearColor', 'hair'],
  face: ['skin', 'head', 'nose', 'details'],
  eyes: ['eyes', 'eyebrows'],
  mouth: ['mouth', 'facialHair'],
  extras: ['glassesColor', 'glasses', 'earrings'],
  clothes: ['clothesColor', 'clothes'],
} as const satisfies Record<string, readonly Part[]>;
type Tab = keyof typeof TABS;

interface AvatarEditorProps {
  avatar: string;
  onChange: (avatar: string) => void;
  onClose: () => void;
}

export function AvatarEditor({ avatar, onChange, onClose }: AvatarEditorProps) {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>('hair');
  const look = lookOf(avatar);
  const parts = TABS[tab].filter(
    (part) =>
      (part !== 'headwearColor' || hasHeadwear(look)) && (part !== 'glassesColor' || !isNone('glasses', look.glasses)),
  );
  return (
    <Sheet title={t('avatarEdit')} onClose={onClose}>
      <div className="avatarEditor">
        <img className="avatar" src={draw(avatar, 112)} width={112} height={112} alt="" />
        <div className="options" role="group" aria-label={t('avatarEdit')}>
          {(Object.keys(TABS) as Tab[]).map((id) => (
            <Option key={id} on={id === tab} onClick={() => setTab(id)}>
              {t(`avatar.${id}`)}
            </Option>
          ))}
        </div>
      </div>
      <div className="avatarParts">
        {parts.map((part) => (
          <div key={part} className={colorOf(part, 0) ? 'swatches' : 'looks'} role="group" aria-label={t(`avatar.${tab}`)}>
            {Array.from({ length: countOf(part) }, (_, i) => {
              const next = codeOf({ ...look, [part]: i });
              const color = colorOf(part, i);
              return (
                <Press
                  kind="play"
                  key={i}
                  aria-pressed={look[part] === i}
                  aria-label={isNone(part, i) ? t('avatar.none') : `${t(`avatar.${tab}`)} ${i + 1}`}
                  onClick={() => onChange(next)}
                >
                  {color ? (
                    <svg viewBox="0 0 32 32" aria-hidden>
                      <circle cx="16" cy="16" r="15" fill={color} />
                    </svg>
                  ) : (
                    <img className="avatar" src={draw(next, 64)} width={64} height={64} alt="" />
                  )}
                </Press>
              );
            })}
          </div>
        ))}
      </div>
      <Button main onClick={onClose}>
        {t('avatarDone')}
      </Button>
    </Sheet>
  );
}
