import { HandsClapping, Heart, HourglassMedium, Lightning, Smiley, SmileySad, type Icon } from '@phosphor-icons/react';
import type { Reaction } from 'shared';

export const REACTION_ICONS: Record<Reaction, Icon> = {
  bravo: HandsClapping,
  haha: Smiley,
  wow: Lightning,
  pity: SmileySad,
  thanks: Heart,
  hurry: HourglassMedium,
};
