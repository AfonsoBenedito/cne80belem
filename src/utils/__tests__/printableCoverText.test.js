import { expect, it } from 'vitest';
import { printableCoverText } from '../printableCoverText';

it.each([
  ['🔥', ''],
  ['  🇵🇹 1️⃣ 👩🏽‍🚒  ', ''],
  ['Missa 🔥 de Belém', 'Missa de Belém'],
  ['Bele\u0301m', 'Belém'],
  ['東京 · São João', '· São João'],
  ['Entrada\nComunhão', 'Entrada\nComunhão'],
  ['São José © 2026', 'São José © 2026'],
])('formats %j as it will appear on the cover', (input, expected) => {
  expect(printableCoverText(input)).toBe(expected);
  expect(printableCoverText(expected)).toBe(expected);
});
