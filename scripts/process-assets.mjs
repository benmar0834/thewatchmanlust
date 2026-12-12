// Asset pipeline: raw originals -> optimized public/assets. Run: npm run assets
// Usage: node scripts/process-assets.mjs [--keep-raw]
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const KEEP_RAW = process.argv.includes('--keep-raw');
const OUT = 'public/assets';
const MUSIC = 'music/Background Music for Visual Novels vol.3';
const SPRITE_H = 1400;
const ensure = (d) => fs.mkdirSync(d, { recursive: true });
const dirSize = (d) => {
  if (!fs.existsSync(d)) return 0;
  let s = 0;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    s += e.isDirectory() ? dirSize(p) : fs.statSync(p).size;
  }
  return s;
};
const mb = (b) => (b / 1048576).toFixed(2) + ' MB';

const rawDirs = ['characters', 'backgrounds', 'main menu', 'chapter select', 'music'];
const before = Object.fromEntries(rawDirs.map((d) => [d, dirSize(d)]));
const beforeOut = dirSize(OUT);

// 1. Fix typos in raw filenames
const typoFixes = [
  ['characters/nathalie/nathali_laugh.png', 'characters/nathalie/nathalie_laugh.png'],
  ['characters/watchman/wathman_polite.png', 'characters/watchman/watchman_polite.png'],
];
for (const [a, b] of typoFixes) if (fs.existsSync(a)) { fs.renameSync(a, b); console.log('renamed', a, '->', b); }

const produced = [];
const webp = async (input, output, { width, height, q = 85, trim = false, lossless = false } = {}) => {
  ensure(path.dirname(output));
  let img = sharp(input);
  if (trim) img = sharp(await img.trim({ threshold: 5 }).toBuffer());
  if (width || height) img = img.resize({ width, height, fit: 'inside', withoutEnlargement: true });
  await img.webp({ quality: q, alphaQuality: 95, effort: 5, lossless }).toFile(output);
  produced.push(output);
};

// 2. Sprites
const sprites = {
  nathalie: ['base', 'hi', 'idle', 'laugh', 'tease', 'tired', 'worried'],
  watchman: ['polite', 'kind', 'idle_smile', 'ashamed', 'evillook'],
};
const toDelete = [];
for (const [who, names] of Object.entries(sprites)) {
  for (const n of names) {
    const src = `characters/${who}/${who}_${n}.png`;
    if (!fs.existsSync(src)) { console.warn('MISSING', src); continue; }
    await webp(src, `${OUT}/characters/${who}/${who}_${n}.webp`, { height: SPRITE_H, q: 88 });
    toDelete.push(src);
  }
}

// 3. Backgrounds & UI
const lobbySrc = ['backgrounds/lobby.jpeg', 'backgrounds/Gemini_Generated_Image_dz7q2idz7q2idz7q.jpeg'].find(fs.existsSync);
if (lobbySrc) { await webp(lobbySrc, `${OUT}/backgrounds/lobby.webp`, { width: 1920, q: 85 }); toDelete.push(lobbySrc); }
await webp('main menu/menu_bg.jpeg', `${OUT}/ui/menu_bg.webp`, { width: 1920, q: 82 });
await webp('main menu/logo.png', `${OUT}/ui/logo.webp`, { width: 1500, q: 90, trim: true });
await webp('chapter select/chapter_select_bg.jpg', `${OUT}/ui/chapter_select_bg.webp`, { width: 1920, q: 82 });
await webp('chapter select/chapter_available.png', `${OUT}/ui/chapter_available.webp`, { q: 90 });
await webp('chapter select/chapter_locked.png', `${OUT}/ui/chapter_locked.webp`, { q: 90 });
await webp('chapter select/generic_UI_button.png', `${OUT}/ui/generic_ui_button.webp`, { q: 92 });
toDelete.push('main menu/menu_bg.jpeg', 'main menu/logo.png', 'chapter select/chapter_select_bg.jpg',
  'chapter select/chapter_available.png', 'chapter select/chapter_locked.png', 'chapter select/generic_UI_button.png');

// 4. Nathalie face thumbnail (fits the transparent window of chapter_available: 346x186 at x77,y63)
{
  const src = 'characters/nathalie/nathalie_base.png';
  const full = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = full.info;
  const alphaAt = (x, y) => full.data[(y * W + x) * 4 + 3];
  let top = H, bottom = 0;
  for (let y = 0; y < H; y++) { for (let x = 0; x < W; x += 4) if (alphaAt(x, y) > 40) { top = Math.min(top, y); bottom = Math.max(bottom, y); break; } }
  const figH = bottom - top;
  // horizontal centre of head: alpha centroid over the first ~9% of the figure
  let sx = 0, n = 0;
  for (let y = top; y < top + figH * 0.09; y++) for (let x = 0; x < W; x++) if (alphaAt(x, y) > 40) { sx += x; n++; }
  const cx = Math.round(sx / n);
  const aspect = 346 / 186;
  const cropH = Math.round(figH * 0.17); // head + a touch of shoulders
  const cropW = Math.round(cropH * aspect);
  const left = Math.max(0, Math.min(W - cropW, cx - Math.round(cropW / 2)));
  const t = Math.max(0, top - Math.round(figH * 0.01));
  const out = `${OUT}/ui/nathalie_thumb.webp`;
  ensure(path.dirname(out));
  await sharp(src).extract({ left, top: t, width: cropW, height: Math.min(cropH, H - t) })
    .resize(692, 372, { fit: 'cover' }).flatten({ background: '#2a1d24' }).webp({ quality: 88 }).toFile(out);
  produced.push(out);
  console.log(`thumb crop: ${cropW}x${cropH} @ ${left},${t} (figure ${top}-${bottom})`);
}

// 5. Audio (ogg ~128k + mp3 fallback)
const audio = [
  ['whisky.mp3', 'whisky'],
  ['shadows.mp3', 'shadows'],
  ['acoustic smile.mp3', 'acoustic_smile'],
];
ensure(`${OUT}/audio`);
for (const [file, name] of audio) {
  const src = path.join(MUSIC, file);
  if (!fs.existsSync(src)) { console.warn('MISSING', src); continue; }
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-vn', '-c:a', 'libvorbis', '-b:a', '128k', `${OUT}/audio/${name}.ogg`]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-vn', '-c:a', 'libmp3lame', '-b:a', '128k', `${OUT}/audio/${name}.mp3`]);
  produced.push(`${OUT}/audio/${name}.ogg`, `${OUT}/audio/${name}.mp3`);
  toDelete.push(src);
}

// 6. Verify, then clean up
const bad = produced.filter((p) => !fs.existsSync(p) || fs.statSync(p).size < 500);
if (bad.length) { console.error('VERIFY FAILED, raw files kept:', bad); process.exit(1); }
console.log(`verified ${produced.length} outputs`);
const uiLayout = 'main menu/ui_layout.png';
if (!KEEP_RAW) {
  if (fs.existsSync(uiLayout)) { fs.unlinkSync(uiLayout); console.log('deleted', uiLayout); }
  for (const f of toDelete) if (fs.existsSync(f)) fs.unlinkSync(f);
  // remove now-empty raw folders
  const rmEmpty = (d) => { if (!fs.existsSync(d)) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) if (e.isDirectory()) rmEmpty(path.join(d, e.name)); if (!fs.readdirSync(d).length) fs.rmdirSync(d); };
  ['characters', 'backgrounds', 'main menu', 'chapter select'].forEach(rmEmpty);
}

const after = Object.fromEntries(rawDirs.map((d) => [d, dirSize(d)]));
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
console.log('\n=== SIZE REPORT ===');
for (const d of rawDirs) console.log(`${d.padEnd(16)} ${mb(before[d]).padStart(10)} -> ${mb(after[d]).padStart(10)}`);
console.log(`raw total        ${mb(sum(before)).padStart(10)} -> ${mb(sum(after)).padStart(10)}`);
console.log(`public/assets    ${mb(beforeOut).padStart(10)} -> ${mb(dirSize(OUT)).padStart(10)}`);
