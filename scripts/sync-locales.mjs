// Translation / script sync utility. Run: npm run i18n:sync
// Parses every `scenes scripts/*.txt` (English, verbatim) and generates:
//   - src/data/chapters.json   structured script (ops reference string keys)
//   - locales/en.json          English strings (verbatim from the script)
//   - locales/es.json          existing translations preserved; NEW keys are added as "" (untranslated)
// Reports missing / orphaned / stale Spanish entries. Keys are stable per chapter+scene+counter,
// so append new lines at the end of a scene, or re-translate with the stale report.
import fs from 'node:fs';
import path from 'node:path';

const SCRIPT_DIR = 'scenes scripts';
const LOCALES = 'locales';
const UI_FILE = path.join(LOCALES, 'ui.en.json'); // hand-maintained UI strings (source of truth for UI keys)

const SPRITE_MAP = {
  'nathalie': {
    'cheerful wave': 'hi', 'relaxed smile': 'base', 'conversational': 'idle', 'laughing': 'laugh',
    'playful tease': 'tease', 'tired': 'tired', 'worried': 'worried',
  },
  'watchman': {
    'polite customer-service smile': 'polite', 'warm customer-service smile': 'kind', 'neutral': 'idle_smile',
    'bashful chuckle': 'ashamed', 'sly lecherous smirk': 'evillook',
  },
};
const CHAR_ID = { nathalie: 'nathalie', watchman: 'watchman' };

const files = fs.readdirSync(SCRIPT_DIR).filter((f) => f.endsWith('.txt')).sort();
const en = {};
const chapters = [];

files.forEach((file, fi) => {
  const chNo = String(fi + 1).padStart(2, '0');
  const text = fs.readFileSync(path.join(SCRIPT_DIR, file), 'utf8').replace(/\r\n/g, '\n');
  const chapter = { id: `ch${chNo}`, file, scenes: [] };
  let scene = null, counter = 0, speaker = null; // speaker: {id, mode}
  const put = (prefix, value) => { const key = `${chapter.id}.${scene ? scene.id : 'x'}.${prefix}${String(++counter).padStart(3, '0')}`; en[key] = value; return key; };
  const ops = () => scene.ops;

  const blocks = text.split(/\n{2,}/); // paragraphs
  for (const raw of blocks) {
    const block = raw.trim();
    if (!block || block === '---') continue;
    let m;
    if (/^##? /.test(block)) {
      for (const l of block.split('\n')) {
        if ((m = l.match(/^# (.+)$/))) en[`${chapter.id}.label`] = m[1];
        else if ((m = l.match(/^## (.+)$/))) en[`${chapter.id}.subtitle`] = m[1];
      }
      continue;
    }
    if ((m = block.match(/^### SCENE (\d+)\s*[–-]\s*(.+)$/))) {
      scene = { id: `s${m[1]}`, title: m[2], ops: [] }; chapter.scenes.push(scene); counter = 0; speaker = null; continue;
    }
    if (!scene) continue;

    // bracketed directive lines (possibly several lines in one block)
    const lines = block.split('\n');
    if (lines.every((l) => /^\*\*\[.+\]\*\*$/.test(l.trim()))) {
      speaker = null;
      for (const l of lines) {
        const d = l.trim().replace(/^\*\*\[/, '').replace(/\]\*\*$/, '');
        const [kind, ...rest] = d.split(':'); const val = rest.join(':').trim();
        if (kind === 'SFX') ops().push({ t: 'sfx', note: val });
        else if (kind === 'BG') {
          const [bgName, flag] = val.split('|').map((s) => s.trim());
          if (/^[a-z0-9_]+$/.test(bgName)) ops().push({ t: 'bg', bg: bgName, ...(flag === 'zoom' ? { zoom: true } : {}) });
          else ops().push({ t: 'bg', note: val });
        }
        else if (kind === 'SPRITE') {
          const [who, what] = val.split(/\s+[–-]\s+/);
          const w = who.trim().toLowerCase(); const a = (what || '').trim().toLowerCase();
          if (a.startsWith('exit')) ops().push({ t: 'exit', who: CHAR_ID[w], dir: a.includes('left') ? 'left' : 'right' });
          else {
            const pose = SPRITE_MAP[w]?.[a];
            if (!pose) console.warn(`  ! unmapped sprite "${val}" -> add it to SPRITE_MAP`);
            ops().push({ t: 'sprite', who: CHAR_ID[w], pose: pose || 'base' });
          }
        }
      }
      continue;
    }

    // speaker header (first line) + body
    if ((m = lines[0].trim().match(/^\*\*([A-Z][A-Z \-']*?)(?: \(([A-Z ]+)\))?\*\*$/)) && lines.length > 1) {
      const name = m[1].toLowerCase(); const tag = m[2];
      const body = lines.slice(1).join('\n').trim();
      speaker = { name, tag };
      pushSpeech(speaker, body);
      continue;
    }
    if ((m = block.match(/^\*\*([A-Z][A-Z \-']*?)(?: \(([A-Z ]+)\))?\*\*$/))) { speaker = { name: m[1].toLowerCase(), tag: m[2] }; continue; } // header alone

    // paragraph following a header (continued speech)
    if (speaker && speaker.cont) { pushSpeech(speaker, block); continue; }
    // otherwise plain italic stage direction / narration
    pushSpeech({ name: null, tag: 'NARRATION', stage: true }, block);
  }

  function pushSpeech(sp, body) {
    // mark that following paragraphs belong to the same speaker until a new header/direction
    sp.cont = !sp.stage;
    let kind, who = null, text = body;
    if (sp.stage) kind = 'narr';
    else if (sp.tag === 'NARRATION') kind = 'narr';
    else if (sp.tag === 'INTERNAL MONOLOGUE') kind = 'mono';
    else kind = 'say';
    if (kind !== 'narr') who = CHAR_ID[sp.name] || sp.name;
    if (kind === 'narr' && sp.name) who = CHAR_ID[sp.name];
    // strip a fully-italic wrapper (*...*) for stage directions / monologue; italics are applied via style
    if ((kind === 'mono' || sp.stage) && /^\*[^*][\s\S]*[^*]\*$/.test(text) && !text.slice(1, -1).includes('*')) text = text.slice(1, -1);
    const key = put(kind === 'narr' ? 'n' : kind === 'mono' ? 'm' : 'd', text);
    const op = { t: kind, key };
    if (kind !== 'narr') op.who = who;
    if (sp.stage) op.stage = true;
    scene.ops.push(op);
  }
  // header-only speaker state must persist across paragraphs: handled through `speaker.cont`
  chapters.push(chapter);
  // scene title keys
  chapter.scenes.forEach((s) => { en[`${chapter.id}.${s.id}.title`] = s.title; });
});

// merge hand-maintained UI strings
const ui = fs.existsSync(UI_FILE) ? JSON.parse(fs.readFileSync(UI_FILE, 'utf8')) : {};
Object.assign(en, ui);

fs.mkdirSync('src/data', { recursive: true });
fs.writeFileSync('src/data/chapters.json', JSON.stringify(chapters, null, 1));
fs.mkdirSync(LOCALES, { recursive: true });
fs.writeFileSync(path.join(LOCALES, 'en.json'), JSON.stringify(en, null, 1));

// ES sync
const esPath = path.join(LOCALES, 'es.json');
const es = fs.existsSync(esPath) ? JSON.parse(fs.readFileSync(esPath, 'utf8')) : {};
const esMeta = fs.existsSync(path.join(LOCALES, '.es.source.json')) ? JSON.parse(fs.readFileSync(path.join(LOCALES, '.es.source.json'), 'utf8')) : {};
const missing = [], stale = [], orphan = [];
for (const k of Object.keys(en)) {
  if (!(k in es) || es[k] === '') { missing.push(k); es[k] = es[k] ?? ''; }
  else if (esMeta[k] && esMeta[k] !== en[k]) stale.push(k);
}
for (const k of Object.keys(es)) if (!(k in en)) orphan.push(k);
const sorted = Object.fromEntries(Object.keys(en).map((k) => [k, es[k]]));
fs.writeFileSync(esPath, JSON.stringify(sorted, null, 1));
fs.writeFileSync(path.join(LOCALES, '.es.source.json'), JSON.stringify(Object.fromEntries(Object.keys(en).filter((k) => sorted[k]).map((k) => [k, en[k]])), null, 1));

console.log(`Parsed ${files.length} script(s), ${Object.keys(en).length} strings.`);
if (missing.length) console.log(`Untranslated (${missing.length}):\n  ` + missing.join('\n  '));
if (stale.length) console.log(`Stale — English changed since translation (${stale.length}):\n  ` + stale.join('\n  '));
if (orphan.length) console.log(`Orphaned ES keys (removed) (${orphan.length}):\n  ` + orphan.join('\n  '));
if (!missing.length && !stale.length) console.log('Spanish is fully in sync ✔');
