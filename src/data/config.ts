/** Per-scene presentation. Keys are `<chapterId>.<sceneId>`. Add an entry for every new scene. */
export interface SceneConfig { bg: string | null; music: string | null }

export const sceneConfig: Record<string, SceneConfig> = {
  'ch01.s01': { bg: 'control_room_night', music: 'shadows' },
  'ch01.s02': { bg: 'lobby', music: 'acoustic_smile' },
};

export const MENU_MUSIC = 'whisky';
export const CHAPTER_SELECT_MUSIC = 'whisky';

/** Chapters shown in Chapter Select. `available` ones need a matching entry in chapters.json. */
export const chapterList = [
  { id: 'ch01', available: true },
  { id: 'ch02', available: false },
  { id: 'ch03', available: false },
];
