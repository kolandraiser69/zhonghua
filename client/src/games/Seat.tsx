import type { ReactNode } from 'react';
import { Avatar } from '../ui/Avatar.tsx';
import { Fly, Tick } from './Fly.tsx';
import { LastCardBack } from './LastCardFace.tsx';
import { Bubble, useTable } from './useTable.tsx';
import { PersonName } from '../ui/PersonName.tsx';
import { Press } from '../ui/Press.tsx';

interface SeatProps {
  id: string;
  active: boolean;
  faded?: boolean;
  mark?: ReactNode;
  children?: ReactNode;
  /** Macht den Avatar antippbar, zum Beispiel um die Karte dieser Person anzusehen. */
  onOpen?: () => void;
}

/** Mitspieler oben am Tisch: Avatar, Name, darunter Stand und Karten. */
export function Seat({ id, active, faded = false, mark, children, onOpen }: SeatProps) {
  const { nameOf, memberOf } = useTable();
  const member = memberOf(id);
  const away = !member?.connected;
  return (
    <li className={`member${faded || away ? ' away' : ''}${active ? ' active' : ''}`}>
      <span className="seat" data-at={id}>
        {onOpen ? (
          <Press kind="side" className="opens" aria-label={nameOf(id)} onClick={onOpen}>
            <Avatar seed={member?.avatar ?? 'leer'} frame={member?.frame} size={48} />
          </Press>
        ) : (
          <Avatar seed={member?.avatar ?? 'leer'} frame={member?.frame} size={48} />
        )}
        {mark && <span className="mark"><Tick>{mark}</Tick></span>}
        <Taken id={id} />
        <Bubble id={id} />
      </span>
      <span className="name"><PersonName admin={member?.admin} friend={member?.friend}>{nameOf(id)}</PersonName></span>
      {children}
    </li>
  );
}

/** Verdeckte Karten, die gerade zu dieser Person fliegen. */
function Taken({ id }: { id: string }) {
  const moment = useTable().moments[id];
  if (!moment?.cards) return null;
  return (
    <span key={moment.id} className="taken" aria-hidden>
      {Array.from({ length: Math.min(4, moment.cards) }, (_, i) => (
        <Fly key={i} from={moment.from} delay={i * 0.1} vanish>
          <LastCardBack />
        </Fly>
      ))}
    </span>
  );
}

/** Eine Person im Zweierspiel: links Avatar und Name, rechts Uhr, Steine oder Gefangene. */
export function Side({ id, active, label, children }: { id: string; active: boolean; label: string; children?: ReactNode }) {
  const { nameOf, memberOf } = useTable();
  const member = memberOf(id);
  return (
    <div className={`side${active ? ' active' : ''}${member?.connected ? '' : ' away'}`}>
      <span className="avatarSpot" data-at={id}>
        <Avatar seed={member?.avatar ?? 'leer'} frame={member?.frame} size={40} />
        <Bubble id={id} />
      </span>
      <span className="who">
        <span className="name"><PersonName admin={member?.admin} friend={member?.friend}>{nameOf(id)}</PersonName></span>
        <span className="small muted">{label}</span>
      </span>
      <span className="extra">{children}</span>
    </div>
  );
}
