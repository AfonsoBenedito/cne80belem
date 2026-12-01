import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => vi.unstubAllGlobals());

it.each(['retry', 'next edit'])('keeps unsaved edits and persists them on %s', async (recovery) => {
  let writable = false;
  let stored = null;
  vi.stubGlobal('localStorage', {
    getItem: () => stored,
    setItem: (_key, value) => {
      if (!writable) throw new Error('Storage is full');
      stored = value;
    },
  });
  vi.resetModules();
  const { updateCover, updateDraft, retryDraftSave } = await import('../songbookSelection');
  updateDraft({ mode: 'missa', massChoices: { entrada: 'dar-mais' } });
  updateCover('missa', { title: 'Belém' });
  expect(retryDraftSave()).toBe(false);
  expect(stored).toBeNull();

  writable = true;
  if (recovery === 'next edit') updateCover('missa', { description: 'Encontro' });
  else expect(retryDraftSave()).toBe(true);
  expect(JSON.parse(stored)).toMatchObject({
    mode: 'missa', massChoices: { entrada: 'dar-mais' }, covers: { missa: { title: 'Belém' } },
  });
});

it.each([
  [undefined, 'livre', 'missa'],
  ['missa', 'missa', 'livre'],
])('preserves the old cover when migrating a draft with mode %s', async (savedMode, activeMode, otherMode) => {
  let stored = JSON.stringify({
    mode: savedMode, slugs: ['dar-mais'], title: 'Encontro', description: 'Belém', layout: 'booklet',
  });
  vi.stubGlobal('localStorage', {
    getItem: () => stored,
    setItem: (_key, value) => { stored = value; },
  });
  vi.resetModules();
  const { updateCover, updateDraft } = await import('../songbookSelection');
  updateDraft({ mode: otherMode });
  const migrated = JSON.parse(stored);
  expect(migrated.covers[activeMode]).toEqual({ title: 'Encontro', description: 'Belém' });
  expect(migrated.covers[otherMode]).toEqual({ title: '', description: '' });

  updateCover(otherMode, { title: 'Outro encontro', description: 'Lisboa' });
  vi.resetModules();
  const restored = await import('../songbookSelection');
  restored.updateCover(activeMode, { description: '' });
  expect(JSON.parse(stored)).toMatchObject({
    covers: {
      [activeMode]: { title: 'Encontro', description: '' },
      [otherMode]: { title: 'Outro encontro', description: 'Lisboa' },
    },
    layout: 'booklet',
    slugs: ['dar-mais'],
  });
});
