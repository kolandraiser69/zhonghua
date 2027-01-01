import type { TrophyId } from 'shared';

const SIGNS: Record<TrophyId, string> = {
  first: '初', winner: '胜', regular: '常', veteran: '百', ten: '十', fifty: '王', curious: '奇', allround: '全',
  circle: '友', party: '满', thinker: '智', shark: '牌', detective: '探', nights: '夜', champion: '冠',
};

export function TrophyTile({ id, won }: { id: TrophyId; won: boolean }) {
  return (
    <span className={won ? 'trophyTile earned' : 'trophyTile'} lang="zh-Hans" aria-hidden>
      {SIGNS[id]}
    </span>
  );
}
