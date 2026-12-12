# AI_CONTEXT.md — The Watchman's Lust

Read this first. It is the handoff document for any AI/dev session.

## Language & Communication Rule
- **Responder SIEMPRE en castellano** al usuario (manteniendo los diálogos canónicos del guion en inglés y su traducción correspondiente en español).

## What this is
Adult (18+) visual novel, **v0.0.2**. Window title and main-menu badge: `The Watchman's Lust - v0.0.2` (constants in `src/state.ts`: `VERSION`, `FULL_TITLE`; also hard-coded in `index.html`, `electron/main.cjs`, `locales/ui.en.json`, `locales/es.json`; bump all + `package.json`).
Protagonist is strictly called **Watchman** (EN) / **Vigilante** (ES). Never use `"Protagonist"` in UI, speaker tags, stage directions, or script metadata. `WATCHMAN (NARRATION)` renders as italic narration with **no name tag**; `(INTERNAL MONOLOGUE)` renders italic **with** the Watchman name tag.

## Stack
Vite + TypeScript + plain DOM/CSS (no framework). Fixed 1920×1080 stage scaled to window (`fitStage` in `src/ui.ts`).
Targets: **Web/itch.io** (`npm run build:itch` → upload `dist/` zipped; `base: './'`), **Electron** (`electron/main.cjs`, `npm run electron:dev|electron:build`), **Capacitor** (`capacitor.config.ts`; run `npx cap add android|ios` once, then `npm run cap:sync`).

## Environment gotchas (Windows)
- Node lives in `C:\Program Files\nodejs` and may not be on PATH: `$env:Path += ";C:\Program Files\nodejs"`.
- PowerShell blocks `npm.ps1`; use `npm.cmd`.
- Workspace folder name contains `´` — quote paths.
- **Never open/attach .png/.jpg/.mp3 into LLM context** (huge). Inspect via filenames or sharp/ffmpeg scripts.

## Layout
```
src/main.ts        screens: age gate, main menu, chapter select, settings, exit, boot
src/game.ts        VN runtime (typewriter, sprites, scene transitions, autosave)
src/audio.ts       BGM crossfade (ogg, mp3 fallback) + WebAudio UI SFX (synthesised, no files)
src/state.ts       settings, 18+ flag, autosave (localStorage keys prefixed `twl.`)
src/i18n.ts        t(key) + rich() (*italic* markup)
src/ui.ts          button(), modal(), fitStage()
src/data/config.ts per-scene bg/music, chapter list, menu music
src/data/chapters.json  GENERATED structured script (do not hand-edit)
scenes scripts/*.txt    English source scripts (VERBATIM, source of truth)
locales/en.json    GENERATED. locales/ui.en.json = hand-written UI strings. locales/es.json = Spanish (hand/AI translated)
scripts/process-assets.mjs  raw art/audio -> public/assets (webp/ogg/mp3)
scripts/sync-locales.mjs    script parser + translation sync
public/assets/{characters,backgrounds,ui,audio}
```

## Workflow for new content
1. Drop the new script in `scenes scripts/` (same markdown conventions as `nathalie scene 01.txt`: `### SCENE NN – TITLE`, `**[SFX|BG|SPRITE: …]**`, `**SPEAKER (TAG)**`, italic stage directions). New sprite expression names go in `SPRITE_MAP` of `sync-locales.mjs`.
2. `npm run i18n:sync` → regenerates `chapters.json`/`en.json`; **adds missing keys to `es.json` as `""`** and lists untranslated / stale (English changed) / orphaned keys. Translate the empties, re-run until "Spanish is fully in sync ✔". Fallback at runtime is English then the key itself.
3. Add `<chapterId>.<sceneId>` to `sceneConfig` and flip the chapter to `available: true` in `src/data/config.ts`.
4. New raw art: put in the raw folders and extend `scripts/process-assets.mjs` (it deletes raw originals after verifying; pass `--keep-raw` to retain).

## Asset naming
Sprites: `assets/characters/<who>/<who>_<pose>.webp` (1400px tall). Nathalie: base hi idle laugh tease tired worried. Watchman: polite kind idle_smile ashamed evillook.
Script→pose: Cheerful Wave→hi, Relaxed Smile→base, Playful Tease→tease, Polite Customer-Service Smile→polite, Bashful Chuckle→ashamed, Sly Lecherous Smirk→evillook. (`kind`, `idle_smile`, `idle`, `laugh`, `tired`, `worried` are ready but unused so far.)
Scene 01 backgrounds (CCTV intro sequence): `control_room_night.webp` → `cam_nathalie_lobby.webp` → `cam_nathalie_boyfriend_greet.webp` → `cam_nathalie_boyfriend_kiss.webp` (with `.cctv-zoom`). Scene 02 = `lobby.webp`.
BGM: menu + chapter select `whisky`, scene 01 `shadows`, scene 02 `acoustic_smile`. Unused tracks remain in `music/Background Music for Visual Novels vol.3/` (original MP3s).
All buttons reuse `generic_ui_button.webp` with real text + `autoFitText` (`padding: 0 14%`, `overflow: hidden`, `white-space: nowrap`). `nathalie_thumb.webp` is drawn *behind* `chapter_available.webp` inside `.card-thumb-wrap` (`z-index: 0`, `overflow: hidden`), with `.card-label` centered inside the bottom dark nameplate (`top: 72.5%; height: 10.8%`).

## State / save
Autosave (`twl.autosave` = chapter/scene/op) is written silently on every line. **No loader yet**: LOAD GAME is a placeholder modal; NEW GAME always starts fresh. 18+ gate flag: `twl.age18`. Settings: `twl.settings`.

## Known gaps / next
- Sprite placement/scale and face thumbnail crop were derived programmatically (no visual review of art by the AI). Tweak `POS` in `game.ts`, `.char` in CSS, thumbnail constants in `process-assets.mjs`.
- LOAD GAME, GALLERY are placeholders. No pause/backlog/auto/skip yet. No Capacitor platform folders generated. EXIT on web only tries `window.close()`.
- Electron/Capacitor were configured but not packaged/tested in v0.0.1.
