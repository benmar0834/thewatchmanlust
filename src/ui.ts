import { t } from './i18n';
import { sfx, music } from './audio';

export const stage = () => document.getElementById('stage') as HTMLDivElement;

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

/** Auto-shrinks font size until `node` fits inside its available width without overflowing. */
export function autoFitText(node: HTMLElement, maxPx?: number, minPx = 10) {
  const fit = () => {
    if (!node.isConnected) return;
    node.style.fontSize = '';
    const cs = getComputedStyle(node);
    const base = maxPx ?? (parseFloat(cs.fontSize) || 24);
    let size = base;
    node.style.fontSize = `${size}px`;
    while (node.scrollWidth > node.clientWidth + 1 && size > minPx) {
      size = Math.max(minPx, size - 1);
      node.style.fontSize = `${size}px`;
    }
  };
  requestAnimationFrame(() => requestAnimationFrame(fit));
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(fit);
    ro.observe(node);
  }
}

/** Image-backed button; label is real (translatable) text over generic_ui_button.webp */
export function button(labelKey: string | (() => string), onClick: () => void, kind: 'click' | 'back' | 'confirm' = 'click'): HTMLButtonElement {
  const b = el('button', 'btn');
  const span = el('span', 'btn-label');
  span.textContent = typeof labelKey === 'function' ? labelKey() : t(labelKey);
  b.append(span);
  autoFitText(span);
  b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') sfx.hover(); });
  b.addEventListener('click', (e) => { e.stopPropagation(); music.unlock(); sfx[kind](); onClick(); });
  return b;
}

export interface ModalOpts { title: string; body?: string; content?: HTMLElement; buttons: { label: string; onClick: () => void; kind?: 'click' | 'back' | 'confirm'; keepOpen?: boolean }[]; dismissable?: boolean }

/** Opens a modal over the stage; returns a close function. */
export function modal(o: ModalOpts): () => void {
  const back = el('div', 'modal-backdrop');
  const box = el('div', 'modal');
  const h = el('h2'); h.textContent = o.title; box.append(h);
  if (o.body) { const p = el('p'); p.textContent = o.body; box.append(p); }
  if (o.content) box.append(o.content);
  const row = el('div', 'modal-buttons');
  const close = () => { back.classList.remove('in'); setTimeout(() => back.remove(), 220); };
  for (const b of o.buttons) row.append(button(() => b.label, () => { if (!b.keepOpen) close(); b.onClick(); }, b.kind ?? 'click'));
  box.append(row); back.append(box); stage().append(back);
  requestAnimationFrame(() => back.classList.add('in'));
  if (o.dismissable) back.addEventListener('click', (e) => { if (e.target === back) close(); });
  return close;
}

/** Scale the 1920x1080 stage to fit the window (letterboxed, centred). */
export function fitStage() {
  const s = stage();
  const k = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
  s.style.transform = `translate(-50%, -50%) scale(${k})`;
}
