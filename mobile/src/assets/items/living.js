import { p, r, e, c, l, g, sage, moss, cream, gold, peach, wood, sky, clay } from './shapes';
import home from './home';
import household from './household';

const living = [];
const add = (names, draw) => living.push([names, draw]);
const at = (x, y, size, body) => g(`translate(${x} ${y}) scale(${size})`, body);
const turn = (a, body) => g(`rotate(${a} 48 46)`, body);
const row = (values, draw) => values.map(draw).join('');
const spokes = (n, draw) => Array.from({ length: n }, (_, i) => turn(360 * i / n, draw(i))).join('');
const vents = (x, y) => p(`M${x} ${y}h23m-23 6h23m-23 6h23`);
const holes = (x, y) => row([0, 8, 16], dx => c(x + dx, y, 1.6, moss));
const knob = (x, y) => c(x, y, 6, cream) + l(`M${x} ${y}l3 -3`, 2);
const base = () => r(17, 71, 62, 10, wood);
const feet = () => l('M24 64V79M72 64V79', 6);
const wheels = () => c(21, 75, 6, sage) + c(75, 75, 6, sage);
const top = () => r(13, 15, 70, 9, wood);
const bars = () => l('M26 30V64M37 30V64M48 30V64M59 30V64M70 30V64', 2);

// Hand-cranked, countertop and specialty cooking equipment
const crank = () => l('M61 37H77V55H87', 4) + r(81, 50, 9, 17, wood);
const front = () => r(20, 52, 56, 27, sage) + knob(60, 66) + holes(28, 65);
add('pasta maker|pasta machine|pasta roller', () => base() + crank() + r(9, 23, 58, 46, sky)
  + r(13, 30, 49, 10, cream) + r(13, 44, 49, 10, wood) + l('M17 60H58M24 54V75M30 54V75M36 54V75M42 54V75', 2));
add('meat grinder|meat mincer', () => crank() + r(27, 39, 26, 41, moss) + r(15, 32, 51, 20, sky) + c(22, 42, 15, cream) + holes(14, 40) + p('M29 11H65L54 32H38Z', sage));
add('food mill|manual food mill', () => p('M10 36H70L58 70H24Z', sky) + l('M42 51V21H71V10M66 40H88M21 72H63', 5) + r(65, 8, 13, 15, wood) + holes(30, 58));
add('spiralizer|vegetable spiralizer', () => base() + crank() + r(16, 13, 13, 61, sage) + r(48, 28, 17, 46, sky) + l('M31 37H61M39 30V44', 5) + p('M12 24Q5 33 13 43T10 65'));
add('mandoline|mandoline slicer', () => turn(18, r(26, 10, 44, 70, sage) + r(33, 15, 30, 10, cream) + p('M26 49L70 30V43L26 62Z', sky) + p('M34 67H62M34 73H62')));
add('apple peeler|crank apple peeler', () => base() + crank() + l('M19 71V19H31M60 71V35M31 37H67', 5) + c(28, 36, 12, sky) + p('M26 28L39 45M35 61L44 41M39 51H57'));
add('grain mill|flour mill', () => base() + r(28, 28, 40, 46, wood) + p('M16 11H80L60 34H36Z', peach) + c(48, 53, 15, sky) + l('M48 53L70 34H83', 4));
add('ice crusher|shaved ice maker', () => front() + r(27, 24, 42, 29, sky) + r(21, 19, 54, 10, wood) + l('M48 19V11H77', 5) + p('M37 37L43 45L55 36L62 44'));
add('electric knife|electric carving knife', () => turn(34, p('M42 5L55 12V49H42Z', sky) + l('M49 14V42') + r(33, 44, 30, 40, sage, 9) + knob(48, 54) + holes(40, 73)));
add('electric griddle|pancake griddle', () => feet() + r(7, 26, 82, 42, sage, 8) + r(13, 31, 70, 26, moss) + knob(70, 64) + p('M19 37H56M17 62H41'));
add('sandwich maker|toastie maker', () => r(15, 13, 66, 60, sage, 12) + r(20, 18, 56, 44, cream) + p('M48 19V62M20 19L48 62L76 19') + r(31, 66, 34, 13, wood));
add('pizza oven|countertop pizza oven', () => feet() + p('M9 69V46Q9 18 48 18T87 46V69Z', clay) + p('M18 56Q18 29 48 29T78 56Z', moss) + l('M23 48H73') + knob(48, 63));
add('convection oven|turbo oven', () => base() + p('M14 31H82L71 72H25Z', sky) + r(12, 23, 72, 14, cream) + r(28, 10, 40, 16, moss) + knob(48, 18) + p('M26 60H70M33 49H63'));
add('slow roaster|electric roaster oven', () => r(7, 40, 82, 11, wood) + r(15, 33, 66, 45, sky, 10) + r(16, 20, 64, 17, sage) + r(35, 12, 26, 11, wood) + knob(35, 57) + vents(45, 51));
add('egg cooker|electric egg boiler', () => front() + p('M20 52Q18 21 48 21T76 52Z', sky) + r(36, 13, 24, 10, wood) + p('M28 43H68M36 37V46M48 37V46M60 37V46'));
add('yogurt maker|yoghurt maker', () => front() + r(10, 20, 76, 39, sky, 12) + row([17, 40, 63], x => r(x, 32, 16, 22, cream) + r(x, 28, 16, 7, wood)));
add('chocolate melting pot|electric melting pot', () => front() + r(25, 28, 46, 25, clay, 8) + e(48, 28, 23, 9, cream) + l('M69 34L86 20', 6));
add('crepe maker|electric crepe pan', () => base() + e(48, 54, 37, 21, clay) + e(48, 42, 37, 19, moss) + l('M48 13V48M24 46H72', 5) + knob(48, 68));
add('donut maker|doughnut maker', () => r(15, 13, 66, 60, peach, 15) + row([32, 64], x => row([30, 56], y => c(x, y, 12, moss) + c(x, y, 5, cream))) + r(34, 68, 28, 12, wood));
add('cake pop maker', () => c(48, 44, 35, sage) + c(48, 44, 9, cream) + spokes(6, () => c(48, 23, 8, sky)) + r(34, 71, 28, 10, wood));
add('electric wok', () => front() + p('M9 24H87Q80 54 48 54T9 24Z', moss) + e(48, 24, 39, 12, sage) + e(48, 24, 29, 7, sky));
add('water boiler|hot water dispenser', () => base() + r(29, 13, 47, 61, sky, 11) + r(20, 13, 58, 22, sage) + r(17, 28, 17, 13, wood) + knob(52, 23) + r(54, 40, 10, 24, cream));
add('soda maker|carbonator|sparkling water maker', () => base() + r(18, 10, 22, 65, moss) + r(18, 10, 50, 15, sage) + p('M48 25H60V36L67 47V67H41V47L48 36Z', sky) + holes(46, 55));
add('water cooler|water dispenser', () => r(30, 8, 36, 33, sky, 12) + r(22, 34, 52, 46, cream) + r(29, 44, 38, 25, sage) + l('M40 44V55M56 44V55', 5) + p('M31 17H65M31 25H65'));
add('pod coffee maker|single serve coffee maker', () => base() + r(21, 15, 26, 58, sky) + r(37, 10, 37, 32, moss, 11) + knob(58, 24) + p('M50 42V49H59V42') + r(43, 56, 25, 16, cream));
add('pour over dripper|coffee dripper', () => r(62, 21, 22, 20, wood) + p('M13 22H72L53 69H32Z', cream) + e(43, 22, 30, 10, sage) + r(14, 68, 60, 9, peach) + p('M29 35L37 60M42 36V60M56 35L48 60'));
add('pour over coffee maker|glass coffee brewer', () => p('M16 16H80L56 41Q92 79 48 79T40 41Z', sky) + r(31, 38, 34, 12, wood) + e(48, 16, 32, 8, cream) + l('M61 46L76 62'));
add('cold brew maker|cold brew pitcher', () => r(55, 27, 30, 34, sage, 13) + r(59, 33, 19, 22, cream) + r(15, 22, 50, 57, sky, 8) + r(30, 21, 20, 43, moss) + r(11, 13, 58, 13, wood) + p('M35 37H45M35 46H45'));
add('coffee tamper|espresso tamper', () => turn(15, p('M28 65Q48 46 35 28Q30 10 48 10T61 28Q48 46 68 65Z', wood) + r(20, 61, 56, 17, sky) + l('M20 70H76M38 52H58')));
add('portafilter|espresso filter holder', () => turn(36, r(43, 27, 10, 57, sky) + r(39, 48, 18, 38, wood, 8) + r(20, 20, 56, 10, sky) + c(48, 25, 20, sky) + c(48, 25, 14, cream) + holes(40, 25)));
add('coffee knock box|espresso knock box', () => p('M13 28H83L75 75H21Z', sage) + e(48, 28, 35, 16, cream) + e(48, 28, 27, 12, moss) + l('M20 28H76', 7) + p('M28 51V65'));
add('milk frothing pitcher|steaming pitcher', () => p('M49 27H83V59H51V52H75V35H49Z', sky) + p('M10 18H59L66 71Q39 85 16 71L22 29Z', sky) + p('M17 24Q39 32 59 24M29 38V63M35 39V49'));
add('coffee filter papers|coffee filters', () => row([12, 23, 34], (y, i) => p(`M${13 + i} ${y}q34 11 68 0l-19 41h-30Z`, i === 2 ? cream : peach)) + p('M26 43L37 67M40 45L44 67M56 45L54 67M70 43L61 67'));
add('tea infuser|tea ball', () => p('M30 33C4 0 82 4 72 32L82 36') + c(40, 54, 25, sky) + p('M15 54H65') + holes(32, 42) + holes(32, 65) + r(71, 31, 16, 20, gold));
add('tea cozy|teapot cozy', () => c(48, 19, 9, cream) + p('M12 75Q12 25 48 25T84 75Z', peach) + r(8, 68, 80, 11, wood) + p('M22 53L34 40L48 54L62 40L74 53M32 67L48 54L64 67'));
add('tea chest|tea organizer', () => r(11, 16, 74, 62, wood) + row([19, 40, 61], x => r(x, 23, 16, 18, sage) + r(x, 46, 16, 17, cream)) + r(38, 67, 20, 10, gold));
add('tea light warmer|teapot warmer', () => r(15, 30, 66, 49, sage, 11) + e(48, 30, 33, 12, wood) + e(48, 30, 26, 7, cream) + p('M28 78V65Q48 32 68 65V78Z', moss) + r(37, 68, 22, 10, gold));
add('water filter pitcher|filter jug', () => r(55, 31, 30, 33, wood, 9) + r(17, 23, 49, 56, sky, 8) + p('M9 19H64V41H49V59H34V41H22Z', cream) + r(19, 13, 48, 11, sage));
add('water filter cartridge|pitcher filter', () => r(29, 16, 38, 64, cream, 13) + r(22, 14, 52, 16, sky) + r(38, 7, 20, 14, sage) + vents(36, 43) + p('M30 67H66'));
add('mug warmer|coffee cup warmer', () => e(48, 55, 35, 24, sage) + e(48, 44, 35, 23, wood) + e(48, 44, 27, 16, cream) + p('M34 43Q44 35 36 19M48 43Q58 35 50 19M62 43Q72 35 64 19'));

// Baking molds, presses, dough and decorating tools
const molds = [
  ['star cookie cutter', 'M48 10L59 34H85L65 52L73 80L48 65L23 80L31 52L11 34H37Z'],
  ['heart cookie cutter', 'M48 26C19 -17 -19 37 48 81C115 37 77 -17 48 26Z'],
  ['person cookie cutter|people cookie cutter', 'M37 32C10 4 86 4 59 32C98 18 87 58 61 48L74 74L57 80L48 62L39 80L22 74L35 48C9 58 -2 18 37 32Z'],
  ['biscuit cutter|round cookie cutter', 'M15 46A33 33 0 1 0 81 46A33 33 0 1 0 15 46'],
  ['hexagon cutter|hexagon cake ring', 'M12 46L30 14H66L84 46L66 78H30Z'],
  ['dinosaur cookie cutter', 'M11 65L28 46Q32 34 51 36L60 13H82V30H69L66 59L73 76H58L51 61L39 76H24L31 61Z'],
  ['bone cookie cutter|dog biscuit cutter', 'M23 48Q3 48 11 30Q2 11 24 15Q31 17 33 29L64 44Q83 33 85 55Q92 78 70 76L62 62Z'],
  ['cat cookie cutter', 'M14 16L34 27Q48 21 62 27L82 16L77 45Q86 79 48 79T19 45Z'],
];
for (const [name, d] of molds) add(name, () => p(d, sky) + at(7, 7, 0.85, p(d, cream)));
const tray = (fill, inserts) => turn(-9, r(16, 13, 64, 66, fill, 8) + inserts);
add('mini loaf pan|mini loaf tin', () => tray(sage, row([22, 51], x => row([20, 49], y => r(x, y, 23, 22, cream)))));
add('madeleine pan|madeleine mold', () => tray(sky, row([25, 47, 68], x => row([30, 61], y => e(x, y, 8, 13, peach) + l(`M${x} ${y - 7}v14`, 2)))));
add('baguette pan|french bread pan', () => tray(wood, row([22, 41, 60], x => r(x, 18, 14, 56, cream, 7) + p(`M${x + 7} 26V65`))));
add('donut pan|doughnut pan', () => tray(sky, row([31, 65], x => row([29, 62], y => c(x, y, 13, sage) + c(x, y, 6, cream)))));
add('popsicle mold|ice pop molds', () => row([13, 38, 63], (x, i) => r(x, 32, 20, 47, [peach, sage, sky][i], 9) + r(x + 5, 12, 10, 22, wood)) + r(9, 28, 78, 11, cream));
add('chocolate mold|candy mold', () => tray(clay, row([29, 48, 67], x => row([26, 46, 66], y => r(x - 7, y - 7, 14, 14, peach, 3)))));
add('tart pan|fluted tart tin', () => c(48, 46, 34, wood) + spokes(16, () => l('M48 13V24')) + c(48, 46, 24, gold));
add('angel food cake pan|tube cake pan', () => p('M13 29H83L74 72Q48 83 22 72Z', sky) + e(48, 29, 35, 13, sage) + r(39, 14, 18, 25, cream) + e(48, 14, 9, 6, sky));
add('cake ring|adjustable cake ring', () => e(48, 47, 36, 29, sky) + e(48, 39, 36, 23, cream) + e(48, 43, 31, 19, sage) + r(40, 60, 16, 16, wood));
add('cake turntable|rotating cake stand', () => base() + r(35, 32, 26, 42, sage) + e(48, 34, 40, 18, wood) + e(48, 27, 40, 17, sky) + e(48, 27, 27, 10, cream));
add('cake carrier|cake keeper', () => base() + r(12, 21, 72, 51, sky, 19) + r(33, 10, 30, 14, cream) + r(8, 68, 80, 12, clay) + p('M21 53V43Q21 33 34 32M12 58H84'));
add('pie carrier|pie keeper', () => e(48, 58, 39, 19, sage) + p('M10 51L15 33H81L86 51Q48 76 10 51Z', sky) + e(48, 34, 33, 13, cream) + r(32, 21, 32, 13, wood));
add('cake leveler|cake slicer wire', () => l('M14 78V21H82V78M35 21V11H61V21', 6) + p('M14 54H82M14 66H82') + r(9, 66, 11, 14, wood) + r(76, 66, 11, 14, wood));
add('icing tips|piping tips|pastry nozzles', () => row([6, 35, 64], (x, i) => p(`M${x} 72l9 -${40 + i * 8}h9L${x + 26} 72Z`, sky) + e(x + 13, 72, 13, 6, cream) + p(`M${x + 8} 62l5 -18`)));
add('cookie press|biscuit press', () => turn(28, r(33, 22, 30, 54, sky) + r(30, 65, 36, 13, moss) + l('M48 24V8M31 10H65M35 22L20 45', 5) + vents(36, 34)));
add('pastry bag stand|piping bag holder', () => base() + p('M14 17H82L56 71H40Z', sage) + e(48, 17, 34, 10, cream) + p('M31 28L44 59M65 28L52 59'));
add('pastry cloth|rolling mat', () => turn(10, r(13, 18, 70, 58, peach) + c(48, 48, 22, cream) + l('M18 27H76M18 69H76') + r(12, 13, 72, 12, wood)));
add('dough whisk|danish whisk', () => turn(32, r(41, 38, 14, 46, wood) + c(48, 26, 20, cream) + p('M48 44Q19 5 57 26Q65 34 43 34T48 13', 'none', 4)));
add('proofing basket|banneton', () => p('M9 32H87L69 75H27Z', wood) + e(48, 32, 39, 19, peach) + e(48, 32, 30, 13, cream) + e(48, 32, 19, 7, gold) + p('M19 55Q48 67 77 55M23 65H73'));
add('bread lame|bread scoring blade', () => turn(36, r(40, 38, 16, 47, wood) + l('M48 44V23', 4) + r(34, 10, 28, 23, sky, 2) + holes(40, 21)));
add('bread slicer guide|loaf slicing guide', () => base() + r(12, 18, 72, 50, peach) + bars() + r(9, 59, 78, 12, wood));
add('ravioli press|ravioli stamp', () => turn(32, r(40, 7, 16, 54, wood, 8) + r(24, 38, 48, 41, sky) + r(31, 45, 34, 27, peach) + c(48, 59, 9, gold)));
add('dumpling press|empanada press', () => r(6, 36, 84, 18, wood) + c(48, 46, 32, cream) + spokes(12, () => l('M48 15V23')) + c(48, 46, 22, sky) + l('M15 46H81', 5));
// Specialty kitchen utensils
const prep = [
  ['potato ricer', () => r(28, 13, 40, 29, sky) + holes(40, 21) + holes(40, 30) + l('M33 42L20 76', 6)],
  ['citrus press|lemon squeezer', () => c(48, 25, 20, gold) + c(48, 25, 13, cream) + l('M30 34L21 72', 7)],
  ['cherry pitter|olive pitter', () => c(48, 32, 14, sage) + c(48, 32, 7, cream) + l('M48 26V9L70 14V72', 6)],
  ['avocado slicer', () => e(48, 24, 16, 21, sage) + p('M40 7V42M48 5V42M56 7V42')],
  ['egg separator', () => c(48, 23, 19, wood) + c(48, 23, 14, cream) + c(48, 23, 8, gold)],
  ['fish scaler', () => r(36, 6, 24, 39, sky) + p('M37 12L48 19L59 12M37 21L48 28L59 21M37 30L48 37L59 30')],
  ['meat chopper|hamburger chopper', () => p('M27 8L48 20L69 8V36L48 45L27 36Z', moss) + p('M48 20V45M26 22L48 34L70 22')],
  ['cheese wire|wire cheese cutter', () => p('M17 10V33L48 46L79 33V10M17 10H79', 'none', 4) + r(22, 17, 52, 13, sky)],
  ['wooden spurtle|spurtle', () => p('M39 44L32 12Q43 2 56 8L56 44Z', wood) + l('M40 15L45 37', 2)],
  ['dough docker|pastry docker', () => r(24, 11, 48, 29, sky) + row([30, 42, 54, 66], x => l(`M${x} 6V45`))],
  ['crinkle cutter|wavy cutter', () => p('M26 7L68 8V40H26Z', sky) + p('M33 14L40 32L47 14L54 32L61 14')],
  ['julienne peeler', () => p('M38 9H58V43H38Z', sage) + r(43, 13, 10, 24, sky) + l('M52 17H62M52 24H62M52 31H62')],
  ['grill brush|bbq brush', () => r(26, 9, 44, 32, wood) + r(24, 10, 48, 23, sky) + vents(36, 15)],
  ['grill scraper|barbecue scraper', () => p('M20 11H76L54 45H42Z', sky) + l('M31 19H65') + c(48, 30, 4, wood)],
  ['meat injector|marinade injector', () => l('M48 4V23M37 42H59', 4) + r(38, 17, 20, 29, sky) + p('M39 25H49M39 32H46')],
  ['dough roller|mini pastry roller', () => r(19, 12, 58, 26, peach, 9) + p('M25 13V37M71 13V37M31 20H65')],
  ['ice scoop|flour scoop', () => p('M29 12Q48 5 67 12L64 36Q48 54 32 36Z', sky) + p('M36 18Q48 10 60 18V31Q48 44 36 31Z', cream)],
  ['pastry wheel set|adjustable pastry wheel', () => row([28, 48, 68], x => e(x, 25, 8, 19, sky)) + l('M21 25H75', 4)],
];
for (const [names, head] of prep) add(names, () => at(6, 9, 0.87, turn(30, r(44, 28, 8, 38, sky) + head() + r(40, 49, 16, 36, wood, 7) + c(48, 77, 3, cream))));
add('melon baller|double melon baller', () => turn(37, r(42, 15, 12, 62, wood) + c(48, 20, 15, sky) + c(48, 20, 9, cream) + c(48, 76, 10, sky) + c(48, 76, 5, cream)));
add('baster|turkey baster', () => turn(36, p('M39 26H57L50 84H46Z', sky) + e(48, 21, 15, 17, clay) + p('M40 43H50M41 50H48M42 57H51')));
add('meat claws|shredding claws', () => r(18, 15, 60, 28, wood, 10) + r(27, 22, 42, 14, cream) + row([24, 36, 48, 60, 72], x => p(`M${x - 5} 43h10l-5 35Z`, sky)));
add('apple slicer|apple divider', () => r(6, 36, 84, 20, sage) + c(48, 46, 32, cream) + spokes(8, () => l('M48 14V46')) + c(48, 46, 9, sky));
add('pasta drying rack|noodle drying rack', () => base() + l('M48 12V71M13 22H83M17 35H79M12 48H84', 5) + p('M17 22V28M73 35V41M33 48V62'));
add('tortilla press', () => e(48, 66, 37, 14, wood) + c(48, 37, 29, sage) + c(48, 37, 22, sky) + l('M14 70L62 16', 6) + c(20, 65, 6, gold));
add('cheese dome|cheese keeper', () => base() + p('M12 71Q12 21 48 21T84 71Z', sky) + c(48, 16, 7, wood) + p('M25 58Q25 40 39 34M10 65H86'));
add('splatter screen|splatter guard', () => turn(35, r(42, 38, 12, 46, wood) + c(48, 32, 27, sky) + c(48, 32, 22, cream) + p('M39 13V51M48 11V53M57 13V51M29 23H67M27 32H69M29 41H67')));
add('pot lid|pan lid', () => turn(-15, e(48, 51, 38, 28, moss) + e(48, 49, 33, 24, sky) + p('M32 48V36H64V48', 'none', 7) + c(65, 57, 3, cream)));
add('tea towel|dish towel|kitchen towel', () => turn(-12, r(23, 11, 50, 66, cream) + p('M34 12V76M42 12V76M23 54H73M23 63H73', 'none', 4)));
add('pot holder|potholder', () => c(48, 15, 8, gold) + r(18, 21, 60, 59, peach, 8) + p('M18 51L48 21L78 51L48 80ZM18 32L65 79M31 80L78 33'));
add('silicone trivet|trivet', () => c(48, 46, 35, moss) + spokes(8, () => e(48, 25, 5, 10, cream)) + c(48, 46, 8, gold));


// Hair care, shaving and grooming
const grip = () => r(38, 44, 20, 41, sage, 8) + r(44, 50, 8, 14, cream);
const clippers = () => r(34, 21, 28, 57, moss, 12) + r(42, 36, 12, 28, cream) + knob(48, 45);
const teeth = (x, y) => row([0, 7, 14, 21, 28], n => l(`M${x + n} ${y}v10`, 3));
const tube = color => p('M24 12H72L63 69H33Z', color) + r(31, 67, 34, 13, wood);
add('curling iron|curling wand|hair curler', () => turn(34, grip() + r(38, 8, 20, 40, sky) + r(39, 4, 18, 9, wood) + l('M35 16V37L25 54', 5)));
add('hair straightener|flat iron|straightening iron', () => turn(26, p('M17 15L31 12L51 77L39 81Z', peach) + r(43, 6, 15, 76, wood) + c(50, 75, 7, sky) + l('M34 19L41 43M42 14V39')));
add('hair crimper|hair waver', () => turn(24, grip() + row([27, 42, 57], x => r(x, 10, 13, 42, peach, 6)) + r(26, 42, 44, 13, sky)));
add('blow dryer brush|hot air brush', () => turn(25, grip() + r(32, 7, 32, 43, peach, 15) + row([15, 24, 33, 42], y => l(`M27 ${y}H69`, 2))));
add('diffuser attachment|hair diffuser', () => p('M29 45H67L58 79H38Z', moss) + e(48, 37, 36, 21, sage) + row([23, 40, 56, 73], x => r(x - 4, 12, 8, 25, sky)) + holes(40, 47));
add('hair rollers|curlers', () => row([9, 34, 59], (x, i) => r(x, 25, 26, 49, [peach, sky, sage][i]) + e(x + 13, 25, 13, 8, cream) + e(x + 13, 25, 7, 4, wood) + p(`M${x + 7} 39v29m11 -29v29`)));
add('hot rollers|heated rollers', () => r(9, 39, 78, 40, peach, 9) + row([15, 32, 49, 66], x => r(x, 14, 14, 39, cream, 7) + r(x, 20, 14, 8, clay)) + knob(48, 65));
add('round brush|round hair brush', () => turn(37, r(41, 11, 14, 71, wood) + row([13, 20, 27, 34, 41], y => l(`M29 ${y}H67`)) + r(37, 10, 22, 37, sage, 8) + vents(36, 20)));
add('wide tooth comb|detangling comb', () => turn(-17, r(18, 15, 60, 14, wood) + row([22, 35, 48, 61, 74], x => r(x - 4, 24, 8, 48, peach))));
add('hair pick|afro pick', () => turn(20, r(31, 10, 34, 23, wood) + r(40, 15, 16, 12, cream) + r(19, 30, 58, 12, moss) + row([24, 32, 40, 48, 56, 64, 72], x => l(`M${x} 42V78`))));
add('tail comb|rat tail comb', () => turn(39, p('M40 6H46V40L51 85H46L40 40Z', wood) + row([9, 15, 21, 27, 33, 39], y => l(`M45 ${y}H63`))));
add('scalp massager|shampoo brush', () => r(34, 11, 28, 33, wood) + e(48, 39, 34, 15, sage) + row([21, 35, 49, 63, 77], x => p(`M${x - 6} 48h12l-6 29Z`, peach)));
add('bobby pins|hair pins', () => turn(34, row([30, 55], x => p(`M${x} 13v58q6 14 12 0v-18l-4 -9l4 -9v-22`, 'none', 5))));
add('hair ties|hair elastics', () => row([33, 48, 63], (x, i) => c(x, 32 + i * 12, 24, [gold, clay, moss][i]) + c(x, 32 + i * 12, 16, cream)));
add('hair clippers|barber clippers', () => turn(17, clippers() + p('M29 16H67L59 32H37Z', sky) + teeth(34, 9)));
add('hair clipper guards|clipper combs', () => row([8, 31, 54], (x, i) => g(`translate(${x} ${14 + i * 13})`, r(0, 13, 32, 23, [sky, sage, peach][i]) + teeth(2, 4) + p('M8 23H24'))));
add('electric shaver|rotary shaver|electric razor', () => clippers() + row([31, 65], x => c(x, 25, 15, sky) + c(x, 25, 9, cream)) + c(48, 39, 14, sky) + c(48, 39, 8, cream));
add('beard trimmer|mustache trimmer', () => turn(25, r(39, 18, 18, 62, sky, 9) + r(34, 20, 28, 17, wood) + r(26, 10, 44, 13, moss) + l('M32 16H64') + knob(48, 52)));
add('nose hair trimmer|nose trimmer', () => turn(20, r(34, 34, 28, 46, sage, 11) + p('M34 38L43 14H53L62 38Z', wood) + r(41, 9, 14, 15, sky) + knob(48, 50)));
add('razor|shaving razor|safety razor', () => turn(30, r(40, 23, 16, 59, wood, 8) + r(21, 14, 54, 21, sky, 6) + p('M28 21H68M28 28H68M48 44V67')));
add('razor blades|razor cartridges', () => turn(-9, row([15, 35, 55], y => r(18, y, 60, 18, sky) + l(`M25 ${y + 6}H71m-46 6h46`, 2))));
add('shaving brush|shave brush', () => p('M35 49Q4 13 48 12T61 49Z', cream) + p('M32 24L43 49M48 22V49M64 24L53 49') + r(30, 46, 36, 33, wood, 11) + r(28, 43, 40, 11, gold));
add('shaving cream|shaving foam', () => r(29, 23, 38, 57, sage, 8) + r(34, 11, 28, 18, cream) + r(30, 33, 36, 31, sky) + e(48, 48, 11, 8, cream));
add('aftershave|after shave lotion', () => r(18, 29, 60, 50, sky, 10) + r(33, 13, 30, 19, wood) + r(27, 40, 42, 25, cream) + p('M32 46H63M38 54H58'));
add('barber scissors|hair cutting shears', () => turn(12, p('M27 9L57 63L69 10L37 65Z', sky) + c(36, 70, 11, wood) + c(60, 70, 11, wood) + c(36, 70, 6, cream) + c(60, 70, 6, cream) + c(48, 45, 4, gold)));
add('hair spray|hairspray', () => r(34, 27, 34, 54, peach, 8) + r(38, 17, 26, 13, wood) + r(42, 8, 18, 11, sky) + p('M34 39H68M34 69H68M31 13H19M31 20L19 26M22 9H14'));
add('hair conditioner|conditioner', () => tube(sky) + r(23, 10, 50, 8, moss) + e(48, 40, 13, 16, cream));
add('hair gel|styling gel', () => r(14, 34, 68, 42, sage, 11) + r(12, 23, 72, 18, wood, 7) + e(48, 25, 36, 9, peach) + l('M26 55H70M36 63H60'));
add('hair dye brush|hair tint brush', () => turn(36, p('M25 29H71L53 47L48 86L43 47Z', moss) + r(25, 9, 46, 23, cream) + teeth(34, 10)));

// Beauty accessories and vanity storage
add('lipstick|lip color', () => turn(24, r(33, 39, 30, 40, moss) + r(36, 29, 24, 19, gold) + p('M39 28V9L57 18V28Z', clay) + p('M33 68H63')));
add('lip balm|chapstick', () => turn(10, r(40, 24, 25, 55, cream) + r(43, 11, 19, 17, peach) + r(11, 48, 24, 32, sage) + p('M40 68H65M12 55H34')));
add('lip gloss', () => turn(19, r(18, 30, 24, 47, peach) + r(21, 21, 18, 12, sky) + l('M62 27V67', 4) + r(50, 10, 24, 27, moss) + e(62, 69, 6, 10, clay)));
add('mascara|mascara wand', () => turn(13, r(20, 23, 19, 56, moss, 9) + l('M59 32V67', 4) + r(48, 53, 22, 27, wood) + row([11, 17, 23, 29, 35], y => l(`M50 ${y}H68`)) + l('M59 10V40', 4)));
add('eyeliner|eye pencil', () => turn(36, r(39, 26, 18, 57, wood) + p('M39 26L48 5L57 26Z', peach) + p('M45 14H51L48 5Z', moss) + r(38, 64, 20, 19, sage)));
add('eyelash curler|lash curler', () => p('M24 30Q48 14 72 30L68 39Q48 28 28 39Z', sky) + l('M29 39L61 68M67 39L35 68M48 22V12', 4) + c(33, 68, 11, sage) + c(63, 68, 11, sage));
add('eyeshadow palette|eye shadow palette', () => r(12, 10, 72, 34, wood) + r(18, 15, 60, 24, sky) + r(9, 43, 78, 36, moss) + row([21, 39, 57, 75], (x, i) => c(x, 55, 7, [peach, clay, gold, cream][i])) + r(19, 66, 57, 8, cream));
add('compact mirror|pocket mirror', () => c(48, 33, 25, wood) + c(48, 33, 20, sky) + p('M37 33L48 22M40 44L58 26') + e(48, 66, 31, 14, peach) + e(48, 63, 26, 10, sky));
add('powder compact|face powder', () => c(48, 46, 34, moss) + c(48, 46, 28, peach) + c(62, 57, 20, cream) + p('M45 53L74 69M50 44L80 60'));
add('makeup sponge|beauty blender', () => p('M48 9Q100 78 48 80Q-4 78 48 9Z', peach) + p('M31 57Q30 66 40 70') + holes(41, 52));
add('foundation makeup|foundation bottle', () => r(26, 30, 44, 49, peach) + r(32, 16, 32, 18, gold) + l('M48 17V10H70', 5) + p('M39 45V66M48 45H61'));
add('perfume|perfume bottle', () => p('M30 27H66L82 44L71 78H25L14 44Z', peach) + r(34, 14, 28, 15, wood) + r(25, 8, 46, 13, sky) + p('M14 44H82M30 27L39 44V78M66 27L57 44V78'));
add('makeup remover|micellar water', () => r(28, 19, 40, 61, sky, 14) + r(33, 9, 30, 17, clay) + r(28, 41, 40, 23, cream) + p('M38 49H58M41 56H55'));
add('makeup organizer|cosmetic organizer', () => r(35, 15, 46, 42, sky) + row([18, 36, 54], (x, i) => r(x, 31 - i * 7, 12, 30, [peach, clay, gold][i])) + r(11, 47, 74, 32, cream) + p('M11 62H85M35 47V79M52 55H66M52 70H66'));
add('brush holder|makeup brush holder', () => l('M44 50L23 22M48 43V18M55 50L72 26', 5) + e(23, 20, 10, 12, peach) + r(40, 9, 16, 15, wood) + c(73, 23, 9, gold) + p('M16 37H80L71 79H25Z', sky) + p('M20 45H76M25 68H71'));
add('makeup case|train case', () => r(10, 24, 76, 55, clay, 8) + r(14, 50, 68, 22, peach) + l('M34 24V12H62V24M10 41H86', 4) + r(40, 34, 16, 14, gold));
const brushes = [
  ['powder brush|makeup brush', 'M35 44Q3 7 48 7T61 44Z', 'M31 20L40 39M48 17V35M65 20L56 39'],
  ['fan brush', 'M39 44L15 18Q48 -1 81 18L57 44Z', 'M32 17L43 36M48 12V35M65 17L54 36'],
  ['angled blush brush|contour brush', 'M33 44L26 21L65 6L63 44Z', 'M35 23L40 39M56 17V38'],
  ['foundation brush', 'M33 40L33 13Q48 1 63 13V40Z', 'M40 16V31M55 16V31'],
];
for (const [name, head, lines] of brushes) add(name, () => turn(20, p(head, peach) + p(lines) + r(40, 35, 16, 48, wood, 8) + r(32, 35, 32, 14, gold)));
add('tweezers|eyebrow tweezers', () => turn(31, p('M28 14L39 8L48 61L57 8L68 14L55 78Q48 85 41 78Z', sky) + p('M36 27L44 65M60 27L52 65')));
add('facial roller|jade roller', () => turn(30, r(40, 35, 16, 38, wood) + l('M20 20V32H76V20M48 32V78', 4) + r(22, 9, 52, 21, sage, 10) + r(30, 69, 36, 13, moss)));
add('facial cleansing brush|face brush', () => turn(26, grip() + c(48, 27, 23, cream) + c(48, 27, 17, sage) + holes(40, 21) + holes(40, 31)));
add('nail polish|nail varnish', () => r(24, 37, 48, 42, clay, 11) + r(35, 9, 26, 33, wood) + p('M34 48V65M40 48V56M36 31H60'));
add('nail file|emery board', () => turn(36, r(35, 6, 26, 80, peach, 13) + r(40, 13, 16, 47, sky, 8) + p('M41 30L55 21M41 41L55 32M41 52L55 43')));
add('nail clippers|toenail clippers', () => turn(23, r(32, 13, 32, 66, sky, 10) + p('M28 15H68V27H28Z', wood) + r(39, 23, 18, 44, cream, 8) + c(48, 32, 5, sky)));
add('nail brush', () => turn(-25, r(16, 20, 64, 27, wood, 10) + r(25, 26, 46, 12, cream) + row([22, 31, 40, 49, 58, 67, 76], x => l(`M${x} 47V70`, 5))));
add('nail polish remover|polish remover', () => p('M34 25H62L73 49V79H23V49Z', sky) + r(32, 10, 32, 18, clay) + r(32, 45, 32, 25, cream) + vents(36, 51));
add('nail dryer|gel nail lamp', () => p('M9 73V43Q9 21 48 21T87 43V73Z', sage) + p('M17 73V58Q17 43 48 43T79 58V73Z', moss) + base() + holes(40, 32));
add('cotton swabs|cotton buds', () => row([-25, 0, 25], a => turn(a, l('M48 17V73', 4) + e(48, 17, 6, 12, cream) + e(48, 73, 6, 12, cream))));
add('cotton rounds|cotton pads', () => row([65, 54, 43, 32], y => e(48, y, 32, 14, cream)) + e(48, 32, 23, 8, peach));
add('cotton balls', () => row([28, 48, 68], x => c(x, 62, 17, cream)) + c(38, 39, 17, cream) + c(60, 39, 17, peach) + c(49, 24, 14, cream));
add('body lotion|hand lotion', () => r(25, 31, 46, 49, peach, 16) + r(34, 21, 28, 14, wood) + l('M48 23V11H26V17', 5) + e(48, 56, 15, 12, cream));
add('hand cream|moisturizing cream', () => turn(18, tube(peach) + p('M28 26H68L63 51H33Z', cream) + p('M34 34H62M39 43H57')));
add('face cream|moisturizer', () => r(16, 32, 64, 45, sky, 12) + r(14, 21, 68, 21, wood) + r(28, 50, 40, 16, cream) + l('M20 32H76'));
add('deodorant|deodorant stick', () => r(29, 12, 38, 68, sage, 15) + r(28, 12, 40, 23, moss, 11) + r(37, 65, 22, 12, cream) + p('M36 46H60M41 53H55'));
add('bath brush|back scrubber', () => turn(35, r(42, 23, 12, 62, wood) + e(48, 25, 18, 22, peach) + holes(40, 18) + holes(40, 26) + holes(40, 34) + c(48, 78, 2, cream)));
add('electric toothbrush', () => turn(25, r(37, 30, 22, 51, sky, 10) + r(44, 10, 8, 28, cream) + c(48, 16, 10, sage) + knob(48, 48)));
add('dental floss|floss', () => r(16, 26, 64, 52, cream, 14) + p('M17 42H79M50 35Q87 10 38 13') + c(48, 60, 13, sage) + c(48, 60, 6, cream));


// Home air circulation, humidity and temperature
const fan = () => c(48, 46, 31, cream) + spokes(3, () => p('M48 46Q32 32 45 20Q70 17 48 46Z', sage)) + c(48, 46, 7, gold);
const blades = (x, y, s) => at(x, y, s, fan());
const grille = (x, y, width, n) => row(Array.from({ length: n }, (_, i) => i), i => l(`M${x} ${y + 6 * i}h${width}`, 2));
const tower = inner => r(24, 12, 48, 68, cream, 10) + inner;
const steam = () => p('M31 26Q25 21 31 10M47 24Q41 18 47 8M63 26Q57 21 63 10');
add('fan|table fan|desk fan', () => base() + r(39, 51, 18, 23, wood) + blades(4, -3, 0.92));
add('pedestal fan|standing fan|oscillating fan', () => base() + l('M48 48V74', 7) + blades(13, -2, 0.73) + r(42, 52, 12, 11, peach));
add('box fan|square fan', () => r(12, 10, 72, 71, moss) + fan() + holes(40, 12));
add('floor fan|industrial fan', () => l('M10 39V77H86V39', 5) + fan() + p('M10 39H17M79 39H86'));
add('window fan|double window fan', () => r(6, 24, 84, 48, sky) + blades(0, 20, 0.56) + blades(42, 20, 0.56) + knob(48, 68));
add('clip on fan|clip fan', () => blades(10, 0, 0.79) + p('M36 56L60 54L81 72H36L19 79L14 69Z', sky) + c(52, 64, 5, wood));
add('handheld fan|personal fan', () => turn(19, r(38, 34, 20, 49, sky, 10) + blades(13, -3, 0.73) + knob(48, 64)));
add('tower fan', () => base() + r(31, 9, 34, 67, sage, 9) + grille(37, 26, 22, 8) + holes(40, 17));
add('bladeless fan', () => r(33, 49, 30, 30, sky) + e(48, 35, 25, 29, sage) + e(48, 35, 15, 21, cream) + knob(48, 71));
add('neck fan|wearable fan', () => p('M21 63C-2 -4 98 -4 75 63', 'none', 8) + blades(1, 35, 0.54) + blades(43, 35, 0.54));
add('misting fan|portable mist fan', () => r(27, 40, 40, 39, sky, 9) + blades(15, -1, 0.67) + p('M36 55V68M57 61L72 51M74 32H87M73 23L82 16M73 39L81 46'));
add('window air conditioner|window ac', () => r(9, 23, 78, 53, sky) + r(14, 28, 68, 14, moss) + grille(17, 49, 38, 4) + knob(69, 52) + knob(69, 67));
add('portable air conditioner|portable ac', () => wheels() + r(18, 11, 60, 58, cream, 12) + r(24, 20, 48, 26, sage) + grille(30, 26, 36, 3) + holes(40, 55));
add('mini split|wall air conditioner|air conditioner', () => r(8, 17, 80, 36, cream, 8) + r(15, 38, 66, 11, sage) + holes(57, 28) + p('M22 57Q32 65 23 76M47 57Q57 65 48 76M72 57Q82 65 73 76'));
add('evaporative cooler|swamp cooler', () => wheels() + r(17, 11, 62, 59, sky) + grille(25, 19, 46, 5) + r(22, 49, 52, 15, cream) + knob(49, 56));
add('air purifier|air cleaner', () => tower(r(31, 18, 34, 16, sky) + grille(31, 42, 34, 5) + c(48, 26, 4, moss)));
add('air purifier filter|hepa filter', () => turn(-12, r(21, 14, 54, 64, moss) + r(27, 20, 42, 52, cream) + grille(28, 25, 40, 8)));
add('humidifier|cool mist humidifier', () => steam() + p('M16 68Q12 42 44 27L73 40L80 68Z', sky) + base() + r(14, 58, 68, 17, sage) + knob(48, 66));
add('dehumidifier', () => tower(grille(30, 21, 36, 4) + r(29, 48, 38, 26, sky) + p('M48 52Q34 69 48 69T48 52Z', sage)));
add('aroma diffuser|essential oil diffuser', () => steam() + p('M16 57Q18 39 48 29Q78 39 80 57V69Q48 88 16 69Z', wood) + r(14, 54, 68, 9, cream) + c(48, 71, 3, sky));
add('space heater|portable heater|electric heater', () => feet() + r(16, 15, 64, 59, sage, 10) + r(23, 20, 50, 32, peach) + grille(28, 27, 40, 4) + knob(34, 63) + knob(62, 63));
add('radiator heater|oil filled heater', () => wheels() + row([13, 25, 37, 49, 61], x => r(x, 14, 13, 56, sky, 6)) + r(68, 21, 17, 47, sage) + knob(76, 31));
add('fan heater|ceramic heater', () => r(13, 22, 70, 56, peach, 13) + blades(4, 14, 0.75) + knob(70, 34) + knob(70, 60) + p('M32 21V12H64V21'));
add('infrared heater|radiant heater', () => base() + r(18, 12, 60, 62, wood) + r(24, 18, 48, 45, peach) + l('M34 25V55M48 25V55M62 25V55', 6) + holes(40, 68));
add('electric fireplace|fireplace heater', () => feet() + r(9, 21, 78, 51, wood) + r(16, 29, 64, 35, moss) + p('M34 61Q26 53 36 42L43 50L54 34Q80 63 48 63Z', gold) + top());
add('wood stove|wood burning stove', () => feet() + r(38, 9, 20, 30, wood) + r(15, 28, 66, 43, moss) + r(23, 36, 44, 26, peach) + p('M31 56L59 44M32 43L56 56') + c(73, 49, 4, gold));
add('electric blanket|heated blanket', () => r(13, 19, 58, 49, sage) + p('M23 27H61V35H23V43H61V52H23V60H72Q86 60 78 73') + r(69, 29, 17, 31, cream) + knob(77, 40));
add('heating pad for pets|heated pet mat', () => r(14, 34, 68, 40, peach, 11) + steam() + p('M21 44H75M21 53H75M21 62H75'));
add('room thermometer|indoor thermometer', () => r(29, 8, 38, 72, wood, 13) + r(38, 14, 11, 48, cream) + c(43, 63, 11, clay) + l('M43 60V35M54 22H61M54 33H59M54 44H61'));
add('humidity meter|hygrometer', () => base() + c(48, 43, 33, sage) + c(48, 43, 26, cream) + p('M24 43H30M48 19V26M66 43H72M48 45L34 31') + p('M51 48Q39 64 51 64T51 48Z', sky));
add('air quality monitor', () => r(18, 13, 60, 66, sky, 16) + r(26, 23, 44, 32, cream) + l('M33 45V37M42 45V30M51 45V40M60 45V34', 4) + holes(40, 67));
add('weather station|home weather station', () => base() + r(9, 17, 78, 52, sage) + r(15, 23, 66, 40, sky) + c(34, 37, 10, gold) + vents(51, 33) + p('M21 52H43M51 55H73'));
add('desk humidifier|usb humidifier', () => steam() + r(26, 34, 44, 47, wood, 10) + r(23, 30, 50, 12, cream) + r(43, 49, 10, 23, sky));
add('air circulator|pivot fan', () => l('M10 32V72H86V32', 7) + blades(10, 4, 0.8) + r(6, 28, 19, 18, wood) + r(71, 28, 19, 18, wood) + knob(48, 72));

// Vacuum attachments, deep cleaning and laundry
const wand = () => l('M41 66L63 12H77', 6);
const sole = () => p('M17 64H68L81 78H10Z', sage);
const bottle = (color, mark) => r(24, 22, 48, 57, color, 9) + r(33, 10, 30, 16, wood) + mark;
add('steam mop|steam floor mop', () => wand() + p('M38 26L65 34L53 66L25 58Z', sky) + sole() + p('M46 35L39 51M16 57L7 51M68 58L78 51M69 42H81'));
add('steam cleaner|canister steam cleaner', () => r(13, 39, 47, 35, sage, 11) + c(27, 69, 12, wood) + l('M50 52Q83 72 76 29L61 21', 5) + p('M28 39V29H47V39M52 19L40 16M55 11L49 7'));
add('handheld steam cleaner|steam gun', () => p('M12 28H56Q80 77 41 77Q13 77 26 43Z', gold) + r(48, 19, 34, 28, moss) + r(57, 25, 19, 14, cream) + p('M8 23L6 16M14 18L18 10M34 53H51M34 60H49'));
add('spin mop|rotary mop', () => wand() + e(41, 65, 32, 15, cream) + e(41, 60, 22, 10, moss) + p('M18 65L14 71M27 68L24 77M41 70V79M54 68L57 77M63 65L69 71'));
add('spin mop bucket|wringer bucket', () => r(10, 30, 76, 47, sky, 12) + e(48, 31, 38, 14, cream) + e(64, 31, 17, 11, sage) + holes(56, 31) + l('M17 40Q48 85 80 40'));
add('spray mop', () => wand() + sole() + turn(22, r(37, 20, 22, 35, sage) + r(42, 50, 12, 13, wood)) + p('M24 52L11 45M24 57H13'));
add('sponge mop', () => wand() + r(11, 60, 68, 20, gold) + r(19, 53, 52, 13, moss) + l('M52 30L72 19', 4) + holes(37, 74));
add('mop head|mop refill', () => r(31, 12, 34, 21, sage) + p('M28 30H68L83 76Q48 84 13 76Z', cream) + l('M36 34L28 74M47 34V78M60 34L69 74') + r(23, 26, 50, 12, wood));
add('carpet sweeper|manual sweeper', () => wand() + r(10, 48, 76, 26, moss) + wheels() + r(15, 54, 66, 12, sage) + p('M28 54V66M39 54V66M50 54V66M61 54V66'));
add('floor buffer|floor polisher', () => wand() + e(43, 66, 36, 13, wood) + r(19, 42, 48, 22, sky) + r(32, 32, 22, 13, sage) + l('M49 11H82', 5));
add('upright vacuum|upright vacuum cleaner', () => wand() + turn(16, r(26, 19, 44, 49, moss) + r(34, 25, 28, 33, sky) + vents(36, 34)) + sole());
add('backpack vacuum', () => r(21, 14, 41, 66, wood, 14) + r(16, 21, 51, 17, sage) + l('M59 23Q84 16 77 53L68 74', 6) + r(28, 44, 28, 29, cream) + vents(31, 51));
add('spot cleaner|portable carpet cleaner', () => r(11, 34, 61, 43, sage, 13) + r(17, 40, 27, 30, sky) + l('M25 34V20H52V34M57 55Q87 89 82 36', 5) + r(74, 17, 14, 26, wood));
add('window vacuum|window vac', () => r(17, 13, 62, 14, moss) + p('M22 27H74L61 49V78H35V49Z', sky) + r(25, 47, 23, 28, sage) + knob(56, 38));
add('vacuum hose|vacuum cleaner hose', () => c(43, 48, 30, sage) + c(43, 48, 19, cream) + p('M25 55Q50 93 77 52V22', 'none', 6) + r(69, 9, 16, 24, wood) + p('M18 32L26 38M40 18V28M62 29L55 35'));
add('vacuum floor head|vacuum nozzle', () => r(9, 42, 78, 32, moss) + r(36, 17, 24, 42, sky) + e(48, 17, 12, 6, cream) + p('M16 66H80M16 53H28M68 53H80'));
add('crevice tool|vacuum crevice attachment', () => turn(31, p('M33 68L42 19L54 8L63 68Z', sky) + r(33, 49, 30, 30, sage) + e(48, 77, 15, 7, cream)));
add('vacuum bags|vacuum cleaner bag', () => turn(10, r(19, 17, 58, 60, cream) + r(27, 25, 42, 28, wood) + c(48, 39, 11, sky) + grille(27, 61, 42, 2)));
add('vacuum filter|vacuum cleaner filter', () => r(23, 22, 50, 54, cream) + e(48, 23, 25, 12, sage) + e(48, 23, 15, 7, sky) + p('M30 36V71M39 39V71M48 39V71M57 39V71M66 36V71') + r(21, 69, 54, 10, moss));
add('carpet rake|rug rake', () => wand() + r(12, 52, 72, 14, wood) + teeth(17, 67) + teeth(51, 67));
add('carpet beater|rug beater', () => turn(30, r(43, 38, 10, 46, wood) + c(48, 29, 24, cream) + e(48, 29, 12, 23, 'none') + e(48, 29, 23, 11, 'none')));
add('electric scrubber|spin scrubber', () => turn(9, r(37, 19, 22, 60, sage, 9) + knob(48, 50) + r(24, 15, 48, 19, sky) + teeth(34, 9)));
add('dryer vent brush|dryer lint brush', () => turn(33, r(40, 58, 16, 28, wood) + l('M48 11V61', 4) + row([11, 18, 25, 32, 39, 46], y => e(48, y, 12, 5, cream))));
add('laundry pods|detergent pods', () => row([16, 47, 31], (x, i) => r(x, 17 + i * 14, 32, 32, cream, 9) + c(x + 16, 33 + i * 14, 10, [moss, sky, gold][i])));
add('dryer balls|wool dryer balls', () => row([28, 68, 48], (x, i) => c(x, i === 2 ? 33 : 58, 20, cream) + p(`M${x - 13} ${i === 2 ? 34 : 59}q4 -14 17 -14`)));
add('dryer sheets|fabric softener sheets', () => r(10, 37, 76, 40, sage) + p('M16 46L29 14H78L65 46Z', cream) + p('M29 23H68M26 30H59M14 53H82M35 65H61'));
add('stain remover|stain spray', () => bottle(peach, r(30, 43, 36, 20, cream)) + p('M20 10H62L76 22H38V17H20Z', moss) + p('M29 17L22 30M17 12H7'));
add('washing powder|powder detergent', () => r(18, 21, 60, 59, sky) + p('M18 22L34 9H69L78 22Z', cream) + c(48, 49, 19, gold) + c(48, 49, 10, cream) + p('M25 72H71'));
add('fabric shaver|lint remover', () => turn(25, grip() + c(48, 28, 23, sky) + c(48, 28, 17, cream) + holes(40, 20) + holes(40, 28) + holes(40, 36)));
add('laundry sorter|divided hamper', () => wheels() + r(10, 20, 76, 50, wood) + r(15, 25, 30, 39, cream) + r(51, 25, 30, 39, sage) + p('M20 33H40M56 33H76'));
add('rotary clothesline|rotary airer', () => l('M48 11V79M11 18L48 51L85 18M28 25L48 51L68 25', 4) + p('M11 18H85M21 28H75M33 38H63M39 78H57'));
add('sock drying rack|hanging clip rack', () => p('M37 15Q50 0 56 16L48 28V41M48 27L14 40M48 27L82 40') + r(8, 39, 80, 10, sage) + row([16, 32, 48, 64, 80], x => r(x - 4, 49, 8, 25, gold)));
add('trouser hanger|pants hanger|skirt hanger', () => p('M34 24Q34 10 48 10T60 24L48 37V46', 'none', 4) + r(10, 43, 76, 12, wood) + r(18, 42, 15, 31, sage) + r(63, 42, 15, 31, sage));
add('tie rack|belt rack', () => r(27, 18, 42, 62, wood) + p('M48 18Q48 7 60 9') + row([29, 42, 55, 68], y => l(`M15 ${y}H81`, 5) + c(20, y, 4, gold)));
add('sweater drying rack|flat drying rack', () => feet() + r(9, 24, 78, 46, sage) + r(15, 30, 66, 34, cream) + bars() + grille(16, 40, 64, 3));
add('ironing board cover', () => turn(18, p('M26 73V34Q48 -14 70 34V73Q48 84 26 73Z', peach) + p('M33 69V37Q48 4 63 37V69ZM34 48H62M34 58H62')));
add('sleeve board|mini ironing board', () => l('M26 70L65 43L75 70M16 73H81', 5) + r(11, 24, 74, 20, cream, 10) + p('M18 34H70'));
add('garment press|steam press', () => base() + r(15, 53, 66, 16, sage) + turn(-18, r(17, 21, 66, 20, sky)) + l('M14 38V65M31 20L66 8', 5));
add('pressing ham|tailors ham', () => turn(-20, e(48, 48, 35, 28, peach) + p('M13 48Q48 9 83 48Q48 80 13 48Z', cream) + p('M25 41L57 62M42 32L73 53')));
add('laundry washboard|washboard', () => turn(12, r(20, 13, 56, 66, wood) + r(26, 30, 44, 42, sky) + grille(26, 35, 44, 6) + r(34, 18, 28, 7, cream)));
add('wash basin|washing up bowl', () => p('M10 30H86L75 68Q48 83 21 68Z', sage) + e(48, 30, 38, 14, sky) + e(48, 30, 30, 8, cream) + p('M17 50Q48 61 79 50'));
add('clothes wringer|laundry wringer', () => base() + crank() + r(12, 20, 53, 52, sage) + r(18, 25, 41, 17, cream, 8) + r(18, 47, 41, 17, cream, 8));
add('toilet paper holder|toilet roll stand', () => base() + l('M27 72V20H67V32', 6) + r(33, 15, 44, 33, cream, 8) + e(67, 31, 11, 16, peach) + c(67, 31, 6, wood));
add('shower curtain rings|shower hooks', () => row([25, 48, 71], (x, i) => e(x, 41 + i * 4, 15, 27, sky) + e(x, 41 + i * 4, 9, 20, cream) + r(x - 7, 10 + i * 4, 14, 12, wood)));
add('bath tray|bathtub caddy', () => turn(-12, r(8, 31, 80, 37, wood) + c(24, 49, 10, cream) + r(40, 16, 31, 38, sky) + l('M36 57H75M46 28H64')));
add('shower stool|bath stool', () => l('M23 31L14 78M73 31L82 78M48 31V69', 7) + r(12, 20, 72, 20, sage, 9) + holes(40, 30) + p('M22 59H74'));
add('towel warmer|heated towel rail', () => feet() + r(20, 11, 56, 62, sky) + row([18, 33, 48, 63], y => r(26, y, 44, 7, cream)) + knob(70, 71));


// Bedroom textiles and space-saving beds
const cloth = (d, trim, color = cream) => p(d, color) + p(trim);
const quilt = () => p('M23 26L70 19L82 65L34 80Z', sage) + p('M26 42L74 33M31 63L79 49M38 24L50 75M55 21L67 69');
add('bed sheets|sheet set|sheets', () => row([54, 36, 18], (y, i) => r(16 + i * 3, y, 64, 22, [peach, sky, cream][i], 10) + p(`M${26 + i * 3} ${y + 11}h38q8 0 4 -5`)));
add('flat sheet|top sheet', () => cloth('M10 32L63 12L85 40L31 79L11 63Z', 'M10 32L31 49L85 40M31 49V79M16 38L16 64M29 45L78 32', sky));
add('fitted sheet|fitted bed sheet', () => r(15, 16, 66, 62, sage, 12) + r(25, 26, 46, 42, cream, 16) + p('M19 20L29 31M77 20L67 31M19 74L29 64M77 74L67 64'));
add('pillowcase|pillowcases|pillow cover', () => turn(-14, r(11, 24, 74, 45, sky) + r(18, 30, 55, 33, cream) + p('M69 24V69M74 31L82 25M74 62L82 69')));
add('duvet cover|comforter cover', () => turn(9, r(19, 11, 58, 68, peach) + r(25, 17, 46, 45, cream) + p('M20 66H76M25 27H71') + holes(40, 73)));
add('mattress topper|foam topper', () => p('M9 48L61 25L87 47L33 78L9 62Z', cream) + p('M9 48L33 65L87 47M33 65V78') + e(36, 39, 18, 16, sky) + e(36, 39, 9, 7, cream));
add('mattress protector|mattress cover', () => r(19, 16, 58, 63, sky, 7) + r(25, 22, 46, 50, cream) + p('M25 44L46 22M51 72L71 51M25 52L54 22M43 72L71 44'));
add('weighted blanket|weighted throw', () => turn(8, r(15, 17, 66, 60, moss) + row([21, 39, 57], y => row([20, 39, 58], x => r(x, y, 18, 17, sage)))));
add('throw blanket|sofa throw', () => quilt() + p('M20 21L72 14L74 26L21 33Z', peach) + l('M23 33L24 40M33 32L34 39M43 31L44 38M53 30L54 37M63 29L64 36M73 28L74 35'));
add('bed runner|bed scarf', () => turn(-26, r(10, 26, 76, 42, peach) + p('M20 26V68M76 26V68M48 30L67 47L48 64L29 47Z') + c(48, 47, 7, wood)));
add('bolster pillow|bolster', () => turn(-17, r(16, 28, 64, 40, sage, 18) + e(69, 48, 15, 20, cream) + e(69, 48, 7, 11, gold) + p('M28 29Q9 48 28 67')));
add('body pillow|long pillow', () => turn(33, r(28, 6, 40, 79, sky, 17) + p('M34 19L40 24M61 17L56 22M34 72L40 67M62 72L56 67M37 33V55')));
add('floor pillow|floor cushion', () => p('M8 49L40 22L87 35L84 60L49 78L12 69Z', sage) + p('M8 49L40 22L87 35L47 61Z', peach) + p('M47 61V78M23 50L53 27M39 56L73 33M29 34L65 47') + c(47, 40, 4, cream));
add('reading pillow|backrest pillow', () => r(21, 12, 54, 58, sage, 19) + r(9, 39, 23, 38, moss, 11) + r(64, 39, 23, 38, moss, 11) + p('M32 58H64M33 29H63') + c(48, 42, 4, gold));
add('round cushion|round pillow', () => c(48, 46, 34, peach) + spokes(8, () => l('M48 14V31', 2)) + c(48, 46, 8, wood));
add('chair cushion|seat cushion', () => turn(8, r(17, 23, 62, 55, sage, 14) + p('M25 25L17 11M25 25L32 10M71 25L79 11M71 25L64 10') + row([34, 62], x => c(x, 41, 3, cream) + c(x, 61, 3, cream))));
add('bed tent|bed canopy|mosquito net', () => p('M48 8L29 20L10 75L35 79L48 34L61 79L86 75L67 20Z', sky) + p('M29 20H67M35 20L22 75M61 20L74 75'));
const mattress = () => r(12, 42, 72, 14, cream) + r(16, 34, 22, 10, sage);
add('trundle bed|guest trundle', () => feet() + mattress() + r(9, 53, 78, 11, wood) + r(18, 65, 66, 13, sky) + l('M40 71H60'));
add('platform bed|low bed frame', () => mattress() + r(9, 53, 78, 16, wood) + r(18, 68, 60, 10, moss) + p('M11 53V21H20V34M47 45H75'));
add('adjustable bed|articulating bed', () => feet() + p('M11 28L22 21L44 45L67 36L85 51L80 61L65 51L41 61Z', sky) + l('M15 35L40 65L65 56L81 66', 5));
add('murphy bed|wall bed', () => r(19, 8, 58, 68, wood) + r(25, 14, 46, 49, cream) + p('M25 43H71L86 72H10Z', sky) + r(9, 69, 78, 11, wood) + r(33, 33, 30, 12, sage));
add('rollaway bed|folding bed', () => wheels() + l('M14 15V70H82V15M48 33V74', 5) + r(18, 12, 26, 54, sage) + r(52, 12, 26, 54, cream) + r(14, 36, 68, 10, wood));
add('storage bed|captains bed', () => mattress() + r(9, 56, 78, 24, wood) + row([13, 38, 63], x => r(x, 60, 20, 16, peach) + p(`M${x + 6} 66h8`)));
add('bed risers|furniture risers', () => row([10, 50], x => row([19, 49], y => p(`M${x} ${y + 27}l6 -27h24l6 27Z`, wood) + e(x + 18, y, 12, 5, cream))));
add('bedside organizer|bedside caddy', () => p('M12 22L24 11H76L84 22V76H12Z', sage) + r(17, 39, 32, 33, cream) + r(54, 39, 25, 33, peach) + l('M12 29H84M23 49H44M60 49H73'));

// Furniture, organizers and home accents
const legs = () => l('M20 36V79M76 36V79', 6);
const seat = () => r(17, 42, 62, 15, peach, 7);
const frame = (inside, fill = wood) => r(16, 12, 64, 66, fill) + inside;
const handle = (x, y) => r(x, y, 20, 7, cream);
add('standing desk|sit stand desk', () => l('M26 22V75M70 22V75M14 76H36M60 76H82', 6) + r(8, 13, 80, 13, sage) + r(24, 36, 48, 10, sky) + handle(52, 24));
add('desk riser|standing desk converter', () => base() + l('M22 70L70 25M74 70L26 25', 6) + top() + r(9, 39, 78, 10, sage));
add('lap desk|bed tray', () => l('M25 43L13 77M71 43L83 77', 5) + r(12, 29, 72, 22, wood) + r(19, 20, 58, 13, cream) + p('M23 42H72'));
add('fold down desk|wall desk', () => frame(r(23, 18, 50, 35, sage) + p('M23 40H73L88 63H8Z', peach) + p('M27 43L14 61M70 43L83 61M23 32H73M48 18V32')));
add('corner desk|l shaped desk', () => legs() + p('M12 24H81V57H54V38H12Z', peach) + p('M12 24L27 13H87L81 24M54 57V74', 'none', 4));
add('roll top desk|secretary desk', () => legs() + r(13, 12, 70, 40, wood, 12) + grille(21, 22, 54, 4) + r(8, 46, 80, 15, gold) + handle(37, 49));
add('sewing table|craft table', () => legs() + r(7, 23, 82, 13, wood) + r(48, 35, 32, 38, sage) + grille(51, 43, 26, 4) + l('M28 68H39M34 68V36', 4));
add('drafting table|drawing table', () => l('M32 34L19 80M53 23L74 80M25 60H66', 6) + p('M9 33L76 8L85 25L16 51Z', gold) + p('M18 41L77 19'));
add('tv tray|folding tray table', () => l('M20 36L77 79M76 36L20 79', 5) + r(12, 20, 72, 20, wood) + r(18, 23, 60, 9, cream) + c(48, 58, 5, gold));
add('drop leaf table|gateleg table', () => legs() + r(17, 23, 62, 13, wood) + p('M9 26H19V65H9ZM77 26H87V65H77Z', gold) + l('M20 66H76'));
add('kitchen island|butcher block island', () => legs() + r(7, 13, 82, 15, peach) + r(15, 28, 66, 22, wood) + handle(38, 34) + r(15, 63, 66, 10, sage));
add('rolling kitchen cart|microwave cart', () => wheels() + r(15, 18, 66, 51, wood) + r(21, 24, 54, 17, cream) + r(21, 47, 54, 17, peach) + r(9, 12, 78, 12, sage));
add('kitchen pantry|pantry cabinet', () => frame(r(20, 16, 26, 56, cream) + r(50, 16, 26, 56, cream) + grille(54, 22, 18, 3) + l('M40 40V52M56 40V52')));
add('corner cabinet', () => frame(p('M16 12L48 25L80 12V65L48 79L16 65Z', peach) + p('M48 25V78M16 28L48 41L80 28') + l('M40 48V57M56 48V57')));
add('locker|storage locker', () => r(26, 8, 44, 73, sky) + r(31, 13, 34, 62, sage) + vents(36, 20) + l('M38 42V57', 4) + p('M36 66H59'));
add('sofa table tray|c shaped table', () => base() + r(21, 21, 11, 55, wood) + r(15, 14, 66, 15, peach) + p('M31 42L46 29M25 21H66'));
add('rolling stool|swivel stool', () => wheels() + l('M48 41V69H21M48 69H75', 6) + e(48, 35, 32, 13, wood) + e(48, 25, 32, 12, sage));
add('kneeling chair|ergonomic kneeling chair', () => wheels() + l('M15 27L73 69M24 69L68 32', 6) + turn(22, r(11, 27, 37, 15, sage)) + r(52, 45, 30, 15, peach));
add('swivel armchair|swivel lounge chair', () => base() + l('M48 55V76', 8) + r(19, 14, 58, 45, moss, 18) + seat() + r(11, 32, 17, 28, sage, 8) + r(68, 32, 17, 28, sage, 8));
add('wingback chair', () => feet() + p('M17 74L8 18L26 25L30 9H66L70 25L88 18L79 74Z', moss) + r(28, 15, 40, 43, sage, 9) + seat());
add('saucer chair|moon chair', () => l('M18 47L71 79M77 47L26 79', 6) + e(48, 36, 37, 26, wood) + e(48, 36, 31, 21, peach) + e(48, 40, 20, 12, cream));
add('storage ottoman', () => feet() + r(14, 37, 68, 36, sage) + r(10, 25, 76, 18, peach, 8) + handle(38, 47) + p('M21 66H75'));
add('blanket chest|cedar chest|hope chest', () => r(10, 25, 76, 52, wood, 8) + p('M10 42H86M24 25V76M72 25V76M28 68H68') + r(39, 34, 18, 18, gold) + knob(48, 43));
add('blanket ladder|quilt ladder', () => turn(5, l('M22 9V78M74 9V78M22 24H74M22 43H74M22 62H74', 5) + r(31, 20, 29, 37, sky) + p('M31 44H60M31 49H60')));
add('shoe cabinet|tilt out shoe rack', () => frame(row([16, 45], y => p(`M23 ${y}h50l-4 25H27Z`, sage) + handle(38, y + 4))));
add('rolling drawer unit|storage drawers', () => wheels() + r(15, 8, 66, 61, wood) + row([12, 30, 48], (y, i) => r(21, y, 54, 16, [sky, sage, peach][i]) + handle(38, y + 4)));
add('ladder shelf|leaning bookshelf', () => l('M32 9L14 80M64 9L82 80', 5) + row([16, 34, 52, 70], (y, i) => r(27 - 6 * i, y, 42 + 12 * i, 8, wood)));
add('wall cubbies|wall cubby shelf', () => r(9, 23, 78, 49, wood) + row([14, 39, 64], x => r(x, 28, 18, 39, cream) + p(`M${x} 49h18`)));
add('wire shelving|metal shelving rack', () => legs() + row([12, 31, 50, 69], y => r(9, y, 78, 9, sky)) + l('M15 13V77M81 13V77'));
add('over door organizer|over the door organizer', () => r(20, 16, 56, 64, cream) + l('M26 21V9H34M62 21V9H70', 4) + row([25, 43, 61], y => r(25, y, 21, 15, sage) + r(50, y, 21, 15, peach)));
add('hanging closet shelves|hanging shoe organizer', () => frame(r(22, 22, 52, 51, cream) + p('M22 39H74M22 55H74M48 22V73') + r(30, 7, 36, 13, sage)));
add('drawer dividers|drawer organizer', () => turn(-12, r(14, 15, 68, 59, wood) + r(19, 20, 58, 49, cream) + l('M39 20V69M58 20V69M19 45H39M39 34H58M58 53H77')));
add('over door hooks|over the door coat rack', () => l('M18 31V12H30M66 31V12H78', 5) + r(10, 26, 76, 17, wood) + row([24, 48, 72], x => p(`M${x} 43v25q0 14 -12 4v-10`, 'none', 5)));
add('under bed storage|underbed storage bin', () => wheels() + r(10, 34, 76, 36, sky, 10) + r(7, 25, 82, 16, moss) + handle(38, 49));
add('vacuum storage bags|space saver bags', () => turn(10, r(17, 13, 62, 66, sky) + r(24, 36, 48, 35, cream) + p('M17 20H79M17 26H79M25 45H72M25 56H72') + c(57, 45, 11, wood) + c(57, 45, 5, gold)));
add('wicker basket|woven basket', () => p('M19 44Q19 8 48 8T77 44', 'none', 6) + p('M9 36H87L76 77H20Z', gold) + p('M12 48H84M16 62H80M24 36L32 77M48 36V77M72 36L64 77'));
add('wire basket', () => p('M10 26H86L76 77H20Z', cream) + bars() + l('M13 41H83M17 58H79M10 26H86M36 26V15H60V26'));
add('folding crate|collapsible crate', () => r(11, 27, 74, 50, sage) + r(9, 18, 78, 14, moss) + handle(38, 21) + p('M18 39L78 70M18 70L78 39M48 32V77M12 54H84'));
add('wooden crate|slatted crate', () => l('M19 20V78M77 20V78', 8) + row([20, 41, 62], y => r(11, y, 74, 16, peach) + c(19, y + 8, 2, cream) + c(77, y + 8, 2, cream)));
add('hat box|round storage box', () => r(17, 27, 62, 50, peach, 13) + e(48, 27, 34, 13, cream) + p('M17 39Q48 53 79 39M25 46Q48 86 71 46'));
add('umbrella stand|umbrella holder', () => l('M48 66L24 21Q19 9 30 9T37 19M54 62L68 23Q68 10 80 17', 5) + p('M19 34H77L69 80H27Z', wood) + p('M23 46H73M26 70H70'));
add('shoe tree|shoe stretcher', () => turn(20, e(48, 31, 25, 23, wood) + r(41, 46, 14, 21, sky) + e(48, 69, 17, 13, peach) + p('M48 9V49M34 67H62')));
add('boot tray|shoe mat', () => turn(-16, r(10, 24, 76, 47, moss) + r(15, 29, 66, 37, sky) + grille(20, 36, 56, 5)));
add('boot scraper|boot scrubber', () => r(8, 57, 80, 21, wood) + r(12, 28, 16, 38, peach) + r(68, 28, 16, 38, peach) + grille(29, 35, 10, 4) + grille(57, 35, 10, 4) + teeth(34, 55));
add('quilt rack|blanket rack', () => legs() + l('M20 18V40M76 18V40M20 21H76M20 44H76M20 69H76', 5) + r(28, 18, 39, 39, peach) + p('M28 47H67M35 36L47 23L59 36'));
add('clothes valet|valet stand', () => base() + l('M48 10V71M21 45H75', 5) + p('M11 30L48 12L85 30L79 35L48 23L17 35Z', wood));
add('storage bags|blanket storage bag', () => r(10, 23, 76, 54, sage, 10) + r(18, 40, 60, 28, sky) + p('M10 33H86M30 32V18H66V32M18 55H78') + handle(38, 47));
add('packing paper|wrapping paper for moving', () => row([9, 18, 27], x => p(`M${x} 21h49l9 51h-49Z`, cream)) + p('M38 30H69M39 40H71M40 50H57'));
add('bubble wrap|bubble wrap roll', () => r(13, 21, 69, 54, sky) + r(11, 13, 22, 63, cream, 8) + row([45, 59, 73], x => row([33, 48, 63], y => c(x, y, 5, cream))));
add('moving bag|zippered moving bag', () => r(8, 29, 80, 49, sky) + p('M20 29L28 14H68L76 29M9 40H87M27 29V78M69 29V78', 'none', 4) + r(34, 48, 28, 19, cream));


// Patio, backyard and outdoor cooking
const sunshade = () => p('M9 37Q48 4 87 37V46H9Z', peach) + p('M48 20L31 37V46M48 20L65 37V46M9 37H87');
const slats = () => p('M25 33H71M23 43H73M21 53H75');
const lid = () => p('M15 39Q19 15 48 15T81 39Z', moss) + r(37, 9, 22, 10, wood);
const fire = () => p('M34 54Q16 36 35 24L41 35L52 9L58 34L69 25Q83 54 53 60Z', clay) + p('M44 60Q31 50 49 35Q67 61 44 60Z', gold);
add('adirondack chair|muskoka chair', () => legs() + p('M16 16Q47 1 80 16L66 54H30Z', wood) + l('M34 13L40 50M48 9V52M62 13L56 50M8 36H30M66 36H88', 4) + r(16, 51, 64, 12, gold));
add('patio chair|garden chair', () => legs() + r(18, 11, 60, 42, sage, 10) + grille(24, 20, 48, 4) + seat() + l('M9 34H29M67 34H87', 5));
add('deck chair|sling chair', () => l('M16 14L74 80M75 35L25 80M35 37H79', 5) + p('M13 13H31Q34 53 77 47V59H45Z', peach) + p('M21 24L43 50'));
add('porch swing|hanging bench', () => l('M11 9V62M85 9V62M26 9L16 45M70 9L80 45') + r(15, 26, 66, 42, wood) + slats() + r(8, 58, 80, 16, sage));
add('garden swing|patio swing', () => l('M19 20L9 79M77 20L87 79M24 20V62M72 20V62', 4) + r(15, 12, 66, 12, peach) + r(19, 41, 58, 25, sage) + p('M20 55H76'));
add('hanging egg chair|egg chair', () => base() + l('M73 72Q83 8 47 8V24', 5) + e(43, 43, 27, 29, wood) + e(43, 45, 20, 22, cream) + e(43, 57, 19, 8, sage));
add('hammock stand|hammock frame', () => l('M10 17L30 70H66L86 17M22 79L36 59M74 79L60 59', 6) + c(11, 16, 5, gold) + c(85, 16, 5, gold));
add('hammock chair|swing chair', () => p('M20 24L48 9L76 24M18 24L12 55M78 24L84 55') + l('M12 24H84', 5) + p('M10 51Q48 73 86 51Q82 80 48 80T10 51Z', sage) + p('M29 59L38 77M67 59L58 77'));
add('garden bench|park bench', () => feet() + r(13, 20, 70, 37, wood) + slats() + r(10, 56, 76, 14, gold) + l('M9 40V61M87 40V61', 5));
add('picnic table|outdoor picnic table', () => l('M22 78L43 27M74 78L53 27M10 55H86', 6) + r(15, 18, 66, 14, gold) + r(7, 45, 26, 12, wood) + r(63, 45, 26, 12, wood));
add('patio table|outdoor dining table', () => l('M19 79L28 37H68L77 79M23 60H73', 5) + e(48, 32, 39, 14, sage) + e(48, 32, 28, 9, sky) + c(48, 32, 4, wood));
add('outdoor sofa|patio sofa', () => feet() + r(10, 27, 76, 44, wood) + row([14, 38, 62], x => r(x, 21, 20, 31, cream)) + r(14, 51, 68, 13, sage) + l('M10 41H21M75 41H86', 5));
add('outdoor daybed|patio daybed', () => p('M10 61Q13 10 48 10T86 61Z', wood) + p('M18 60Q48 1 78 60Z', sky) + e(48, 66, 39, 14, peach) + e(48, 58, 39, 13, cream));
add('patio umbrella|market umbrella', () => base() + l('M48 12V73', 5) + sunshade() + knob(48, 57));
add('cantilever umbrella|offset patio umbrella', () => r(51, 71, 37, 10, wood) + l('M76 74V13H38V24', 5) + at(3, 9, 0.76, sunshade()) + p('M54 14L76 33'));
add('umbrella base|patio umbrella stand', () => e(48, 66, 38, 14, wood) + e(48, 59, 38, 15, sage) + r(38, 15, 20, 47, sky) + e(48, 15, 10, 5, cream) + knob(58, 39));
add('shade sail|sun sail', () => p('M12 17Q44 36 83 13Q67 39 52 78Q35 36 12 17Z', cream) + p('M19 24Q44 38 72 22Q57 44 51 63Z', peach) + c(12, 17, 4, wood) + c(83, 13, 4, wood) + c(52, 78, 4, wood));
add('retractable awning|patio awning', () => legs() + p('M21 17H75L87 45H9Z', sage) + l('M20 66L10 43M76 66L86 43') + row([9, 35, 61], x => r(x, 42, 26, 13, cream, 6)) + p('M38 17L35 42M58 17L61 42'));
add('wind spinner|garden spinner', () => l('M48 19V80', 5) + at(7, -2, 0.86, spokes(6, i => p('M48 46Q22 14 45 10Q60 23 48 46Z', i % 2 ? gold : sage)) + c(48, 46, 7, wood)));
add('pergola|garden arbor', () => legs() + top() + r(7, 28, 82, 11, wood) + row([14, 32, 50, 68], x => l(`M${x} 33l9 -23`, 5)) + p('M20 56L38 39M58 39L76 56'));
add('privacy panel|patio privacy screen', () => feet() + r(12, 14, 72, 56, wood) + grille(19, 22, 58, 8) + l('M48 14V70', 4));
add('deck box|patio storage box', () => r(10, 32, 76, 44, wood) + r(7, 21, 82, 16, sage) + grille(17, 49, 62, 4) + handle(38, 36));
add('patio heater|outdoor heater', () => base() + r(34, 48, 28, 27, sage) + l('M48 27V49', 6) + r(34, 16, 28, 20, peach) + p('M15 19L37 8H59L81 19Z', sky) + p('M39 22V33M48 22V33M57 22V33'));
add('fire pit|fire bowl', () => feet() + fire() + p('M10 46H86Q79 72 48 72T10 46Z', wood) + l('M15 54H81'));
add('fire pit table|fire table', () => fire() + r(17, 48, 62, 31, wood) + r(7, 43, 82, 12, sky) + grille(25, 62, 45, 2));
add('chiminea|outdoor fireplace', () => feet() + p('M36 13H60V34Q98 70 48 75Q-2 70 36 34Z', clay) + r(31, 9, 34, 11, peach) + e(48, 56, 18, 13, moss));
add('fire pit screen|spark screen', () => p('M11 65Q15 23 48 23T85 65Z', sky) + r(8, 62, 80, 12, wood) + p('M34 25V13H62V25M26 45H70M19 54H77M48 24V62M34 33V62M62 33V62'));
add('firewood rack|log rack', () => l('M12 22V75H84V22M19 74V80M77 74V80', 5) + row([26, 48, 70], x => c(x, 61, 11, wood) + c(x, 61, 5, peach)) + c(37, 39, 12, gold) + c(59, 39, 12, wood));
add('log carrier|firewood carrier', () => p('M16 42Q48 -13 80 42', 'none', 6) + row([22, 48, 74], x => c(x, 39, 12, wood)) + p('M8 44L23 77H73L88 44Z', sage) + p('M29 44L36 77M67 44L60 77'));
add('charcoal chimney|chimney starter', () => r(44, 30, 39, 32, wood) + r(48, 36, 27, 20, cream) + r(16, 21, 44, 58, sky) + e(38, 21, 22, 9, moss) + holes(30, 53) + holes(30, 64));
add('gas grill|propane grill', () => wheels() + r(17, 38, 62, 33, wood) + lid() + r(6, 35, 84, 13, sky) + knob(32, 47) + knob(64, 47) + p('M48 48V71'));
add('charcoal grill|kettle grill', () => l('M34 51L18 79M62 51L78 79M27 68H69', 5) + lid() + p('M15 39H81Q74 63 48 63T15 39Z', clay) + c(75, 75, 7, wood));
add('pellet grill|pellet smoker', () => wheels() + l('M26 38V72M69 38V72M76 31V10H65', 5) + r(24, 18, 59, 37, moss, 15) + r(8, 28, 22, 27, wood) + handle(40, 28));
add('smoker|vertical smoker', () => feet() + r(22, 12, 52, 60, moss, 15) + r(34, 7, 28, 11, wood) + knob(48, 30) + r(29, 48, 38, 17, sage) + p('M22 41H74M37 55H59'));
add('kamado grill|ceramic grill', () => feet() + e(48, 43, 29, 33, sage) + r(37, 8, 22, 13, wood) + r(8, 37, 80, 11, moss) + knob(48, 29) + holes(40, 61));
add('portable gas grill|tabletop grill', () => feet() + lid() + r(12, 38, 72, 27, sky, 12) + knob(48, 53) + p('M21 51H33M63 51H75'));
add('outdoor griddle|flat top grill', () => wheels() + r(16, 29, 64, 42, wood) + r(7, 18, 82, 15, moss) + row([28, 48, 68], x => knob(x, 43)) + p('M18 56H78M48 56V71'));
add('grill basket|grilling basket', () => turn(12, r(42, 49, 12, 37, wood) + r(25, 8, 46, 49, sky) + p('M36 9V57M48 9V57M60 9V57M25 21H71M25 33H71M25 45H71')));
add('grill grate|barbecue grate', () => c(48, 46, 35, sky) + c(48, 46, 30, cream) + bars() + l('M19 46H77M29 68H67M29 24H67'));
add('grill cover|bbq cover', () => p('M10 75L15 30H27V16H69V30H81L86 75Z', moss) + p('M27 30H69M20 37H76M24 70H72M27 31L20 74M69 31L76 74'));
add('grill press|burger press', () => e(48, 59, 37, 19, wood) + e(48, 52, 37, 19, sage) + l('M24 52V21H72V52', 6) + r(28, 14, 40, 15, wood));
add('skewers|kebab skewers', () => turn(14, row([29, 48, 67], x => l(`M${x} 14V78`, 4) + e(x, 18, 6, 10, cream) + p(`M${x - 3} 59h6l-3 21Z`, sky))));
add('rotisserie spit|rotisserie rod', () => turn(38, l('M48 6V84M30 24H66M30 65H66M30 24V39M66 24V39M30 65V50M66 65V50', 5) + r(39, 65, 18, 19, wood)));
add('grill mat|barbecue mat', () => turn(-14, r(14, 21, 68, 53, moss) + grille(22, 29, 52, 7) + r(15, 14, 17, 61, sky, 8) + c(23, 21, 4, cream)));
add('outdoor fountain|garden fountain', () => base() + l('M48 17V74', 7) + p('M23 19H73Q48 52 23 19ZM10 49H86Q48 94 10 49Z', sky) + p('M29 24Q23 30 22 43M67 24Q73 30 74 43') + c(48, 13, 6, gold));
add('bird house|birdhouse|nesting box', () => r(19, 28, 58, 49, wood) + p('M8 35L48 8L88 35Z', clay) + c(48, 47, 11, moss) + r(36, 63, 24, 7, gold));
add('bird feeder|hanging bird feeder', () => p('M26 28L48 8L70 28') + r(28, 29, 40, 42, sky) + r(16, 69, 64, 11, wood) + p('M16 31L48 17L80 31Z', sage) + c(48, 50, 9, cream) + l('M41 63H55'));
add('hummingbird feeder', () => p('M31 23Q48 5 65 23L58 62H38Z', sky) + c(48, 13, 7, wood) + r(16, 57, 64, 17, clay) + row([26, 48, 70], x => c(x, 69, 6, gold)));
add('wind chimes|wind chime', () => p('M18 28L48 8L78 28') + r(12, 22, 72, 10, wood) + row([19, 33, 48, 63, 77], (x, i) => l(`M${x} 32V45`) + r(x - 4, 40, 8, 40 - 7 * Math.abs(i - 2), i % 2 ? gold : sky)));
add('garden lantern|solar path light', () => l('M48 47V79M38 78H58', 5) + p('M20 22H76L64 54H32Z', sky) + p('M12 24L48 8L84 24Z', moss) + c(48, 37, 10, gold));


// Pet enrichment, transport and habitat accessories
add('dog rope toy|tug toy', () => turn(36, p('M40 22V72M56 22V72', 'none', 8) + p('M40 22L56 32L40 42L56 52L40 62') + r(29, 17, 38, 16, sage) + r(29, 58, 38, 16, peach) + teeth(34, 8) + teeth(34, 73)));
add('dog bone toy|rubber bone|chew bone', () => turn(33, p('M36 28Q17 16 36 7Q44 5 48 14Q62 1 69 16Q72 28 58 30V60Q79 79 58 83L48 76Q31 91 25 74Q25 63 36 60Z', cream) + p('M37 36H58M37 51H58')));
add('dog chew toy|chew ring', () => c(48, 46, 34, clay) + c(48, 46, 18, cream) + spokes(10, () => l('M48 15V24', 4)));
add('dog ball launcher|fetch stick', () => turn(27, p('M24 23Q43 38 64 11Q64 44 50 44L58 80H45L39 44Q22 36 24 23Z', sage) + c(42, 21, 14, gold) + p('M36 10Q48 23 34 32')));
add('dog puzzle toy|treat puzzle', () => r(16, 15, 64, 61, wood, 10) + row([32, 63], x => row([31, 60], y => c(x, y, 12, cream) + c(x - 3, y, 7, peach))) + c(48, 46, 9, moss));
add('dog frisbee|flying disc for dogs', () => turn(-23, e(48, 49, 40, 26, sage) + e(48, 49, 31, 19, cream) + e(48, 53, 10, 7, wood) + row([36, 48, 60], x => c(x, 42, 4, wood))));
add('treat dispensing toy|dog treat ball', () => c(48, 46, 34, gold) + p('M15 39Q48 66 81 39M20 29Q48 51 76 29') + c(48, 32, 10, moss) + holes(40, 66));
add('cat wand|cat teaser|feather toy', () => l('M14 75L55 12', 5) + p('M55 12Q83 13 68 42') + p('M68 40Q43 46 52 77Q77 77 68 40Z', peach) + p('M68 40Q89 54 82 74Q66 69 68 40Z', sage) + p('M66 46L56 67'));
add('cat mouse toy|toy mouse for cats', () => p('M63 56Q92 54 78 31Q70 22 83 13', 'none', 4) + p('M8 62Q18 34 49 32Q76 31 73 59Q71 78 40 75Z', sage) + e(39, 33, 11, 13, peach) + c(24, 54, 3, wood) + p('M19 62L9 72M22 65L17 77'));
add('cat ball tower|cat track toy', () => row([19, 40, 61], (y, i) => r(26 - 7 * i, y, 44 + 14 * i, 17, sage, 8) + r(31 - 7 * i, y + 3, 34 + 14 * i, 11, cream) + c(38 + 10 * i, y + 8, 6, gold)));
add('cat exercise wheel|cat wheel', () => base() + c(48, 40, 33, wood) + c(48, 40, 26, cream) + p('M23 35Q38 13 60 18M27 55Q47 71 68 54'));
add('cat hammock|cat window perch', () => l('M13 13V49M83 13V49', 4) + c(13, 17, 7, sky) + c(83, 17, 7, sky) + p('M9 42Q48 65 87 42Q71 81 48 78T9 42Z', peach) + p('M16 48Q48 76 80 48'));
add('cat wall shelves|cat steps', () => row([14, 36, 58], (y, i) => r(i === 1 ? 49 : 9, y, 38, 10, wood) + p(`M${i === 1 ? 75 : 15} ${y + 10}v11h10v-11`, sage)));
add('cat flap|pet door|dog door', () => frame(r(24, 22, 48, 50, sky) + p('M24 22H72L66 59H30Z', sage) + l('M24 28H72M40 67H56')));
add('cat carrier backpack|pet backpack', () => r(18, 13, 60, 66, sage, 16) + c(48, 41, 21, sky) + c(48, 41, 15, cream) + holes(40, 69) + r(35, 8, 26, 10, wood));
add('pet stroller|dog stroller', () => wheels() + l('M21 71L72 40M73 71L20 37L16 15H8', 4) + p('M16 27Q23 9 48 13Q74 16 81 57H29Z', sage) + p('M32 25Q59 13 70 45H37Z', sky) + p('M43 25V45M55 25V45'));
add('pet bicycle basket|dog bike basket', () => p('M19 38Q26 6 48 6T77 38Z', sky) + p('M35 13V37M48 8V38M61 13V37') + p('M11 34H85L73 78H23Z', wood) + p('M14 46H82M18 61H78M34 35L40 78M62 35L56 78'));
add('dog car seat|pet booster seat', () => l('M20 37L28 9H68L76 37', 5) + r(12, 32, 72, 46, sage) + p('M13 37H31Q48 65 65 37H83V76H13Z', cream) + handle(38, 60));
add('dog seat cover|pet car hammock', () => l('M16 30V14H30V30M66 30V14H80V30', 4) + p('M11 25H85L79 55L86 78H10L17 55Z', moss) + p('M17 55H79M36 25L39 55L34 78M61 25L58 55L63 78'));
add('pet travel crate|airline pet kennel', () => r(8, 17, 80, 57, peach, 10) + r(6, 41, 84, 10, wood) + r(18, 21, 36, 50, sky) + p('M28 21V71M39 21V71M18 39H54M18 55H54M65 27V37M75 27V37') + wheels());
add('dog pool|pet paddling pool', () => e(48, 56, 39, 21, sage) + e(48, 39, 39, 21, sky) + e(48, 39, 31, 14, cream) + p('M20 54V70M34 59V75M48 60V77M62 59V75M76 54V70'));
add('pet grooming table|dog grooming table', () => legs() + r(11, 34, 74, 16, sage) + p('M18 35V10H64V21M19 78L74 48M74 78L19 48', 'none', 4) + e(64, 24, 8, 9, wood));
add('dog grooming clippers|pet clippers', () => turn(28, grip() + r(31, 17, 34, 35, moss) + r(24, 14, 48, 14, sky) + teeth(34, 12) + holes(40, 37)));
add('pet grooming glove|deshedding mitt', () => p('M27 78L13 31Q12 15 29 12L46 9Q64 9 61 40L72 28Q90 24 81 48L64 78Z', sage) + r(26, 65, 40, 15, moss) + row([24, 37, 50], y => holes(32, y)));
add('pet paw washer|dog paw cleaner', () => r(24, 24, 48, 55, sky, 11) + e(48, 24, 25, 12, sage) + e(48, 24, 17, 8, cream) + p('M34 25H42M48 17V23M58 28L62 24M33 45V67M48 46V67M63 45V67'));
add('training clicker|dog clicker', () => turn(25, r(25, 8, 46, 51, moss, 18) + c(48, 30, 12, gold) + e(48, 67, 15, 13, cream) + c(48, 66, 8, sky)));
add('dog training whistle|dog whistle', () => turn(36, r(38, 15, 20, 52, sky) + r(34, 12, 28, 17, wood) + c(48, 72, 10, cream) + p('M39 38H57M39 50H57M39 56H57')));
add('pet food storage bin|dog food container', () => wheels() + r(16, 23, 64, 48, sage) + r(12, 13, 72, 17, cream) + e(48, 54, 13, 8, wood) + row([35, 48, 61], x => c(x, 39, 4, wood)));
add('collapsible dog bowl|travel dog bowl', () => p('M11 28H85L68 77H28Z', moss) + e(48, 28, 37, 13, cream) + e(48, 28, 29, 7, sky) + p('M18 45Q48 54 78 45M22 56Q48 65 74 56M26 68H70'));
add('rabbit hutch|bunny hutch', () => feet() + r(11, 24, 74, 44, wood) + r(16, 31, 33, 30, sky) + p('M27 31V60M38 31V60M17 46H49') + p('M57 68V52Q67 36 77 52V68Z', moss) + p('M7 24L48 8L89 24Z', clay));
add('turtle tank|turtle habitat', () => r(9, 20, 78, 55, sky) + p('M9 48H87M10 59L37 41H54L29 74H10Z', wood) + r(7, 70, 82, 10, moss) + c(68, 55, 5, cream) + c(62, 39, 4, cream));
add('aquarium heater|fish tank heater', () => turn(26, r(37, 12, 22, 68, sky, 11) + r(34, 10, 28, 20, wood) + p('M40 40L55 46L40 52L55 58L40 64L55 70') + knob(48, 19)));
add('aquarium net|fish tank net', () => turn(19, r(43, 42, 10, 44, wood) + p('M25 15H71L62 47H34Z', sky) + p('M31 28H66M34 39H64M39 15L42 47M56 15L53 47') + r(22, 10, 52, 10, sage)));
add('aquarium gravel cleaner|aquarium siphon', () => p('M28 29Q24 8 51 10Q78 10 73 46V72', 'none', 6) + r(14, 24, 28, 55, sky) + e(73, 48, 11, 15, sage) + p('M21 31V64M31 33V46'));
add('pet hay feeder|rabbit hay rack', () => p('M12 17H84L68 75H28Z', cream) + p('M22 20L34 73M34 19L41 74M48 17V74M62 19L55 74M74 20L62 73', 'none', 4) + r(9, 14, 78, 12, wood) + r(22, 66, 52, 12, sage));


// Coordinated sets, built only on request. Delay the lookup table until the
// first set is drawn and reuse the individual renderers for all other sets.
let parts;
function component(name, x, y, size) {
  if (!parts) {
    parts = new Map();
    for (const source of [home, household, living]) {
      for (const [labels, draw] of source) parts.set(labels.split('|')[0], draw);
    }
  }
  return at(x, y, size, parts.get(name)());
}
const beside = (a, b) => component(a, 0, 26, 0.6) + component(b, 38, 26, 0.6);
const pair = (a, b) => component(a, 0, 7, 0.67) + component(b, 39, 36, 0.56);
const trio = (a, b, d) => component(a, 14, 1, 0.7) + component(b, 0, 42, 0.5) + component(d, 42, 39, 0.54);
const sets = [
  // Kitchen
  ['pasta making kit|pasta maker set', trio, 'pasta maker', 'pasta drying rack', 'rolling pin'],
  ['ravioli making kit', pair, 'pasta maker', 'ravioli press'],
  ['dumpling making kit', pair, 'dumpling press', 'rolling pin'],
  ['spiralizing kit|vegetable noodle kit', pair, 'spiralizer', 'julienne peeler'],
  ['apple prep set', pair, 'apple peeler', 'apple slicer'],
  ['vegetable prep set', trio, 'mandoline', 'potato peeler', 'cutting board'],
  ['potato prep set', trio, 'potato ricer', 'potato peeler', 'potato masher'],
  ['juicing kit', pair, 'juicer', 'pitcher'],
  ['espresso accessories|barista kit', trio, 'portafilter', 'coffee tamper', 'milk frothing pitcher'],
  ['coffee grinder and brewer', pair, 'coffee grinder', 'pour over coffee maker'],
  ['pour over kit|pour over coffee set', trio, 'kettle', 'pour over dripper', 'coffee filter papers'],
  ['tea brewing kit', trio, 'teapot', 'tea infuser', 'tea cozy'],
  ['water filter set|pitcher and filter', pair, 'water filter pitcher', 'water filter cartridge'],
  ['biscuit baking kit', trio, 'baking sheet', 'biscuit cutter', 'pastry cutter'],
  ['cookie cutters|cookie cutter set', trio, 'star cookie cutter', 'heart cookie cutter', 'biscuit cutter'],
  ['animal cookie cutters', beside, 'dinosaur cookie cutter', 'cat cookie cutter'],
  ['sourdough kit|sourdough baking set', trio, 'proofing basket', 'bread lame', 'dough whisk'],
  ['cake icing kit|cake turntable set', trio, 'cake turntable', 'piping bag', 'icing tips'],
  ['pastry bag and tips|piping kit', beside, 'piping bag', 'icing tips'],
  ['cake leveling set', pair, 'cake turntable', 'cake leveler'],
  ['pie baking kit|pie baking set', trio, 'pie plate', 'rolling pin', 'pastry brush'],
  ['crepe making set', pair, 'crepe maker', 'spatula'],
  ['electric slicing set', pair, 'electric knife', 'bread slicer guide'],
  ['pizza oven and peel|pizza oven set', pair, 'pizza oven', 'pizza peel'],
  ['frying pan with lid|covered frying pan', pair, 'frying pan', 'pot lid'],
  // Hair care and vanity
  ['hair cutting kit|barber kit', trio, 'hair clippers', 'barber scissors', 'comb'],
  ['hair clipper kit|clippers and guards', pair, 'hair clippers', 'hair clipper guards'],
  ['straightening kit', pair, 'hair straightener', 'wide tooth comb'],
  ['hair curling kit', pair, 'curling iron', 'tail comb'],
  ['hair dye kit|hair coloring kit', pair, 'hair dye brush', 'rubber gloves'],
  ['hair dryer and diffuser|diffuser set', pair, 'hair dryer', 'diffuser attachment'],
  ['salon blowout kit', trio, 'hair dryer', 'round brush', 'hair rollers'],
  ['comb and brush|hair brush set', beside, 'hair brush', 'comb'],
  ['shampoo and conditioner|hair washing set', beside, 'shampoo', 'hair conditioner'],
  ['shaving kit|shaving set', trio, 'shaving cream', 'razor', 'shaving brush'],
  ['beard grooming kit|beard trimming set', pair, 'beard trimmer', 'comb'],
  ['nail care kit|manicure set', trio, 'nail file', 'nail clippers', 'nail brush'],
  ['gel manicure kit|gel nail set', pair, 'nail dryer', 'nail polish'],
  ['polish removal kit', pair, 'nail polish remover', 'cotton rounds'],
  ['makeup brushes|makeup brush set', trio, 'powder brush', 'fan brush', 'angled blush brush'],
  ['makeup set|makeup kit', trio, 'makeup case', 'lipstick', 'eyeshadow palette'],
  ['eye makeup kit', trio, 'eyeshadow palette', 'eyeliner', 'mascara'],
  ['makeup remover set', pair, 'makeup remover', 'cotton rounds'],
  ['eyebrow kit|brow grooming set', beside, 'tweezers', 'eyeliner'],
  ['skincare set|skin care kit', trio, 'face cream', 'facial roller', 'facial cleansing brush'],
  ['bath care set', trio, 'body wash', 'bath brush', 'body lotion'],
  // Laundry and cleaning
  ['spin mop set|spin mop and bucket', beside, 'spin mop', 'spin mop bucket'],
  ['window vacuum kit', pair, 'window vacuum', 'spray bottle'],
  ['steam cleaning kit', pair, 'steam cleaner', 'window squeegee'],
  ['vacuum attachments|vacuum accessory set', trio, 'vacuum hose', 'crevice tool', 'vacuum floor head'],
  ['vacuum filters and bags', beside, 'vacuum filter', 'vacuum bags'],
  ['floor cleaning kit', trio, 'floor buffer', 'bucket', 'floor squeegee'],
  ['rug cleaning kit|carpet cleaning supplies', pair, 'spot cleaner', 'carpet rake'],
  ['dryer supplies|dryer accessories', beside, 'dryer sheets', 'dryer balls'],
  ['hand washing kit|hand laundry set', trio, 'wash basin', 'laundry washboard', 'laundry detergent'],
  ['drying rack and clips', pair, 'drying rack', 'clothespins'],
  ['garment care kit', trio, 'garment steamer', 'lint roller', 'fabric shaver'],
  ['delicate wash set', beside, 'sweater drying rack', 'laundry bag'],
  // Home furnishings
  ['standing workstation|standing desk setup', pair, 'standing desk', 'desk lamp'],
  ['kitchen island set|kitchen island and stools', trio, 'kitchen island', 'stool', 'stool'],
  ['guest bedding set|spare bed linens', trio, 'bed sheets', 'pillowcase', 'duvet cover'],
  ['mattress accessories', pair, 'mattress topper', 'mattress protector'],
  ['fitted sheet and pillowcases', pair, 'fitted sheet', 'pillowcase'],
  ['sofa cushion set', trio, 'bolster pillow', 'round cushion', 'pillow'],
  ['throw and cushions', trio, 'throw blanket', 'pillow', 'round cushion'],
  ['closet organizing set', trio, 'hanging closet shelves', 'clothes hanger', 'tie rack'],
  ['underbed storage set', pair, 'under bed storage', 'vacuum storage bags'],
  ['packing supplies|moving supplies', trio, 'moving bag', 'packing paper', 'bubble wrap'],
  ['air purifier and filter', pair, 'air purifier', 'air purifier filter'],
  ['indoor climate meters', beside, 'room thermometer', 'humidity meter'],
  // Backyard
  ['patio set|patio furniture|outdoor dining set', trio, 'patio table', 'patio chair', 'patio chair'],
  ['umbrella and base|patio umbrella set', pair, 'patio umbrella', 'umbrella base'],
  ['porch furniture set', trio, 'porch swing', 'deck chair', 'patio table'],
  ['patio lounge set', trio, 'outdoor sofa', 'patio chair', 'ottoman'],
  ['fire pit and screen', pair, 'fire pit', 'fire pit screen'],
  ['firewood storage set', pair, 'firewood rack', 'log carrier'],
  ['charcoal barbecue set', trio, 'charcoal grill', 'charcoal chimney', 'grill grate'],
  ['grill cleaning kit', beside, 'grill brush', 'grill scraper'],
  ['outdoor cooking set', trio, 'outdoor griddle', 'grill press', 'spatula'],
  ['rotisserie kit', pair, 'gas grill', 'rotisserie spit'],
  // Pets
  ['cat toys|cat toy set', trio, 'cat ball tower', 'cat wand', 'cat mouse toy'],
  ['dog toys|dog toy set', trio, 'dog rope toy', 'dog bone toy', 'dog chew toy'],
  ['fetch toys|dog fetch set', beside, 'dog frisbee', 'dog ball launcher'],
  ['pet grooming station', trio, 'pet grooming table', 'dog grooming clippers', 'pet brush'],
  ['dog car accessories', pair, 'dog seat cover', 'dog car seat'],
  ['pet travel supplies|pet travel kit', trio, 'pet travel crate', 'dog water bottle', 'collapsible dog bowl'],
  ['cat climbing set', pair, 'cat wall shelves', 'cat hammock'],
  ['aquarium cleaning supplies|fish tank cleaning kit', beside, 'aquarium gravel cleaner', 'aquarium net'],
  ['rabbit supplies|rabbit starter kit', trio, 'rabbit hutch', 'pet hay feeder', 'pet water dispenser'],
  ['bird cage accessories', pair, 'bird swing', 'pet water dispenser'],
];
for (const [names, layout, ...items] of sets) add(names, () => layout(...items));

export default living;
