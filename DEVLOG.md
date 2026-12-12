# DEVLOG

## v0.0.2 — 2026-12-11
**Scope:** correcciones visuales/UX tras prueba en navegador, retroceso (`Back/Rewind`), nomenclatura estricta `Watchman` y secuencia visual CCTV de introducción en Escena 01.

### Assets
- Optimizados los 4 fondos nuevos de `nathalie 1b scenes/` a WebP 1920×1080 en `public/assets/backgrounds/` (`control_room_night.webp`, `cam_nathalie_lobby.webp`, `cam_nathalie_boyfriend_greet.webp`, `cam_nathalie_boyfriend_kiss.webp`): **9.73 MB → 0.77 MB**; originales eliminados tras verificar.

### Cambios principales
- **Nomenclatura:** Eliminada toda mención a `Protagonist` en guion (`scenes scripts/nathalie scene 01.txt`), parser (`scripts/sync-locales.mjs`) y traducciones (`Watchman` / `Vigilante`). `WATCHMAN (NARRATION)` se mantiene en cursiva sin etiqueta de nombre.
- **Retroceso (`Back / Rewind`):** Nuevo HUD inferior en la Visual Novel (`ATRÁS`/`BACK`, `AUTO`, `SALTAR`/`SKIP`) + soporte para `ArrowLeft` y rueda hacia arriba (`wheel up`). Restaura determinísticamente fondo, sprites activos/poses y `localStorage` autosave dentro de la escena activa.
- **Menú Principal:** Bloque completo (logo + 5 botones) movido al tercio izquierdo (`left: 6.5%`, máx. `480px`) con márgenes holgados para no cortar `EXIT` y dejar despejados al guardia y los monitores.
- **Contención Auto-Fit:** `autoFitText` en `src/ui.ts` + CSS (`padding: 0 14%`, `overflow: hidden`, `white-space: nowrap`) aplicado en todos los botones y tarjetas en EN/ES.
- **Chapter Select:** `nathalie_thumb.webp` recortado detrás del marco `chapter_available.webp` (`z-index: 0`) dejando el punto rojo `REC` y el bisel encima; `CHAPTER 01` y `NATHALIE – APARTAMENTO 1B` centrados dentro del rectángulo oscuro inferior (`nameplate`).
- **Intro Escena 01:** Secuencia sincronizada con crossfade y zoom CCTV (`control_room_night` → `cam_nathalie_lobby` → `cam_nathalie_boyfriend_greet` → `cam_nathalie_boyfriend_kiss` → `lobby` en Escena 02).
- **Versionado:** Actualizado a `v0.0.2` en título, badge, `package.json`, `electron/main.cjs`, `locales/`, `AI_CONTEXT.md` y `DEVLOG.md`.

## v0.0.1 — 2026-12-11
**Scope:** first playable vertical slice (menu → chapter select → Chapter 01 scenes 01–02), EN/ES.

### Assets (raw 113.93 MB → 11.92 MB; `public/assets` = 11.25 MB)
| Folder | Before | After |
|---|---|---|
| characters | 67.73 MB | 0 (originals deleted) |
| backgrounds | 2.31 MB | 0 |
| main menu | 17.86 MB | 0 (`ui_layout.png` deleted) |
| chapter select | 1.24 MB | 0 |
| music | 24.79 MB | 11.92 MB (only the 3 assigned tracks converted & removed; 6 unassigned tracks kept) |
- Fixed typos: `nathali_laugh`→`nathalie_laugh`, `wathman_polite`→`watchman_polite`.
- 12 sprites → WebP, 1400px tall, q88, alpha kept. Backgrounds/UI → WebP. `lobby.jpeg` (the `Gemini_Generated_…` file was already named `lobby.jpeg`) → `lobby.webp`. Logo trimmed of transparent padding.
- `nathalie_thumb.webp` auto-cropped from `nathalie_base` (alpha bounding box → head region, fit to the 346×186 window of `chapter_available`).
- BGM → `.ogg` + `.mp3` @128 kbps.

### Code
- Vite + TS + DOM/CSS; 1920×1080 scaled stage; relative base for itch/Electron/Capacitor.
- Screens: 18+ age gate (localStorage), main menu, settings (language, music/SFX volume, text speed), chapter select, game, end modal; LOAD GAME / GALLERY placeholder modals.
- Synthesised WebAudio UI SFX (hover/click/confirm/back/advance); BGM crossfade.
- Typewriter text, click/Space/Enter advance, speaker dimming, fade scene transitions, silent autosave.
- Window title + menu badge: `The Watchman's Lust - v0.0.1`.
- `scripts/sync-locales.mjs`: parses the English scripts verbatim → `chapters.json` + `locales/en.json`, syncs `es.json` (missing/stale/orphan report). 92 strings, Spanish 100% in sync.
- Electron shell (`electron/main.cjs`) and `capacitor.config.ts` added (not packaged/tested yet).

### Decisions
- "Protagonist" → "Watchman"/"Vigilante" in UI/tags; English source script text left untouched (stage directions still say "protagonist" verbatim).
- NEW GAME → Chapter Select → card starts from the beginning; autosave is written but only consumable once LOAD GAME exists.
- npm install scripts for sharp/esbuild/electron are not run by default in this environment's npm; sharp and esbuild worked anyway. If Electron fails to launch, run `node node_modules/electron/install.js`.

### Not done / next
- Visual QA of sprite scale/positions on real art; LOAD/GALLERY; Android/iOS platform generation; Electron packaging test.
