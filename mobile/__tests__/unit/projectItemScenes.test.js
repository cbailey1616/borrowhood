import { projectItemSvg } from '../../src/assets/project-item-scenes';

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
