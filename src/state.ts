export const VERSION = '0.0.2';
export const TITLE = "The Watchman's Lust";
export const FULL_TITLE = `${TITLE} - v${VERSION}`;

export interface Settings { lang: 'en' | 'es'; music: number; sfx: number; speed: number }
export interface Autosave { chapter: string; scene: number; op: number; t: number }

const P = 'twl.';
const read = <T>(k: string, d: T): T => {
  try { const v = localStorage.getItem(P + k); return v ? (JSON.parse(v) as T) : d; } catch { return d; }
};
const write = (k: string, v: unknown) => { try { localStorage.setItem(P + k, JSON.stringify(v)); } catch { /* storage unavailable */ } };

const defaultLang = (): 'en' | 'es' => (navigator.language || 'en').toLowerCase().startsWith('es') ? 'es' : 'en';

export const settings: Settings = { lang: defaultLang(), music: 0.6, sfx: 0.6, speed: 45, ...read<Partial<Settings>>('settings', {}) };
export const saveSettings = () => write('settings', settings);

export const isAdultConfirmed = () => read<boolean>('age18', false);
export const confirmAdult = () => write('age18', true);

/** Silent reading-progress autosave (consumed by LOAD GAME in a later version). */
export const autosave = (a: Omit<Autosave, 't'>) => write('autosave', { ...a, t: Date.now() });
export const readAutosave = () => read<Autosave | null>('autosave', null);
export const clearAutosave = () => { try { localStorage.removeItem(P + 'autosave'); } catch { /* ignore */ } };
