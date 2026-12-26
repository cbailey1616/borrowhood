import { CATEGORY_ICONS, COLORS } from '../utils/config';
import { iconSvg } from './borrowhood-icons';
import { projectItemSvg } from './project-item-scenes';
import { requestPresentation } from '../utils/requestPresentation';
import { wantedTrade } from '../utils/wantedTrade';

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
const trades = {
  plumbing: scene(
    path('M6 16H27Q39 16 39 27V29H29V26H6Z', mist)
    + path('M3 13H9V29H3ZM26 26H42V31H26Z', honey)
    + path('M15 16V11H22V16ZM18 11V7', clay)
    + path('M10 5Q11 3 14 5L18 6L23 5Q27 4 27 7Q27 10 23 9L18 8L13 9Q9 10 10 5Z', clay)
    + path('M34 34Q26 43 34 44Q42 43 34 34Z', mist)
    + path('M13 20H25')
  ),
  electrical: scene(
    path('M18 33Q18 29 14 25C7 18 12 6 24 6S41 18 34 25Q30 29 30 33Z', honey)
    + path('M18 33H30V39L27 42H21L18 39Z', mist)
    + path('M19 36H29M20 39H28M4 18H7M41 18H44M7 5L10 8M38 8L41 5M7 31L10 28M38 28L41 31')
    + path('M25 10L18 21H23L22 29L30 17H25Z', paper)
  ),
  painting: scene(
    path('M9 11H42V20L27 25V31H23V23L39 18V14H9Z', mist)
    + path('M5 6Q5 4 8 4H34Q37 4 37 7V15Q37 17 34 17H8Q5 17 5 15Z', sage)
    + path('M5 13H11V21Q13 25 15 21V13H21Q24 18 27 13H37V16Q37 18 34 18H27V14H15V18H8Q5 18 5 16Z', clay)
    + path('M21 29H29V40Q25 45 21 40Z', honey) + path('M25 38V39')
  ),
  carpentry: scene(
    path('M4 18L31 8L44 15V31L17 42L4 34Z', honey)
    + path('M4 18L17 26L44 15M17 26V42M22 29L31 25M29 33L40 28M35 24L40 22')
    + path('M8 7L16 4L39 16L32 19L16 11L16 20L9 23Z', sage)
    + path('M20 8L18 11M25 11L23 14M30 13L28 16M35 15L33 18')
    + dot(11, 31, 2.8, clay)
  ),
  hvac: scene(
    path('M4 11Q4 6 9 6H39Q44 6 44 11V24Q44 27 41 27H7Q4 27 4 24Z', paper)
    + path('M8 27V20H40V27Z', mist)
    + path('M9 23H39M31 12H34M38 12H39M11 31Q11 37 5 36M19 31Q19 43 11 41M29 31Q29 43 37 41M37 31Q37 37 43 36')
    + path('M15 10V17M12 12L18 15M12 15L18 12')
  ),
  roofing: scene(
    path('M8 23L24 10L40 23V41H8Z', paper)
    + path('M32 15V6H38V19Z', honey)
    + path('M3 22L24 5L45 22L41 27L24 13L7 27Z', clay)
    + path('M9 18L13 22M16 12L20 16M28 9L24 13M35 14L31 19M41 19L37 24')
    + path('M19 30H29V41H19Z', sage) + path('M24 30V41M19 35H29')
  ),
  repair: scene(
    path('M6 12L13 5L37 29L30 36Z', honey)
    + path('M3 7L7 3L15 8L11 13Z', mist)
    + path('M23 32L32 23L43 34Q47 39 42 43Q38 46 34 43Z', clay)
    + path('M18 24L25 17Q22 3 36 3L30 10L37 17L44 10Q46 24 31 23L13 41Q8 46 4 41Q1 37 6 34Z', sage)
    + dot(9, 37, 1.7, paper) + path('M34 34L39 39')
  ),
  moving: projectItemSvg('dolly'),
  auto: illustrated('car'),
  landscaping: gardening,
};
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
const generalHelp = illustrated(requestPresentation('service').icon);
const generalItem = illustrated('request-note');

export function wantedArtwork(title, categorySlug, requestType) {
  // Match a whole item or service, never a stray word in a longer request.
  const label = String(title || '').toLowerCase().trim()
    .replace(/^(?:iso|wanted|looking for|looking to borrow|need to borrow|need|can i borrow|in search of)\b[:\s-]*/, '')
    .replace(/^(?:a|an)\s+/, '').replace(/[.!?]+$/, '')
    .replace(/\s+for (?:the weekend|this weekend|today|tomorrow)$/, '')
    .replace(/[-\s]+/g, ' ');
  const service = help.get(label) || trades[wantedTrade(label, requestType)];
  const drawing = (requestType === 'service' && service) || projectItemSvg(label) || service || categoryArt.get(categorySlug);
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
