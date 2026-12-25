import { projectItemSvg } from '../../src/assets/project-item-scenes';
import pantry from '../../src/assets/items/pantry';
import home from '../../src/assets/items/home';
import workshop from '../../src/assets/items/workshop';
import play from '../../src/assets/items/play';
import tech from '../../src/assets/items/tech';
import creative from '../../src/assets/items/creative';
import { wantedArtwork } from '../../src/assets/wanted-artwork';

const everydayItems = [
  'bike', 'balance bike', 'bike pump', 'stroller', 'vacuum', 'carpet cleaner',
  'shovel', 'rake', 'lawn mower', 'garden hose', 'watering can', 'sewing machine',
  'cake stand', 'stand mixer', 'pet carrier', 'toolbox',
];

it('has a distinct, self-contained thumbnail for each everyday item', () => {
  const drawings = everydayItems.map(projectItemSvg);
  expect(new Set(drawings).size).toBe(everydayItems.length);
  for (const svg of drawings) {
    expect(svg).toMatch(/^<svg [^>]*viewBox="0 0 96 96">.*<\/svg>$/);
    expect(svg).not.toMatch(/undefined|NaN|href=|<image/);
  }
});

it.each([
  [' BICYCLE ', 'bike'], ['Kids’ balance bike', 'balance bike'], ['bicycle pump', 'bike pump'],
  ['baby stroller', 'stroller'], ['vacuum cleaner', 'vacuum'], ['rug shampooer', 'carpet cleaner'],
  ['garden spade', 'shovel'], ['Leaf rake', 'rake'], ['Lawnmower', 'lawn mower'], ['hoses', 'garden hose'],
  ['watering cans', 'watering can'], ['sewing machines', 'sewing machine'], ['cake stands', 'cake stand'],
  ['mixer', 'stand mixer'], ['cat crate', 'pet carrier'], ['tool-box', 'toolbox'], ['hand cart', 'dolly'],
  ['wheel barrow', 'wheelbarrow'], ['step-ladder', 'ladder'], ['stepladder', 'ladder'],
  ['Folding   chair', 'folding chairs'], ['Life jacket', 'life jackets'], ['Pack’n’Play', 'pack n play'],
])('maps the full label %s to %s', (variant, canonical) => {
  expect(projectItemSvg(canonical)).toBeTruthy();
  expect(projectItemSvg(variant)).toEqual(projectItemSvg(canonical));
});

it('returns null for incidental words, unknown items and inherited object keys', () => {
  for (const label of ['Bike repair', 'Help with a ladder', 'lawn mowing', 'bike lock', 'fix my vacuum',
    'constructor', '__proto__', 'toString', 'hasOwnProperty', '', null, undefined, ['bike'], Object.create(null)]) {
    expect(projectItemSvg(label)).toBeNull();
  }
});

it('resolves at least 1,000 distinct names to self-contained artwork in both item and Wanted views', () => {
  const names = new Set();
  const illustrations = new Set();
  for (const entries of [pantry, home, workshop, play, tech, creative]) {
    for (const [group, render] of entries) {
      const aliases = group.split('|');
      const svg = projectItemSvg(aliases[0]);
      expect(svg).toContain(render());
      expect(svg).not.toMatch(/undefined|NaN|href=|<image|<script/);
      expect(illustrations.has(svg)).toBe(false);
      illustrations.add(svg);
      for (const alias of aliases) {
        const name = alias.toLowerCase().replace(/[’']s\b/g, 's').replace(/[^a-z0-9]+/g, ' ').trim();
        expect(name).not.toBe('');
        expect(names.has(name)).toBe(false);
        names.add(name);
        expect(projectItemSvg(alias)).toBe(svg);
        expect(wantedArtwork(alias, 'other', 'item')).toBe(svg);
      }
    }
  }
  expect(names.size).toBeGreaterThanOrEqual(1000);
  expect(illustrations.size).toBeGreaterThanOrEqual(250);
});
