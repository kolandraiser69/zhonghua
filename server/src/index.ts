import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';

const port = Number(process.env.PORT ?? 3000);
const app = createApp({
  clientDir: fileURLToPath(new URL('../../client/dist', import.meta.url)),
  ownerPassword: process.env.OWNER_PASSWORD,
  production: process.env.NODE_ENV === 'production',
});

app.listen(port, () => console.log(`Server läuft auf Port ${port}`));

// Render schickt vor jedem Neustart SIGTERM. Clients verbinden sich danach selbst neu.
process.on('SIGTERM', () => process.exit(0));
