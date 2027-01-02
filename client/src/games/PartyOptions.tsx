import { useEffect, useState } from 'react';
import {
  FLAG_SETS, GUESS_ROUNDS, GUESS_SECONDS, type FlagSet, DOODLE_SECONDS, TALE_PARTS, TALE_SECONDS, CITY_CATEGORY, CITY_MAX, CITY_MIN, CITY_ROUNDS, CITY_SECONDS, cleanText, FORTUNE_MAX, FORTUNE_TEXT, MEME_ROUNDS, MEME_SECONDS, MEME_SOURCES, type MemeSource, QUIZ_ROUNDS, QUIZ_SECONDS, SKETCH_ROUNDS, SKETCH_SECONDS, WORD_LANGUAGES, type WordLanguage,
} from 'shared';
import { LANGUAGES, useI18n, wordsOf, type MessageKey } from '../i18n/index.ts';
import { savedEntries, saveEntries } from '../storage.ts';
import { Choice } from '../ui/controls.tsx';
import { Option } from '../ui/Press.tsx';

export type PartyGame = 'sketch' | 'doodles' | 'tales' | 'city' | 'fortune' | 'bluff' | 'memes' | 'flags' | 'runes';
interface Props {
  names: string[];
  /** `null`, solange die Angaben nicht reichen. */
  onChange: (options: Record<string, unknown> | null) => void;
}

/** Einstellungen der Partyspiele vor dem Start. */
export function PartyOptions({ game, ...props }: Props & { game: PartyGame }) {
  if (game === 'bluff' || game === 'memes') return <TalkOptions key={game} quiz={game === 'bluff'} {...props} />;
  if (game === 'flags' || game === 'runes') return <GuessOptions key={game} flags={game === 'flags'} {...props} />;
  if (game === 'doodles') return <DoodleOptions {...props} />;
  if (game === 'tales') return <TaleOptions {...props} />;
  return game === 'sketch' ? <SketchOptions {...props} /> : game === 'city' ? <CityOptions {...props} /> : <FortuneOptions {...props} />;
}

function useReport(options: Record<string, unknown> | null, onChange: Props['onChange']): void {
  const text = JSON.stringify(options);
  useEffect(() => onChange(JSON.parse(text)), [text]);
}

function SketchOptions({ onChange }: Props) {
  const { t, number, language } = useI18n();
  const [words, setWords] = useState<WordLanguage>(wordsOf(language));
  const [rounds, setRounds] = useState<number>(2);
  const [seconds, setSeconds] = useState<number>(80);
  useReport({ language: words, rounds, seconds }, onChange);
  return (
    <>
      <Choice label={t('wordLanguage')} value={words} onChange={setWords} options={WORD_LANGUAGES.map((id) => ({ value: id, label: LANGUAGES[id].name, lang: id }))} />
      <Choice label={t('rounds')} value={rounds} onChange={setRounds} options={SKETCH_ROUNDS.map((n) => ({ value: n, label: number(n) }))} />
      <Choice label={t('timer')} value={seconds} onChange={setSeconds} options={SKETCH_SECONDS.map((n) => ({ value: n, label: t('seconds', { n }) }))} />
    </>
  );
}

function GuessOptions({ flags, onChange }: Props & { flags: boolean }) {
  const { t, number } = useI18n();
  const [set, setSet] = useState<FlagSet>('now');
  const [rounds, setRounds] = useState<number>(10);
  const [seconds, setSeconds] = useState<number>(20);
  useReport({ rounds, seconds, ...(flags ? { set } : {}) }, onChange);
  return (
    <>
      {flags && <Choice label={t('qzSet')} value={set} onChange={setSet} options={FLAG_SETS.map((id) => ({ value: id, label: t(`qzSet.${id}`) }))} />}
      <Choice label={t('qzCount')} value={rounds} onChange={setRounds} options={GUESS_ROUNDS.map((n) => ({ value: n, label: number(n) }))} />
      <Choice label={t('qzTime')} value={seconds} onChange={setSeconds} options={GUESS_SECONDS.map((n) => ({ value: n, label: t('seconds', { n }) }))} />
    </>
  );
}

function DoodleOptions({ onChange }: Props) {
  const { t, language } = useI18n();
  const [words, setWords] = useState<WordLanguage>(wordsOf(language));
  const [seconds, setSeconds] = useState<number>(90);
  useReport({ language: words, seconds }, onChange);
  return (
    <>
      <Choice label={t('dzIdeas')} value={words} onChange={setWords} options={WORD_LANGUAGES.map((id) => ({ value: id, label: LANGUAGES[id].name, lang: id }))} />
      <Choice label={t('dzTime')} value={seconds} onChange={setSeconds} options={DOODLE_SECONDS.map((n) => ({ value: n, label: t('seconds', { n }) }))} />
    </>
  );
}

function TaleOptions({ onChange }: Props) {
  const { t, number, language } = useI18n();
  const [parts, setParts] = useState<number>(5);
  const [seconds, setSeconds] = useState<number>(120);
  useReport({ language: wordsOf(language), parts, seconds }, onChange);
  return (
    <>
      <Choice label={t('taParts')} value={parts} onChange={setParts} options={TALE_PARTS.map((n) => ({ value: n, label: number(n) }))} />
      <Choice label={t('taTime')} value={seconds} onChange={setSeconds} options={TALE_SECONDS.map((n) => ({ value: n, label: t('seconds', { n }) }))} />
    </>
  );
}

function TalkOptions({ quiz, onChange }: Props & { quiz: boolean }) {
  const { t, number, language } = useI18n();
  const [allRounds, allSeconds] = quiz ? [QUIZ_ROUNDS, QUIZ_SECONDS] : [MEME_ROUNDS, MEME_SECONDS];
  const [rounds, setRounds] = useState<number>(allRounds[1]);
  const [seconds, setSeconds] = useState<number>(allSeconds[1]);
  const [source, setSource] = useState<MemeSource>('known');
  useReport({ rounds, seconds, ...(quiz ? {} : { source }) }, onChange);
  return (
    <>
      {!quiz && <Choice label={t('meSource')} value={source} onChange={setSource} options={MEME_SOURCES.map((id) => ({ value: id, label: t(`meSource.${id}`) }))} />}
      {quiz && wordsOf(language) !== 'de' && <p>{t('blGerman')}</p>}
      <Choice label={t('rounds')} value={rounds} onChange={setRounds} options={allRounds.map((n) => ({ value: n, label: number(n) }))} />
      <Choice label={t('timer')} value={seconds} onChange={setSeconds} options={allSeconds.map((n) => ({ value: n, label: t('seconds', { n }) }))} />
    </>
  );
}

const TOPICS = ['city', 'land', 'river', 'animal', 'name', 'job', 'food', 'plant', 'film', 'thing', 'excuse', 'gift'] as const;

function CityOptions({ onChange }: Props) {
  const { t, number } = useI18n();
  const [picked, setPicked] = useState<string[]>(() => TOPICS.slice(0, 5).map((id) => t(`ctCat.${id}`)));
  const [own, setOwn] = useState('');
  const [rounds, setRounds] = useState<number>(5);
  const [seconds, setSeconds] = useState<number>(90);
  const extra = own.split(',').map((c) => cleanText(c, CITY_CATEGORY)).filter((c, i, all) => c && all.indexOf(c) === i && !picked.includes(c));
  const categories = [...picked, ...extra];
  const fits = categories.length >= CITY_MIN && categories.length <= CITY_MAX;
  useReport(fits ? { categories, rounds, seconds } : null, onChange);
  return (
    <>
      <fieldset className="options many">
        <legend>{t('ctCategories', { from: CITY_MIN, to: CITY_MAX })}</legend>
        {TOPICS.map((id) => {
          const label = t(`ctCat.${id}`);
          const on = picked.includes(label);
          return (
            <Option key={id} on={on} disabled={!on && categories.length >= CITY_MAX} onClick={() => setPicked(on ? picked.filter((c) => c !== label) : [...picked, label])}>
              {label}
            </Option>
          );
        })}
      </fieldset>
      <label className="field">
        <span>{t('ctOwn')}</span>
        <input autoComplete="off" maxLength={200} value={own} onChange={(event) => setOwn(event.target.value)} />
      </label>
      {!fits && <p role="alert">{t('ctCount', { n: categories.length, from: CITY_MIN, to: CITY_MAX })}</p>}
      <Choice label={t('rounds')} value={rounds} onChange={setRounds} options={CITY_ROUNDS.map((n) => ({ value: n, label: number(n) }))} />
      <Choice label={t('timer')} value={seconds} onChange={setSeconds} options={CITY_SECONDS.map((n) => ({ value: n, label: t('seconds', { n }) }))} />
    </>
  );
}

const SETS = ['own', 'names', 'yesNo', 'numbers', 'tasks'] as const;
type FortuneSet = (typeof SETS)[number];
const TASKS: MessageKey[] = ['foTask.1', 'foTask.2', 'foTask.3', 'foTask.4', 'foTask.5', 'foTask.6', 'foTask.7', 'foTask.8'];

export const linesOf = (text: string): string[] => text.split('\n').map((line) => cleanText(line, FORTUNE_TEXT)).filter(Boolean);
export const entriesFit = (entries: string[]): boolean => entries.length >= 2 && entries.length <= FORTUNE_MAX;

/** Ein Eintrag pro Zeile. */
export function EntryLines({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t } = useI18n();
  const count = linesOf(value).length;
  return (
    <label className="field">
      <span>{t('foEntries', { n: count, max: FORTUNE_MAX })}</span>
      <textarea rows={7} value={value} maxLength={1200} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function FortuneOptions({ names, onChange }: Props) {
  const { t } = useI18n();
  const fill: Record<FortuneSet, () => string[]> = {
    own: savedEntries,
    names: () => names,
    yesNo: () => [t('yes'), t('no')],
    numbers: () => Array.from({ length: 10 }, (_, i) => String(i + 1)),
    tasks: () => TASKS.map((key) => t(key)),
  };
  const [set, setSet] = useState<FortuneSet>(names.length >= 2 ? 'names' : 'yesNo');
  const [text, setText] = useState(() => fill[set]().join('\n'));
  const entries = linesOf(text);
  useReport(entriesFit(entries) ? { entries } : null, onChange);
  return (
    <>
      <Choice
        label={t('foSet')}
        value={set}
        onChange={(next) => {
          setSet(next);
          setText(fill[next]().join('\n'));
        }}
        options={SETS.map((id) => ({ value: id, label: t(`foSet.${id}`) }))}
      />
      <EntryLines
        value={text}
        onChange={(next) => {
          setText(next);
          // Wer eine Vorlage ändert, hat ein eigenes Rad.
          setSet('own');
          saveEntries(linesOf(next));
        }}
      />
    </>
  );
}
