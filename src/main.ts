import './style.css';
import { t } from './i18n';
import { music, sfx } from './audio';
import { settings, saveSettings, isAdultConfirmed, confirmAdult, FULL_TITLE } from './state';
import { el, stage, button, modal, fitStage, autoFitText } from './ui';
import { Game } from './game';
import { chapterList, MENU_MUSIC, CHAPTER_SELECT_MUSIC } from './data/config';

document.title = FULL_TITLE;
let current: HTMLElement | null = null;
let rebuild: () => void = () => {};

function swap(screen: HTMLElement, build: () => void) {
  rebuild = build;
  const old = current;
  current = screen;
  stage().append(screen);
  requestAnimationFrame(() => screen.classList.add('in'));
  if (old) { old.classList.remove('in'); setTimeout(() => old.remove(), 450); }
}

// ───────────── Main menu ─────────────
function showMenu() {
  const s = el('div', 'screen menu');
  const panel = el('div', 'menu-panel');
  const logo = el('img', 'menu-logo'); logo.src = 'assets/ui/logo.webp'; logo.alt = FULL_TITLE.split(' - ')[0];
  const col = el('div', 'menu-buttons');
  col.append(
    button('ui.newGame', showChapters, 'confirm'),
    button('ui.loadGame', () => modal({ title: t('ui.soon.load.title'), body: t('ui.soon.load.body'), buttons: [{ label: t('ui.close'), onClick: () => {}, kind: 'back' }], dismissable: true })),
    button('ui.gallery', () => modal({ title: t('ui.soon.gallery.title'), body: t('ui.soon.gallery.body'), buttons: [{ label: t('ui.close'), onClick: () => {}, kind: 'back' }], dismissable: true })),
    button('ui.settings', openSettings),
    button('ui.exit', exitGame, 'back'),
  );
  panel.append(logo, col);
  const badge = el('div', 'version-badge'); badge.textContent = t('ui.version');
  s.append(panel, badge);
  music.play(MENU_MUSIC);
  swap(s, showMenu);
}

function exitGame() {
  modal({
    title: t('ui.exit'), body: t('ui.exit.body'),
    buttons: [
      { label: t('ui.exit'), kind: 'confirm', keepOpen: true, onClick: () => { window.close(); setTimeout(() => { stage().querySelectorAll('.modal p').forEach((p) => (p.textContent = t('ui.exit.web'))); }, 250); } },
      { label: t('ui.back'), kind: 'back', onClick: () => {} },
    ],
  });
}

// ───────────── Settings ─────────────
function openSettings() {
  const wrap = el('div', 'settings');
  const langRow = el('div', 'row'); const lab = el('label'); lab.textContent = t('ui.settings.language');
  const langs = el('div', 'seg');
  (['en', 'es'] as const).forEach((l) => {
    const b = el('button', 'seg-btn' + (settings.lang === l ? ' active' : '')); b.textContent = t(`ui.settings.lang.${l}`);
    b.addEventListener('pointerenter', () => sfx.hover());
    b.addEventListener('click', () => { if (settings.lang === l) return; settings.lang = l; saveSettings(); sfx.click(); closeSettings(); rebuild(); openSettings(); });
    langs.append(b);
  });
  langRow.append(lab, langs); wrap.append(langRow);
  const slider = (key: 'music' | 'sfx' | 'speed', labelKey: string, min: number, max: number, step: number) => {
    const row = el('div', 'row'); const l = el('label'); l.textContent = t(labelKey);
    const i = el('input'); i.type = 'range'; i.min = String(min); i.max = String(max); i.step = String(step); i.value = String(settings[key]);
    i.addEventListener('input', () => { settings[key] = Number(i.value); saveSettings(); music.refreshVolume(); });
    i.addEventListener('change', () => { if (key === 'sfx') sfx.click(); });
    row.append(l, i); wrap.append(row);
  };
  slider('music', 'ui.settings.music', 0, 1, 0.05);
  slider('sfx', 'ui.settings.sfx', 0, 1, 0.05);
  slider('speed', 'ui.settings.speed', 10, 120, 5);
  closeSettings = modal({ title: t('ui.settings.title'), content: wrap, buttons: [{ label: t('ui.close'), kind: 'back', onClick: () => {} }], dismissable: true });
}
let closeSettings: () => void = () => {};

// ───────────── Chapter select ─────────────
function showChapters() {
  const s = el('div', 'screen chapters');
  const h = el('h1', 'screen-title'); h.textContent = t('ui.chapters.title');
  const row = el('div', 'cards');
  for (const c of chapterList) {
    const card = el('div', 'card ' + (c.available ? 'available' : 'locked'));
    if (c.available) {
      const thumbWrap = el('div', 'card-thumb-wrap');
      const th = el('img', 'card-thumb'); th.src = 'assets/ui/nathalie_thumb.webp'; th.alt = '';
      thumbWrap.append(th);
      const frame = el('img', 'card-frame'); frame.src = 'assets/ui/chapter_available.webp'; frame.alt = '';
      const label = el('div', 'card-label');
      const b = el('b'); b.textContent = t(`${c.id}.label`);
      const sp = el('span'); sp.textContent = t(`${c.id}.subtitle`);
      label.append(b, sp);
      autoFitText(b, 18, 11);
      autoFitText(sp, 12, 8);
      card.append(thumbWrap, frame, label);
      card.tabIndex = 0;
      card.addEventListener('pointerenter', () => sfx.hover());
      const go = () => { sfx.confirm(); startChapter(c.id); };
      card.addEventListener('click', go);
      card.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    } else {
      const frame = el('img', 'card-frame'); frame.src = 'assets/ui/chapter_locked.webp'; frame.alt = t('ui.chapters.locked');
      card.title = t('ui.chapters.soon'); card.append(frame);
    }
    row.append(card);
  }
  const back = button('ui.back', showMenu, 'back'); back.classList.add('chapters-back');
  s.append(h, row, back);
  music.play(CHAPTER_SELECT_MUSIC);
  swap(s, showChapters);
}

function startChapter(id: string) {
  const host = el('div', 'screen game-host');
  const game = new Game(id, (finished) => {
    if (finished) {
      modal({ title: t('ui.end.title'), body: t('ui.end.body'), buttons: [{ label: t('ui.end.button'), kind: 'confirm', onClick: showMenu }] });
    } else showMenu();
  });
  swap(host, () => {});
  game.mount(host);
}

// ───────────── Age gate + boot ─────────────
function ageGate(then: () => void) {
  if (isAdultConfirmed()) return then();
  const black = el('div', 'screen in age-bg'); stage().append(black);
  modal({
    title: t('ui.age.title'), body: t('ui.age.body'),
    buttons: [
      { label: t('ui.confirm'), kind: 'confirm', onClick: () => { confirmAdult(); black.remove(); then(); } },
      { label: t('ui.leave'), kind: 'back', keepOpen: true, onClick: () => { const p = stage().querySelector('.modal p'); if (p) p.textContent = t('ui.age.denied'); window.close(); } },
    ],
  });
}

window.addEventListener('resize', fitStage);
fitStage();
window.addEventListener('pointerdown', () => music.unlock());
ageGate(showMenu);
