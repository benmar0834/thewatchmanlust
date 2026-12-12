import chapters from './data/chapters.json';
import { sceneConfig } from './data/config';
import { t, rich } from './i18n';
import { music, sfx } from './audio';
import { settings, autosave, clearAutosave } from './state';
import { el, button } from './ui';

type Op = { t: string; key?: string; who?: string; pose?: string; dir?: string; bg?: string; zoom?: boolean; stage?: boolean };
interface Scene { id: string; ops: Op[] }
interface Chapter { id: string; scenes: Scene[] }

const POS: Record<string, string> = { watchman: '27%', nathalie: '73%' };
const sprite = (who: string, pose: string) => `assets/characters/${who}/${who}_${pose}.webp`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const isLine = (op?: Op) => !!op && (op.t === 'say' || op.t === 'mono' || op.t === 'narr');

export class Game {
  private ch: Chapter;
  private si = 0;
  private oi = 0;
  private lineHistory: number[] = [];
  private currentBg: string | null = null;
  private currentZoom = false;

  private root = el('div', 'screen game');
  private bgA = el('div', 'game-bg active');
  private bgB = el('div', 'game-bg');
  private activeBgLayer = 0;
  private chars = el('div', 'game-chars');
  private fadeEl = el('div', 'game-fade');
  private box = el('div', 'dialogue');
  private nameTag = el('div', 'name-tag');
  private text = el('div', 'dialogue-text');
  private hint = el('div', 'dialogue-hint');
  private hud = el('div', 'game-hud');
  private backBtn!: HTMLButtonElement;
  private autoBtn!: HTMLButtonElement;
  private skipBtn!: HTMLButtonElement;

  private sprites = new Map<string, HTMLImageElement>();
  private typing: { full: string; timer: number | null; done: boolean } | null = null;
  private autoMode = false;
  private skipMode = false;
  private autoTimer: number | null = null;
  private skipTimer: number | null = null;
  private lastWheel = 0;
  private busy = false;
  private dead = false;

  private keyHandler = (e: KeyboardEvent) => {
    if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowRight') {
      e.preventDefault();
      this.stopModes();
      void this.advance();
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      this.stopModes();
      this.rewind();
    }
  };

  private wheelHandler = (e: WheelEvent) => {
    if (e.deltaY >= -10) return;
    const now = performance.now();
    if (now - this.lastWheel < 160) return;
    this.lastWheel = now;
    e.preventDefault();
    this.stopModes();
    this.rewind();
  };

  constructor(chapterId: string, private onExit: (finished: boolean) => void) {
    this.ch = (chapters as unknown as Chapter[]).find((c) => c.id === chapterId)!;
    this.box.append(this.nameTag, this.text, this.hint);
    this.hint.textContent = t('ui.game.continue');

    const menu = button('ui.game.menu', () => this.exit(false), 'back');
    menu.classList.add('btn-small', 'game-menu');

    this.backBtn = this.hudButton('ui.game.back', () => { this.stopModes(); this.rewind(); }, 'back');
    this.autoBtn = this.hudButton('ui.game.auto', () => this.toggleAuto(), 'click');
    this.skipBtn = this.hudButton('ui.game.skip', () => this.toggleSkip(), 'click');
    this.hud.append(this.backBtn, this.autoBtn, this.skipBtn);
    this.hud.addEventListener('click', (e) => e.stopPropagation());

    this.root.append(this.bgA, this.bgB, this.chars, this.box, this.hud, menu, this.fadeEl);
    this.root.addEventListener('click', () => { this.stopModes(); void this.advance(); });
    this.root.addEventListener('wheel', this.wheelHandler, { passive: false });
  }

  private hudButton(key: string, onClick: () => void, kind: 'click' | 'back'): HTMLButtonElement {
    const b = el('button', 'hud-btn');
    b.textContent = t(key);
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') sfx.hover(); });
    b.addEventListener('click', (e) => { e.stopPropagation(); music.unlock(); sfx[kind](); onClick(); });
    return b;
  }

  mount(parent: HTMLElement) {
    parent.append(this.root);
    window.addEventListener('keydown', this.keyHandler);
    clearAutosave();
    void this.enterScene(0, true);
  }

  private exit(finished: boolean) {
    this.dead = true;
    this.stopModes();
    window.removeEventListener('keydown', this.keyHandler);
    this.root.removeEventListener('wheel', this.wheelHandler);
    if (this.typing?.timer) clearInterval(this.typing.timer);
    this.onExit(finished);
  }

  private stopModes() {
    this.autoMode = false;
    this.skipMode = false;
    if (this.autoTimer) { clearTimeout(this.autoTimer); this.autoTimer = null; }
    if (this.skipTimer) { clearTimeout(this.skipTimer); this.skipTimer = null; }
    this.autoBtn?.classList.remove('active');
    this.skipBtn?.classList.remove('active');
  }

  private toggleAuto() {
    this.skipMode = false;
    if (this.skipTimer) { clearTimeout(this.skipTimer); this.skipTimer = null; }
    this.skipBtn.classList.remove('active');
    this.autoMode = !this.autoMode;
    this.autoBtn.classList.toggle('active', this.autoMode);
    if (this.autoMode && (!this.typing || this.typing.done)) this.scheduleAuto();
  }

  private toggleSkip() {
    this.autoMode = false;
    if (this.autoTimer) { clearTimeout(this.autoTimer); this.autoTimer = null; }
    this.autoBtn.classList.remove('active');
    this.skipMode = !this.skipMode;
    this.skipBtn.classList.toggle('active', this.skipMode);
    if (this.skipMode) void this.runSkipStep();
  }

  private scheduleAuto() {
    if (!this.autoMode || this.dead) return;
    if (this.autoTimer) clearTimeout(this.autoTimer);
    this.autoTimer = window.setTimeout(() => {
      if (this.autoMode && !this.dead) void this.advance();
    }, 1800);
  }

  private async runSkipStep() {
    if (!this.skipMode || this.dead) return;
    await this.advance(true);
    if (this.skipMode && !this.dead) {
      this.skipTimer = window.setTimeout(() => void this.runSkipStep(), 110);
    }
  }

  private setBackground(bg: string | null, zoom = false, instant = false) {
    if (bg === this.currentBg && zoom === this.currentZoom && !instant) return;
    this.currentBg = bg;
    this.currentZoom = zoom;

    const apply = (layer: HTMLDivElement) => {
      layer.style.backgroundImage = bg ? `url(assets/backgrounds/${bg}.webp)` : 'none';
      layer.style.backgroundColor = '#000000';
      layer.classList.toggle('cctv-zoom', zoom);
    };

    if (instant) {
      const cur = this.activeBgLayer === 0 ? this.bgA : this.bgB;
      const other = this.activeBgLayer === 0 ? this.bgB : this.bgA;
      cur.classList.add('instant');
      apply(cur);
      cur.classList.add('active');
      other.classList.remove('active', 'cctv-zoom');
      requestAnimationFrame(() => cur.classList.remove('instant'));
      return;
    }

    const nextIdx = this.activeBgLayer === 0 ? 1 : 0;
    const next = nextIdx === 0 ? this.bgA : this.bgB;
    const prev = this.activeBgLayer === 0 ? this.bgA : this.bgB;
    this.activeBgLayer = nextIdx;
    apply(next);
    next.classList.add('active');
    prev.classList.remove('active');
  }

  private async enterScene(idx: number, first = false) {
    this.si = idx;
    this.oi = 0;
    this.lineHistory = [];
    this.updateBackBtn();

    const scene = this.ch.scenes[idx];
    const cfg = sceneConfig[`${this.ch.id}.${scene.id}`] ?? { bg: null, music: null };
    if (!first) { this.fadeEl.classList.add('on'); this.box.classList.remove('show'); await sleep(700); }
    else this.fadeEl.classList.add('on', 'instant');
    if (this.dead) return;

    this.chars.innerHTML = '';
    this.sprites.clear();
    this.setBackground(cfg.bg, false, true);
    music.play(cfg.music);
    this.fadeEl.classList.remove('instant');
    await sleep(60);
    this.fadeEl.classList.remove('on');
    await sleep(700);
    await this.step();
  }

  private showSprite(who: string, pose: string, instant = false) {
    let img = this.sprites.get(who);
    if (!img) {
      img = el('img', `char char-${who}`);
      img.alt = '';
      img.style.left = POS[who] ?? '50%';
      this.chars.append(img);
      this.sprites.set(who, img);
      img.src = sprite(who, pose);
      if (instant) img.classList.add('in');
      else requestAnimationFrame(() => requestAnimationFrame(() => img!.classList.add('in')));
    } else {
      img.src = sprite(who, pose);
    }
  }

  private highlight(who: string | null) {
    this.sprites.forEach((img, k) => img.classList.toggle('dim', !!who && k !== who));
  }

  private updateBackBtn() {
    this.backBtn.disabled = this.lineHistory.length <= 1;
  }

  /** Run non-blocking ops until a line of text is shown. */
  private async step() {
    const scene = this.ch.scenes[this.si];
    while (!this.dead) {
      const idx = this.oi;
      const op = scene.ops[idx];
      if (!op) {
        if (this.si + 1 < this.ch.scenes.length) return this.enterScene(this.si + 1);
        this.stopModes();
        this.box.classList.remove('show');
        this.fadeEl.classList.add('on');
        await sleep(800);
        return this.exit(true);
      }
      this.oi++;
      switch (op.t) {
        case 'bg':
          if (op.bg) this.setBackground(op.bg, !!op.zoom);
          break;
        case 'sprite':
          this.showSprite(op.who!, op.pose!);
          break;
        case 'exit': {
          const img = this.sprites.get(op.who!);
          if (img) {
            img.classList.add(op.dir === 'left' ? 'exit-left' : 'exit-right');
            this.sprites.delete(op.who!);
            setTimeout(() => img.remove(), 900);
          }
          break;
        }
        case 'say':
        case 'mono':
        case 'narr':
          this.lineHistory.push(idx);
          this.updateBackBtn();
          this.showLine(op, idx, this.skipMode);
          return;
        default:
          break;
      }
    }
  }

  private rewind() {
    if (this.busy || this.dead || this.lineHistory.length <= 1) return;
    if (this.typing?.timer) { clearInterval(this.typing.timer); this.typing.timer = null; }
    this.lineHistory.pop();
    const targetIdx = this.lineHistory[this.lineHistory.length - 1];
    this.oi = targetIdx + 1;
    this.updateBackBtn();
    sfx.back();
    this.restoreStateAt(targetIdx);
  }

  /** Rebuilds background + active sprites deterministically for a given op index in the active scene. */
  private restoreStateAt(targetIdx: number) {
    const scene = this.ch.scenes[this.si];
    const cfg = sceneConfig[`${this.ch.id}.${scene.id}`] ?? { bg: null, music: null };
    let bg: string | null = cfg.bg;
    let zoom = false;
    const activeSprites = new Map<string, string>();

    for (let i = 0; i <= targetIdx; i++) {
      const op = scene.ops[i];
      if (!op) break;
      if (op.t === 'bg' && op.bg) { bg = op.bg; zoom = !!op.zoom; }
      else if (op.t === 'sprite' && op.who && op.pose) activeSprites.set(op.who, op.pose);
      else if (op.t === 'exit' && op.who) activeSprites.delete(op.who);
    }

    this.setBackground(bg, zoom);

    for (const [who, img] of Array.from(this.sprites.entries())) {
      if (!activeSprites.has(who)) {
        img.remove();
        this.sprites.delete(who);
      }
    }
    for (const [who, pose] of activeSprites.entries()) {
      this.showSprite(who, pose, true);
    }

    const op = scene.ops[targetIdx];
    if (isLine(op)) this.showLine(op, targetIdx, true);
  }

  private showLine(op: Op, opIdx: number, instant = false) {
    autosave({ chapter: this.ch.id, scene: this.si, op: opIdx + 1 });
    const isNarr = op.t === 'narr';
    this.box.classList.add('show');
    this.box.className = `dialogue show ${op.t}`;
    if (isNarr) {
      this.nameTag.style.display = 'none';
      this.highlight(null);
    } else {
      this.nameTag.style.display = '';
      this.nameTag.textContent = t(`ui.speaker.${op.who}`);
      this.nameTag.dataset.who = op.who;
      this.highlight(op.who ?? null);
    }

    const full = t(op.key!);
    const html = rich(full);
    this.text.innerHTML = html;
    const walker = document.createTreeWalker(this.text, NodeFilter.SHOW_TEXT);
    const nodes: { n: Text; s: string }[] = [];
    while (walker.nextNode()) { const n = walker.currentNode as Text; nodes.push({ n, s: n.data }); n.data = ''; }
    const total = nodes.reduce((a, b) => a + b.s.length, 0);
    if (this.typing?.timer) clearInterval(this.typing.timer);
    const state = { full: html, timer: null as number | null, done: false };
    this.typing = state;

    const finish = () => {
      nodes.forEach(({ n, s }) => (n.data = s));
      state.done = true;
      if (state.timer) clearInterval(state.timer);
      state.timer = null;
      this.hint.classList.add('on');
      if (this.autoMode) this.scheduleAuto();
    };

    this.hint.classList.remove('on');
    const cps = instant || settings.speed >= 120 ? Infinity : settings.speed;
    if (!isFinite(cps)) { finish(); return; }
    let shown = 0;
    const t0 = performance.now();
    state.timer = window.setInterval(() => {
      const target = Math.min(total, Math.floor(((performance.now() - t0) / 1000) * cps));
      if (target === shown) return;
      shown = target;
      let left = shown;
      for (const { n, s } of nodes) { const k = Math.min(left, s.length); n.data = s.slice(0, k); left -= k; }
      if (shown >= total) finish();
    }, 16);
  }

  private async advance(fromSkip = false) {
    if (this.busy || this.dead) return;
    if (this.autoTimer) { clearTimeout(this.autoTimer); this.autoTimer = null; }
    if (this.typing && !this.typing.done) {
      const st = this.typing;
      if (st.timer) clearInterval(st.timer);
      this.text.innerHTML = st.full;
      st.done = true;
      this.hint.classList.add('on');
      if (this.autoMode) this.scheduleAuto();
      return;
    }
    this.busy = true;
    if (!fromSkip) sfx.advance();
    try { await this.step(); } finally { this.busy = false; }
  }
}
