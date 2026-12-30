import type { ReactNode } from 'react';
import { Avatar } from '../ui/Avatar.tsx';
import { useTable } from './useTable.tsx';

interface SeatProps {
  id: string;
  active: boolean;
  faded?: boolean;
  mark?: ReactNode;
  children?: ReactNode;
}

/** Mitspieler oben am Tisch: Avatar, Name, darunter Stand und Karten. */
export function Seat({ id, active, faded = false, mark, children }: SeatProps) {
  const { nameOf, memberOf } = useTable();
  const member = memberOf(id);
  const away = !member?.connected;
  return (
    <li className={`member${faded || away ? ' away' : ''}${active ? ' active' : ''}`}>
      <span className="seat">
        <Avatar seed={member?.avatar ?? 'leer'} size={48} />
        {mark && <span className="mark">{mark}</span>}
      </span>
      <span className="name">{nameOf(id)}</span>
      {children}
    </li>
  );
}

/** Eine Person im Zweierspiel: links Avatar und Name, rechts Uhr, Steine oder Gefangene. */
export function Side({ id, active, label, children }: { id: string; active: boolean; label: string; children?: ReactNode }) {
  const { nameOf, memberOf } = useTable();
  const member = memberOf(id);
  return (
    <div className={`side${active ? ' active' : ''}${member?.connected ? '' : ' away'}`}>
      <Avatar seed={member?.avatar ?? 'leer'} size={40} />
      <span className="who">
        <span className="name">{nameOf(id)}</span>
        <span className="small muted">{label}</span>
      </span>
      <span className="extra">{children}</span>
    </div>
  );
}
