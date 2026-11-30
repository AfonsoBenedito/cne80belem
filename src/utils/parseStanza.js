export function parseStanza(rawStanza) {
  const isChorus = rawStanza.startsWith('{R}');
  const highlighted = isChorus || rawStanza.startsWith('{H}');
  const stanza = highlighted ? rawStanza.slice(3) : rawStanza;
  return { stanza, highlighted, isChorus };
}
