import { wantedArtwork } from '../../src/assets/wanted-artwork';
import { projectItemSvg } from '../../src/assets/project-item-scenes';
import { iconSvg } from '../../src/assets/borrowhood-icons';
import { CATEGORY_ICONS } from '../../src/utils/config';

it.each([
  ['Need a step ladder', 'ladder'], ['Can I borrow a tent for the weekend?', 'tent'],
  ['Looking for an air mattress', 'air mattress'], ['ISO: folding chair', 'folding chairs'],
])('recognizes the item in “%s” before using its category', (title, item) => {
  expect(wantedArtwork(title, 'other')).toEqual(projectItemSvg(item));
});

it('uses distinct local drawings for services and handles alternative wording', () => {
  const requests = ['Maid', 'Dog walking', 'Babysitting', 'Tutor', 'Yard work', 'Snow removal'];
  const artwork = requests.map(title => wantedArtwork(title));
  expect(new Set(artwork).size).toBe(requests.length);
  expect(wantedArtwork('Looking for a house cleaner')).toBe(artwork[0]);
  expect(wantedArtwork('Pet sitter')).toBe(artwork[1]);
});

it('falls back to category art or a note without treating partial matches as items', () => {
  const note = iconSvg('request-note', { illustrated:true });
  expect(wantedArtwork('Tile cutter', 'tools-hardware')).toBe(iconSvg(CATEGORY_ICONS['tools-hardware'], { illustrated:true }));
  for (const title of ['Dog walking tips', 'I saw a lost coat', 'constructor', '<image />', null]) {
    expect(wantedArtwork(title, 'other')).toBe(note);
  }
  expect(wantedArtwork('Something unusual', 'unknown')).toBe(note);
});
