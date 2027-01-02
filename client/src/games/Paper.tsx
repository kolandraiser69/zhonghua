import { ArrowCounterClockwise, Eyedropper, PaintBucket, Palette, Trash } from '@phosphor-icons/react';
import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { SKETCH_CHUNK, SKETCH_FILLS, SKETCH_HEIGHT, SKETCH_LIMIT, SKETCH_OWN, SKETCH_WIDTH, SKETCH_WIDTHS, type SketchMove, type Stroke } from 'shared';
import { useI18n, type MessageKey } from '../i18n/index.ts';
import { lobby, onRelay } from '../lobby.ts';
import { Button } from '../ui/controls.tsx';
import { Press } from '../ui/Press.tsx';
import { colorAt, hexOf, INKS, ownColor, Sheet } from './ink.ts';
import { useTable } from './useTable.tsx';

const INK_NAMES: MessageKey[] = ['skInk.black', 'skInk.red', 'skInk.blue', 'skInk.yellow', 'skInk.green', 'skInk.grey', 'skInk.eraser'];

function apply(ink: Stroke[], move: SketchMove): Stroke[] {
  if (move.type === 'clear') return [];
  if (move.type === 'undo') return ink.slice(0, -1);
  if (move.type !== 'ink') return ink;
  const last = ink.at(-1);
  return move.fresh || !last ? [...ink, move.stroke] : [...ink.slice(0, -1), { ...last, p: [...last.p, ...move.stroke.p] }];
}

/** Ein Paket pro Takt, das bleibt unter der Grenze des Servers für Nachrichten. Zeichnen alle gleichzeitig, kommen sie seltener. */
const SHARED_MS = 220;
const ALONE_MS = 400;

interface PaperProps {
  ink: Stroke[];
  active: boolean;
  /** Alle sehen den Strichen zu. Sonst zeichnet jede Person für sich. */
  shared?: boolean;
  limit?: number;
  /** Beschriftung des Knopfs, mit dem man die Zeichnung abgibt. */
  finish?: string;
  children?: ReactNode;
}
export function Paper({ ink: saved, active, shared = false, limit = SKETCH_LIMIT, finish, children }: PaperProps) {
  const { t } = useI18n();
  const canvas = useRef<HTMLCanvasElement>(null);
  const ink = useRef<Stroke[]>(saved);
  const [color, setColor] = useState(0);
  const [own, setOwn] = useState(ownColor('#e0559a'));
  const [width, setWidth] = useState(1);
  const [tool, setTool] = useState<'pen' | 'fill' | 'pick'>('pen');
  const [sheet] = useState(() => new Sheet());
  const [full, setFull] = useState(false);
  const [empty, setEmpty] = useState(saved.length === 0);
  const [sending, setSending] = useState(false);
  const { tableKey } = useTable();
  const key = useRef(tableKey);
  key.current = tableKey;

  const paint = useCallback(() => {
    const node = canvas.current;
    if (!node) return;
    const scale = Math.min(2, devicePixelRatio || 1);
    const size = Math.round(node.clientWidth * scale);
    if (node.width !== size) {
      node.width = size;
      node.height = Math.round((size * SKETCH_HEIGHT) / SKETCH_WIDTH);
    }
    if (size > 0) sheet.paint(node, ink.current);
  }, [sheet]);

  // Wer zeichnet, kennt das Bild am besten. Alle anderen übernehmen den Stand des Servers.
  useEffect(() => {
    if (!active) ink.current = saved;
    paint();
  }, [saved, active, paint]);
  useEffect(
    () =>
      shared
        ? onRelay((from, data) => {
            if (from !== key.current) return;
            ink.current = apply(ink.current, data as SketchMove);
            paint();
          })
        : undefined,
    [paint, shared],
  );
  useEffect(() => {
    const watch = new ResizeObserver(paint);
    watch.observe(canvas.current!);
    return () => watch.disconnect();
  }, [paint]);

  /** Noch nicht gesendete Züge, der Reihe nach. */
  const queue = useRef<(SketchMove | { type: 'ready'; text: '' })[]>([]);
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
      else if (move.type === 'ready') setSending(false);
      running.current = false;
    }, shared ? SHARED_MS : ALONE_MS);
    return () => {
      clearInterval(timer);
      queue.current = [];
    };
  }, [active, shared]);

  const add = (move: SketchMove) => {
    ink.current = apply(ink.current, move);
    const last = queue.current.at(-1);
    if (move.type === 'ink' && !move.fresh && last?.type === 'ink' && last.stroke.p.length + move.stroke.p.length <= SKETCH_CHUNK) {
      last.stroke = { ...last.stroke, p: [...last.stroke.p, ...move.stroke.p] };
    } else queue.current.push(move);
    setEmpty(ink.current.length === 0);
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
    if (!active || sending || pointer.current !== null || event.button !== 0) return;
    if (tool === 'pick') {
      const found = colorAt(event.currentTarget, ...spot(event));
      if (found >= SKETCH_OWN) setOwn(found);
      setColor(found);
      return setTool('pen');
    }
    if (size() + SKETCH_CHUNK > limit) return setFull(true);
    if (tool === 'fill') {
      if (ink.current.filter((s) => s.f).length >= SKETCH_FILLS) return setFull(true);
      return add({ type: 'ink', fresh: true, stroke: { c: color, w: 0, p: spot(event), f: true } });
    }
    pointer.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    add({ type: 'ink', fresh: true, stroke: { c: color, w: width, p: spot(event) } });
  };
  const drag = (event: PointerEvent<HTMLCanvasElement>) => {
    if (event.pointerId !== pointer.current || !active) return;
    const last = ink.current.at(-1);
    if (!last || size() + 2 > limit) return;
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
    if (ink.current.length === 0 || sending) return;
    setFull(false);
    add({ type });
  };

  const choose = (next: number) => {
    setColor(next);
    if (tool === 'pick') setTool('pen');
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
              <Press kind="chip" key={ink} className={`pen${i === INKS.length - 1 ? ' eraser' : ''}`} style={{ background: `var(--${ink})` }} aria-label={t(INK_NAMES[i]!)} aria-pressed={color === i} onClick={() => choose(i)} />
            ))}
            {/* Das Gerät bringt seinen eigenen Farbwähler mit. */}
            <label className="pen ownInk" style={{ background: hexOf(own) }} data-on={color >= SKETCH_OWN || undefined} title={t('skOwn')}>
              <Palette size={22} aria-hidden />
              <input
                type="color"
                aria-label={t('skOwn')}
                value={hexOf(own)}
                onClick={() => choose(own)}
                onChange={(event) => {
                  const next = ownColor(event.target.value);
                  setOwn(next);
                  choose(next);
                }}
              />
            </label>
          </div>
          <div className="inks" role="group" aria-label={t('skWidths')}>
            {SKETCH_WIDTHS.map((w, i) => (
              <Press kind="chip" key={w} className="pen thick" aria-label={t('skWidth', { n: i + 1 })} aria-pressed={tool === 'pen' && width === i} onClick={() => { setWidth(i); setTool('pen'); }}>
                <span style={{ width: 5 + i * 7, height: 5 + i * 7 }} />
              </Press>
            ))}
            {([['fill', PaintBucket, 'skFill'], ['pick', Eyedropper, 'skPick']] as const).map(([id, Icon, label]) => (
              <Press kind="chip" key={id} className="pen thick" aria-label={t(label)} title={t(label)} aria-pressed={tool === id} onClick={() => setTool(tool === id ? 'pen' : id)}>
                <Icon size={22} aria-hidden />
              </Press>
            ))}
            {([['undo', ArrowCounterClockwise, 'undo'], ['clear', Trash, 'skClear']] as const).map(([id, Icon, label]) => (
              <Press kind="chip" key={id} className="pen thick" aria-label={t(label)} title={t(label)} onClick={() => erase(id)}>
                <Icon size={22} aria-hidden />
              </Press>
            ))}
          </div>
          {finish && (
            <Button
              main
              busy={empty || sending}
              onClick={() => {
                pointer.current = null;
                setSending(true);
                // Erst gehen die letzten Striche raus, dann die Abgabe.
                queue.current.push({ type: 'ready', text: '' });
              }}
            >
              {finish}
            </Button>
          )}
        </div>
      )}
      {full && active && <p role="alert">{t('skFull')}</p>}
    </div>
  );
}
