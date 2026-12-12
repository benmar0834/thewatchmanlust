import en from '../locales/en.json';
import es from '../locales/es.json';
import { settings } from './state';

const dict: Record<string, Record<string, string>> = { en, es };

export const t = (key: string): string => dict[settings.lang]?.[key] || dict.en[key] || key;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Minimal inline markup: *emphasis* and newlines. Everything else is escaped. */
export const rich = (s: string): string => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>').replace(/\n/g, '<br>');
