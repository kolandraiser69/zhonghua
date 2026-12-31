import { ArrowCounterClockwise, Trash } from '@phosphor-icons/react';
import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode, type SubmitEvent } from 'react';
import { HINT_MAX, SKETCH_CHUNK, SKETCH_HEIGHT, SKETCH_LIMIT, SKETCH_WIDTH, SKETCH_WIDTHS, type SketchMove, type SketchView, type Stroke } from 'shared';
import { useI18n, type MessageKey } from '../i18n/index.ts';
import { lobby, onRelay } from '../lobby.ts';
import { Button, Round } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';
import { RoundNext, TurnSeats, useRoundNote } from './TurnGame.tsx';
import { Status, useRemaining, useTable } from './useTable.tsx';

/** Farben der Stifte, die letzte ist das Papier und damit der Radierer. */
const INKS = ['ink', 'red', 'blue', 'yellow', 'green', 'muted', 'piece'] as const;
const INK_NAMES: MessageKey[] = ['skInk.black', 'skInk.red', 'skInk.blue', 'skInk.yellow', 'skInk.green', 'skInk.grey', 'skInk.eraser'];

export function SketchGame({ view }: { view: SketchView }) {
  const { t, number } = useI18n();
  const { you, nameOf, send, busy, memberOf } = useTable();
  const roundNote = useRoundNote(view, view.winners);
  const { phase, drawer } = view;
  const left = useRemaining(phase === 'done' ? null : view.until);
  const mine = view.seats.find((s) => s.id === you);
  const drawing = drawer === you;
  const guessing = phase === 'draw' && !drawing && mine && !mine.solved;
  const name = drawer ? nameOf(drawer) : '';
  const note =
    roundNote ??
    (phase === 'pick'
      ? drawing
        ? t('skPick')
        : t('skPicking', { name })
      : phase === 'reveal'
        ? t('skWas', { word: view.word ?? '' })
        : drawing
          ? t('skDrawNow')
          : mine?.solved
            ? t('skSolved')
            : view.close
              ? t('skClose')
              : t('skDraws', { name }));
  return (
    <>
      <TurnSeats
        seats={view.seats}
        turn={null}
        winners={phase === 'done' ? view.winners : drawer ? [drawer] : []}
        mark={(seat) => (phase === 'reveal' && seat.gained > 0 ? `+${number(seat.gained)}` : number(seat.points))}
      />
      <div className="sketchHead">
        <span className="muted tabular">{t('ctRound', { n: view.round, of: view.rounds })}</span>
        <strong className={`word${view.known ? '' : ' masked'}`} lang={view.language} aria-label={view.known ? (view.word ?? '') : t('skLetters', { n: [...(view.word ?? '')].length })}>
          {view.word ?? ''}
        </strong>
        <span className="time tabular" role="timer">
          {left === null ? '' : number(Math.ceil(left / 1000))}
        </span>
      </div>
      <Paper key={`${view.round}:${drawer}`} view={view} active={drawing && phase === 'draw'}>
        {view.choices && (
          <div className="sketchPick" lang={view.language}>
            {view.choices.map((word, i) => (
              <Button key={word} busy={busy} onClick={() => void send({ type: 'pick', choice: i })}>
                {word}
              </Button>
            ))}
          </div>
        )}
      </Paper>
      {phase !== 'done' && !drawing && (
        <ol className="sketchChat" aria-label={t('skTips')}>
          {view.chat.slice(-6).map((line) => (
            <li key={line.n} className={line.text === null ? 'right' : ''}>
              <span className="muted">{nameOf(line.id)}</span> {line.text ?? t('skRight')}
            </li>
          ))}
        </ol>
      )}
      <Status turn={guessing || (drawing && phase !== 'reveal') ? you : null} note={note} />
      {guessing && memberOf(you) && <GuessForm />}
      <RoundNext done={phase === 'done'} />
    </>
  );
}

function GuessForm() {
  const { t } = useI18n();
  const { send, busy } = useTable();
  const [text, setText] = useState('');
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    if (busy || !text.trim()) return;
    void send({ type: 'guess', text });
    setText('');
  };
  return (
    <form className="actions hintForm" onSubmit={submit}>
      <input aria-label={t('skGuess')} placeholder={t('skGuess')} autoComplete="off" enterKeyHint="send" maxLength={HINT_MAX} value={text} onChange={(event) => setText(event.target.value)} />
      {/* Nie sperren, sonst schließt sich die Tastatur nach jedem Tipp. */}
      <Button submit main>
        {t('skSend')}
      </Button>
    </form>
  );
}

function apply(ink: Stroke[], move: SketchMove): Stroke[] {
  if (move.type === 'clear') return [];
  if (move.type === 'undo') return ink.slice(0, -1);
  if (move.type !== 'ink') return ink;
  const last = ink.at(-1);
  return move.fresh || !last ? [...ink, move.stroke] : [...ink.slice(0, -1), { ...last, p: [...last.p, ...move.stroke.p] }];
}

/** Alle 220 ms ein Paket, das bleibt unter der Grenze des Servers für Nachrichten. */
const SEND_MS = 220;

function Paper({ view, active, children }: { view: SketchView; active: boolean; children: ReactNode }) {
  const { t } = useI18n();
  const canvas = useRef<HTMLCanvasElement>(null);
  const ink = useRef<Stroke[]>(view.ink);
  const [color, setColor] = useState(0);
  const [width, setWidth] = useState(1);
  const [full, setFull] = useState(false);
  const { tableKey } = useTable();
  const key = useRef(tableKey);
  key.current = tableKey;

  const paint = useCallback(() => {
    const node = canvas.current;
    const pen = node?.getContext('2d');
    if (!node || !pen) return;
    const scale = Math.min(2, devicePixelRatio || 1);
    const size = Math.round(node.clientWidth * scale);
    if (node.width !== size) {
      node.width = size;
      node.height = Math.round((size * SKETCH_HEIGHT) / SKETCH_WIDTH);
    }
    const style = getComputedStyle(node);
    pen.setTransform(node.width / SKETCH_WIDTH, 0, 0, node.width / SKETCH_WIDTH, 0, 0);
    pen.clearRect(0, 0, SKETCH_WIDTH, SKETCH_HEIGHT);
    pen.lineCap = 'round';
    pen.lineJoin = 'round';
    for (const { c, w, p } of ink.current) {
      pen.strokeStyle = style.getPropertyValue(`--${INKS[c]}`);
      pen.lineWidth = SKETCH_WIDTHS[w]!;
      pen.beginPath();
      pen.moveTo(p[0]!, p[1]!);
      if (p.length === 2) pen.lineTo(p[0]! + 0.1, p[1]!);
      // Weiche Linie: Die Punkte ziehen, der Strich läuft durch die Mitten.
      for (let i = 2; i < p.length - 2; i += 2) pen.quadraticCurveTo(p[i]!, p[i + 1]!, (p[i]! + p[i + 2]!) / 2, (p[i + 1]! + p[i + 3]!) / 2);
      if (p.length > 2) pen.lineTo(p.at(-2)!, p.at(-1)!);
      pen.stroke();
    }
  }, []);

  // Wer zeichnet, kennt das Bild am besten. Alle anderen übernehmen den Stand des Servers.
  useEffect(() => {
    if (!active) ink.current = view.ink;
    paint();
  }, [view.ink, active, paint]);
  useEffect(
    () =>
      onRelay((from, data) => {
        if (from !== key.current) return;
        ink.current = apply(ink.current, data as SketchMove);
        paint();
      }),
    [paint],
  );
  useEffect(() => {
    const watch = new ResizeObserver(paint);
    watch.observe(canvas.current!);
    return () => watch.disconnect();
  }, [paint]);

  /** Noch nicht gesendete Züge, der Reihe nach. */
  const queue = useRef<SketchMove[]>([]);
  const running = useRef(false);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(async () => {
      const move = queue.current[0];
      if (!move || running.current) return;
      running.current = true;
      queue.current.shift();
      const problem = await lobby.move(key.current, move);
      if (problem === 'tooFast' || problem === 'offline') queue.current.unshift(move);
      running.current = false;
    }, SEND_MS);
    return () => {
      clearInterval(timer);
      queue.current = [];
    };
  }, [active]);

  const add = (move: SketchMove) => {
    ink.current = apply(ink.current, move);
    const last = queue.current.at(-1);
    if (move.type === 'ink' && !move.fresh && last?.type === 'ink' && last.stroke.p.length + move.stroke.p.length <= SKETCH_CHUNK) {
      last.stroke = { ...last.stroke, p: [...last.stroke.p, ...move.stroke.p] };
    } else queue.current.push(move);
    paint();
  };
  const size = () => ink.current.reduce((n, s) => n + s.p.length, 0);
  const pointer = useRef<number | null>(null);
  const spot = (event: { clientX: number; clientY: number }): [number, number] => {
    const box = canvas.current!.getBoundingClientRect();
    const fit = (n: number, max: number) => Math.min(max, Math.max(0, Math.round(n * max)));
    return [fit((event.clientX - box.x) / box.width, SKETCH_WIDTH), fit((event.clientY - box.y) / box.height, SKETCH_HEIGHT)];
  };
  const down = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!active || pointer.current !== null || event.button !== 0) return;
    if (size() + SKETCH_CHUNK > SKETCH_LIMIT) return setFull(true);
    pointer.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    add({ type: 'ink', fresh: true, stroke: { c: color, w: width, p: spot(event) } });
  };
  const drag = (event: PointerEvent<HTMLCanvasElement>) => {
    if (event.pointerId !== pointer.current || !active) return;
    const last = ink.current.at(-1);
    if (!last || size() + 2 > SKETCH_LIMIT) return;
    let [x, y] = [last.p.at(-2)!, last.p.at(-1)!];
    const p: number[] = [];
    // Manche Browser liefern die Zwischenschritte nicht oder leer.
    const steps = event.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const step of steps.length > 0 ? steps : [event.nativeEvent]) {
      const [a, b] = spot(step);
      if (Math.hypot(a - x, b - y) < 5) continue;
      p.push(a, b);
      [x, y] = [a, b];
    }
    if (p.length > 0) add({ type: 'ink', fresh: false, stroke: { c: last.c, w: last.w, p: p.slice(0, SKETCH_CHUNK) } });
  };
  const up = (event: PointerEvent<HTMLCanvasElement>) => {
    if (event.pointerId === pointer.current) pointer.current = null;
  };
  const erase = (type: 'undo' | 'clear') => {
    if (ink.current.length === 0) return;
    setFull(false);
    add({ type });
  };

  return (
    <div className="paperArea">
      <div className="paper">
        <canvas ref={canvas} className={active ? 'live' : ''} aria-label={t('skPaper')} onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up} />
        {children}
      </div>
      {active && (
        <div className="actions pens">
          <div className="inks" role="group" aria-label={t('skInks')}>
            {INKS.map((ink, i) => (
              <Press kind="chip" key={ink} className={`pen${i === INKS.length - 1 ? ' eraser' : ''}`} style={{ background: `var(--${ink})` }} aria-label={t(INK_NAMES[i]!)} aria-pressed={color === i} onClick={() => setColor(i)} />
            ))}
          </div>
          <div className="inks" role="group" aria-label={t('skWidths')}>
            {SKETCH_WIDTHS.map((w, i) => (
              <Press kind="chip" key={w} className="pen thick" aria-label={t('skWidth', { n: i + 1 })} aria-pressed={width === i} onClick={() => setWidth(i)}>
                <span style={{ width: 5 + i * 7, height: 5 + i * 7 }} />
              </Press>
            ))}
            <Round icon={ArrowCounterClockwise} label={t('undo')} onClick={() => erase('undo')} />
            <Round icon={Trash} label={t('skClear')} onClick={() => erase('clear')} />
          </div>
        </div>
      )}
      {full && active && <p role="alert">{t('skFull')}</p>}
    </div>
  );
}
