import { useState, type SubmitEvent } from 'react';
import { HINT_MAX } from 'shared';
import { Button } from '../ui/controls.tsx';
import { useTable } from './useTable.tsx';

/** Ein Wort schreiben und abschicken: Hinweise und der letzte Versuch des Impostors. */
export function WordForm({ type, label, action }: { type: 'hint' | 'guess'; label: string; action: string }) {
  const { send, busy } = useTable();
  const [word, setWord] = useState('');
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    void send({ type, word });
  };
  return (
    <form className="actions hintForm" onSubmit={submit}>
      <input aria-label={label} placeholder={label} autoComplete="off" maxLength={HINT_MAX} value={word} onChange={(event) => setWord(event.target.value)} />
      <Button submit main busy={busy || !word.trim()}>
        {action}
      </Button>
    </form>
  );
}
