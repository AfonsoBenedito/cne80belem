import { useSyncExternalStore } from 'react';
import { cancoes } from '../config/cancioneiro';
import { massMoments } from '../config/tags';

// The songbook being built: the chosen songs (in order) and the builder's settings. Shared by the
// builder, the song list and the song pages, and kept in localStorage so a closed builder, a
// reload or a later visit picks up where the person left off. The cover image is stored separately.
const KEY = 'cancioneiro-draft';
const emptyCover = { title: '', description: '' };
const DEFAULTS = {
  mode: 'livre', slugs: [], massChoices: {},
  covers: { livre: emptyCover, missa: emptyCover },
  layout: 'vertical', includeChords: true, solfege: false,
};
const LAYOUTS = ['vertical', 'horizontal', 'booklet'];
const known = new Set(cancoes.map((s) => s.slug));

export function draftSongCount(draft) {
  return draft.mode === 'missa' ? Object.values(draft.massChoices).filter(Boolean).length : draft.slugs.length;
}

function readCover(cover) {
  return {
    title: typeof cover?.title === 'string' ? cover.title : '',
    description: typeof cover?.description === 'string' ? cover.description : '',
  };
}

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (!saved || !Array.isArray(saved.slugs)) return DEFAULTS;
    const mode = saved.mode === 'missa' ? 'missa' : 'livre';
    // Older drafts stored one cover. Keep it with the book that was open when saved.
    const covers = saved.covers ?? { [mode]: saved };
    // A saved draft can outlive a song that was renamed or removed, or come from an older shape
    return {
      mode,
      covers: { livre: readCover(covers.livre), missa: readCover(covers.missa) },
      includeChords: typeof saved.includeChords === 'boolean' ? saved.includeChords : DEFAULTS.includeChords,
      solfege: typeof saved.solfege === 'boolean' ? saved.solfege : DEFAULTS.solfege,
      massChoices: Object.fromEntries(massMoments
        .map(({ value }) => [value, saved.massChoices?.[value]])
        .filter(([, slug]) => known.has(slug))),
      slugs: [...new Set(saved.slugs)].filter((slug) => known.has(slug)),
      layout: LAYOUTS.includes(saved.layout) ? saved.layout : DEFAULTS.layout,
    };
  } catch {
    return DEFAULTS;
  }
}

let state = read();
let saveFailed = false;
const listeners = new Set();

function write(next) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    saveFailed = false;
  } catch {
    saveFailed = true;
  }
  listeners.forEach((l) => l());
}

export function updateDraft(patch) {
  write({ ...state, ...(typeof patch === 'function' ? patch(state) : patch) });
}

export function retryDraftSave() {
  if (saveFailed) write(state);
  return !saveFailed;
}

export function updateCover(mode, patch) {
  updateDraft(({ covers }) => ({
    covers: { ...covers, [mode]: { ...covers[mode], ...patch } },
  }));
}

export function toggleSong(slug) {
  updateDraft((s) => ({ mode: 'livre', slugs: s.slugs.includes(slug) ? s.slugs.filter((x) => x !== slug) : [...s.slugs, slug] }));
}

function onStorage(event) {
  // Keep a local unsaved draft available for export or retry.
  if (saveFailed || (event.key !== KEY && event.key !== null)) return;
  state = read();
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  if (!listeners.size) window.addEventListener('storage', onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener('storage', onStorage);
  };
}

export function useSongbookDraft() {
  return useSyncExternalStore(subscribe, () => state);
}

export function useDraftSaveFailed() {
  return useSyncExternalStore(subscribe, () => saveFailed);
}
