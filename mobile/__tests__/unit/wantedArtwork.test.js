import { wantedArtwork } from '../../src/assets/wanted-artwork';
import { projectItemSvg } from '../../src/assets/project-item-scenes';
import { requestPresentation } from '../../src/utils/requestPresentation';
import { hasBorrowhoodIcon, iconSvg } from '../../src/assets/borrowhood-icons';
import { CATEGORY_ICONS } from '../../src/utils/config';

it.each([
  ['Can I borrow a bike lock?', 'bike lock'], ['A portable tennis net', 'tennis net'],
  ['Looking for a tile cutter', 'tile cutter'], ['A pasta maker', 'pasta maker'],
  ['Steam mop', 'steam mop'], ['Sprinklers', 'sprinkler'], ['Jumper cables', 'jumper cables'],
  ['ISO: a wheelchair', 'wheelchair'], ['Tomato starts', 'tomato seedlings'],
  ['A phone tripod', 'phone tripod'], ['Photo printer', 'instant photo printer'],
  ['Ukulele', 'ukulele'], ['A cello', 'cello'], ['A music stand', 'music stand'],
  ['A car charger', 'car charger'], ['Computer keyboard', 'computer keyboard'],
  ['Looking for a USB hub', 'usb hub'], ['Can I borrow a travel suitcase?', 'suitcase'],
  ['2 electric bikes', 'electric bike'], ['Sunflower plant', 'potted sunflower'],
  ['ISO: a T-shirt', 'tshirt'], ['A mason jar', 'mason jar'], ['Loppers', 'loppers'],
  ['2 seltzers – any flavor', 'seltzer'], ['Looking for 2 cans of seltzer, any flavour!', 'seltzer'],
  ['ISO: 4 folding chairs for tomorrow', 'folding chairs'], ['Need a power drill please', 'drill'],
  ['Three soccer balls', 'soccer ball'], ['A dozen eggs', 'eggs'],
  ['Need a step ladder', 'ladder'], ['Can I borrow a tent for the weekend?', 'tent'],
  ['Looking for an air mattress', 'air mattress'], ['ISO: folding chair', 'folding chairs'],
])('recognizes the item in “%s” before using its category', (title, item) => {
  expect(projectItemSvg(item)).toBeTruthy();
  expect(wantedArtwork(title, 'other')).toEqual(projectItemSvg(item));
});

it('uses distinct local drawings for services and handles alternative wording', () => {
  const requests = ['Maid', 'Dog walking', 'Babysitting', 'Tutor', 'Yard work', 'Snow removal'];
  const artwork = requests.map(title => wantedArtwork(title));
  expect(new Set(artwork).size).toBe(requests.length);
  expect(wantedArtwork('Looking for a house cleaner')).toBe(artwork[0]);
  expect(wantedArtwork('Pet sitter')).toBe(artwork[1]);
});

it('keeps service requests, mixed requests, and unrelated sentences out of specific item matches', () => {
  expect(wantedArtwork('Snow shovel', null, 'service')).toBe(wantedArtwork('Snow removal'));
  expect(wantedArtwork('Snow shovel', null, 'item')).toBe(projectItemSvg('shovel'));
  expect(wantedArtwork('Fix my phone', null, 'service')).not.toBe(projectItemSvg('phone'));
  expect(wantedArtwork('2 seltzers and a bag of ice')).not.toBe(projectItemSvg('seltzer'));
  expect(wantedArtwork('Can someone bring a camera to the event?')).not.toBe(projectItemSvg('camera'));
  expect(wantedArtwork('Piano lessons')).not.toBe(projectItemSvg('piano'));
});

it('falls back to category art or a note without treating partial matches as items', () => {
  const note = iconSvg('request-note', { illustrated:true });
  expect(wantedArtwork('Tools for tiling', 'tools-hardware')).toBe(iconSvg(CATEGORY_ICONS['tools-hardware'], { illustrated:true }));
  for (const title of ['Music and toys', 'I saw a lost coat', 'constructor', '<image />', null]) {
    expect(wantedArtwork(title, 'other')).toBe(note);
  }
  expect(wantedArtwork('Something unusual', 'unknown')).toBe(note);
});

it.each([
  ['Specialty tile cutters', 'tools-hardware'], ['Pasta equipment', 'kitchen-cooking'],
  ['Pruners for roses', 'garden-outdoor'], ['Tennis gear', 'sports-recreation'],
  ['USB supplies', 'electronics-tech'], ['Party decorations for graduation', 'party-events'],
  ['Travel essentials', 'camping-travel'], ['Toddler toys', 'kids-baby'], ['Cleaning supplies for move out', 'cleaning'],
])('uses the general category drawing for %s without a category', (title, slug) => {
  const art = wantedArtwork('Unusual item', slug);
  expect(art).not.toEqual(wantedArtwork('Unusual item'));
  expect(wantedArtwork(title)).toBe(art);
  expect(wantedArtwork(title, 'other')).toBe(art);
});

it('respects the selected category and keeps vague or conflicting requests neutral', () => {
  expect(wantedArtwork('Garden tools', 'garden-outdoor')).toBe(wantedArtwork('Sprinklers for the garden'));
  expect(wantedArtwork('Pasta equipment', 'party-events')).toBe(wantedArtwork('Graduation decorations'));
  expect(wantedArtwork('Garden tools')).toBe(wantedArtwork('Sprinklers for the garden'));
  expect(wantedArtwork('Car parts')).toBe(wantedArtwork('Vehicle parts'));
  expect(wantedArtwork('Tennis or camping gear')).toBe(wantedArtwork('Mystery'));
  expect(wantedArtwork('Competing', 'other')).toBe(wantedArtwork('Mystery'));
});

it('uses the helping hand for general service requests and keeps specialized artwork', () => {
  const { icon, label } = requestPresentation('service');
  expect(label).toBe('Help wanted');
  expect(icon).toBe('helping-hand');
  expect(hasBorrowhoodIcon(icon)).toBe(true);
  const hand = iconSvg(icon, { illustrated: true });
  expect(hand).not.toBe(iconSvg('handshake', { illustrated: true }));
  expect(wantedArtwork('Can someone help?', null, 'service')).toBe(hand);
  expect(wantedArtwork('Can someone help?', 'other', 'service')).toBe(hand);
  expect(wantedArtwork('Plumber', null, 'service')).not.toBe(hand);
  expect(wantedArtwork('Can someone help?', null, 'item')).not.toBe(hand);
});

it('recognizes pets, home, automotive, school and music as additional visual groups', () => {
  const groups = ['Cat food', 'Moving help', 'Car jack', 'School supplies', 'Guitar lessons', 'Mystery'];
  expect(new Set(groups.map(title => wantedArtwork(title))).size).toBe(groups.length);
});

it('shows distinct trade illustrations and keeps supplies separate from service requests', () => {
  const titles = ['Plumber', 'Electrician', 'Carpenter', 'HVAC tech', 'Painter', 'Roofer', 'Handyman',
    'Movers', 'Mechanic', 'Landscaper', 'Other'];
  const pictures = titles.map(title => wantedArtwork(title, null, 'service'));
  expect(new Set(pictures).size).toBe(titles.length);
  expect(wantedArtwork('Need someone to fix a leaky faucet')).toBe(pictures[0]);
  expect(wantedArtwork('Anyone know a good electrician?', 'tools-hardware')).toBe(pictures[1]);
  expect(wantedArtwork('Ceiling fan', null, 'service')).toBe(pictures[1]);
  expect(wantedArtwork('Ceiling fan', null, 'item')).not.toBe(pictures[1]);
  expect(wantedArtwork('Plumber’s tape', 'tools-hardware')).toBe(projectItemSvg('plumbers tape'));
  expect(wantedArtwork('Paint rollers')).toBe(projectItemSvg('paint rollers'));
});

it.each([
  ['phone tripod', 'tripod'], ['photo printer', 'printer'], ['snare drum', 'bongo drums'],
  ['ukulele', 'acoustic guitar'], ['cello', 'violin'], ['sheet music stand', 'sheet music'],
])('keeps the specific drawing for %s distinct from %s', (item, related) => {
  expect(projectItemSvg(item)).toBeTruthy();
  expect(projectItemSvg(related)).toBeTruthy();
  expect(wantedArtwork(item)).not.toBe(wantedArtwork(related));
});
