import { p, r, e, c, l, g, sage, moss, cream, gold, peach, wood, sky, clay, ink } from './shapes';

const festivities = [];
export default festivities;

const colors = [clay, gold, sage, sky];
const place = (x, y, body, scale = 1) => g(`translate(${x} ${y}) scale(${scale})`, body);
const turn = (a, body) => g(`rotate(${a} 48 46)`, body);
const row = (n, dx, draw) => Array.from({ length: n }, (_, i) => place(i * dx, 0, draw(i, colors[i % 4]))).join('');
const around = (n, part) => row(n, 0, i => turn(i * 360 / n, part));
const heart = (x, y, fill = clay, scale = 1) => place(x, y,
  p('M0 -6C-12 -24 -29 -8 0 14C29 -8 12 -24 0 -6Z', fill), scale);
const bud = (x, y, fill) => place(x, y, c(0, 0, 10, fill) + c(0, 0, 4, cream));
const flame = (x, y) => place(x, y, p('M0 -14Q-10 1 0 2Q10 1 0 -14Z', gold));
const ribbon = (x, y) => place(x, y, p('M0 0Q-22 -21 -23 -6Q-25 8 -5 4L-11 19L0 12L11 19L5 4Q25 8 23 -6Q22 -21 0 0Z', clay)
  + r(-5, -6, 10, 11, gold, 3));
const posts = () => l('M16 25V81M80 25V81M10 81H22M74 81H86', 4);
const base = () => r(17, 70, 62, 10, wood);

function collection(singles, sets) {
  festivities.push(...singles);
  for (const [title, first, second] of sets) {
    const render = name => singles.find(([labels]) => labels.split('|')[0] === name)[1]();
    festivities.push([title + '|' + first + ' and ' + second, () =>
      place(3, 4, render(first), .68) + place(36, 32, render(second), .61)]);
  }
}

// Table service, parties and display equipment
collection([
  ['party cups|paper cups|plastic cups', () => row(2, 34, (i, color) => place(0, -i * 10,
    p('M10 28H52L45 79H17Z', color) + e(31, 28, 21, 7, cream) + p('M14 47H48M16 57H46')))],
  ['paper plates|party plates|disposable plates', () => c(48, 46, 35, cream) + c(48, 46, 25, sage)
    + around(16, p('M48 12V18')) + c(48, 46, 20, cream)],
  ['paper napkins|party napkins|cocktail napkins', () => turn(-10, r(21, 26, 59, 50, sky) + r(16, 20, 58, 49, gold)
    + p('M16 20H74L16 69Z', cream) + p('M21 40L36 25M21 52L48 25'))],
  ['paper straws|party straws|drinking straws', () => row(4, 0, (i, color) => turn(i * 12 - 18,
    place(i * 9 - 14, 0, r(43, 12, 10, 68, color, 2) + p('M43 28L53 20M43 48L53 40M43 68L53 60'))))],
  ['punch bowl|punchbowl', () => r(35, 65, 26, 13, sky) + p('M10 39Q48 106 86 39Z', sky)
    + e(48, 39, 38, 13, peach) + c(33, 38, 7, gold) + e(58, 38, 10, 6, wood) + l('M59 38L78 13', 5)],
  ['drink tub|beverage tub|party tub', () => p('M13 38L22 75H74L83 38Z', sky) + e(48, 38, 35, 12, cream)
    + row(3, 21, (i, color) => r(20, 18 - i * 3, 14, 23, color)) + p('M12 43H8V55H16M84 43H88V55H80M24 61H72')],
  ['buffet risers|display risers', () => r(11, 48, 44, 28, wood) + r(23, 20, 40, 31, cream)
    + r(48, 35, 36, 42, sage) + p('M12 55H48M48 43H84M23 27H63')],
  ['table skirt|buffet table skirt', () => r(9, 26, 78, 50, cream)
    + row(6, 12, () => p('M12 34Q22 49 12 76')) + r(8, 17, 80, 17, sage)],
  ['chocolate fountain|fondue fountain', () => base() + r(41, 17, 14, 58, wood)
    + row(3, 0, i => e(48, 24 + i * 18, 13 + i * 10, 7, peach))
    + p('M38 27Q27 29 34 44M63 42Q74 46 67 58M28 59V72', 'none', 5)],
  ['cotton candy machine|candy floss machine', () => r(27, 57, 42, 23, clay) + p('M10 34Q48 92 86 34Z', cream)
    + e(48, 34, 38, 12, sky) + c(49, 34, 9, wood) + l('M48 35L67 13', 4) + c(67, 18, 10, peach) + c(48, 70, 5, gold)],
  ['popcorn cart|popcorn machine cart', () => r(17, 18, 56, 45, sky) + r(12, 10, 65, 13, clay)
    + row(4, 12, i => c(27, 45 - (i % 2) * 7, 8, gold)) + r(15, 48, 62, 21, clay)
    + c(30, 69, 13, wood) + c(30, 69, 6, cream) + c(70, 74, 7, moss)],
  ['snow cone machine|shaved ice machine', () => r(16, 14, 64, 65, gold) + r(22, 33, 52, 38, sky)
    + p('M23 63Q39 37 53 51L73 67H23Z', cream) + c(32, 23, 5, clay) + l('M51 25H72')],
  ['bubble machine|bubble maker', () => r(12, 36, 63, 42, sage, 9) + c(40, 57, 18, gold)
    + place(16, 34, around(6, c(48, 26, 5, cream)), .5)
    + c(38, 22, 8, sky) + c(65, 22, 13, cream) + c(81, 43, 6, sky)],
  ['fog machine|smoke machine', () => r(10, 35, 63, 40, wood) + r(66, 44, 19, 21, sky)
    + l('M19 36V24H50V36M19 48H50M19 56H45M19 64H42')
    + p('M74 33Q64 22 77 13M84 36Q78 29 87 24')],
  ['stage light|stage spotlight|spot light', () => base() + l('M22 34V58Q48 77 74 58V34M48 65V75', 5)
    + turn(-15, r(16, 19, 56, 35, moss) + p('M56 20L84 15V58L56 53Z', gold) + p('M26 28V44M36 28V44'))],
  ['dance floor|portable dance floor', () => p('M11 39L48 15L85 39V59L48 81L11 59Z', wood)
    + p('M11 39L48 15L85 39L48 63Z', sky) + p('M24 31L61 55M36 23L73 47M24 47L61 23M36 55L73 31M48 63V81')],
  ['photo booth|photo booth kiosk', () => r(41, 46, 14, 30, wood) + base() + r(24, 11, 48, 49, cream, 9)
    + c(48, 25, 10, sky) + c(48, 25, 4, ink) + r(33, 39, 30, 14, clay)],
  ['ticket roll|raffle tickets|raffle ticket roll', () => c(37, 44, 27, clay) + c(37, 44, 13, cream)
    + p('M31 71L76 80L85 54L59 49Z', gold) + p('M53 57L49 74M67 51L63 77M72 62H77M70 68H75')],
  ['prize wheel|spinning wheel game|raffle wheel', () => base() + c(48, 42, 32, gold)
    + place(0, -4, around(4, p('M48 46L48 14Q62 14 71 23Z', clay))) + c(48, 42, 8, cream) + p('M41 9H55L48 24Z', moss)],
  ['stanchions|rope barrier|velvet rope', () => posts() + c(16, 21, 8, gold) + c(80, 21, 8, gold)
    + p('M16 32Q48 78 80 32L80 43Q48 89 16 43Z', clay)],
  ['tablecloth|table cloth|tablecloths', () => p('M9 31L50 17L87 31V76L62 69L48 80L22 70L9 76Z', cream)
    + p('M9 31L48 45L87 31M48 45V80M25 38L21 69M70 38L78 70M10 62L48 70L86 62')],
], [
  ['party tableware', 'party cups', 'paper plates'], ['paper party supplies', 'paper plates', 'paper napkins'],
  ['raffle kit', 'prize wheel', 'ticket roll'], ['stage effects kit', 'fog machine', 'stage light'],
]);

const bouquet = () => bud(31, 31, peach) + bud(50, 21, gold) + bud(67, 35, cream)
  + bud(52, 43, clay) + bud(38, 48, sage);
const sign = detail => r(12, 14, 72, 49, wood) + r(18, 20, 60, 37, cream) + detail;
const pillar = () => base() + r(31, 26, 34, 43, cream) + r(23, 20, 50, 10, gold) + p('M42 35V64M54 35V64');

// Weddings and receptions
collection([
  ['wedding arch|floral arch|ceremony arch', () => posts() + p('M16 29Q48 2 80 29', 'none', 7)
    + bud(19, 26, clay) + bud(32, 18, gold) + bud(70, 24, peach) + p('M21 40L27 72M75 40L69 72')],
  ['arch drape|wedding drapes|swag curtains', () => l('M9 15H87', 5)
    + p('M13 16Q48 51 83 16V78H64L73 39Q48 60 23 39L32 78H13Z', cream)
    + p('M19 21L26 77M77 21L70 77M29 39Q48 51 67 39')],
  ['aisle runner|wedding aisle runner', () => p('M29 23H67L84 79H12Z', peach)
    + p('M35 23L22 78M61 23L74 78') + r(23, 14, 50, 14, cream) + c(70, 21, 7, wood)],
  ['bridal bouquet|wedding bouquet', () => l('M30 32L54 79M64 34L42 80M48 22V80', 4)
    + bouquet() + ribbon(48, 60)],
  ['boutonniere|buttonhole flower', () => p('M49 49Q17 59 14 24Q48 22 49 49ZM48 61Q78 64 83 29Q52 29 48 61Z', sage)
    + l('M48 37V81', 6) + c(49, 29, 18, clay) + c(49, 29, 9, peach) + r(40, 58, 16, 13, gold)],
  ['flower crown|floral headband', () => e(48, 50, 36, 18, sage) + e(48, 50, 25, 9, cream)
    + row(5, 14, (i, fill) => bud(20, 38 - (i % 4 === 2 ? 10 : i % 2 * 6), fill))],
  ['flower girl basket|petal basket', () => p('M20 55C20 6 76 6 76 55', 'none', 6)
    + p('M11 44H85L70 78H26Z', cream) + p('M26 60H70M31 44L40 78M65 44L56 78') + ribbon(48, 47)],
  ['ring pillow|ring bearer pillow', () => r(14, 22, 68, 53, cream, 13) + p('M20 25L74 72M76 25L20 72')
    + c(39, 45, 13, gold) + c(39, 45, 8, cream) + c(57, 46, 13, gold) + c(57, 46, 8, cream)],
  ['wedding cake|tiered cake', () => r(12, 52, 72, 26, cream) + r(22, 32, 52, 23, cream)
    + r(32, 14, 32, 20, cream) + p('M12 68H84M22 46H74M32 27H64') + bud(63, 48, clay) + bud(27, 67, gold)],
  ['cake topper|wedding cake topper', () => l('M29 40V80M68 40V80', 4)
    + heart(29, 32, clay, 1.4) + heart(63, 35, gold, 1.4)],
  ['champagne flutes|toasting glasses', () => row(2, 38, () => l('M28 45V78M13 78H43')
    + p('M12 14H44Q44 49 28 51Q12 49 12 14Z', sky) + p('M14 30H42Q28 69 14 30Z', gold))],
  ['candelabra|three arm candle holder', () => base() + l('M48 34V77M18 45Q48 76 78 45', 6)
    + row(3, 30, i => place(0, i === 1 ? -8 : 0, r(12, 30, 12, 21, cream) + flame(18, 30)))],
  ['table centerpiece|centerpiece|centerpieces', () => r(27, 39, 42, 39, sky, 14) + bouquet()
    + p('M39 60H58M34 68H62')],
  ['wedding column|display pedestal|event plinth', () => pillar() + r(14, 12, 68, 12, cream)],
  ['table number holder|place card holder', () => base() + l('M48 47V72', 5) + r(18, 18, 60, 34, cream)
    + heart(48, 35, clay, .85)],
  ['seating chart|wedding seating chart', () => posts() + sign(row(3, 19, () => p('M23 29H35M23 37H35M23 45H35')))],
  ['wedding sign|welcome sign', () => l('M48 51V81M35 80H61', 5) + sign(heart(48, 37, clay) + p('M23 36H30M66 36H73'))],
  ['card box|wedding card box|gift card box', () => r(14, 31, 68, 48, wood)
    + r(10, 24, 76, 14, gold) + p('M24 11H72V29H24ZM24 11L48 26L72 11', cream) + heart(48, 56)],
  ['guest book|wedding guestbook|guestbook', () => turn(-17, r(17, 19, 62, 58, wood)
    + r(17, 14, 62, 57, cream) + p('M29 14V71M41 59H66') + heart(53, 38, gold, .9))],
  ['wedding veil|bridal veil|veil', () => p('M27 21H69L84 70Q71 89 48 74Q25 89 12 70Z', cream)
    + r(23, 15, 50, 12, gold) + p('M38 31L29 70M58 31L67 70M48 31V68')],
  ['chair sashes|chair bows|chair sash', () => p('M14 32L47 44L84 31V54L60 58L73 80L47 66L25 80L35 58L14 52Z', peach)
    + place(-20, -18, ribbon(48, 44), 1.4)],
], [
  ['ceremony backdrop', 'wedding arch', 'arch drape'], ['bridal accessories', 'wedding veil', 'bridal bouquet'],
  ['wedding flowers', 'bridal bouquet', 'boutonniere'], ['wedding welcome table', 'guest book', 'card box'],
]);

const star = (x, y) => place(x, y, p('M0 -13L5 -4L14 -3L7 5L9 13L0 9L-9 13L-7 5L-14 -3L-5 -4Z', gold));
const box = () => r(12, 32, 72, 45, clay) + r(8, 24, 80, 14, gold) + r(40, 25, 16, 52, cream);
const house = () => r(22, 35, 52, 43, wood) + p('M10 38L48 9L86 38Z', gold)
  + r(39, 52, 18, 26, clay) + r(26, 42, 10, 13, cream) + r(60, 42, 10, 13, cream);

// Holiday decorations
collection([
  ['christmas tree stand|tree stand', () => p('M32 42H64L84 79H68L54 59H42L28 79H12Z', moss)
    + r(26, 19, 44, 34, clay) + e(48, 19, 22, 10, wood) + l('M12 34H32M64 34H84', 5)],
  ['tree skirt|christmas tree skirt', () => e(48, 50, 40, 27, cream) + e(48, 47, 34, 23, clay)
    + p('M43 47L36 71L60 71L51 47Z', cream) + e(48, 43, 12, 7, moss)],
  ['christmas garland|pine garland', () => l('M9 20Q48 74 87 20', 10)
    + row(5, 15, (i, fill) => bud(18, 48 - (i - 2) ** 2 * 4, i % 2 ? moss : sage)) + ribbon(48, 53)],
  ['ornament box|ornament storage', () => r(11, 16, 74, 63, wood)
    + row(3, 22, (i, fill) => c(26, 34, 10, fill) + c(26, 62, 10, colors[3 - i])) + p('M12 48H84M37 17V78M59 17V78')],
  ['gift box|present|wrapped gift', () => box() + ribbon(48, 22)],
  ['gift bows|gift bow|wrapping bows', () => around(6, e(48, 27, 11, 19, clay)) + c(48, 46, 12, gold)],
  ['candy cane|candy canes', () => turn(20, p('M26 81V35C26 4 72 4 72 35V44H58V35C58 22 40 22 40 35V81Z', cream)
    + p('M26 75L40 63V52L26 64ZM26 48L40 36V27L26 37ZM39 16L51 25L62 19L50 12ZM58 33L72 40V30L59 24Z', clay))],
  ['gingerbread house|gingerbread house kit', () => house() + p('M14 35L48 10L82 36M18 38H78', 'none', 5) + heart(48, 31, clay, .58)],
  ['christmas village|holiday village', () => place(18, 5, house(), .84) + place(1, 35, house(), .6)
    + place(37, 34, house(), .6)],
  ['advent calendar', () => r(14, 16, 68, 63, moss) + row(3, 20, (i, fill) => r(21, 24, 15, 20, fill)
    + r(21, 51, 15, 20, cream)) + star(48, 20)],
  ['snowflake|snowflake decorations|snowflakes', () => around(6, l('M48 10V46M38 16L48 25L58 16', 4)) + c(48, 46, 9, sky)],
  ['reindeer decoration|light up reindeer', () => p('M21 33H75L59 75H37Z', wood)
    + l('M31 35L19 12M23 23H10M65 35L77 12M73 23H86', 5) + c(35, 46, 4, cream) + c(61, 46, 4, cream) + c(48, 67, 11, clay)],
  ['santa sack|christmas sack', () => p('M27 12H69L60 32Q102 80 48 80Q-6 80 36 32Z', clay) + r(26, 22, 44, 14, cream) + star(48, 55)],
  ['holiday candles|christmas candles', () => row(3, 21, (i, fill) => place(0, i === 1 ? -12 : 0,
    r(18, 36, 18, 35, fill) + flame(27, 35))) + base() + ribbon(48, 62)],
  ['trick or treat bucket|pumpkin bucket', () => p('M20 49C17 1 79 1 76 49', 'none', 5) + e(48, 55, 36, 25, peach)
    + e(48, 35, 29, 10, wood) + p('M30 56L36 47L42 56ZM54 56L60 47L66 56Z', moss) + p('M32 63Q48 76 64 63')],
  ['halloween spider|spider decoration', () => l('M34 46L23 20L9 15M34 48L10 38M33 55L9 69M37 60L25 80M62 46L73 20L87 15M62 48L86 38M63 55L87 69M59 60L71 80', 4)
    + e(48, 38, 21, 24, moss) + c(48, 61, 16, sage) + c(42, 62, 4, cream) + c(54, 62, 4, cream)],
  ['spider web|cobweb decoration', () => around(8, p('M48 10V46M48 14Q53 26 71 23M48 28Q52 34 61 33'))
    + c(48, 46, 7, moss)],
  ['halloween tombstone|tombstone decoration', () => p('M21 75V40C21 2 75 2 75 40V75Z', sky) + base()
    + p('M42 26H54V36H64V46H54V63H42V46H32V36H42Z', moss)],
  ['easter bunny decoration|bunny decoration', () => e(31, 32, 11, 23, cream) + e(65, 32, 11, 23, cream)
    + e(48, 58, 30, 22, peach) + c(35, 55, 4, ink) + c(61, 55, 4, ink) + heart(48, 65, clay, .5)],
  ['valentine box|valentines box', () => box() + heart(48, 52, peach, 1.25)],
  ['new year glasses|party glasses', () => l('M10 50L17 22M86 50L79 22M35 50H61', 5)
    + row(2, 41, () => c(28, 52, 18, gold) + c(28, 52, 11, sky) + star(28, 26))],
], [
  ['tree accessories', 'tree skirt', 'christmas tree stand'], ['gift wrapping set', 'gift box', 'gift bows'],
  ['halloween decorations', 'halloween spider', 'spider web'], ['christmas decorations', 'christmas garland', 'holiday candles'],
]);

const band = () => p('M18 73C4 13 92 13 78 73', 'none', 7);
const brim = color => r(10, 64, 76, 13, color, 6);
const eyes = () => e(30, 47, 10, 6, cream) + e(66, 47, 10, 6, cream);
const wings = wing => wing + g('translate(96 0) scale(-1 1)', wing) + r(42, 28, 12, 40, wood, 6);

// Costumes and dress-up accessories
collection([
  ['costume crown|royal crown|crown', () => p('M18 74L9 21L32 42L48 13L64 42L87 21L77 74Z', gold)
    + r(18, 62, 60, 14, clay) + p('M41 48L48 38L55 48L48 58Z', sky)],
  ['tiara|princess tiara', () => band() + p('M17 40L9 15L32 28L48 9L64 28L87 15L79 40Z', sky)
    + c(48, 27, 8, clay) + c(26, 32, 4, gold) + c(70, 32, 4, gold)],
  ['wizard hat|magician hat', () => p('M17 68L48 10L79 68Z', sky) + brim(moss) + star(48, 43)],
  ['witch hat|witches hat', () => p('M19 69L38 20L73 12L56 29L76 69Z', moss) + brim(wood)
    + p('M27 51H67L72 63H21Z', clay) + r(40, 48, 16, 16, gold)],
  ['pirate hat|tricorn hat', () => p('M16 66L8 34Q24 41 32 26Q48 7 64 26Q72 41 88 34L80 66Z', moss)
    + brim(gold) + c(48, 37, 11, cream) + p('M44 36H46M50 36H52M34 46L62 59M34 59L62 46')],
  ['santa hat|christmas hat|santa hats', () => p('M14 64L30 29Q49 4 74 25L84 46L60 37L70 64Z', clay)
    + r(9, 60, 67, 18, cream, 8) + c(78, 46, 11, cream)],
  ['clown wig|rainbow wig', () => p('M10 66Q3 43 19 36Q17 12 38 18Q48 4 62 17Q86 10 79 36Q95 54 79 75H66Q70 34 48 34Q26 34 30 75H12Z', clay)
    + row(4, 15, (i, fill) => c(25, 30 - i % 2 * 6, 10, fill))],
  ['costume beard|fake beard|santa beard', () => p('M15 20Q48 38 81 20Q89 60 48 81Q7 60 15 20Z', cream)
    + p('M23 36Q39 19 48 30Q57 19 73 36Q61 51 48 39Q35 51 23 36Z', wood) + p('M37 50L43 64M60 51L53 64')],
  ['masquerade mask|carnival mask', () => l('M73 45L82 80', 5)
    + p('M9 26L48 34L87 26Q85 62 65 63L48 53L31 63Q11 62 9 26Z', sage) + eyes() + c(48, 37, 7, gold)],
  ['costume mask|masquerade eye mask|domino mask', () => p('M10 35L32 20L48 34L65 20L86 35L67 65L48 52L28 65Z', clay)
    + eyes() + l('M10 35L14 63M86 35L82 63')],
  ['bunny ears|rabbit ears headband', () => band() + row(2, 32, () => e(32, 27, 12, 21, cream) + e(32, 26, 5, 14, peach))],
  ['cat ears|cat ear headband', () => band() + p('M19 48L11 12L42 32ZM77 48L85 12L54 32Z', wood)
    + p('M24 37L20 23L32 31ZM72 37L76 23L64 31Z', peach)],
  ['antler headband|reindeer antlers', () => band() + l('M29 35L21 11M24 24H10V16M67 35L75 11M72 24H86V16', 6)
    + c(27, 38, 7, clay) + c(69, 38, 7, clay)],
  ['angel halo|halo headband', () => band() + p('M43 34V18M53 34V18') + e(48, 18, 36, 10, gold) + e(48, 18, 23, 4, cream)],
  ['angel wings|feather wings', () => wings(p('M44 40L11 13Q4 29 19 39Q6 49 25 56Q15 65 42 78Z', cream)
    + p('M23 31L38 44M22 44L37 54M27 60L38 65'))],
  ['butterfly wings|fairy wings', () => wings(p('M48 39C17 -9 -9 26 23 52C-3 67 35 99 48 58Z', sky)
    + e(28, 36, 10, 13, gold) + c(30, 64, 8, peach))],
  ['fairy wand|star wand|princess wand', () => l('M18 79L62 31', 6) + place(-19, -8, star(49, 23), 1.6)
    + p('M44 51Q41 36 19 37M44 51Q52 72 73 62', 'none', 4)],
  ['magic wand|magicians wand', () => turn(40, r(39, 8, 18, 76, moss) + r(39, 8, 18, 18, cream) + r(39, 66, 18, 18, cream))
    + l('M18 23H40M29 12V34M62 63H80M71 54V72')],
  ['costume cape|dress up cape|cape', () => p('M26 22L48 30L70 22L86 74Q58 84 48 73Q38 84 10 74Z', clay)
    + p('M33 31L25 72M63 31L71 72M48 40V67') + ribbon(48, 24)],
  ['tutu|ballet tutu|tulle skirt', () => p('M27 30L9 64L21 72L34 68L48 77L62 68L75 72L87 64L69 30Z', peach)
    + r(22, 19, 52, 16, clay) + p('M34 36L20 69M43 36L34 68M62 36L75 69M53 36L62 68')],
  ['costume tail|cat tail', () => p('M24 15Q7 46 20 64C43 96 87 76 78 45Q67 27 60 47C64 68 29 71 33 39L41 23Z', wood)
    + p('M17 31L34 38M15 46L32 51M25 69L37 57M45 79L48 64M66 73L57 61')],
], [
  ['angel costume', 'angel wings', 'angel halo'], ['fairy costume', 'butterfly wings', 'fairy wand'],
  ['cat costume', 'cat ears', 'costume tail'], ['santa costume', 'santa hat', 'costume beard'],
]);
