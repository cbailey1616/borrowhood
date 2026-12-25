import { projectItemSvg } from '../../src/assets/project-item-scenes';
import catalog from '../../src/assets/items/catalog';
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
  for (const label of ['Bike repair', 'Help with a ladder', 'lawn mowing', 'bike lock repair', 'fix my vacuum',
    'constructor', '__proto__', 'toString', 'hasOwnProperty', '', null, undefined, ['bike'], Object.create(null)]) {
    expect(projectItemSvg(label)).toBeNull();
  }
});

it('resolves the expanded catalog to self-contained artwork in both item and Wanted views', () => {
  const names = new Set();
  // Include the 65 legacy illustrations, once per distinct design.
  const originals = [
    ...everydayItems, 'tent', 'sleeping bags', 'camp stove', 'cooler', 'lantern', 'folding chairs',
    'dolly', 'moving blankets', 'tie down straps', 'boxes', 'truck or trailer', 'folding tables',
    'grill', 'speakers', 'string lights', 'ladder', 'paint rollers', 'paint trays', 'drop cloths',
    'extension pole', 'beach umbrella', 'beach wagon', 'beach games', 'drill', 'saw', 'level',
    'stud finder', 'sander', 'kayak', 'paddles', 'life jackets', 'dry bags', 'roof rack or carrier',
    'skis or snowboard', 'boots', 'helmet', 'goggles', 'snow gear', 'air mattress', 'pack n play',
    'tiller', 'hedge trimmer', 'wheelbarrow', 'pressure washer', 'leaf blower', 'projector',
    'movie screen', 'extension cords', 'blankets or bean bags',
  ];
  const shape = svg => svg.replace(/#[0-9a-f]{6}/gi, '#000000');
  const illustrations = new Set(originals.map(name => shape(projectItemSvg(name))));
  expect(illustrations.size).toBe(originals.length);
  for (const entries of catalog) {
    for (const [group, render] of entries) {
      const aliases = group.split('|');
      const svg = projectItemSvg(aliases[0]);
      expect(svg).toContain(render());
      expect(svg).not.toMatch(/undefined|NaN|href=|<image|<script/);
      const drawing = shape(svg);
      expect(illustrations.has(drawing)).toBe(false);
      illustrations.add(drawing);
      for (const alias of aliases) {
        const name = alias.toLowerCase().replace(/[’']s\b/g, 's').replace(/[^a-z0-9]+/g, ' ').trim();
        expect(name).not.toBe('');
        expect(names.has(name)).toBe(false);
        names.add(name);
        expect({ alias, svg: projectItemSvg(alias) }).toEqual({ alias, svg });
        expect(wantedArtwork(alias, 'other', 'item')).toBe(svg);
      }
    }
  }
  expect(names.size).toBeGreaterThanOrEqual(8500);
  expect(illustrations.size).toBeGreaterThanOrEqual(4000);
});

it('resolves the correct alias again after a long feed evicts cached thumbnails', () => {
  const first = projectItemSvg('bike');
  for (const [names] of catalog.flat().slice(0, 300)) projectItemSvg(names.split('|')[0]);
  expect(projectItemSvg('bicycle')).toBe(first);
});
