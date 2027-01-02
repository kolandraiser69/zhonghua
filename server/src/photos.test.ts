import type { AddressInfo } from 'node:net';
import { io, type Socket } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PHOTO_BYTES, PHOTO_EACH, type ClientEvents, type LobbyView, type Seat, type ServerEvents } from 'shared';
import { createApp } from './app.ts';
import { fitsPhoto } from './photos.ts';

const jpeg = (width: number, height: number, size = 400): Buffer => {
  const data = Buffer.alloc(size);
  data.set([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8]);
  data.writeUInt16BE(height, 13);
  data.writeUInt16BE(width, 15);
  return data;
};

describe('Bildprüfung', () => {
  it('nimmt nur kleine JPEGs', () => {
    expect(fitsPhoto(jpeg(900, 600))).toBe(true);
    expect(fitsPhoto(jpeg(20_000, 20_000))).toBe(false);
    expect(fitsPhoto(jpeg(900, 600, PHOTO_BYTES + 1))).toBe(false);
    expect(fitsPhoto(Buffer.from(`<svg onload="alert(1)">${'x'.repeat(200)}`))).toBe(false);
    expect(fitsPhoto(jpeg(900, 600).subarray(0, 50))).toBe(false);
  });
});

describe('Bilder über den Server', () => {
  let server: ReturnType<typeof createApp>;
  let url: string;
  let clients: Socket<ServerEvents, ClientEvents>[];
  let views: Map<number, LobbyView>;
  let seats: Seat[];
  beforeEach(async () => {
    server = createApp({ clientDir: 'gibt-es-nicht', ownerPassword: undefined, production: false });
    await new Promise<void>((done) => server.listen(0, done));
    url = `http://localhost:${(server.address() as AddressInfo).port}`;
    clients = [];
    views = new Map();
    seats = [];
    for (let i = 0; i < 3; i++) {
      const client: (typeof clients)[number] = io(url, { transports: ['websocket'], forceNew: true });
      clients.push(client);
      client.on('lobby:state', (v) => void views.set(i, v));
      const profile = { name: `P${i}`, avatar: 'abc' };
      const r = await new Promise<{ ok: true; data: Seat } | { ok: false }>((done) =>
        i === 0 ? client.emit('lobby:create', profile, done) : client.emit('lobby:join', { ...profile, code: seats[0]!.code }, done),
      );
      if (!r.ok) throw new Error('kein Platz');
      seats.push(r.data);
    }
    await new Promise((done) => clients[0]!.emit('lobby:game', 'memes', done));
    await new Promise((done) => clients[0]!.emit('game:start', { rounds: 1, seconds: 60, source: 'own' }, done));
  });
  afterEach(async () => {
    clients.forEach((c) => c.disconnect());
    await new Promise((done) => server.close(done));
  });
  const send = (method: string, who: number, body?: Buffer, id = '', token = seats[who]!.token) =>
    fetch(`${url}/api/photo${id && `/${id}`}`, { method, headers: { 'x-lobby': seats[who]!.code, 'x-seat': token }, ...(body && { body: new Uint8Array(body) }) }).then((r) => r.status);
  const view = async (who: number, ok: (v: Extract<NonNullable<LobbyView['table']>, { game: 'memes' }>['view']) => boolean) => {
    for (let i = 0; i < 100; i++) {
      const table = views.get(who)?.table;
      if (table?.game === 'memes' && ok(table.view)) return table.view;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw new Error('Sicht kam nicht');
  };

  it('lädt hoch, zeigt nur der eigenen Person die Kennung und löscht', async () => {
    expect(await send('POST', 1, jpeg(900, 600))).toBe(204);
    const [id] = (await view(1, (v) => v.photos.length === 1)).photos;
    expect((await view(2, (v) => v.total === 1)).photos).toEqual([]);
    expect(JSON.stringify(views.get(2))).not.toContain(id);
    const image = await fetch(`${url}/api/photo/${id}`);
    expect([image.status, image.headers.get('content-type'), image.headers.get('x-content-type-options')]).toEqual([200, 'image/jpeg', 'nosniff']);
    expect(await send('DELETE', 2, undefined, id)).toBe(409);
    expect(await send('DELETE', 1, undefined, id)).toBe(204);
    expect((await fetch(`${url}/api/photo/${id}`)).status).toBe(404);
  });
  it('weist fremde Tokens, falsche Dateien und zu viele Bilder ab', async () => {
    expect(await send('POST', 1, jpeg(900, 600), '', 'falsch')).toBe(409);
    expect(await send('POST', 1, Buffer.alloc(500, 'x'))).toBe(415);
    expect(await send('POST', 1, jpeg(900, 600, PHOTO_BYTES + 5_000))).toBe(415);
    for (let i = 0; i < PHOTO_EACH; i++) expect(await send('POST', 1, jpeg(900, 600))).toBe(204);
    expect(await send('POST', 1, jpeg(900, 600))).toBe(409);
  });
  it('löscht alle Bilder, wenn das Spiel endet', async () => {
    await send('POST', 0, jpeg(900, 600));
    const [id] = (await view(0, (v) => v.photos.length === 1)).photos;
    await new Promise((done) => clients[0]!.emit('game:end', done));
    expect((await fetch(`${url}/api/photo/${id}`)).status).toBe(404);
    expect(await send('POST', 0, jpeg(900, 600))).toBe(409);
  });
});
