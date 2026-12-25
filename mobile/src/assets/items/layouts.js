import { g } from './shapes';

// Keep the artwork in the shared 96-unit coordinate system. Builders call
// these only when a title is matched, including the components of a set.
export const at = (x, y, body, scale = 1) => g(`translate(${x} ${y}) scale(${scale})`, body);
export const turn = (a, body, x = 48, y = 48) => g(`rotate(${a} ${x} ${y})`, body);
export const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
export const ring = (n, draw) => repeat(n, i => turn(i * 360 / n, draw(i)));
export const pair = body => body + g('translate(96 0) scale(-1 1)', body);
export const row = (n, x, y, gap, draw) => repeat(n, i => at(x + i * gap, y, draw(i)));

export function withSets(items, combinations, sources = []) {
  const parts = new Map([...items, ...sources.flat()].map(([names, draw]) => [names.split('|')[0], draw]));
  return items.concat(combinations.map(([names, back, front]) => {
    const first = parts.get(back), second = parts.get(front);
    return [names, () => at(1, 3, first(), .72) + at(36, 34, second(), .59)];
  }));
}
