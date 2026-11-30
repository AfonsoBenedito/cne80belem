import { jsPDF } from 'jspdf';
import { transposeChord, chordToSolfege } from '../config/chords';
import { registerNunito } from './pdfFonts';
import { normalize } from './normalize';
import { printableCoverText } from './printableCoverText';
import faviconUrl from '/favicon.png';

const GREEN = [84, 155, 139];
const GREEN_DARK = [14, 122, 58];
const BLACK = [26, 26, 26];
const GRAY = [115, 115, 115];
const GRAY_LIGHT = [220, 220, 220];
const LIGHT_GREEN = [230, 243, 240];
const WHITE = [255, 255, 255];

// Cuts text to maxW with an ellipsis, in whatever font and size are set
function fitText(doc, text, maxW) {
  if (doc.getTextWidth(text) <= maxW) return text;
  let t = text;
  while (t.length > 1 && doc.getTextWidth(`${t}…`) > maxW) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

// "Missa de Páscoa" → missa-de-pascoa; a title with no usable letters falls back to cancioneiro
function fileSlug(title) {
  return normalize(title).replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'cancioneiro';
}

// The cover's numbered song list. One centred column while it fits between top and bottom; past
// that it flows into two or three columns, and only then shrinks (to 60%; the landscape cover,
// wide enough, takes a fourth column first), so any number of songs stays on the cover. Below
// 60% only when nothing else fits: the list never runs over the footer (every song, a long title
// and a description did, on the landscape cover). Titles too long for their column are cut with
// an ellipsis.
function drawCoverIndex(doc, songs, { cx, top, bottom, width, fontSize, lineH, indent, dotGap, titleGap }) {
  const avail = Math.max(bottom - top, lineH);
  const need = (cols) => (Math.ceil(songs.length / cols) - 1) * lineH;
  const maxCols = width >= 200 ? 4 : 3;
  let cols = [1, 2, 3].find((c) => need(c) <= avail);
  let scale = 1;
  if (!cols) {
    const wide = [3, 4].filter((c) => c <= maxCols);
    cols = wide.find((c) => avail / need(c) >= 0.6) ?? maxCols;
    scale = avail / need(cols);
  }
  const rows = Math.ceil(songs.length / cols);
  const size = fontSize * scale;
  const step = lineH * scale;
  const colW = width / cols;

  doc.setFontSize(size);
  songs.forEach((song, i) => {
    const col = Math.floor(i / rows);
    const y = top + (i % rows) * step;
    const x = cols === 1 ? cx - indent : cx - width / 2 + col * colW;
    const titleX = x + titleGap * scale;
    const titleW = (cols === 1 ? cx + width / 2 : x + colW - 3) - titleX;
    doc.setFont('Nunito', 'bold');
    doc.setTextColor(...GREEN);
    doc.text(String(i + 1).padStart(2, '0'), x, y);
    doc.setTextColor(...GRAY_LIGHT);
    doc.text('·', x + dotGap * scale, y);
    doc.setFont('Nunito', 'normal');
    doc.setTextColor(...BLACK);
    doc.text(fitText(doc, song.title, titleW), titleX, y);
  });
}

function drawChordBadge(doc, chord, cx, y, chordFontSize) {
  doc.setFont('Nunito', 'bold');
  doc.setFontSize(chordFontSize);
  const cw = doc.getTextWidth(chord) + 2.5;
  doc.setFillColor(...LIGHT_GREEN);
  doc.roundedRect(cx, y - 2.5, cw, 3.5, 0.8, 0.8, 'F');
  doc.setTextColor(...GREEN);
  doc.text(chord, cx + 1.25, y);
  return cw;
}

function parseSegments(line) {
  const segments = [];
  const parts = line.split(/\[([A-G][#b]?[a-z0-9]*(?:\/[A-G][#b]?)?)\]/);

  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 0) {
      if (i === 0 && parts[i]) {
        segments.push({ chord: null, text: parts[i] });
      }
    } else {
      const text = i + 1 < parts.length ? parts[i + 1] : '';
      segments.push({ chord: parts[i], text });
    }
  }

  if (segments.length === 0) {
    segments.push({ chord: null, text: line });
  }

  return segments;
}

const PAGE_LOGO_MM = { cover: 36, header: 18 };
const BOOKLET_LOGO_MM = { cover: 28, header: 11 };
const groupLogos = new Map();

async function loadGroupLogo(sizeMm) {
  if (groupLogos.has(sizeMm)) return groupLogos.get(sizeMm);
  const image = new Image();
  image.src = faviconUrl;
  try {
    await image.decode();
    // The logo fills a square in print. Keep its shorter side at 300 dpi.
    const pixels = Math.ceil(sizeMm * 300 / 25.4);
    const scale = Math.min(1, pixels / Math.min(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const png = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    const data = new Uint8Array(await png.arrayBuffer());
    groupLogos.set(sizeMm, data);
    return data;
  } catch {
    return null;
  }
}

function drawLogo(doc, data, x, y, size) {
  if (data) doc.addImage(data, 'PNG', x, y, size, size, undefined, 'FAST');
}

// ══════════════════════════════════════════════
//  SHARED: Song header bar
// ══════════════════════════════════════════════

function drawSongHeader(doc, song, pageW, marginLeft, marginRight, logoData) {
  const barHeight = 28;

  doc.setFillColor(...GREEN);
  doc.rect(0, 0, pageW, barHeight, 'F');

  drawLogo(doc, logoData, pageW - marginRight - PAGE_LOGO_MM.header, 4, PAGE_LOGO_MM.header);

  const textX = marginLeft;

  doc.setFont('Nunito', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...WHITE);
  const titleY = song.author ? 14 : 17;
  doc.text(song.title, textX, titleY);

  if (song.author) {
    doc.setFont('Nunito', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(200, 210, 205);
    doc.text(song.author, textX, titleY + 5);
  }

  return barHeight + 8;
}

// ══════════════════════════════════════════════
//  SHARED: Render marker line (Intro/Bridge)
// ══════════════════════════════════════════════

// A marker's badges wrap at `maxW` onto rows under the first, lined up after the label (Deus
// Está Aqui's 15-chord intro ran 30mm past its column). The rows are laid out once, here, so
// drawing and measuring agree. MARKER_ROW: a badge (3.5mm) and a 1mm gap.
const MARKER_ROW = 4.5;

function markerLayout(doc, label, chords, maxW, semitones, lyricsFontSize, chordFontSize, useSolfege) {
  doc.setFont('Nunito', 'bold');
  doc.setFontSize(lyricsFontSize);
  const indent = doc.getTextWidth(`${label}:`) + 3;
  doc.setFontSize(chordFontSize);
  const badges = [];
  let cx = indent;
  let row = 0;
  chords.forEach((chord) => {
    let displayChord = transposeChord(chord, semitones);
    if (useSolfege) displayChord = chordToSolfege(displayChord);
    const cw = doc.getTextWidth(displayChord) + 2.5;
    if (cx > indent && cx + cw > maxW) {
      row += 1;
      cx = indent;
    }
    badges.push({ chord: displayChord, dx: cx, row });
    cx += cw + 2;
  });
  return { badges, rows: row + 1 };
}

// The height a marker takes past its first row
const markerExtra = (doc, stanza, maxW, semitones, lyricsFontSize, chordFontSize, useSolfege) => {
  const m = stanza.match(/^\{(\w+):\s*(.+)\}$/);
  return (markerLayout(doc, m[1], m[2].trim().split(/\s+/), maxW, semitones, lyricsFontSize, chordFontSize, useSolfege).rows - 1) * MARKER_ROW;
};

function renderMarkerLine(doc, label, chords, x, y, semitones, lyricsFontSize, chordFontSize, useSolfege = false, maxW = Infinity) {
  const { badges } = markerLayout(doc, label, chords, maxW, semitones, lyricsFontSize, chordFontSize, useSolfege);
  doc.setFont('Nunito', 'bold');
  doc.setFontSize(lyricsFontSize);
  doc.setTextColor(...GRAY);
  doc.text(`${label}:`, x, y);
  badges.forEach((b) => drawChordBadge(doc, b.chord, x + b.dx, y + b.row * MARKER_ROW, chordFontSize));
}

// ══════════════════════════════════════════════
//  SHARED: Multi-column flowing song renderer
// ══════════════════════════════════════════════

function renderSongColumns(doc, song, marginLeft, colWidth, colGap, numCols, startY, maxY, pageW, opts, semitones = 0) {
  const { lyricsFontSize, chordFontSize, lineHeight, chordLineHeight, stanzaGap, includeChords = true, solfege = false } = opts;
  const colMargin = 4;

  let col = 0;
  let y = startY;
  let verseStartY = null;
  const effectiveColWidth = colWidth - colMargin;
  const separatorPages = {};

  function getX() {
    return marginLeft + col * (colWidth + colGap) + (col > 0 ? colMargin : 0);
  }

  function advance(needed) {
    if (y + needed > maxY) {
      if (col < numCols - 1) {
        col++;
        const pageNum = doc.internal.getNumberOfPages();
        if (!separatorPages[pageNum]) separatorPages[pageNum] = new Set();
        separatorPages[pageNum].add(col);
        y = verseStartY != null ? verseStartY : startY;
      } else {
        doc.addPage();
        col = 0;
        drawContinuationHeader(doc, song, pageW, marginLeft);
        y = 16;
        verseStartY = null;
      }
    }
  }

  const stanzas = song.lyricsWithChords.split('\n\n');

  stanzas.forEach((rawStanza) => {
    const isChorus = rawStanza.startsWith('{R}');
    const stanza = isChorus ? rawStanza.slice(3) : rawStanza;

    // Check for marker lines: {Intro: G Dm C Am}, {Bridge: ...}
    const markerMatch = stanza.match(/^\{(\w+):\s*(.+)\}$/);
    if (markerMatch) {
      if (!includeChords) return;
      const label = markerMatch[1];
      const chords = markerMatch[2].trim().split(/\s+/);

      const extra = markerExtra(doc, stanza, effectiveColWidth, semitones, lyricsFontSize, chordFontSize, solfege);
      advance(chordLineHeight + stanzaGap + extra);
      renderMarkerLine(doc, label, chords, getX(), y, semitones, lyricsFontSize, chordFontSize, solfege, effectiveColWidth);
      y += chordLineHeight + stanzaGap + extra;
      return;
    }

    // Record where verses start (after any intro/bridge markers)
    if (verseStartY == null && col === 0) {
      verseStartY = y;
    }

    const lines = stanza.split('\n');
    const hasChords = includeChords && lines.some((l) => /\[[A-G]/.test(l));
    const estimatedHeight =
      lines.length * (lineHeight + (hasChords ? chordLineHeight : 0)) + stanzaGap;

    if (y + estimatedHeight > maxY) {
      advance(estimatedHeight);
    }

    lines.forEach((line) => {
      const segments = parseSegments(line);
      const lineHasChords = includeChords && segments.some((s) => s.chord);
      const needed = lineHeight + (lineHasChords ? chordLineHeight + 1 : 0);

      advance(needed);

      const x = getX();

      if (lineHasChords) {
        let cx = x;
        let free = x;

        segments.forEach((seg) => {
          if (seg.chord) {
            let displayChord = transposeChord(seg.chord, semitones);
            if (solfege) displayChord = chordToSolfege(displayChord);
            // Two chords on close syllables never overlap: a badge starts after the one before it
            const bx = Math.max(cx, free);
            free = bx + drawChordBadge(doc, displayChord, bx, y, chordFontSize) + 1;
          }

          doc.setFont('Nunito', 'bold');
          doc.setFontSize(lyricsFontSize);
          cx += doc.getTextWidth(seg.text);
        });

        y += chordLineHeight + 1;
      }

      doc.setFont('Nunito', 'bold');
      doc.setFontSize(lyricsFontSize);
      doc.setTextColor(...(isChorus ? GREEN_DARK : BLACK));

      const plainText = line.replace(/\[([A-G][#b]?[a-z0-9]*(?:\/[A-G][#b]?)?)\]/g, '');
      const wrappedLines = doc.splitTextToSize(plainText, effectiveColWidth);
      wrappedLines.forEach((wl) => {
        advance(lineHeight);
        doc.text(wl, getX(), y);
        y += lineHeight;
      });
    });

    y += stanzaGap;
  });

  // Draw separators on pages that used multiple columns
  const currentPage = doc.internal.getNumberOfPages();
  Object.entries(separatorPages).forEach(([pageNum, cols]) => {
    doc.setPage(Number(pageNum));
    cols.forEach((c) => {
      const sepX = marginLeft + c * (colWidth + colGap) - colGap / 2;
      doc.setDrawColor(...GRAY_LIGHT);
      doc.setLineWidth(0.3);
      doc.line(sepX, startY, sepX, maxY);
    });
  });
  doc.setPage(currentPage);

  return y;
}

function drawContinuationHeader(doc, song, pageW, marginLeft) {
  doc.setFillColor(...LIGHT_GREEN);
  doc.rect(0, 0, pageW, 10, 'F');
  doc.setFont('Nunito', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...GREEN);
  doc.text(`${song.title} (cont.)`, marginLeft, 7);
}

// ══════════════════════════════════════════════
//  SHARED: Cover page (white, print-friendly)
// ══════════════════════════════════════════════

function drawCover(doc, songs, title, description, logoData, pageW, pageH, marginLeft, marginRight) {
  drawLogo(doc, logoData, (pageW - PAGE_LOGO_MM.cover) / 2, 35, PAGE_LOGO_MM.cover);

  doc.setDrawColor(...GREEN);
  doc.setLineWidth(0.8);
  doc.line(pageW / 2 - 35, 80, pageW / 2 + 35, 80);

  doc.setFont('Nunito', 'bold');
  doc.setFontSize(30);
  doc.setTextColor(...BLACK);
  const titleLines = doc.splitTextToSize(title, pageW - 50);
  doc.text(titleLines, pageW / 2, 96, { align: 'center' });

  let descEndY = 96 + titleLines.length * 11;
  if (description) {
    doc.setFont('Nunito', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(...GRAY);
    const descLines = doc.splitTextToSize(description, pageW - 70);
    doc.text(descLines, pageW / 2, descEndY + 2, { align: 'center' });
    descEndY += 2 + descLines.length * 5;
  }

  doc.setDrawColor(...GRAY_LIGHT);
  doc.setLineWidth(0.3);
  doc.line(pageW / 2 - 30, descEndY + 10, pageW / 2 + 30, descEndY + 10);

  drawCoverIndex(doc, songs, {
    cx: pageW / 2, top: descEndY + 20, bottom: pageH - 22, width: pageW - 50,
    fontSize: 8.5, lineH: 6, indent: 32, dotGap: 9, titleGap: 13,
  });

  doc.setDrawColor(...GREEN);
  doc.setLineWidth(0.5);
  doc.line(marginLeft, pageH - 16, pageW - marginRight, pageH - 16);
  doc.setFont('Nunito', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...GRAY);
  doc.text('Agrupamento 80 - Santa Maria de Belém', pageW / 2, pageH - 11, { align: 'center' });
}

// ══════════════════════════════════════════════
//  SHARED: Footer on song pages
// ══════════════════════════════════════════════

function drawPageFooter(doc, pdfTitle, pageNum, marginLeft, marginRight, pageW, pageH) {
  doc.setDrawColor(...GREEN);
  doc.setLineWidth(0.5);
  doc.line(marginLeft, pageH - 13, pageW - marginRight, pageH - 13);

  doc.setFont('Nunito', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...GRAY);
  doc.text(fitText(doc, `${pdfTitle}  •  Agrupamento 80`, pageW - marginLeft - marginRight - 15), marginLeft, pageH - 9);

  doc.setFont('Nunito', 'bold');
  doc.setTextColor(...GREEN);
  doc.text(`${pageNum}`, pageW - marginRight, pageH - 9, { align: 'right' });
}

// ══════════════════════════════════════════════
//  BOOKLET: Render cover at arbitrary position
// ══════════════════════════════════════════════

function renderBookletCover(doc, songs, title, description, logoData, ox, oy, pw, ph) {
  const cx = ox + pw / 2;
  const margin = 10;

  drawLogo(doc, logoData, cx - BOOKLET_LOGO_MM.cover / 2, oy + 18, BOOKLET_LOGO_MM.cover);

  doc.setDrawColor(...GREEN);
  doc.setLineWidth(0.6);
  doc.line(cx - 25, oy + 52, cx + 25, oy + 52);

  doc.setFont('Nunito', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(...BLACK);
  const tLines = doc.splitTextToSize(title, pw - margin * 2);
  doc.text(tLines, cx, oy + 64, { align: 'center' });

  let endY = oy + 64 + tLines.length * 8;

  if (description) {
    doc.setFont('Nunito', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...GRAY);
    const dLines = doc.splitTextToSize(description, pw - margin * 2 - 10);
    doc.text(dLines, cx, endY + 2, { align: 'center' });
    endY += 2 + dLines.length * 4;
  }

  doc.setDrawColor(...GRAY_LIGHT);
  doc.setLineWidth(0.2);
  doc.line(cx - 22, endY + 6, cx + 22, endY + 6);

  drawCoverIndex(doc, songs, {
    cx, top: endY + 14, bottom: oy + ph - 17, width: pw - margin * 2,
    fontSize: 7, lineH: 4.5, indent: 28, dotGap: 8, titleGap: 12,
  });

  doc.setDrawColor(...GREEN);
  doc.setLineWidth(0.4);
  doc.line(ox + margin, oy + ph - 12, ox + pw - margin, oy + ph - 12);
  doc.setFont('Nunito', 'normal');
  doc.setFontSize(6);
  doc.setTextColor(...GRAY);
  doc.text('Agrupamento 80 - Santa Maria de Belém', cx, oy + ph - 8, { align: 'center' });
}

// ══════════════════════════════════════════════
//  BOOKLET: Measure stanza height for pagination
// ══════════════════════════════════════════════

function measureBookletStanzaH(doc, rawStanza, contentW, withChords = true, useSolfege = false) {
  const fontSize = 8;
  const lh = 3.5;
  const clh = 3;
  const stanzaGap = 4;

  const isChorus = rawStanza.startsWith('{R}');
  const stanza = isChorus ? rawStanza.slice(3) : rawStanza;

  const markerMatch = stanza.match(/^\{(\w+):\s*(.+)\}$/);
  if (markerMatch) return withChords ? clh + stanzaGap + markerExtra(doc, stanza, contentW, 0, fontSize, 5.5, useSolfege) : 0;

  let h = 0;
  const lines = stanza.split('\n');

  lines.forEach((line) => {
    if (withChords) {
      const segments = parseSegments(line);
      const hasChords = segments.some((s) => s.chord);
      if (hasChords) h += clh + 0.5;
    }

    doc.setFont('Nunito', 'bold');
    doc.setFontSize(fontSize);
    const plain = line.replace(/\[([A-G][#b]?[a-z0-9]*(?:\/[A-G][#b]?)?)\]/g, '');
    const wrappedLines = doc.splitTextToSize(plain, contentW);
    h += wrappedLines.length * lh;
  });

  h += stanzaGap;
  return h;
}

// ══════════════════════════════════════════════
//  BOOKLET: Render a song page (stanza range)
// ══════════════════════════════════════════════

function renderBookletSongPage(doc, song, logoData, ox, oy, pw, ph, pageNum, stanzaStart, stanzaEnd, isContinuation, includeChords = true, useSolfege = false) {
  const margin = 10;
  const contentX = ox + margin;
  const contentW = pw - margin * 2;
  const maxY = oy + ph - 12;

  let y;

  if (isContinuation) {
    const barH = 10;
    doc.setFillColor(...LIGHT_GREEN);
    doc.rect(ox, oy, pw, barH, 'F');
    doc.setFont('Nunito', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...GREEN);
    doc.text(`${song.title} (cont.)`, contentX, oy + 6.5);
    y = oy + barH + 4;
  } else {
    const barH = 16;
    doc.setFillColor(...GREEN);
    doc.rect(ox, oy, pw, barH, 'F');

    drawLogo(doc, logoData, ox + pw - margin - BOOKLET_LOGO_MM.header, oy + 2.5, BOOKLET_LOGO_MM.header);

    doc.setFont('Nunito', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...WHITE);
    doc.text(song.title, contentX, oy + (song.author ? 7 : 9));

    if (song.author) {
      doc.setFont('Nunito', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(200, 210, 205);
      doc.text(song.author, contentX, oy + 11);
    }

    y = oy + barH + 5;
  }

  const fontSize = 8;
  const chordSize = 5.5;
  const lh = 3.5;
  const clh = 3;
  const gap = 4;

  const stanzas = song.lyricsWithChords.split('\n\n');

  for (let si = stanzaStart; si < stanzaEnd; si++) {
    const rawStanza = stanzas[si];
    const isChorus = rawStanza.startsWith('{R}');
    const stanza = isChorus ? rawStanza.slice(3) : rawStanza;

    const markerMatch = stanza.match(/^\{(\w+):\s*(.+)\}$/);
    if (markerMatch) {
      if (!includeChords) continue;
      if (y > maxY) continue;
      const label = markerMatch[1];
      const chords = markerMatch[2].trim().split(/\s+/);
      renderMarkerLine(doc, label, chords, contentX, y, 0, fontSize, chordSize, useSolfege, contentW);
      y += clh + gap + markerExtra(doc, stanza, contentW, 0, fontSize, chordSize, useSolfege);
      continue;
    }

    const lines = stanza.split('\n');

    lines.forEach((line) => {
      if (y > maxY) return;

      const segments = parseSegments(line);
      const hasChords = includeChords && segments.some((s) => s.chord);

      if (hasChords) {
        let cx = contentX;
        doc.setFont('Nunito', 'bold');
        doc.setFontSize(chordSize);

        let free = cx;
        segments.forEach((seg) => {
          if (seg.chord) {
            let displayChord = seg.chord;
            if (useSolfege) displayChord = chordToSolfege(displayChord);
            const bx = Math.max(cx, free);
            free = bx + drawChordBadge(doc, displayChord, bx, y, chordSize) + 1;
          }
          doc.setFont('Nunito', 'bold');
          doc.setFontSize(fontSize);
          cx += doc.getTextWidth(seg.text);
        });

        y += clh + 0.5;
      }

      doc.setFont('Nunito', 'bold');
      doc.setFontSize(fontSize);
      doc.setTextColor(...(isChorus ? GREEN_DARK : BLACK));
      const plain = line.replace(/\[([A-G][#b]?[a-z0-9]*(?:\/[A-G][#b]?)?)\]/g, '');
      const wrappedLines = doc.splitTextToSize(plain, contentW);
      wrappedLines.forEach((wl) => {
        if (y > maxY) return;
        doc.text(wl, contentX, y);
        y += lh;
      });
    });

    y += gap;
  }

  // Footer
  doc.setDrawColor(...GREEN);
  doc.setLineWidth(0.3);
  doc.line(ox + margin, oy + ph - 9, ox + pw - margin, oy + ph - 9);
  doc.setFont('Nunito', 'bold');
  doc.setFontSize(6);
  doc.setTextColor(...GREEN);
  doc.text(`${pageNum}`, ox + pw - margin, oy + ph - 5.5, { align: 'right' });
}

// ══════════════════════════════════════════════
//  BOOKLET: Imposition order
// ══════════════════════════════════════════════

function getBookletPairs(totalPages) {
  const pairs = [];
  const sheets = totalPages / 4;

  for (let i = 0; i < sheets; i++) {
    pairs.push([totalPages - 2 * i, 2 * i + 1]);
    pairs.push([2 * i + 2, totalPages - 2 * i - 1]);
  }

  return pairs;
}

// ══════════════════════════════════════════════
//  MAIN EXPORT
// ══════════════════════════════════════════════

function measureSongHeight(doc, song, colWidth, opts, semitones = 0) {
  const { lyricsFontSize, chordFontSize, chordLineHeight, lineHeight, stanzaGap, includeChords = true, solfege = false } = opts;
  const colMargin = 4;
  const effectiveColWidth = colWidth - colMargin;
  let h = 0;

  const stanzas = song.lyricsWithChords.split('\n\n');
  stanzas.forEach((rawStanza) => {
    const isChorus = rawStanza.startsWith('{R}');
    const stanza = isChorus ? rawStanza.slice(3) : rawStanza;

    const markerMatch = stanza.match(/^\{(\w+):\s*(.+)\}$/);
    if (markerMatch) {
      h += includeChords ? chordLineHeight + stanzaGap + markerExtra(doc, stanza, effectiveColWidth, semitones, lyricsFontSize, chordFontSize, solfege) : 0;
      return;
    }

    const lines = stanza.split('\n');
    lines.forEach((line) => {
      if (includeChords) {
        const segments = parseSegments(line);
        if (segments.some((s) => s.chord)) h += chordLineHeight + 1;
      }
      doc.setFont('Nunito', 'bold');
      doc.setFontSize(lyricsFontSize);
      const plain = line.replace(/\[([A-G][#b]?[a-z0-9]*(?:\/[A-G][#b]?)?)\]/g, '');
      const wrappedLines = doc.splitTextToSize(plain, effectiveColWidth);
      h += wrappedLines.length * lineHeight;
    });
    h += stanzaGap;
  });

  return h;
}

export async function generateCompilationPdf({ songs, title: rawTitle, description: rawDescription, layout, includeChords = true, solfege = false, customLogo }) {
  const title = printableCoverText(rawTitle) || 'Cancioneiro';
  const description = printableCoverText(rawDescription);
  const isHorizontal = layout === 'horizontal';
  const doc = new jsPDF({
    unit: 'mm',
    format: 'a4',
    orientation: isHorizontal || layout === 'booklet' ? 'landscape' : 'portrait',
    compress: true,
    floatPrecision: 'smart',
  });
  doc.setProperties({ title });
  doc.viewerPreferences({ DisplayDocTitle: true });
  // jsPDF's setLanguage list includes pt and pt-BR but omits pt-PT.
  doc.internal.events.subscribe('putCatalog', () => doc.internal.write('/Lang (pt-PT)'));
  const logoSizes = layout === 'booklet' ? BOOKLET_LOGO_MM : PAGE_LOGO_MM;
  const [logoData] = await Promise.all([
    loadGroupLogo(customLogo ? logoSizes.header : logoSizes.cover),
    registerNunito(doc),
  ]);
  const coverLogo = customLogo || logoData;
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  // ── Booklet mode ──
  if (layout === 'booklet') {
    const halfW = pageW / 2;

    const margin = 10;
    const contentW = halfW - margin * 2;
    const firstHeaderH = 16 + 5;
    const contHeaderH = 10 + 4;
    const footerSpace = 12;

    // Build virtual page list with multi-page song support
    const vPages = [{ type: 'cover' }];

    songs.forEach((song, songIdx) => {
      const stanzas = song.lyricsWithChords.split('\n\n');
      let stanzaStart = 0;
      let isFirst = true;

      while (stanzaStart < stanzas.length) {
        const headerH = isFirst ? firstHeaderH : contHeaderH;
        const availableH = pageH - headerH - footerSpace;
        let usedH = 0;
        let stanzaEnd = stanzaStart;

        for (let i = stanzaStart; i < stanzas.length; i++) {
          const h = measureBookletStanzaH(doc, stanzas[i], contentW, includeChords, solfege);
          if (usedH + h > availableH && i > stanzaStart) break;
          usedH += h;
          stanzaEnd = i + 1;
        }

        vPages.push({
          type: 'song',
          songIndex: songIdx,
          stanzaStart,
          stanzaEnd,
          isContinuation: !isFirst,
        });

        stanzaStart = stanzaEnd;
        isFirst = false;
      }
    });

    // Pad to multiple of 4
    const totalVPages = Math.ceil(vPages.length / 4) * 4;
    while (vPages.length < totalVPages) {
      vPages.push({ type: 'blank' });
    }

    const pairs = getBookletPairs(totalVPages);
    const firstSheets = [];

    pairs.forEach(([leftVP, rightVP], idx) => {
      if (idx > 0) doc.addPage();

      doc.setDrawColor(...GRAY_LIGHT);
      doc.setLineWidth(0.2);
      doc.line(halfW, 0, halfW, pageH);

      // Render left half
      const leftPage = vPages[leftVP - 1];
      if (leftPage?.type === 'song' && !leftPage.isContinuation) firstSheets[leftPage.songIndex] = idx + 1;
      if (leftPage) {
        if (leftPage.type === 'cover') {
          renderBookletCover(doc, songs, title, description, coverLogo, 0, 0, halfW, pageH);
        } else if (leftPage.type === 'song') {
          renderBookletSongPage(doc, songs[leftPage.songIndex], logoData, 0, 0, halfW, pageH, leftVP - 1, leftPage.stanzaStart, leftPage.stanzaEnd, leftPage.isContinuation, includeChords, solfege);
        }
      }

      // Render right half
      const rightPage = vPages[rightVP - 1];
      if (rightPage?.type === 'song' && !rightPage.isContinuation) firstSheets[rightPage.songIndex] = idx + 1;
      if (rightPage) {
        if (rightPage.type === 'cover') {
          renderBookletCover(doc, songs, title, description, coverLogo, halfW, 0, halfW, pageH);
        } else if (rightPage.type === 'song') {
          renderBookletSongPage(doc, songs[rightPage.songIndex], logoData, halfW, 0, halfW, pageH, rightVP - 1, rightPage.stanzaStart, rightPage.stanzaEnd, rightPage.isContinuation, includeChords, solfege);
        }
      }
    });

    // Sheets are imposed for folding; keep the bookmarks in the reader's song order.
    songs.forEach((song, i) => doc.outline.add(null, song.title, { pageNumber: firstSheets[i] }));
    doc.save(`${fileSlug(title)}-livro.pdf`);
    return;
  }

  // ── Vertical / Horizontal modes ──
  const marginLeft = 15;
  const marginRight = 15;
  const marginBottom = 18;
  const maxY = pageH - marginBottom;

  // Cover
  drawCover(doc, songs, title, description, coverLogo, pageW, pageH, marginLeft, marginRight);

  // Song pages
  const colGap = isHorizontal ? 12 : 10;
  const baseOpts = { lyricsFontSize: 9, chordFontSize: 5.5, lineHeight: 4, chordLineHeight: 3.5, stanzaGap: 5, includeChords, solfege };

  songs.forEach((song) => {
    doc.addPage();
    doc.outline.add(null, song.title, { pageNumber: doc.getNumberOfPages() });
    const startY = drawSongHeader(doc, song, pageW, marginLeft, marginRight, logoData);
    const availableH = maxY - startY;

    let numCols = isHorizontal ? 1 : 2;
    if (isHorizontal) {
      for (let n = 1; n <= 3; n++) {
        const cw = (pageW - marginLeft - marginRight - colGap * (n - 1)) / n;
        const songH = measureSongHeight(doc, song, cw, baseOpts);
        if (songH <= availableH * n) { numCols = n; break; }
        numCols = n;
      }
    }

    const colWidth = (pageW - marginLeft - marginRight - colGap * (numCols - 1)) / numCols;
    renderSongColumns(doc, song, marginLeft, colWidth, colGap, numCols, startY, maxY, pageW, baseOpts);
  });

  // Footers
  const totalPages = doc.internal.getNumberOfPages();
  for (let i = 2; i <= totalPages; i++) {
    doc.setPage(i);
    drawPageFooter(doc, title, i - 1, marginLeft, marginRight, pageW, pageH);
  }

  doc.save(`${fileSlug(title)}.pdf`);
}
