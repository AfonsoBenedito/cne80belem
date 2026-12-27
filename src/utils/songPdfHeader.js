// Capo describes the chord shapes, so it belongs only on chord-enabled PDFs.
export function songPdfSubtitle(song, includeChords) {
  const capo = includeChords && Number.isInteger(song.capo) && song.capo > 0
    ? `Capo na ${song.capo}ª casa` : '';
  return [capo, song.author].filter(Boolean).join(' · ');
}

// Cuts text to maxW with an ellipsis, in whatever font and size are set
export function fitText(doc, text, maxW) {
  if (doc.getTextWidth(text) <= maxW) return text;
  let t = text;
  while (t.length > 1 && doc.getTextWidth(`${t}…`) > maxW) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}
