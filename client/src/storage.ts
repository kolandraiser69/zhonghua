/** Im privaten Modus kann der Speicher fehlen. Die App läuft dann ohne Merken weiter. */
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Absichtlich leer, siehe oben.
  }
}

export const savedLanguage = () => read('zh:language');
export const saveLanguage = (id: string) => write('zh:language', id);

export const savedProfile = () => ({ name: read('zh:name') ?? '', avatar: read('zh:avatar') ?? randomSeed() });
export const saveProfile = ({ name, avatar }: { name: string; avatar: string }) => {
  write('zh:name', name);
  write('zh:avatar', avatar);
};

/** Nur ein Merker, ob sich Nachfragen lohnt. Die Anmeldung selbst steckt in einem Cookie, das kein Skript lesen kann. */
export const savedAccount = () => read('zh:account') === '1';
export const saveAccount = (on: boolean) => write('zh:account', on ? '1' : null);

export const savedToken = (code: string) => read(`zh:seat:${code}`);
export const saveToken = (code: string, token: string | null) => write(`zh:seat:${code}`, token);

/** Abende, bei denen man mitmacht. Das Token erkennt Gäste wieder. Die neuesten stehen vorn. */
const evenings = () => (read('zh:events') ?? '').split(',').filter(Boolean).map((entry) => entry.split(':') as [string, string]);
export const savedEvents = (): string[] => evenings().map(([code]) => code);
export const savedEventToken = (code: string) => evenings().find(([c]) => c === code)?.[1] || null;
export const saveEventToken = (code: string, token: string | null) =>
  write('zh:events', [...(token ? [[code, token]] : []), ...evenings().filter(([c]) => c !== code)].slice(0, 30).map((e) => e.join(':')).join() || null);

export const savedAid = () => read('zh:aid') === '1';
export const saveAid = (on: boolean) => write('zh:aid', on ? '1' : null);

export type Theme = 'auto' | 'light' | 'dark';
export const savedTheme = (): Theme => {
  const saved = read('zh:theme');
  return saved === 'light' || saved === 'dark' ? saved : 'auto';
};
export const saveTheme = (theme: Theme) => write('zh:theme', theme === 'auto' ? null : theme);

/** Manche Geräte melden „weniger Bewegung“, obwohl man die Karten fliegen sehen will. */
export type Motion = 'auto' | 'on' | 'off';
export const savedMotion = (): Motion => {
  const saved = read('zh:motion');
  return saved === 'on' || saved === 'off' ? saved : 'auto';
};
export const saveMotion = (motion: Motion) => write('zh:motion', motion === 'auto' ? null : motion);

export const savedSound = () => read('zh:sound') !== '0';
export const saveSound = (on: boolean) => write('zh:sound', on ? null : '0');

/** Volksmusik, die nur zu zwei Sprachen gehört. */
export const savedMusic = () => read('zh:music') !== '0';
export const saveMusic = (on: boolean) => write('zh:music', on ? null : '0');

/** 3D-Tisch: `null` heißt aus, sonst die Stufe. */
export type ThreeChoice = 'auto' | 'low' | 'medium' | 'high';
export const savedThree = (): ThreeChoice | null => (['auto', 'low', 'medium', 'high'] as const).find((c) => c === read('zh:3d')) ?? null;
export const saveThree = (choice: ThreeChoice | null) => write('zh:3d', choice);

/** Sonderregeln, die der Host zuletzt für Letzte Karte gewählt hat. */
export const savedRules = (): string[] => (read('zh:lcrules') ?? '').split(',').filter(Boolean);
export const saveRules = (rules: string[]) => write('zh:lcrules', rules.join() || null);

/** Rollen, die der Host zuletzt für Werwölfe gewählt hat. */
export const savedRoles = (): string[] => (read('zh:roles') ?? 'seer,witch').split(',').filter(Boolean);
export const saveRoles = (roles: string[]) => write('zh:roles', roles.join());

/** 8 Zeichen: Der Zeichner leitet daraus ein ganzes Gesicht ab. */
export const randomSeed = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => (b % 36).toString(36)).join('');

/** Eigene Felder des Glücksrads, damit man sie nicht jedes Mal neu tippt. */
export const savedEntries = (): string[] => (read('zh:wheel') ?? '').split('\n').filter(Boolean);
export const saveEntries = (entries: string[]) => write('zh:wheel', entries.join('\n') || null);

/** Personen und laufende Partie beim Spielen an einem Gerät. */
export const readDevice = () => read('zh:device');
export const writeDevice = (text: string) => write('zh:device', text);
export const savedTurning = () => read('zh:turning') === '1';
export const saveTurning = (on: boolean) => write('zh:turning', on ? '1' : null);

/** Spielstände von Nebelpfad. Sie enthalten Geheimes der Leitung und bleiben auf ihrem Gerät. */
export const readMistSaves = () => read('zh:mist');
/** Meldet, ob es geklappt hat. Im privaten Modus oder bei vollem Speicher geht es schief. */
export function writeMistSaves(text: string): boolean {
  write('zh:mist', text);
  return read('zh:mist') === text;
}
