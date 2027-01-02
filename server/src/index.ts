import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';

const port = Number(process.env.PORT ?? 3000);
const app = createApp({
  clientDir: fileURLToPath(new URL('../../client/dist', import.meta.url)),
  ownerPassword: process.env.OWNER_PASSWORD,
  database: process.env.DATABASE_URL,
  authSecret: process.env.AUTH_SECRET,
  twitchId: process.env.TWITCH_CLIENT_ID,
  twitchSecret: process.env.TWITCH_CLIENT_SECRET,
  oddsKey: process.env.ODDS_API_KEY,
  oddsUrl: process.env.ODDS_API_URL,
  memes: true,
  production: process.env.NODE_ENV === 'production',
});

app.listen(port, () => console.log(`Server läuft auf Port ${port}`));

// Render schickt vor jedem Neustart SIGTERM. Clients verbinden sich danach selbst neu.
process.on('SIGTERM', () => {
  const late = new Promise((done) => setTimeout(done, 5_000));
  void Promise.race([app.finish(), late]).finally(() => process.exit(0));
});
