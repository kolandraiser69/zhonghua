/** Insider der Gruppe: eine Pixelschachtel in Rot und Gold. Eigener Entwurf, ohne Marke. Ein Zeichen ist ein Pixel. */
const COLORS: Record<string, string> = { r: 'var(--red)', d: 'color-mix(in srgb, var(--red) 72%, var(--ink))', g: 'var(--yellow)', w: 'var(--piece)', s: 'var(--back)', c: 'color-mix(in srgb, var(--yellow) 62%, var(--red))' };
const BODY = [
  'gggggggggggggggd',
  'rrrrrrrrrrrrrrrd',
  'rrrrrrrrrrrrrrrd',
  'rrrrrrrgrrrrrrrd',
  'rrrrrrgggrrrrrrd',
  'rrrrrggrggrrrrrd',
  'rrrrggrrrggrrrrd',
  'rrrrrggrggrrrrrd',
  'rrrrrrgggrrrrrrd',
  'rrrrrrrgrrrrrrrd',
  'rrrrrrrrrrrrrrrd',
  'rrrrrrrrrrrrrrrd',
  'gggggggggggggggd',
  'rrrrrrrrrrrrrrrd',
  'dddddddddddddddd',
];
const LID = ['rrrrrrrrrrrrrrrd', 'rrrrrrrrrrrrrrrd', 'rrrrrrrrrrrrrrrd', 'gggggggggggggggd', 'rrrrrrrrrrrrrrrd'];
const OPEN = ['dddddddddddddddd', 'drrrrrrrrrrrrrrd', 'dddddddddddddddd'];
const STICK = ['cccs', 'cccs', 'cccs', 'gggs', 'wwws', 'wwws', 'wwws', 'wwws', 'wwws', 'wwws'];

/** Gleiche Pixel nebeneinander werden ein Rechteck. */
function Pixels({ rows, x, y }: { rows: string[]; x: number; y: number }) {
  return rows.flatMap((row, dy) =>
    [...row.matchAll(/(.)\1*/g)].map((run) => (
      <rect key={`${dy}-${run.index}`} x={x + run.index} y={y + dy} width={run[0].length} height="1" fill={COLORS[run[1]!]} />
    )),
  );
}

/** Steht überall, wo die App auf etwas wartet. Kurzes Warten zeigt nichts, damit nichts flackert. */
export function Loading({ text }: { text: string }) {
  return (
    <div className="loading" role="status">
      <svg viewBox="0 0 20 28" width="100" height="140" shapeRendering="crispEdges" aria-hidden>
        <g className="packOpen">
          <Pixels rows={OPEN} x={2} y={7} />
        </g>
        {[3, 8, 13].map((x, i) => (
          <g key={x} className="stick" style={{ animationDelay: `${[0.24, 0, 0.12][i]}s` }}>
            <Pixels rows={STICK} x={x} y={13} />
          </g>
        ))}
        <Pixels rows={BODY} x={2} y={13} />
        <g className="packLid">
          <Pixels rows={LID} x={2} y={8} />
        </g>
      </svg>
      <p>{text}</p>
    </div>
  );
}
