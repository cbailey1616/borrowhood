import { CATEGORY_ICONS, COLORS } from '../utils/config';
import { iconSvg } from './borrowhood-icons';
import { projectItemSvg } from './project-item-scenes';

// Small scenes for everyday help. Only our own artwork goes into the SVG.
const { ink, sage, honey, clay, mist } = COLORS.illustration;
const paper = COLORS.surface;
const path = (d, fill = 'none') => `<path d="${d}" fill="${fill}"/>`;
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const scene = drawing => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><ellipse cx="24" cy="42" rx="18" ry="2.5" fill="${COLORS.artwork.honey37}"/><g stroke="${ink}" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">${drawing}</g></svg>`;

const cleaning = scene(
  path('M12 16H21L27 30V39Q27 42 24 42H8Q5 42 6 38L8 25Z', sage)
  + path('M10 6H23L30 9V13H20V17H13V12H10Z', honey)
  + path('M23 13L26 19M34 7L38 5M35 12H41M34 16L38 19')
  + path('M10 25H24L26 33H8Z', paper)
  + path('M24 32Q27 30 32 32Q36 34 40 32Q44 31 44 36V40Q44 42 41 42H23Q20 42 20 39V36Q20 34 24 32Z', honey)
  + path('M21 38H43')
);
const petCare = scene(
  path('M10 33Q10 28 16 24Q19 18 24 18Q29 18 32 24Q38 28 38 33Q38 41 30 39Q24 36 18 39Q10 41 10 33Z', sage)
  + dot(8, 19, 4, honey) + dot(18, 10, 4.5, honey)
  + dot(30, 10, 4.5, honey) + dot(40, 19, 4, honey)
);
const childCare = scene(
  dot(10, 12, 7, honey) + dot(38, 12, 7, honey)
  + path('M6 27Q6 9 24 9T42 27Q42 42 24 42T6 27Z', honey)
  + dot(17, 23, 1.3, ink) + dot(31, 23, 1.3, ink)
  + path('M15 33Q15 27 24 27T33 33Q33 39 24 39T15 33Z', paper)
  + path('M21 30H27L24 33Z', ink) + path('M24 33V35')
);
const tutoring = scene(
  path('M3 13Q14 9 24 14Q35 9 45 13V39Q35 36 24 41Q13 36 3 39Z', sage)
  + path('M6 9Q14 7 24 12Q34 7 42 9V34Q33 32 24 38Q14 32 6 34Z', paper)
  + path('M24 12V38M11 16L19 18M11 22L19 24M11 28L16 29')
  + path('M27 31L28 24L39 3L44 6L33 27Z', honey) + path('M28 24L33 27')
);
const gardening = scene(
  path('M23 27V14M23 19Q8 20 7 5Q22 4 23 19Z', sage)
  + path('M23 24Q25 8 41 9Q40 24 23 24Z', sage)
  + path('M12 28H36L33 43H15Z', clay)
  + path('M10 25H38V31H10Z', honey) + path('M17 35L18 39')
);
const snow = scene(
  path('M9 10L13 5L20 12L15 17ZM15 13L32 30')
  + path('M20 32L35 18L42 27Q43 31 36 38T25 41Z', mist)
  + path('M26 32L30 36M31 27L35 31M6 22V30M2 26H10M32 4V12M28 8H36')
);

const help = new Map();
function register(art, names) {
  for (const name of names) help.set(name, art);
}
register(cleaning, ['maid', 'house cleaner', 'house cleaners', 'housekeeper', 'housekeeping', 'cleaner', 'house cleaning', 'home cleaning', 'cleaning help', 'cleaning service', 'window cleaning']);
register(petCare, ['dog walker', 'dog walking', 'dog sitter', 'dog sitting', 'pet sitter', 'pet sitting', 'cat sitter', 'pet care']);
register(childCare, ['childcare', 'child care', 'babysitter', 'baby sitter', 'babysitting', 'nanny', 'sitter']);
register(tutoring, ['tutor', 'tutoring', 'math tutor', 'reading tutor', 'homework help', 'math tutoring']);
register(gardening, ['gardener', 'gardening', 'gardening help', 'yard work', 'yard help', 'yard cleanup', 'yardwork', 'landscaping', 'landscaper', 'weeding']);
register(snow, ['snow removal', 'snow shoveling', 'shoveling', 'snow plowing', 'snow plow service', 'snow shovel']);

// These are visual hints only. They never change a post's category, audience
// or search results. Prefer the category the author chose to any title hint.
const illustrated = name => iconSvg(name, { illustrated: true });
const categoryArt = new Map(Object.entries(CATEGORY_ICONS)
  .filter(([slug]) => slug !== 'other')
  .map(([slug, name]) => [slug, illustrated(name)]));
categoryArt.set('kids-baby', childCare);
categoryArt.set('cleaning', cleaning);
const buckets = [
  [/\b(tools?|hardware|drills?|sanders?|ladders?|tile cutters?|hammers?|wrench(?:es)?|clamps?|pliers|screwdrivers?|sockets?|woodworking|chainsaws?|nailers?|jigsaws?|workbench(?:es)?|wood glue)\b/, categoryArt.get('tools-hardware')],
  [/\b(kitchen|cooking|cookware|baking|bakeware|pasta|mixers?|bakers?|blenders?|oven|waffle|toasters?|espresso|coffee|cookers?|griddles?|pans?|juicers?|skillets?|air fryers?)\b/, categoryArt.get('kitchen-cooking')],
  [/\b(garden|gardening|lawn|yard|plants?|seeds?|landscaping|mowers?|mulch|rakes?|hedges?|hoses?|pruners?|weeders?|trimmers?|sprinklers?|compost|leaf blower|wheelbarrows?)\b/, categoryArt.get('garden-outdoor')],
  [/\b(sports?|tennis|pickleball|baseball|soccer|football|basketball|golf|bikes?|bicycles?|cycling|skates?|skiing|skis|hockey|softball|kayaks?|fitness|weights|rackets?)\b/, categoryArt.get('sports-recreation')],
  [/\b(electronics?|tech|computers?|tablets?|laptops?|chargers?|phones?|ipads?|usb|hdmi|monitors?|printers?|routers?|cameras?|projectors?|headphones?|adapters?|cables?)\b/, categoryArt.get('electronics-tech')],
  [/\b(party|parties|birthday|events?|weddings?|balloons?|decorations?|banquet|graduation|centerpieces?|photo booth)\b/, categoryArt.get('party-events')],
  [/\b(baby|babies|kids?|children|toddler|toys?|strollers?|infants?|cribs?|diapers?|playpens?|bassinets?|high chairs?)\b/, childCare],
  [/\b(camping|campsite|campfire|travel|hiking|backpacking|backpacks?|suitcases?|luggage|tents?|sleeping bags?|lanterns?|coolers?)\b/, categoryArt.get('camping-travel')],
  [/\b(cleaning|cleaners?|steamers?|vacuums?|mops?|brooms?|shampooers?|housekeeping|sweepers?|scrubbers?)\b/, cleaning],
  [/\b(pets?|dogs?|puppies|puppy|cats?|kittens?|leash|kennel|aquarium)\b/, petCare],
  [/\b(furniture|sofas?|couch(?:es)?|dressers?|shelves|shelf|mattress(?:es)?|bed frames?|dining|household|moving|vanity|nightstands?)\b/, illustrated('home')],
  [/\b(automotive|car|cars|trucks?|tires?|jumper cables?|vehicle|auto)\b/, illustrated('car')],
  [/\b(books?|textbooks?|school|reading|homework|study|tutors?|tutoring)\b/, illustrated('document-text')],
  [/\b(music|instruments?|guitars?|piano|keyboards?|violin|drums?|microphones?|speakers?)\b/, illustrated('musical-notes')],
];
const generalHelp = illustrated('handshake');
const generalItem = illustrated('request-note');

export function wantedArtwork(title, categorySlug, requestType) {
  // Match a whole item or service, never a stray word in a longer request.
  const label = String(title || '').toLowerCase().trim()
    .replace(/^(?:iso|wanted|looking for|looking to borrow|need to borrow|need|can i borrow|in search of)\b[:\s-]*/, '')
    .replace(/^(?:a|an)\s+/, '').replace(/[.!?]+$/, '')
    .replace(/\s+for (?:the weekend|this weekend|today|tomorrow)$/, '')
    .replace(/[-\s]+/g, ' ');
  const drawing = help.get(label) || projectItemSvg(label) || categoryArt.get(categorySlug);
  if (drawing) return drawing;
  // A few common phrases span buckets but describe one clear use.
  if (/^(garden|gardening|yard) tools?$/.test(label)) return categoryArt.get('garden-outdoor');
  if (/^(jumper cables?|car charger)$/.test(label)) return illustrated('car');
  if (/^(computer|usb|wireless) keyboard$/.test(label)) return categoryArt.get('electronics-tech');
  const fallback = requestType === 'service' ? generalHelp : generalItem;
  let suggestion;
  for (const [pattern, art] of buckets) {
    if (!pattern.test(label)) continue;
    if (suggestion) return fallback;
    suggestion = art;
  }
  return suggestion || fallback;
}
