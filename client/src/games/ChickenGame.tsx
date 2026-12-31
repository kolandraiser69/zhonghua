import { useState, type CSSProperties } from 'react';
import { ROAD_LEVELS, roadFactor, ROADS, type ChickenMine, type RoadLevel, type SoloView } from 'shared';
import { useI18n } from '../i18n/index.ts';
import { Button, Choice } from '../ui/controls.tsx';
import { SoloSeats, StakeBar, useSolo } from './Solo.tsx';
import { Status } from './useTable.tsx';

export function ChickenGame({ view }: { view: SoloView<ChickenMine> }) {
  const { t, number } = useI18n();
  const solo = useSolo(view);
  const { mine, worth } = solo;
  const [wish, setWish] = useState<RoadLevel | null>(null);
  const phase = mine?.phase ?? 'ready';
  const running = phase === 'run';
  // Nach einem Lauf bleibt er stehen, bis man etwas Neues wählt.
  const level = running ? mine!.level : (wish ?? mine?.level ?? 'easy');
  const old = !running && wish !== null && wish !== mine?.level;
  const lane = old ? 0 : (mine?.lane ?? 0);
  const { lanes } = ROADS[level];
  const hit = phase === 'hit' && !old;
  const home = phase === 'home' && !old;
  // Nur ein neuer Schritt bewegt etwas, nicht das Laden der Seite, das Auszahlen oder ein Blick auf andere Stufen.
  const [first] = useState(mine?.n);
  const steps = mine !== null && mine !== undefined && mine.n !== first && wish === null && (phase !== 'home' || lane === lanes);

  const note = solo.broke
    ? t('noChips')
    : hit
      ? t('ckHit')
      : home
        ? t('ckHome', { n: number(solo.paid) })
        : running
          ? t('ckNext', { n: number(Math.floor(solo.stake * roadFactor(level, lane + 1) + 1e-6)) })
          : t('ckHint');

  return (
    <>
      <SoloSeats view={view} />
      <div className="soloStage">
        <div className="road" role="img" aria-label={t('ckLane', { n: lane, max: lanes })}>
          <div className="strip" style={{ '--lane': lane, '--lanes': lanes } as CSSProperties}>
            <div className="kerb" />
            {Array.from({ length: lanes }, (_, i) => {
              const n = i + 1;
              const passed = n < lane || (n === lane && !hit);
              return (
                <div key={`${level}${n}`} className={`lane${passed ? ' passed' : ''}`}>
                  <span className="factor tabular">× {number(roadFactor(level, n))}</span>
                  {passed && <Barrier />}
                  {hit && n === lane && <Car key={mine!.n} drives={steps} />}
                </div>
              );
            })}
            <div className="kerb far" />
            <div className={`bird${hit ? ' flat' : ''}`}>
              <Chicken key={mine?.n} hops={steps} />
            </div>
          </div>
        </div>
        <Choice
          label={t('ckLevel')}
          value={level}
          off={running || !mine}
          onChange={setWish}
          options={ROAD_LEVELS.map((value) => ({ value, label: t(`ck.${value}`) }))}
        />
      </div>
      <StakeBar solo={solo} />
      <Status turn={null} note={note} />
      {mine && (
        <div className="actions evenActions">
          <Button busy={solo.busy || worth === 0} onClick={() => solo.play('cash')}>
            {worth > 0 ? t('soCashN', { n: number(worth) }) : t('soCash')}
          </Button>
          {running ? (
            <Button main busy={solo.busy} onClick={() => solo.play('step')}>
              {t('ckStep')}
            </Button>
          ) : (
            <Button
              main
              busy={!solo.canBet}
              onClick={() => {
                setWish(null);
                solo.play('go', { level });
              }}
            >
              {t('ckGo')}
            </Button>
          )}
        </div>
      )}
    </>
  );
}

function Chicken({ hops }: { hops: boolean }) {
  return (
    <svg className={hops ? 'hops' : ''} viewBox="0 0 60 60" aria-hidden>
      <path d="M24 52V44M34 52V44M20 53H27M30 53H37" stroke="var(--yellow)" strokeWidth="3" strokeLinecap="round" />
      <path d="M36 11C35 5 41 4 42 8 46 5 49 10 45 14Z" fill="var(--red)" />
      <path
        d="M8 20C12 24 18 26 25 24 30 22 31 10 41 10 49 10 51 18 48 25 47 38 41 46 28 46 14 46 6 36 8 20Z"
        fill="var(--piece)"
        stroke="var(--ink)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M49 17 57 20 49 23Z" fill="var(--yellow)" />
      <circle cx="43" cy="17" r="2" fill="var(--ink)" />
      <path d="M17 32C22 37 30 36 34 30" fill="none" stroke="var(--ink)" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function Barrier() {
  return (
    <svg className="barrier" viewBox="0 0 60 26" aria-hidden>
      <path d="M12 12V25M48 12V25" stroke="var(--muted)" strokeWidth="3" />
      <rect x="3" y="2" width="54" height="12" rx="3" fill="var(--piece)" stroke="var(--edge)" />
      <path d="M12 2H21L15 14H6ZM31 2H40L34 14H25ZM50 2H57V6L53 14H44Z" fill="var(--red)" />
    </svg>
  );
}

function Car({ drives }: { drives: boolean }) {
  return (
    <svg className={`car${drives ? ' drives' : ''}`} viewBox="0 0 56 96" aria-hidden>
      <rect x="4" y="2" width="48" height="92" rx="14" fill="var(--blue)" stroke="var(--piece)" strokeWidth="1.5" />
      <path d="M11 62 15 74H41L45 62ZM13 20 16 12H40L43 20Z" fill="var(--ink)" />
      <rect x="13" y="26" width="30" height="31" rx="6" fill="none" stroke="var(--piece)" strokeOpacity="0.5" />
      <path d="M11 89H19M37 89H45" stroke="var(--yellow)" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
