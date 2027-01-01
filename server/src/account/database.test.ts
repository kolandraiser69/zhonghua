import { getMigrations } from 'better-auth/db/migration';
import { username } from 'better-auth/plugins';
import { expect, it } from 'vitest';
import { migrate, open } from './database.ts';

it('enthält alle Spalten, die Better Auth braucht, und läuft zweimal ohne Fehler', async () => {
  const db = await open('pglite:');
  await migrate(db);
  await migrate(db);
  const text = { type: 'string', required: true } as const;
  const { toBeCreated, toBeAdded } = await getMigrations({
    database: { db, type: 'postgres' },
    emailAndPassword: { enabled: true },
    plugins: [username({ displayUsername: false })],
    user: { additionalFields: { avatar: text, role: text } },
  });
  expect({ toBeCreated, toBeAdded }).toEqual({ toBeCreated: [], toBeAdded: [] });
  await db.destroy();
}, 60_000);
