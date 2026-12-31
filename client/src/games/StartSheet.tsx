import { useState } from 'react';
import { BLANK_GOALS, cleanText, LAST_CARD_RULES, WOLF_EXTRAS, WOLVES_MIN, WORD_LANGUAGES, wolvesFor, type GameId, type LobbyView, type WordLanguage } from 'shared';
import { LANGUAGES, useI18n, wordsOf, type MessageKey } from '../i18n/index.ts';
import { lobby, type Problem } from '../lobby.ts';
import { savedRoles, savedRules, saveRoles, saveRules } from '../storage.ts';
import { Button, Choice, Sheet, Toggle } from '../ui/controls.tsx';

const CLOCKS = [
  { minutes: 0, increment: 0 },
  { minutes: 5, increment: 3 },
  { minutes: 10, increment: 5 },
  { minutes: 30, increment: 0 },
];
/** Beschriftung der Plätze, wenn genau festliegt, wer spielt. Der erste beginnt. */
const SIDES = {
  chess: ['white', 'black'],
  go: ['black', 'white'],
  shogi: ['sente', 'gote'],
  backgammon: ['white', 'black'],
  checkers: ['white', 'black'],
  connect: ['color.r', 'color.y'],
  tictactoe: ['sideX', 'sideO'],
  ships: ['goesFirst', 'goesSecond'],
  mahjong: ['eastStarts', 'south', 'west', 'north'],
} as const satisfies Partial<Record<GameId, readonly MessageKey[]>>;

const sidesOf = (game: GameId): readonly MessageKey[] => (game in SIDES ? SIDES[game as keyof typeof SIDES] : []);

/** Spiele mit fester Mindestzahl. Zuschauer zählen nicht mit. */
const MINIMUM: Partial<Record<GameId, number>> = { clues: 4, impostor: 3, wolves: WOLVES_MIN, blanks: 3 };

/** Einstellungen vor dem Start. Nur der Host sieht sie. */
export function StartSheet({ game, view, onClose }: { game: GameId; view: LobbyView; onClose: () => void }) {
  const { t, number, language } = useI18n();
  const people = [...view.members].sort((a, b) => Number(a.role === 'spectator') - Number(b.role === 'spectator'));
  const sides = sidesOf(game);
  const [seats, setSeats] = useState(() => people.slice(0, sides.length).map((m) => m.id));
  const [first, second] = seats;
  const [small, setSmall] = useState(5);
  const [seconds, setSeconds] = useState(0);
  const [clock, setClock] = useState(0);
  const [size, setSize] = useState(9);
  const [komi, setKomi] = useState(7.5);
  const [theme, setTheme] = useState('');
  const [perPerson, setPerPerson] = useState(1);
  const [length, setLength] = useState(4);
  const [missions, setMissions] = useState(1);
  const [rules, setRules] = useState(savedRules);
  const [words, setWords] = useState<WordLanguage>(wordsOf(language));
  const [goal, setGoal] = useState<number>(5);
  const [ownCards, setOwnCards] = useState(true);
  const [roles, setRoles] = useState(savedRoles);
  const extras = WOLF_EXTRAS.filter((role) => roles.includes(role));
  const [problem, setProblem] = useState<Problem | null>(null);

  // Wer schon auf einem anderen Platz sitzt, tauscht.
  const pick = (index: number, id: string) =>
    setSeats(seats.map((old, i) => (i === index ? id : old === id ? seats[index]! : old)));

  const options = {
    blackjack: {},
    poker: { small, seconds },
    chess: { white: first, black: second, ...CLOCKS[clock] },
    go: { black: first, white: second, size, komi },
    shogi: { sente: first, gote: second },
    mahjong: { players: seats },
    backgammon: { white: first, black: second },
    baccarat: {},
    race: {},
    lastcard: Object.fromEntries(rules.map((rule) => [rule, true])),
    songs: { theme, perPerson },
    clues: { language: words },
    impostor: { language: words },
    wolves: { extras },
    blanks: { goal, own: ownCards },
    world: { missions: missions === 1 },
    checkers: { white: first, black: second },
    connect: { first, second },
    tictactoe: { first, second },
    ships: { first, second },
    code: { length },
    fives: {},
    roulette: {},
    gems: {},
    rings: {},
    chicken: {},
  }[game];
  const players = people.filter((m) => m.role === 'player' && m.connected).length;
  const needed: MessageKey | null =
    game === 'world'
      ? players < 3 || players > 6
        ? 'needThree'
        : null
      : game === 'mahjong'
        ? people.length < 4
          ? 'needFour'
          : null
        : (sides.length > 0 ? people.length : players) < (sides.length > 0 || game === 'lastcard' || game === 'songs' ? 2 : 0)
          ? 'needTwo'
          : null;
  const minimum = MINIMUM[game] ?? 0;
  const tooFew = needed !== null || players < minimum;
  const crowded = game === 'wolves' && wolvesFor(players) + extras.length > players;

  return (
    <Sheet title={t(`game.${game}`)} onClose={onClose}>
      {!tooFew &&
        sides.map((side, i) => (
          <label key={side} className="field">
            <span>{t(side)}</span>
            <select value={seats[i]} onChange={(e) => pick(i, e.target.value)}>
              {people.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
        ))}
      {game === 'poker' && (
        <>
          <Choice
            label={t('blinds')}
            value={small}
            onChange={setSmall}
            options={[5, 10, 25, 50].map((n) => ({ value: n, label: `${n} / ${n * 2}` }))}
          />
          <Choice
            label={t('timer')}
            value={seconds}
            onChange={setSeconds}
            options={[0, 30, 60].map((n) => ({ value: n, label: n ? t('seconds', { n }) : t('off') }))}
          />
        </>
      )}
      {game === 'chess' && !tooFew && (
        <Choice
          label={t('clock')}
          value={clock}
          onChange={setClock}
          options={CLOCKS.map(({ minutes, increment }, i) => ({
            value: i,
            label: !minutes
              ? t('off')
              : increment
                ? t('minutesPlus', { n: minutes, s: increment })
                : t('minutes', { n: minutes }),
          }))}
        />
      )}
      {game === 'go' && !tooFew && (
        <>
          <Choice
            label={t('size')}
            value={size}
            onChange={setSize}
            options={[9, 13, 19].map((n) => ({ value: n, label: `${n} × ${n}` }))}
          />
          <Choice
            label={t('komi')}
            value={komi}
            onChange={setKomi}
            options={[0, 0.5, 5.5, 6.5, 7, 7.5].map((n) => ({ value: n, label: number(n) }))}
          />
        </>
      )}
      {game === 'songs' && !tooFew && (
        <>
          <label className="field">
            <span>{t('songTheme')}</span>
            <input maxLength={60} value={theme} onChange={(e) => setTheme(e.target.value)} />
          </label>
          <Choice
            label={t('songPerPerson')}
            value={perPerson}
            onChange={setPerPerson}
            options={[1, 2].map((n) => ({ value: n, label: number(n) }))}
          />
        </>
      )}
      {game === 'lastcard' && !tooFew && (
        <div className="stack" role="group" aria-label={t('lcRules')}>
          <p className="small muted">{t('lcRules')}</p>
          {LAST_CARD_RULES.map((rule) => (
            <Toggle
              key={rule}
              label={t(`lcRule.${rule}`)}
              text={t(`lcRuleText.${rule}`)}
              on={rules.includes(rule)}
              onChange={(on) => {
                const next = on ? [...rules, rule] : rules.filter((r) => r !== rule);
                saveRules(next);
                setRules(next);
              }}
            />
          ))}
        </div>
      )}
      {(game === 'clues' || game === 'impostor') && !tooFew && (
        <Choice
          label={t('wordLanguage')}
          value={words}
          onChange={setWords}
          options={WORD_LANGUAGES.map((id) => ({ value: id, label: LANGUAGES[id].name, lang: id }))}
        />
      )}
      {game === 'blanks' && !tooFew && (
        <>
          {wordsOf(language) !== 'de' && <p>{t('bkGerman')}</p>}
          <Choice label={t('bkGoal')} value={goal} onChange={setGoal} options={BLANK_GOALS.map((n) => ({ value: n, label: number(n) }))} />
          <Toggle label={t('bkOwnToggle')} text={t('bkOwnText')} on={ownCards} onChange={setOwnCards} />
        </>
      )}
      {game === 'wolves' && !tooFew && (
        <div className="stack" role="group" aria-label={t('wwRoles')}>
          <p className="small muted">{t('wwCount', { n: wolvesFor(players) })}</p>
          {WOLF_EXTRAS.map((role) => (
            <Toggle
              key={role}
              label={t(`wwRole.${role}`)}
              text={t(`wwRoleText.${role}`)}
              on={roles.includes(role)}
              onChange={(on) => {
                const next = on ? [...roles, role] : roles.filter((r) => r !== role);
                saveRoles(next);
                setRoles(next);
              }}
            />
          ))}
          {crowded && <p role="alert">{t('wwTooMany', { n: players })}</p>}
        </div>
      )}
      {game === 'code' && (
        <Choice
          label={t('cdLength')}
          value={length}
          onChange={setLength}
          options={[4, 5].map((n) => ({ value: n, label: number(n) }))}
        />
      )}
      {game === 'world' && !tooFew && (
        <Choice
          label={t('wmGoal')}
          value={missions}
          onChange={setMissions}
          options={[
            { value: 1, label: t('wmMissions') },
            { value: 0, label: t('wmWholeWorld') },
          ]}
        />
      )}
      {(tooFew || problem) && <p role="alert">{needed ? t(needed) : tooFew ? t('needPlayers', { n: minimum }) : t(`error.${problem!}`)}</p>}
      {!tooFew && (
        <Button
          main
          busy={(game === 'songs' && !cleanText(theme, 60)) || crowded}
          onClick={() => void lobby.startGame(options).then((result) => (result ? setProblem(result) : onClose()))}
        >
          {t('startGame')}
        </Button>
      )}
    </Sheet>
  );
}
