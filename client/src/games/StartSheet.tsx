import { useState } from 'react';
import { BEAN_LENGTHS, ISLES_MODES, ISLES_SEATS, LIFE_MAX, type IslesMode, CHASE_MAX, CHASE_MIN, WIRE_LEVELS, WIRES_MAX, WIRES_MIN, type WireLevel, DRAKE_LENGTHS, drakeRounds, DRAKES_MAX, DRAKES_MIN, type DrakeLength, FEVER_LENGTHS, FEVER_MINUTES, FEVER_STEPS, PABLO_GOALS, THREAD_LENGTHS, THREAD_MAX, THREAD_MIN, PABLO_MAX, PABLO_MIN, CANASTA_GOALS, MAHJONG_VARIANTS, type MahjongVariant, SKAT_ROUNDS, WATTEN_GOALS, BLANK_GOALS, cleanText, HALMA_MAX, JADE_MAX, JADE_MIN, LOCK_LANGUAGES, LOCK_MODES, SUDOKU_LEVELS, LAST_CARD_RULES, LUDO_MAX, MIST_MAX, MIST_TALE_IDS, PAIR_COUNTS, STREET_ROUNDS, STREETS_MAX, WOLF_EXTRAS, WOLVES_MIN, WORD_LANGUAGES, wolvesFor, type GameId, type LobbyView, type LockLanguage, type LockMode, type MistTaleId, type SudokuLevel, type WordLanguage } from 'shared';
import { LANGUAGES, useI18n, wordsOf, type MessageKey } from '../i18n/index.ts';
import { lobby, type Problem } from '../lobby.ts';
import { savedRoles, savedRules, saveRoles, saveRules } from '../storage.ts';
import { Button, Choice, Sheet, Toggle } from '../ui/controls.tsx';
import { PartyOptions, type PartyGame } from './PartyOptions.tsx';

const TEMPOS = {
  none: { minutes: 0, increment: 0 },
  bullet: { minutes: 1, increment: 0 },
  blitz: { minutes: 3, increment: 2 },
  rapid: { minutes: 10, increment: 5 },
} as const;
type Tempo = keyof typeof TEMPOS | 'own';
/** Beschriftung der Plätze, wenn genau festliegt, wer spielt. Der erste beginnt. */
const SIDES = {
  chess: ['white', 'black'],
  go: ['black', 'white'],
  shogi: ['sente', 'gote'],
  backgammon: ['white', 'black'],
  checkers: ['white', 'black'],
  mill: ['white', 'black'],
  xiangqi: ['color.r', 'black'],
  lantern: ['white', 'black'],
  connect: ['color.r', 'color.y'],
  tictactoe: ['sideX', 'sideO'],
  ships: ['goesFirst', 'goesSecond'],
  mahjong: ['eastStarts', 'south', 'west', 'north'],
} as const satisfies Partial<Record<GameId, readonly MessageKey[]>>;

const sidesOf = (game: GameId): readonly MessageKey[] => (game in SIDES ? SIDES[game as keyof typeof SIDES] : []);

/** Spiele mit fester Mindestzahl. Zuschauer zählen nicht mit. */
const MINIMUM: Partial<Record<GameId, number>> = { clues: 4, impostor: 3, wolves: WOLVES_MIN, blanks: 3, halma: 2, ludo: 2, pairs: 2, sketch: 2, doodles: 3, tales: 2, songspy: 3, city: 2, whoami: 2, bluff: 3, memes: 3, beans: 2, streets: 2, mist: 2, jade: JADE_MIN, watten: 2, skat: 3, canasta: 2, drakes: DRAKES_MIN, pablo: PABLO_MIN, thread: THREAD_MIN, wires: WIRES_MIN, chase: CHASE_MIN, isles: 2, life: 2 };
const isParty = (game: GameId): game is PartyGame => game === 'sketch' || game === 'doodles' || game === 'tales' || game === 'city' || game === 'fortune' || game === 'bluff' || game === 'flags' || game === 'runes' || game === 'memes';
const MAXIMUM: Partial<Record<GameId, number>> = { halma: HALMA_MAX, ludo: LUDO_MAX, streets: STREETS_MAX, mist: MIST_MAX, jade: JADE_MAX, watten: 4, skat: 4, canasta: 4, drakes: DRAKES_MAX, pablo: PABLO_MAX, thread: THREAD_MAX, wires: WIRES_MAX, chase: CHASE_MAX, isles: 6, life: LIFE_MAX };

/** Einstellungen vor dem Start. Nur der Host sieht sie. */
export function StartSheet({ game, view, onClose }: { game: GameId; view: LobbyView; onClose: () => void }) {
  const { t, number, language } = useI18n();
  const people = [...view.members].sort((a, b) => Number(a.role === 'spectator') - Number(b.role === 'spectator'));
  const playing = people.filter((m) => m.role === 'player' && m.connected);
  const players = playing.length;
  const sides = sidesOf(game);
  const [seats, setSeats] = useState(() => people.slice(0, sides.length).map((m) => m.id));
  const [first, second] = seats;
  const [small, setSmall] = useState(5);
  const [seconds, setSeconds] = useState(0);
  const [tempo, setTempo] = useState<Tempo>('none');
  const [ownClock, setOwnClock] = useState({ minutes: 5, increment: 0 });
  const [shuffled, setShuffled] = useState(false);
  const [pairCount, setPairCount] = useState<number>(12);
  const [beanLength, setBeanLength] = useState<number>(2);
  const [streetRounds, setStreetRounds] = useState<number>(15);
  const [lockMode, setLockMode] = useState<LockMode>('race');
  const [lockWords, setLockWords] = useState<LockLanguage>('de');
  const [level, setLevel] = useState<SudokuLevel>('easy');
  const [mahjong, setMahjong] = useState<MahjongVariant>('hk');
  const [mahjongSeats, setMahjongSeats] = useState<number>(4);
  const [wattenGoal, setWattenGoal] = useState<number>(11);
  const [skatRounds, setSkatRounds] = useState<number>(1);
  const [canastaGoal, setCanastaGoal] = useState<number>(5000);
  const [wireLevel, setWireLevel] = useState<WireLevel>('easy');
  const [islesMode, setIslesMode] = useState<IslesMode>('base');
  const [phantom, setPhantom] = useState('');
  // Es passen nur Varianten für so viele Personen, darum kann die gewählte wegfallen.
  const islesModes = ISLES_MODES.filter((id) => players >= ISLES_SEATS[id][0] && players <= ISLES_SEATS[id][1]);
  const islesVariant = islesModes.includes(islesMode) ? islesMode : (islesModes[0] ?? 'base');
  const [drakeLength, setDrakeLength] = useState<DrakeLength>('short');
  const [pabloGoal, setPabloGoal] = useState<number>(6);
  const [threadLength, setThreadLength] = useState<number>(3);
  const [feverStages, setFeverStages] = useState<number>(4);
  const [feverMinutes, setFeverMinutes] = useState<number>(0);
  const [partner, setPartner] = useState<string | null>(null);
  const [party, setParty] = useState<Record<string, unknown> | null>(null);
  const [size, setSize] = useState(9);
  const [komi, setKomi] = useState(7.5);
  const [theme, setTheme] = useState('');
  const [perPerson, setPerPerson] = useState(game === 'songspy' ? 2 : 1);
  const [length, setLength] = useState(4);
  const [missions, setMissions] = useState(1);
  const [rules, setRules] = useState(savedRules);
  const [words, setWords] = useState<WordLanguage>(wordsOf(language));
  const [goal, setGoal] = useState<number>(5);
  const [ownCards, setOwnCards] = useState(true);
  const [roles, setRoles] = useState(savedRoles);
  /** An einem Gerät kann niemand dazwischenwerfen, und eigene Karten schreiben alle gleichzeitig. */
  const oneDevice = view.code === '';
  const extras = WOLF_EXTRAS.filter((role) => roles.includes(role));
  const [lead, setLead] = useState(view.hostId);
  const [tale, setTale] = useState<MistTaleId | ''>('bell');
  const [problem, setProblem] = useState<Problem | null>(null);

  // Wer schon auf einem anderen Platz sitzt, tauscht.
  const pick = (index: number, id: string) =>
    setSeats(seats.map((old, i) => (i === index ? id : old === id ? seats[index]! : old)));

  /** Mahjong geht zu viert oder zu zweit, alles andere mit allen Seiten. */
  const table = game === 'mahjong' ? (people.length >= 4 ? mahjongSeats : 2) : sides.length;

  const options = {
    blackjack: {},
    poker: { small, seconds },
    chess: { white: first, black: second, ...(tempo === 'own' ? ownClock : TEMPOS[tempo]), shuffled },
    go: { black: first, white: second, size, komi },
    shogi: { sente: first, gote: second },
    mahjong: { players: seats.slice(0, table), variant: mahjong },
    backgammon: { white: first, black: second },
    baccarat: {},
    race: {},
    lastcard: Object.fromEntries(rules.filter((rule) => !oneDevice || rule !== 'jump').map((rule) => [rule, true])),
    songs: { theme, perPerson },
    clues: { language: words },
    impostor: { language: words },
    wolves: { extras },
    blanks: { goal, own: ownCards && !oneDevice },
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
    pegs: {},
    mill: { white: first, black: second },
    xiangqi: { white: first, black: second },
    lantern: { white: first, black: second },
    halma: {},
    ludo: {},
    pairs: { count: pairCount },
    sketch: party,
    doodles: party,
    tales: party,
    songspy: { language: words, perPerson },
    city: party,
    fortune: party,
    whoami: {},
    bluff: party,
    flags: party,
    runes: party,
    memes: party,
    beans: { length: beanLength },
    streets: { rounds: streetRounds },
    mist: { lead, tale: tale || null },
    lock: { mode: lockMode, language: lockWords },
    sudoku: { level },
    jade: {},
    watten: { goal: wattenGoal, partner },
    skat: { rounds: skatRounds },
    canasta: { goal: canastaGoal, partner },
    drakes: { length: drakeLength },
    pablo: { goal: pabloGoal },
    thread: { length: threadLength },
    fever: { stages: feverStages, minutes: feverMinutes },
    wires: { level: wireLevel },
    chase: { phantom: phantom || null },
    isles: { mode: islesVariant },
    life: {},
  }[game];
  const needed: MessageKey | null =
    game === 'world'
      ? players < 3 || players > 6
        ? 'needThree'
        : null
      : game === 'mahjong'
        ? people.length < 2
          ? 'needTwo'
          : null
        : (sides.length > 0 ? people.length : players) < (sides.length > 0 || game === 'lastcard' || game === 'songs' ? 2 : 0)
          ? 'needTwo'
          : null;
  const minimum = MINIMUM[game] ?? 0;
  const maximum = MAXIMUM[game] ?? Infinity;
  const tooMany = players > maximum;
  const tooFew = needed !== null || players < minimum || tooMany;
  const crowded = game === 'wolves' && wolvesFor(players) + extras.length > players;

  return (
    <Sheet title={t(`game.${game}`)} onClose={onClose}>
      {!tooFew &&
        sides.slice(0, table).map((side, i) => (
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
        <>
          <Choice
            label={t('clock')}
            value={tempo}
            onChange={setTempo}
            options={[
              { value: 'none', label: t('off') },
              { value: 'bullet', label: 'Bullet 1+0' },
              { value: 'blitz', label: 'Blitz 3+2' },
              { value: 'rapid', label: 'Rapid 10+5' },
              { value: 'own', label: t('chOwn') },
            ]}
          />
          {tempo === 'own' && (
            <>
              <Choice
                label={t('chMinutes')}
                value={ownClock.minutes}
                onChange={(minutes) => setOwnClock({ ...ownClock, minutes })}
                options={[1, 2, 3, 5, 10, 15, 30, 60].map((n) => ({ value: n, label: number(n) }))}
              />
              <Choice
                label={t('chIncrement')}
                value={ownClock.increment}
                onChange={(increment) => setOwnClock({ ...ownClock, increment })}
                options={[0, 1, 2, 3, 5, 10, 15, 30].map((n) => ({ value: n, label: number(n) }))}
              />
            </>
          )}
          <Toggle label="Chess960" text={t('ch960')} on={shuffled} onChange={setShuffled} />
        </>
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
        </>
      )}
      {game === 'lastcard' && !tooFew && (
        <div className="stack" role="group" aria-label={t('lcRules')}>
          <p className="small muted">{t('lcRules')}</p>
          {LAST_CARD_RULES.filter((rule) => !oneDevice || rule !== 'jump').map((rule) => (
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
      {(game === 'clues' || game === 'impostor' || game === 'songspy') && !tooFew && (
        <Choice
          label={t('wordLanguage')}
          value={words}
          onChange={setWords}
          options={WORD_LANGUAGES.map((id) => ({ value: id, label: LANGUAGES[id].name, lang: id }))}
        />
      )}
      {(game === 'songs' || game === 'songspy') && !tooFew && (
        <Choice label={t('songPerPerson')} value={perPerson} onChange={setPerPerson} options={[1, 2].map((n) => ({ value: n, label: number(n) }))} />
      )}
      {game === 'blanks' && !tooFew && (
        <>
          {wordsOf(language) !== 'de' && <p>{t('bkGerman')}</p>}
          <Choice label={t('bkGoal')} value={goal} onChange={setGoal} options={BLANK_GOALS.map((n) => ({ value: n, label: number(n) }))} />
          {!oneDevice && <Toggle label={t('bkOwnToggle')} text={t('bkOwnText')} on={ownCards} onChange={setOwnCards} />}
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
      {isParty(game) && !tooFew && <PartyOptions game={game} names={people.filter((m) => m.role === 'player').map((m) => m.name)} onChange={setParty} />}
      {game === 'beans' && !tooFew && (
        <Choice label={t('bnLength')} value={beanLength} onChange={setBeanLength} options={BEAN_LENGTHS.map((n) => ({ value: n, label: t(`bnLength.${n}`) }))} />
      )}
      {game === 'streets' && !tooFew && (
        <Choice
          label={t('stEndAfter')}
          value={streetRounds}
          onChange={setStreetRounds}
          options={STREET_ROUNDS.map((n) => ({ value: n, label: n ? t('stRounds', { n }) : t('stToTheEnd') }))}
        />
      )}
      {game === 'mist' && !tooFew && (
        <>
        <label className="field">
          <span>{t('mistWhoLeads')}</span>
          <select value={lead} onChange={(e) => setLead(e.target.value)}>
            {people
              .filter((m) => m.role === 'player')
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
          </select>
        </label>
        <Choice
          label={t('mistTale')}
          value={tale}
          onChange={setTale}
          options={[...MIST_TALE_IDS.map((id) => ({ value: id, label: t(`mistTale.${id}`) })), { value: '' as const, label: t('mistTale.none') }]}
        />
        <p className="muted">{t(`mistTaleText.${tale || 'none'}`)}</p>
        {tale && wordsOf(language) !== 'de' && <p>{t('mistGerman')}</p>}
        </>
      )}
      {game === 'mahjong' && !tooFew && (
        <>
          {people.length >= 4 && (
            <Choice label={t('isPeople')} value={mahjongSeats} onChange={setMahjongSeats} options={[2, 4].map((n) => ({ value: n, label: number(n) }))} />
          )}
          <Choice label={t('mjVariant')} value={mahjong} onChange={setMahjong} options={MAHJONG_VARIANTS.map((v) => ({ value: v, label: t(`mjVariant.${v}`) }))} />
          <p className="small muted">{t(`mjAbout.${mahjong}`)}</p>
          {table === 2 && <p className="small muted">{t(`mjDuel.${mahjong}`)}</p>}
        </>
      )}
      {(game === 'watten' || game === 'canasta') && !tooFew && (
        <>
          <Choice
            label={t('cgGoal')}
            value={game === 'watten' ? wattenGoal : canastaGoal}
            onChange={game === 'watten' ? setWattenGoal : setCanastaGoal}
            options={(game === 'watten' ? WATTEN_GOALS : CANASTA_GOALS).map((n) => ({ value: n, label: number(n) }))}
          />
          {players === 4 && (
            <label className="field">
              <span>{t('cgPartnerOf', { name: playing[0]!.name })}</span>
              <select value={partner ?? playing[2]!.id} onChange={(e) => setPartner(e.target.value)}>
                {playing.slice(1).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      )}
      {game === 'wires' && !tooFew && (
        <>
          <Choice label={t('sdLevel')} value={wireLevel} onChange={setWireLevel} options={WIRE_LEVELS.map((id) => ({ value: id, label: t(`sdLevel.${id}`) }))} />
          <p className="small muted">{t(`wrLevel.${wireLevel}`)}</p>
        </>
      )}
      {game === 'isles' && !tooFew && (
        <>
          <Choice label={t('isMode')} value={islesVariant} onChange={setIslesMode} options={islesModes.map((id) => ({ value: id, label: t(`isMode.${id}`) }))} />
          <p className="small muted">{t(`isModeText.${islesVariant}`)}</p>
          {islesVariant !== 'big' && <p className="small muted">{t('isModeNeed')}</p>}
        </>
      )}
      {game === 'chase' && !tooFew && (
        <label className="field">
          <span>{t('phWho')}</span>
          <select value={phantom} onChange={(e) => setPhantom(e.target.value)}>
            <option value="">{t('phRandom')}</option>
            {playing.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {game === 'drakes' && !tooFew && (
        <Choice label={t('drLength')} value={drakeLength} onChange={setDrakeLength} options={DRAKE_LENGTHS.map((id) => ({ value: id, label: t(`drLength.${id}`, { n: drakeRounds(players, id).length }) }))} />
      )}
      {game === 'pablo' && !tooFew && (
        <Choice label={t('pbGoal')} value={pabloGoal} onChange={setPabloGoal} options={PABLO_GOALS.map((n) => ({ value: n, label: number(n) }))} />
      )}
      {game === 'thread' && !tooFew && (
        <Choice label={t('zfLength')} value={threadLength} onChange={setThreadLength} options={THREAD_LENGTHS.map((n) => ({ value: n, label: t(n === 3 ? 'zfShort' : 'zfFull', { n }) }))} />
      )}
      {game === 'fever' && (
        <>
          <Choice label={t('fvLength')} value={feverStages} onChange={setFeverStages} options={FEVER_LENGTHS.map((n) => ({ value: n, label: t('fvHurdles', { n: n * FEVER_STEPS }) }))} />
          <Choice label={t('fvTime')} value={feverMinutes} onChange={setFeverMinutes} options={FEVER_MINUTES.map((n) => ({ value: n, label: n === 0 ? t('fvNoTime') : t('fvMinutes', { n }) }))} />
        </>
      )}
      {game === 'skat' && !tooFew && (
        <Choice label={t('skRounds')} value={skatRounds} onChange={setSkatRounds} options={SKAT_ROUNDS.map((n) => ({ value: n, label: t('skDeals', { n: n * players }) }))} />
      )}
      {game === 'pairs' && !tooFew && (
        <Choice
          label={t('prCount')}
          value={pairCount}
          onChange={setPairCount}
          options={PAIR_COUNTS.map((n) => ({ value: n, label: number(n) }))}
        />
      )}
      {game === 'lock' && (
        <>
          <Choice label={t('lkMode')} value={lockMode} onChange={setLockMode} options={LOCK_MODES.map((id) => ({ value: id, label: t(`lkMode.${id}`) }))} />
          <p className="muted">{t(lockMode === 'race' ? 'lkRaceText' : 'lkDailyText')}</p>
          <Choice label={t('lkWords')} value={lockWords} onChange={setLockWords} options={LOCK_LANGUAGES.map((id) => ({ value: id, label: { de: 'Deutsch', en: 'English' }[id], lang: id }))} />
        </>
      )}
      {game === 'sudoku' && (
        <Choice label={t('sdLevel')} value={level} onChange={setLevel} options={SUDOKU_LEVELS.map((id) => ({ value: id, label: t(`sdLevel.${id}`) }))} />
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
      {(tooFew || problem) && <p role="alert">{needed ? t(needed) : tooMany ? t('needFewer', { n: maximum }) : tooFew ? t('needPlayers', { n: minimum }) : t(`error.${problem!}`)}</p>}
      {!tooFew && (
        <Button
          main
          busy={(game === 'songs' && !cleanText(theme, 60)) || crowded || (isParty(game) && !party)}
          onClick={() => void lobby.startGame(options).then((result) => (result ? setProblem(result) : onClose()))}
        >
          {t('startGame')}
        </Button>
      )}
    </Sheet>
  );
}
