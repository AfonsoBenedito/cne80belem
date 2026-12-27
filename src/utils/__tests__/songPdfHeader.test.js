import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateSongPdf } from '../generateSongPdf';
import { generateCompilationPdf } from '../generateCompilationPdf';

const docs = vi.hoisted(() => []);

// Run the real jsPDF layout, capture text calls and stop before writing to disk.
vi.mock('jspdf', async (importOriginal) => {
  const { jsPDF } = await importOriginal();
  return {
    jsPDF: function (options) {
      const doc = new jsPDF(options);
      vi.spyOn(doc, 'text');
      doc.save = vi.fn();
      docs.push(doc);
      return doc;
    },
  };
});

vi.mock('../pdfFonts', () => ({
  registerNunito: async (doc) => {
    for (const [file, style] of [['Nunito-Regular.ttf', 'normal'], ['Nunito-ExtraBold.ttf', 'bold']]) {
      const font = readFileSync(new URL(`../../assets/fonts/${file}`, import.meta.url)).toString('base64');
      doc.addFileToVFS(file, font);
      doc.addFont(file, 'Nunito', style);
    }
  },
}));

beforeEach(() => {
  docs.length = 0;
  // No DOM is needed for the layout tests; skip the logo load.
  vi.stubGlobal('Image', class {
    set src(_url) { this.onerror?.(); }
    async decode() { throw new Error('Logo unavailable in test'); }
  });
});
afterEach(() => vi.unstubAllGlobals());

const fixture = { title: 'Entrada — Canção de teste', author: 'Autor de teste', lyricsWithChords: '[C]Linha de teste' };
const layouts = ['single', 'vertical', 'horizontal', 'booklet'];

async function render(layout, song, includeChords) {
  if (layout === 'single') {
    await generateSongPdf(song, 0, includeChords);
  } else {
    await generateCompilationPdf({ songs: [song], title: 'Teste', layout, includeChords });
  }
  const doc = docs.at(-1);
  const calls = doc.text.mock.calls;
  return {
    texts: calls.map(([text]) => text),
    body: calls.filter(([text]) => text === 'Linha de teste' || text === 'C'),
    pages: doc.internal.getNumberOfPages(),
  };
}

describe.each(layouts)('%s PDF', (layout) => {
  it('includes the capo with the author without shifting chords or lyrics', async () => {
    const baseline = await render(layout, fixture, true);
    const withCapo = await render(layout, { ...fixture, capo: 2 }, true);
    expect(withCapo.texts.filter((text) => typeof text === 'string' && text.includes('Capo na'))).toEqual(['Capo na 2ª casa · Autor de teste']);
    expect(withCapo.body).toEqual(baseline.body);
    expect(withCapo.pages).toBe(baseline.pages);
    expect(baseline.texts).toContain('Autor de teste');
  });

  it('shows capo even without an author', async () => {
    const rendered = await render(layout, { ...fixture, author: undefined, capo: 2 }, true);
    expect(rendered.texts).toContain('Capo na 2ª casa');
  });

  it('omits capo in lyrics-only exports', async () => {
    const rendered = await render(layout, { ...fixture, capo: 2 }, false);
    expect(rendered.texts).toContain(fixture.author);
    expect(rendered.texts.some((text) => typeof text === 'string' && text.includes('Capo na'))).toBe(false);
  });

  it('omits capo when absent or zero', async () => {
    for (const capo of [undefined, 0]) {
      const rendered = await render(layout, { ...fixture, capo }, true);
      expect(rendered.texts).toContain(fixture.author);
      expect(rendered.texts.some((text) => typeof text === 'string' && text.includes('Capo na'))).toBe(false);
    }
  });
});
