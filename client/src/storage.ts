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

export const savedProfile = () => ({
  name: read('zh:name') ?? '',
  avatar: read('zh:avatar') ?? randomSeed(),
});
export const saveProfile = ({ name, avatar }: { name: string; avatar: string }) => {
  write('zh:name', name);
  write('zh:avatar', avatar);
};

export const savedToken = (code: string) => read(`zh:seat:${code}`);
export const saveToken = (code: string, token: string | null) => write(`zh:seat:${code}`, token);

export const savedAid = () => read('zh:aid') === '1';
export const saveAid = (on: boolean) => write('zh:aid', on ? '1' : null);

export const randomSeed = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => (b % 36).toString(36)).join('');
