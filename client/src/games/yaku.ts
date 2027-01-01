import type { Yaku } from 'shared';
import type { Language } from '../i18n/index.ts';

/** Die Wertungen beim Riichi heißen überall japanisch. Chinesisch und Japanisch bekommen ihre eigenen Zeichen. */
const NAMES: Record<Yaku, readonly [latin: string, ja: string, zh: string]> = {
  riichi: ['Riichi', '立直', '立直'],
  doubleRiichi: ['Doppel-Riichi', 'ダブル立直', '两立直'],
  ippatsu: ['Ippatsu', '一発', '一发'],
  tsumo: ['Menzen Tsumo', '門前清自摸和', '门前清自摸和'],
  pinfu: ['Pinfu', '平和', '平和'],
  tanyao: ['Tanyao', '断么九', '断幺九'],
  iipeikou: ['Iipeikou', '一盃口', '一杯口'],
  yakuhai: ['Yakuhai', '役牌', '役牌'],
  rinshan: ['Rinshan', '嶺上開花', '岭上开花'],
  chankan: ['Chankan', '槍槓', '抢杠'],
  haitei: ['Haitei', '海底摸月', '海底摸月'],
  houtei: ['Houtei', '河底撈魚', '河底捞鱼'],
  sanshoku: ['Sanshoku', '三色同順', '三色同顺'],
  sanshokudoukou: ['Sanshoku Doukou', '三色同刻', '三色同刻'],
  ittsu: ['Ittsu', '一気通貫', '一气通贯'],
  toitoi: ['Toitoi', '対々和', '对对和'],
  sanankou: ['Sanankou', '三暗刻', '三暗刻'],
  sankantsu: ['Sankantsu', '三槓子', '三杠子'],
  chiitoitsu: ['Chiitoitsu', '七対子', '七对子'],
  chanta: ['Chanta', '混全帯么九', '混全带幺九'],
  honroutou: ['Honroutou', '混老頭', '混老头'],
  shousangen: ['Shousangen', '小三元', '小三元'],
  honitsu: ['Honitsu', '混一色', '混一色'],
  junchan: ['Junchan', '純全帯么九', '纯全带幺九'],
  ryanpeikou: ['Ryanpeikou', '二盃口', '二杯口'],
  chinitsu: ['Chinitsu', '清一色', '清一色'],
  dora: ['Dora', 'ドラ', '宝牌'],
  ura: ['Ura-Dora', '裏ドラ', '里宝牌'],
  kokushi: ['Kokushi Musou', '国士無双', '国士无双'],
  suuankou: ['Suuankou', '四暗刻', '四暗刻'],
  daisangen: ['Daisangen', '大三元', '大三元'],
  shousuushii: ['Shousuushii', '小四喜', '小四喜'],
  daisuushii: ['Daisuushii', '大四喜', '大四喜'],
  tsuuiisou: ['Tsuuiisou', '字一色', '字一色'],
  chinroutou: ['Chinroutou', '清老頭', '清老头'],
  ryuuiisou: ['Ryuuiisou', '緑一色', '绿一色'],
  suukantsu: ['Suukantsu', '四槓子', '四杠子'],
  chuuren: ['Chuuren Poutou', '九蓮宝燈', '九莲宝灯'],
  tenhou: ['Tenhou', '天和', '天和'],
  chiihou: ['Chiihou', '地和', '地和'],
};

export const isYaku = (kind: string): kind is Yaku => kind in NAMES;
export const yakuName = (kind: Yaku, language: Language): string => NAMES[kind][language === 'ja' ? 1 : language === 'zh-Hans' ? 2 : 0];
