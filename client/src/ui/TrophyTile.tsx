import type { TrophyId } from 'shared';

const SIGNS: Record<TrophyId, string> = {
  first: '初', winner: '胜', regular: '常', veteran: '百', ten: '十', fifty: '王', curious: '奇', allround: '全',
  circle: '友', party: '满', thinker: '智', shark: '牌', detective: '探', nights: '夜', champion: '冠',
  hundred: '霸', marathon: '跑', eternal: '永', tourist: '游', master: '师', crowd: '众', rival: '敌', weekend: '周', faithful: '恒', early: '晨', midnight: '月',
  evening: '会', streak: '连', comeback: '反', brave: '勇', peace: '和', duel: '双', king: '尊', general: '将', puzzler: '谜', dragon: '龙', stammtisch: '酒',
  dice: '骰', liar: '谎', artist: '画', sailor: '船', tycoon: '富', gambler: '赌', jackpot: '财', tipster: '猜', oracle: '神',
};

export function TrophyTile({ id, won }: { id: TrophyId; won: boolean }) {
  return (
    <span className={won ? 'trophyTile earned' : 'trophyTile'} lang="zh-Hans" aria-hidden>
      {SIGNS[id]}
    </span>
  );
}
