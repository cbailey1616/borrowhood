import { p, r, e, c, l, g, sage, moss, cream, gold, peach, wood, sky, clay, ink } from './shapes';
import play from './play';

// Compositions reference drawings by their first name. Kits combine
// the same parts as individual items without rendering them until requested.
const drawings = [];
const parts = new Map(play.map(([names, draw]) => [names.split('|')[0], draw]));
function add(names, draw) {
  drawings.push([names, draw]);
  parts.set(names.split('|')[0], draw);
}
const use = name => parts.get(name)();
const place = (body, x, y, scale = 1) => g(`translate(${x} ${y}) scale(${scale})`, body);
const rotate = (angle, body) => g(`rotate(${angle} 48 48)`, body);
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
const pair = body => body + g('translate(96 0) scale(-1 1)', body);
const colors = [clay, gold, sage, sky, wood, peach];
function kits(rows) {
  for (const [names, a, b, extra] of rows) {
    add(names, () => extra
      ? place(use(a), 3, 1, .68) + place(use(b), 42, 9, .49) + place(use(extra), 32, 42, .51)
      : place(use(a), 2, 1, .76) + place(use(b), 35, 35, .58));
  }
}
const wheel = (x, y, n = 12) => c(x, y, n, ink) + c(x, y, n * .72, cream) + c(x, y, n * .23, wood);
const spoke = (n, d) => repeat(n, i => rotate(i * 360 / n, l(d, 2)));
const loop = (n, color = sage) => c(48, 48, 33, color) + c(48, 48, n, cream);
const grid = (nx, ny, w, h, draw) => repeat(ny, j => repeat(nx, i => place(draw(i, j), w * i, h * j)));

// Cycling
const cycle = (frame, seat, bars, accessory = '', saddleY = 27) =>
  wheel(23, 64, 15) + wheel(73, 64, 15) + l(frame, 4)
  + r(seat, saddleY, 18, 6, wood) + l(bars, 4) + accessory;
const pedals = () => c(45, 64, 6, gold) + l('M45 64L52 72H59');
const basket = () => p('M63 21H84L80 38H66Z', gold) + l('M66 28H81M73 22V37', 2);
const bars = 'M73 64L60 24H53';
const diamond = 'M23 64L35 39H64L45 64H23M33 33L45 64';
add('electric bike|ebike|e bike|electric bikes|ebikes|e bikes', () => cycle(diamond, 24, bars, pedals() + p('M60 38L67 43L53 62L46 57Z', sage)
  + l('M11 44H30L23 64')));
add('cruiser bike|beach cruiser', () => cycle('M23 64L35 41Q49 54 64 38Q55 69 23 64M32 32L45 64', 23, 'M73 64L60 27Q48 31 46 19', pedals()
  + basket()));
add('bmx bike|bmx', () => cycle('M23 64L36 48L64 40L45 64H23M34 41L45 64', 25, 'M73 64L60 24L71 16H78M59 24L53 18', pedals(), 36));
add('folding bike|foldable bicycle', () => cycle('M23 64L34 50L68 46M32 33L41 65', 23, 'M73 64L65 18H55',
  r(43, 42, 10, 12, clay) + pedals()));
add('tandem bike|tandem bicycle', () => wheel(20, 68) + wheel(76, 68)
  + l('M19 68L28 43H70L58 68H19M24 33L35 68M44 33L58 68M77 68L67 25H61M46 35H36', 3.5)
  + r(14, 27, 18, 6, wood) + r(34, 27, 18, 6, wood) + c(35, 68, 4, gold) + c(58, 68, 4, gold));
add('cargo bike|cargo bicycle', () => cycle('M23 64L32 42L40 61H70M32 32L40 61', 22, 'M73 64L65 32H57M43 57L39 23H32',
  p('M42 34H76L66 57H45Z', gold) + l('M53 35L55 55M64 35L61 55', 2)));
add('fat bike|fat tire bike', () => cycle(diamond, 24, bars, pedals() + pair(c(23, 64, 15, ink) + c(23, 64, 6, cream)
  + c(23, 64, 2, wood))));
add('unicycle|unicycles', () => wheel(48, 56, 25) + l('M48 56V21M29 50L66 62M18 50H32M64 62H78', 4)
  + p('M30 12Q46 18 66 12Q69 25 48 24Q28 25 30 12Z', clay));
add('bike wheel|bicycle wheel', () => loop(27, ink) + spoke(12, 'M48 20V48') + c(48, 48, 6, gold));
add('bike tire|bicycle tire|bike tyre', () => loop(21, moss) + spoke(18, 'M44 17L51 23'));
add('inner tube|bike tube|bike inner tube', () => loop(22, sky) + r(45, 59, 6, 11, wood) + l('M31 31L24 24'));
add('bike chain|bicycle chain', () => repeat(10, i => rotate(i * 36, r(36, 14, 24, 12, sky, 6) + c(40, 20, 3, gold))));
add('bike sprocket|chainring|bike gear', () => spoke(20, 'M48 12V20') + loop(21, wood)
  + spoke(5, 'M48 26V48') + c(48, 48, 8, sky));
add('bike cassette|rear cassette', () => spoke(18, 'M48 10V19') + loop(26, sky) + c(48, 48, 18, sage) + c(48, 48, 9, cream));
add('bike pedals|bicycle pedals', () => pair(r(10, 25, 31, 43, gold) + r(16, 31, 19, 31, cream) + l('M13 47H46M11 30H14M11 63H14', 4)));
add('bike seat|bike saddle|bicycle saddle', () => p('M15 42L50 64H64M42 54V80H52V56', wood)
  + p('M10 27Q19 12 43 26L78 32Q94 44 75 48H27Q9 47 10 27Z', clay) + l('M20 31L42 37'));
add('bike basket|bicycle basket', () => p('M12 30H84L75 76H21Z', gold)
  + l('M17 47H79M20 61H76M28 32L33 74M48 32V74M68 32L63 74M31 30V16H65V30') + r(9, 28, 78, 9, wood));
add('bike bell|bicycle bell', () => c(46, 65, 16, sky) + c(46, 65, 9, cream)
  + p('M16 50Q15 15 46 15Q76 15 76 50Z', gold) + r(12, 48, 68, 8, moss) + l('M26 36Q30 25 41 25M73 38L84 32M22 21L14 13'));
add('bike handlebars|handlebars', () => l('M11 23H27L36 43H60L69 23H85M48 43V78', 6)
  + pair(r(8, 16, 22, 14, wood)) + r(39, 37, 18, 14, sky));
add('bike grips|handlebar grips', () => pair(r(18, 15, 21, 59, sage, 7) + repeat(5, i => l(`M20 ${24 + i * 9}h16`))
  + r(14, 68, 29, 10, moss)));
add('training wheels|stabilizers', () => pair(p('M22 59V46L33 12H42L31 46V59Z', sky) + wheel(24, 64, 16)));
add('bike trailer|child bike trailer', () => l('M36 65L10 59V50', 5) + p('M27 65L33 22H62L85 57V68Z', gold)
  + p('M39 28H58L74 49H35Z', sky) + wheel(57, 66, 15));
add('bike repair stand|bicycle work stand', () => l('M47 78V18H69M16 78L47 52L79 78', 5)
  + r(30, 33, 34, 9, gold) + r(64, 12, 16, 14, sky) + l('M36 33L24 22M46 33V23'));
add('bike panniers|pannier bags', () => pair(p('M8 30L16 22H38L45 68L35 78H13Z', sage) + r(10, 24, 32, 16, moss)
  + r(20, 34, 10, 16, gold) + l('M20 23V15H33V23M18 66H37')));
add('bike cargo rack|rear bike rack', () => p('M10 37L26 23H85L69 37Z', sage)
  + l('M15 37L45 78L63 37M45 78L81 26M22 37L37 24M37 37L52 24M52 37L67 24') + c(45, 77, 5, wood));
add('bike fenders|bike mudguards', () => pair(p('M9 73Q5 32 35 15L42 24Q14 45 18 76Z', sky) + l('M18 60L38 59L27 42')));
add('bike multitool|cycling multi tool', () => l('M26 63L14 23H23M34 60L38 14H48M37 62L60 21L70 27M37 64L77 42', 5)
  + r(14, 56, 68, 23, clay, 10) + c(26, 67, 5, cream) + c(69, 67, 5, cream));
add('bike tire levers|tyre levers', () => repeat(3, i => place(p('M14 69L25 23L22 13L37 17L26 75L14 80Z', colors[i])
  + l('M25 23L34 25'), i * 23, 0)));
kits([
  ['bike flat kit|bike puncture kit', 'inner tube', 'bike tire levers'],
  ['bike tool kit|bike repair kit', 'bike multitool', 'bike tire levers'],
  ['bike chain set|drivetrain kit', 'bike sprocket', 'bike chain'],
  ['bike wheel set|bike wheels', 'bike wheel', 'bike wheel'],
]);


// Soft toys and puppets. Each species has its own ears, markings or muzzle.
const ears = {
  long: () => e(29, 25, 8, 15, peach),
  round: () => c(25, 22, 11, wood) + c(25, 22, 6, peach),
  pointed: () => p('M19 40L22 10L40 22Z', gold),
  floppy: () => e(20, 36, 10, 21, wood),
  horns: () => p('M25 28Q12 20 19 9L35 20Z', cream),
  wings: () => p('M33 54Q13 46 11 72L33 68Z', sky),
  fins: () => p('M32 62L9 50Q8 69 28 74Z', moss),
};
const muzzle = e(48, 46, 12, 9, cream) + e(48, 43, 5, 3, ink) + l('M48 46V51', 2);
const beak = p('M39 43L48 52L57 43L48 38Z', gold);
const grin = l('M38 45Q48 56 58 45', 2.4);
const snout = e(48, 46, 14, 9, peach) + pair(c(43, 46, 2, ink));
const animals = [
  ['bunny', 'long', cream, muzzle, pair(e(29, 22, 3, 9, peach))],
  ['cat', 'pointed', peach, muzzle, pair(l('M18 43L33 45M19 52L34 49', 2))],
  ['dog', 'floppy', cream, muzzle, e(35, 35, 10, 11, wood)],
  ['fox', 'pointed', clay, muzzle, p('M21 30L48 47L75 30Q73 60 48 60Q23 60 21 30Z', cream)],
  ['panda', 'round', cream, muzzle, pair(e(36, 35, 9, 10, moss))],
  ['monkey', 'round', wood, grin, e(48, 39, 22, 18, peach)],
  ['elephant', 'floppy', sky, p('M40 42L44 66Q60 72 64 58L54 61L55 42', sky), pair(p('M28 44L30 59L39 45Z', cream))],
  ['pig', 'pointed', peach, snout, ''],
  ['cow', 'horns', cream, snout, p('M24 29Q31 11 51 18Q49 33 24 29Z', wood)],
  ['lion', 'round', gold, muzzle, '', c(48, 40, 30, clay)],
  ['tiger', 'round', gold, muzzle, pair(l('M25 31L31 33M29 24L37 27M37 19L41 24', 3)) + l('M48 17V26')],
  ['giraffe', 'horns', gold, snout, pair(c(30, 24, 5, wood) + c(27, 43, 3, wood)) + c(48, 23, 4, wood)],
  ['frog', 'fins', sage, grin, pair(c(34, 27, 10, cream))],
  ['owl', 'pointed', wood, beak, pair(c(36, 34, 12, cream))],
  ['duck', 'wings', gold, e(48, 46, 15, 6, clay), l('M38 20L34 11L48 18L46 9L56 18')],
  ['penguin', 'wings', moss, beak, p('M48 33C25 10 15 56 48 58C81 56 71 10 48 33Z', cream)],
  ['koala', 'round', sky, e(48, 42, 7, 10, ink), pair(e(24, 29, 8, 12, cream))],
  ['mouse', 'round', sky, c(48, 45, 5, clay), pair(l('M23 43L39 46M25 51L39 49', 2))],
  ['rabbit', 'floppy', peach, muzzle, r(44, 48, 8, 9, cream)],
  ['horse', 'pointed', wood, snout, p('M30 17L36 9L63 18L42 30L45 21Z', clay)],
  ['zebra', 'pointed', cream, snout, pair(l('M27 29L34 30M34 20L39 27M47 18V26', 4))],
  ['unicorn', 'pointed', cream, snout, p('M40 26L49 9L56 25Z', gold) + l('M45 16L53 19')],
  ['dragon', 'horns', moss, snout, pair(p('M30 26L11 32L24 42L9 46L27 56Z', gold)) + p('M39 18L48 7L57 18Z', clay)],
  ['dinosaur', 'fins', sage, snout, p('M24 25L30 11L41 17L48 7L55 17L66 11L72 25Z', moss)],
  ['sheep', 'floppy', wood, grin, repeat(4, i => c(27 + 14 * i, 21, 10, cream))],
  ['sloth', 'round', wood, grin, e(48, 38, 22, 18, cream) + pair(p('M28 47Q23 27 39 30L44 38Z', peach))],
  ['seal', 'fins', sky, muzzle, pair(l('M30 52L38 48M26 44L38 45', 2))],
  ['chick', 'wings', cream, beak, p('M37 21Q34 6 44 13Q49 4 53 14Q68 9 59 22Z', clay)],
  ['raccoon', 'pointed', sky, muzzle, p('M22 31L42 26L48 32L54 26L74 31L65 46H31Z', moss)],
  ['deer', 'pointed', wood, muzzle, pair(l('M37 22L34 9M35 17L26 12M37 21L43 12')) + c(48, 29, 3, cream)],
  ['goat', 'horns', cream, grin, p('M37 53L48 69L59 53Z', wood) + l('M45 40H51')],
  ['bat', 'pointed', sky, grin, pair(p('M37 45H43V54Z', cream)), pair(p('M32 48L9 32L13 72L25 65L32 71Z', moss))],
];
for (const [i, [name, type, coat, nose, detail, back = '']] of animals.entries()) {
  const head = () => back + pair(ears[type]()) + e(48, 38, 27, 22, coat) + detail
    + pair(c(36, name === 'frog' ? 27 : 35, 2.5, ink)) + nose;
  add(`stuffed ${name}|plush ${name}|${name} plush`, () => pair(e(24, 62, 10, 13, coat))
    + e(48, 62, 21, 17, coat) + e(48, 65, 12, 12, cream) + pair(e(29, 75, 11, 7, coat)) + head());
  if (i < 16) {
    add(`${name} puppet|${name} hand puppet`, () => p('M30 80L32 60L13 64L8 49L37 40H59L88 49L83 64L64 60L66 80Z', colors[i % 6])
      + r(28, 73, 40, 9, wood) + place(head(), 10, 0, .8));
  } else {
    add(`${name} finger puppet`, () => r(34, 33, 28, 48, coat, 12)
      + r(31, 71, 34, 10, colors[i % 6]) + l('M40 55L55 61M40 62L55 68', 2) + place(head(), 14, 5, .71));
  }
}

// Wheeled toys. The rear body, cab and running gear are separate parts.
const car = (roof, panel = '', rear = 11, front = rear) => roof + r(8, 47, 80, 20, clay, 7) + panel
  + r(77, 49, 10, 8, cream) + wheel(26, 80 - rear, rear) + wheel(70, 80 - front, front);
const cab = p('M52 49V26H69L80 49Z', gold) + p('M58 43V31H66L72 43Z', sky);
const windows = n => repeat(n, i => r(14 + i * 14, 31, 11, 15, sky, 2));
const haulers = [
  ['toy pickup truck|toy pickup', r(9, 38, 39, 12, wood)],
  ['toy dump truck|toy tipper', p('M8 27H49L44 48H19Z', gold) + l('M23 32L26 43M37 32L36 43')],
  ['toy fire truck|toy fire engine', r(9, 26, 40, 23, clay) + l('M12 16H68M12 24H68M20 16V24M32 16V24M44 16V24M56 16V24')
  + c(27, 39, 8, cream)],
  ['toy cement mixer|toy concrete truck', rotate(-18, e(34, 29, 21, 14, sky) + l('M29 16V42M38 16V42'))],
  ['toy tanker truck|toy fuel truck', r(8, 22, 42, 29, sage, 13) + r(23, 17, 14, 7, wood)],
  ['toy garbage truck|toy recycling truck', p('M11 21H48V49H17L8 33Z', moss) + l('M15 28H41M17 36H41')],
  ['toy tow truck|toy wrecker', l('M13 39V19L46 42H27L13 19M13 39Q8 46 8 39', 4)],
  ['toy logging truck', repeat(3, i => r(9, 21 + i * 9, 40, 9, wood) + c(14, 25 + i * 9, 4, cream))],
  ['toy moving truck|toy box truck', r(8, 14, 42, 36, cream) + r(14, 20, 30, 24, peach)],
  ['toy flatbed truck', r(9, 43, 44, 6, sky) + l('M11 42V34M47 42V27')],
  ['toy livestock truck', r(9, 20, 40, 29, wood) + l('M15 28H43M15 36H43M29 20V49')],
  ['toy crane truck|toy crane', l('M32 46L17 13H73M71 13V21M17 13L40 24L62 13', 4) + c(28, 40, 9, sage)],
  ['toy ladder truck', p('M15 44L70 14L65 8L10 36Z', sky) + l('M25 29L30 36M36 23L41 30M47 17L52 24')],
  ['toy bucket truck', l('M44 45L28 24L17 37', 5) + r(9, 13, 18, 18, gold)],
  ['toy snowplow|toy plow truck', p('M12 25Q39 49 11 61Z', gold) + l('M22 44H42')],
  ['toy delivery truck', r(10, 27, 18, 22, peach) + r(28, 27, 18, 22, gold) + r(19, 10, 18, 17, wood)],
];
for (const [name, cargo] of haulers) add(name, () => car(cargo + cab));
const sedan = p('M20 49L33 28H59L72 49Z', sky) + l('M46 29V48');
const vehicles = [
  ['toy car|toy cars|model car', sedan],
  ['toy race car|race car toy', p('M12 47V28H29L20 35V47M29 47Q47 16 66 47Z', gold), l('M40 53L59 54L43 60')],
  ['toy convertible', l('M19 38L27 49M65 48L58 28', 5) + r(32, 34, 12, 15, wood)],
  ['toy police car', sedan + r(39, 20, 18, 9, clay), r(37, 46, 23, 20, sky)],
  ['toy taxi|toy cab', sedan + r(35, 17, 26, 11, gold), repeat(7, i => r(12 + i * 9, 50, 7, 7, i % 2 ? cream : ink, 1))],
  ['toy van|toy minivan', r(11, 25, 63, 28, sage, 9) + windows(4)],
  ['toy school bus|toy bus', r(9, 23, 77, 30, gold) + windows(5), l('M11 56H72')],
  ['toy double decker bus', r(9, 12, 77, 44, clay) + windows(5) + place(windows(5), 0, -15)],
  ['toy ambulance', r(9, 19, 48, 32, cream) + cab + l('M30 25V43M21 34H39', 5)],
  ['toy camper van|toy camper', r(8, 19, 76, 35, sage, 11) + windows(2) + r(61, 28, 20, 18, sky), r(43, 25, 15, 40, cream)],
  ['toy suv|toy jeep', r(16, 29, 53, 21, moss) + windows(3) + r(9, 34, 11, 25, wood), '', 14],
  ['monster truck|toy monster truck', place(sedan, 0, -12) + r(9, 35, 78, 22, gold), '', 17],
  ['remote control car|rc car', sedan + l('M30 34L19 12') + c(19, 12, 4, clay), p('M47 49L38 59H46L42 66L57 54H48Z', gold)],
  ['toy tractor|farm tractor toy', r(15, 17, 34, 35, moss) + r(21, 22, 22, 20, sky) + l('M71 47V27', 5), '', 18, 10],
  ['toy bulldozer', r(15, 21, 37, 34, gold) + r(21, 28, 25, 18, sky), p('M72 39L85 32V77L67 68Z', gold)],
  ['toy forklift', r(14, 18, 36, 32, sky) + l('M61 14V65H85', 6), l('M61 15V70H86', 5)],
];
for (const [name, roof, side, rear, front] of vehicles) add(name, () => car(roof, side, rear, front));

// Vehicle play sets
kits([
  ['emergency vehicle set|rescue vehicles', 'toy fire truck', 'toy ambulance', 'toy police car'],
  ['construction trucks|construction vehicle set', 'toy dump truck', 'toy cement mixer', 'toy bulldozer'],
  ['farm vehicle set|toy farm vehicles', 'toy tractor', 'toy livestock truck'],
  ['toy truck set|toy trucks', 'toy pickup truck', 'toy tanker truck', 'toy moving truck'],
  ['toy bus set', 'toy school bus', 'toy double decker bus'],
  ['toy car transporter set|toy towing set', 'toy tow truck', 'toy car'],
  ['toy city vehicles', 'toy taxi', 'toy school bus', 'toy police car'],
  ['toy delivery set', 'toy delivery truck', 'toy forklift'],
]);

// Toys on rails, in the air and afloat
const wheels = () => repeat(3, i => wheel(22 + i * 25, 70, 10));
const rail = load => load + r(9, 50, 78, 14, moss) + wheels();
add('toy passenger train|passenger coach toy', () => rail(r(10, 23, 76, 29, gold, 8) + windows(5)));
add('toy freight car|toy boxcar', () => rail(r(12, 17, 72, 36, wood) + r(33, 22, 30, 31, cream) + l('M33 22L63 53M33 53L63 22')));
add('toy caboose', () => rail(r(11, 27, 74, 26, clay) + windows(2) + r(37, 13, 22, 14, cream) + r(59, 32, 15, 21, gold)));
add('toy tram|toy streetcar', () => rail(r(11, 26, 74, 26, sage) + windows(5) + l('M48 26L32 17L47 9L63 17Z')));
add('toy train tracks|wooden tracks', () => loop(17, wood) + spoke(16, 'M48 13V34'));
add('toy train bridge', () => p('M10 75V29H86V75H71Q72 42 48 42Q24 42 25 75Z', wood) + l('M11 29V16H85V29M29 29V16M48 29V16M67 29V16'));
add('toy train station', () => r(17, 31, 62, 47, peach) + p('M8 33L26 16H70L88 33Z', clay) + windows(2) + r(50, 45, 19, 33, moss)
  + c(48, 22, 8, cream));
add('toy train tunnel', () => p('M10 78V46C10 4 86 4 86 46V78Z', sage) + p('M27 78V47C27 22 69 22 69 47V78Z', ink)
  + l('M11 47H27M69 47H85M48 15V29'));
const jet = wings => wings + p('M9 50L18 34L30 41H72Q90 48 78 55H27Z', cream) + l('M38 48H64', 3);
add('toy airplane|toy plane|model airplane', () => jet(p('M36 40L26 14H40L63 43V53L40 80H26L36 52Z', sky)));
add('toy biplane', () => jet(r(28, 16, 42, 10, clay) + r(28, 64, 42, 10, clay) + l('M35 25V64M63 25V64')) + l('M85 32V61', 4));
add('toy glider|foam glider', () => jet(p('M50 48L13 10H26L72 48L26 86H13Z', gold)));
add('toy helicopter|model helicopter', () => p('M8 30L39 43Q75 17 85 57Q79 72 44 64L36 53L8 44Z', sage)
  + p('M62 40Q78 41 82 54H62Z', sky) + l('M58 35V21M29 21H86M42 75H79M54 65V75M70 65V75') + c(18, 37, 9, gold));
add('toy rocket|model rocket|toy rocket ship', () => p('M22 73V53L48 24L74 53V73L48 59Z', clay)
  + p('M35 63Q26 29 48 9Q70 29 61 63Z', cream) + c(48, 36, 9, sky) + p('M40 63L48 83L56 63Z', gold));
add('toy spaceship|toy ufo', () => e(48, 40, 22, 25, sky) + e(48, 53, 38, 14, sage) + repeat(4, i => c(24 + i * 16, 53, 4, gold))
  + l('M32 66L24 78M64 66L72 78'));
add('toy hot air balloon', () => c(48, 35, 26, gold) + e(48, 35, 12, 26, clay) + l('M32 54L40 69M64 54L56 69')
  + r(36, 67, 24, 13, wood));
add('toy parachute|play parachute', () => p('M10 44C10 3 86 3 86 44Z', clay) + p('M30 44Q48 4 66 44Z', gold) + l('M10 44L48 77L86 44M30 44L48 77L66 44')
  + c(48, 77, 5, moss));
const hull = deck => deck + p('M9 54H87L71 77H26Z', clay) + l('M20 64H76');
add('toy boat|toy sailboat|bath boat', () => hull(p('M43 11L16 49H43ZM50 20L74 49H50Z', gold)));
add('toy ferry|model ship', () => hull(r(20, 25, 56, 28, cream) + place(windows(3), 11, 1) + r(28, 12, 12, 13, moss)));
add('toy tugboat', () => hull(r(25, 31, 38, 24, gold) + r(41, 16, 14, 15, wood) + r(31, 36, 24, 12, sky)) + pair(c(29, 60, 8, ink)
  + c(29, 60, 4, cream)));
add('toy pirate ship', () => hull(l('M47 10V55M22 17H74') + p('M25 18H70Q78 36 65 49H20Q29 36 25 18Z', cream) + l('M37 26L54 41M54 26L37 41')));
add('toy speedboat|rc boat', () => hull(p('M27 53V31H47L69 53Z', sky) + l('M19 41V16L36 24L19 30')));
add('toy submarine|bath submarine', () => l('M48 36V16H60', 6) + p('M13 26L35 47L13 72Z', wood) + e(51, 50, 35, 21, gold)
  + repeat(3, i => c(34 + i * 16, 50, 6, sky)));
kits([
  ['toy airport set|toy planes', 'toy airplane', 'toy helicopter'],
  ['toy boats|bath boat set', 'toy boat', 'toy tugboat', 'toy submarine'],
]);

// Board games and table games
const board = (size, draw) => r(12, 12, 72, 72, wood) + place(grid(size, size, 12, 12, draw), 16, 16, 64 / (size * 12));
// Batch same-color squares in a single path to keep the SVG node count low.
const tiles = n => {
  const size = 64 / n;
  return r(12, 12, 72, 72, wood) + r(16, 16, 64, 64, cream, 0)
    + p(repeat(n, row => repeat(n, col => (col + row) % 2
      ? `M${16 + col * size} ${16 + row * size}h${size}v${size}h-${size}Z`
      : '')), moss, 1.8);
};
const pawn = (x, y, fill) => place(p('M0 18L4 6H12L16 18Z', fill) + c(8, 5, 5, fill), x, y);
const dots = n => [[0, 0], [10, 10], [0, 10], [10, 0], [5, 5], [0, 5], [10, 5]]
  .filter((_, i) => i === 4 ? n % 2 : i < 4 ? i < 2 * Math.floor(n / 2) : n === 6)
  .map(([x, y]) => c(x, y, 1.6, ink)).join('');
const die = (n, x, y) => place(r(-5, -5, 20, 20, cream) + dots(n), x, y, 1.8);
add('chess board|chessboard|checkerboard', () => tiles(8));
add('chess pieces|chessmen', () => place(pawn(3, 23, gold) + pawn(20, 18, moss) + pawn(37, 23, cream) + l('M28 18V6M22 11H34'), 4, 9, 1.55));
add('chess set|chess', () => tiles(8) + place(pawn(0, 0, cream) + pawn(14, 9, gold), 21, 23, 1.9));
add('checkers|draughts|checkers set', () => tiles(6) + pair(c(29, 31, 8, clay) + c(39, 60, 8, cream)));
add('go board|go game', () => r(12, 12, 72, 72, gold)
  + l(repeat(9, i => `M16 ${16 + 8 * i}h64M${16 + 8 * i} 16v64`), 1.8) + c(32, 56, 6, ink) + c(48, 40, 6, cream) + c(48, 56, 6, ink));
add('reversi|othello game', () => board(6, (i, j) => r(0, 0, 12, 12, moss, 0) + (i > 0 && i < 5 && j > 0 && j < 5 ? c(6, 6, 4, i
  + j < 6 ? cream : ink) : '')));
add('tic tac toe|noughts and crosses', () => r(15, 15, 66, 66, peach) + l('M37 17V79M59 17V79M17 37H79M17 59H79M21 21L31 31M31 21L21 31M43 43L53 53M53 43L43 53', 3)
  + c(70, 26, 7, cream) + c(26, 70, 7, cream));
add('four in a row|connect four|connect 4', () => pair(r(9, 15, 9, 66, wood) + r(8, 75, 17, 6, wood)) + r(17, 17, 62, 51, sky)
  + grid(6, 5, 10, 10, (i, j) => c(23, 23, 4, j < 2 || i === j ? cream : (i + j) % 2 ? clay : gold)));
add('backgammon|backgammon set', () => r(10, 18, 76, 60, wood) + r(14, 22, 68, 52, cream)
  + repeat(8, i => place(p('M0 22H8L4 44ZM0 74H8L4 52Z', i % 2 ? clay : sage, 1.8), 16 + 8 * i, 0)) + l('M48 18V78', 4)
  + c(29, 35, 5, gold) + c(71, 62, 5, ink));
add('mancala|mancala board', () => r(8, 23, 80, 50, wood, 13) + pair(e(17, 48, 5, 15, cream)) + grid(4, 2, 12, 18, (i, j) => e(30, 39, 5, 7, peach)
  + c(30, 40, 3, colors[i + j])));
add('ludo|ludo board', () => board(5, (i, j) => r(0, 0, 12, 12, i === 2 || j === 2 ? cream : colors[(i > 2 ? 2 : 0) + (j > 2 ? 1 : 0)], 0))
  + pawn(18, 20, cream) + pawn(58, 55, gold));
add('chinese checkers', () => c(48, 48, 39, wood) + p('M48 12L79 66H17ZM48 84L17 30H79Z', cream) + repeat(6, i => rotate(i * 60, c(48, 24, 5, colors[i])
  + c(48, 38, 4, sky))));
add('peg solitaire|solitaire board', () => c(48, 48, 38, wood) + grid(5, 5, 12, 12, (i, j) => (i === 0 || i === 4) && (j === 0 || j === 4) ? '' : c(24, 24, 5, i === 2 && j === 2 ? ink : cream)));
add('snakes and ladders|chutes and ladders', () => board(5, (i, j) => r(0, 0, 12, 12, colors[(i + j) % 6], 0)) + l('M20 65L34 22M30 68L44 25M23 55L33 58M27 43L37 46M31 32L40 35M68 22C42 44 82 45 57 69', 3.5));
add('board game|board games|family games', () => tiles(4) + pawn(20, 22, clay) + pawn(46, 40, gold) + pawn(54, 21, sky));
add('dice|pair of dice', () => die(5, 23, 25) + die(6, 54, 52));
add('dominoes|domino set|dominos', () => pair(place(r(-6, -5, 22, 42, cream) + dots(5) + l('M-6 16H16', 1.8) + place(dots(2), 0, 22), 21, 24, 1.5)));
add('playing cards|deck of cards|cards', () => rotate(-18, r(18, 15, 44, 56, gold)) + rotate(12, r(29, 20, 44, 57, cream)
  + p('M51 35L62 48L51 62L40 48Z', clay)));
add('card shuffler|automatic card shuffler', () => pair(r(10, 25, 34, 23, cream) + l('M10 31H44M10 38H44')) + r(8, 44, 80, 31, moss)
  + r(29, 51, 38, 17, ink) + l('M39 58H59'));
add('poker chips|poker set', () => pair(repeat(4, i => e(29, 63 - i * 8, 17, 7, colors[i]))) + c(49, 61, 18, clay)
  + c(49, 61, 11, cream));
add('mahjong tiles|mahjong set|mahjong', () => grid(3, 2, 23, 32, (i, j) => r(14, 16, 21, 31, cream) + place(dots(i + j * 3 + 1), 19, 26)));
add('jigsaw puzzle|puzzle|puzzles', () => r(14, 14, 68, 68, gold) + p('M14 48H26C10 25 49 25 35 48H48V82H14Z', sky)
  + p('M48 14H82V48H48V38C26 50 26 17 48 28Z', sage) + c(65, 61, 7, cream));
add('puzzle cube|speed cube|magic cube', () => grid(3, 3, 22, 22, (i, j) => r(16, 16, 21, 21, colors[(i + j * 2) % 6], 3)));
add('tangram|tangram puzzle', () => r(15, 15, 66, 66, gold, 1) + p('M15 15H81L48 48Z', sage) + p('M15 81L48 48L81 81Z', sky)
  + l('M48 48V81M65 32V65L81 49M15 49L32 32'));
add('stacking tower|tumbling blocks|block tower game', () => repeat(6, i => r(24, 14 + 11 * i, 48, 11, wood, 1) + (i % 2 ? l(`M40 ${14 + i * 11}v11m16 0v-11`, 2) : '')));
add('marbles|glass marbles', () => repeat(6, i => rotate(i * 60, c(48, 23, 12, colors[i]) + l('M39 25Q50 27 52 13', 2)))
  + c(48, 48, 12, cream));
add('bingo cage|bingo machine', () => l('M18 77L26 39H83M67 39L76 77H18M83 39V52', 4) + c(47, 40, 27, sky) + e(47, 40, 13, 27, 'none')
  + grid(3, 2, 10, 10, (i, j) => c(37, 40, 5, colors[i + j])));
add('bingo cards|bingo game', () => grid(5, 5, 13, 13, (i, j) => r(15, 15, 13, 13, cream, 1) + ((i === j || j === 2) ? c(22, 22, 5, clay) : '')));
kits([
  ['poker night set|cards and chips', 'playing cards', 'poker chips'],
  ['bingo set', 'bingo cage', 'bingo cards'],
  ['chess and checkers', 'chess set', 'checkers'],
  ['cards and dice', 'playing cards', 'dice'],
]);

// Field sports and team practice
const pole = head => rotate(37, l('M48 32V86', 6) + r(42, 66, 12, 19, wood) + head);
const ball = marks => c(48, 48, 33, cream) + marks;
add('cricket bat|cricket bats', () => pole(r(35, 8, 26, 51, gold, 6) + l('M42 17V48M54 17V48')));
add('cricket ball|cricket balls', () => ball(rotate(34, r(42, 15, 12, 66, clay) + repeat(8, i => l(`M43 ${21 + i * 7}h10`, 2)))));
add('cricket stumps|wickets', () => repeat(3, i => r(23 + i * 21, 23, 8, 57, wood)) + r(24, 15, 24, 8, gold) + r(48, 15, 24, 8, gold));
add('lacrosse stick|lacrosse sticks', () => pole(p('M27 16Q48 9 69 16L56 45L48 50L40 45Z', sage)
  + l('M33 22H63M37 31H59M42 40H54M36 15L47 45M60 15L49 45M48 13V45', 2)));
add('lacrosse helmet|football helmet', () => p('M13 53Q10 12 43 12Q77 12 77 45H52V69H32Z', gold)
  + l('M46 49L82 56L80 74L44 70M55 60H80M65 54V70') + c(36, 47, 7, cream));
add('flag football belts|flag football set', () => e(48, 32, 34, 13, moss) + e(48, 29, 30, 8, cream) + pair(p('M19 40L31 43L22 80L12 76Z', clay))
  + r(40, 39, 16, 10, gold));
add('goal posts|football goal post', () => l('M17 14V53H79V14M48 53V80', 6) + r(39, 59, 18, 22, gold));
add('batting tee|baseball tee|tee ball stand', () => p('M11 69H85L77 80H19Z', moss) + r(42, 33, 12, 38, wood) + p('M33 24H63L54 39H42Z', sky)
  + c(48, 19, 10, cream));
add('baseball bases|softball bases', () => p('M16 46L48 17L80 46L48 76Z', sage) + repeat(4, i => rotate(i * 90, p('M39 18L48 9L57 18L48 27Z', cream)))
  + c(48, 48, 7, wood));
add('batting helmet|baseball helmet', () => p('M14 51Q12 15 45 15Q75 15 75 46L87 52H47V71H24Z', sky)
  + l('M43 51H74M26 37Q28 26 43 25') + c(33, 59, 6, cream));
add('catchers mask|baseball mask', () => p('M17 20Q48 5 79 20L73 64L48 81L23 64Z', wood)
  + r(26, 26, 44, 34, cream) + l('M25 37H71M25 48H71M40 26V60M56 26V60M39 69H57'));
add('pitching machine|baseball pitching machine', () => l('M48 45L20 80M48 45L76 80M48 45V80', 4) + c(45, 36, 24, moss)
  + c(45, 36, 15, cream) + r(43, 31, 42, 12, sky) + c(45, 36, 6, wood));
add('shin guards|soccer shin guards|shin pads', () => pair(p('M11 20Q26 9 41 20L36 74Q25 81 16 74Z', sage)
  + l('M14 33H39M17 62H36M25 25V54')));
add('soccer cleats|football cleats|baseball cleats', () => p('M13 30L29 35L41 24Q53 43 77 49Q89 53 85 65H12Z', moss)
  + l('M41 34L35 42M49 41L43 49M58 46L53 54M13 59H82') + repeat(4, i => r(17 + 18 * i, 65, 9, 11, wood, 2)));
add('goalkeeper gloves|goalie gloves', () => pair(p('M18 76L8 48L11 25H18V15H25V21H33V44L42 35Q48 49 35 61L34 76Z', cream)
  + r(15, 63, 22, 15, clay) + l('M18 26V40M25 22V39M16 50H30', 2)));
add('training cones|soccer cones|sports cones', () => repeat(3, i => place(p('M12 66L23 18H31L42 66Z', colors[i])
  + r(9, 64, 36, 9, wood) + l('M20 34H34M17 46H37'), i * 21, i === 1 ? -5 : 6)));
add('agility ladder|speed ladder', () => p('M10 78L29 12H67L86 78Z', cream)
  + repeat(5, i => p(`M${28 - i * 3.6} ${17 + i * 13}h${40 + i * 7.2}l2 5H${26 - i * 3.6}Z`, gold)));
add('agility hurdles|training hurdles', () => repeat(3, i => place(l('M10 68H24M17 68V30H60V68H67', 5) + r(16, 26, 46, 10, colors[i]), 9 * i, 10 * i - 9)));
add('referee whistle|sports whistle|whistle', () => c(25, 35, 12, sky) + p('M29 37L85 28V49L62 54Q52 86 25 71Q8 50 29 37Z', gold)
  + c(39, 54, 12, cream) + l('M52 34V45H63V33'));
add('stopwatch|stop watch', () => r(40, 8, 16, 14, wood) + l('M22 30L15 19M74 30L81 19', 4) + c(48, 50, 31, sky)
  + c(48, 50, 24, cream) + l('M48 30V50L61 57M29 50H33M48 67V71M64 50H68'));
add('coaching board|coaches clipboard', () => r(19, 14, 58, 66, wood) + r(25, 20, 46, 53, sage) + r(36, 11, 24, 13, cream)
  + l('M26 46H70M39 24V32H57V24M39 72V61H57V72', 2) + c(48, 46, 8, cream));
add('relay batons|relay baton', () => rotate(25, repeat(3, i => r(27 + 16 * i, 14, 11, 68, colors[i], 5) + r(27 + 16 * i, 24, 11, 7, cream))));
add('ball bag|mesh ball bag', () => p('M31 19H65Q99 78 48 80Q-3 78 31 19Z', sage)
  + c(36, 44, 15, gold) + c(58, 58, 15, sky) + l('M34 19L52 77M49 20L68 66M63 21L39 76M48 21L25 64M26 19H70M42 18Q36 5 51 10L55 18', 2.2));
add('ball pump|basketball pump|soccer ball pump', () => rotate(37, r(36, 28, 24, 41, sky) + r(41, 67, 14, 9, wood)
  + l('M48 14V28M48 76V88M37 36H59M37 60H59') + r(30, 9, 36, 9, clay)));
kits([
  ['cricket set|cricket kit', 'cricket bat', 'cricket stumps', 'cricket ball'],
  ['baseball set|baseball equipment', 'baseball bat', 'baseball glove'],
  ['tee ball set|t ball set', 'batting tee', 'baseball bat'],
  ['catchers gear', 'catchers mask', 'baseball glove'],
  ['soccer set|soccer kit', 'soccer goal', 'soccer ball'],
  ['soccer training kit', 'training cones', 'soccer ball', 'agility ladder'],
  ['referee kit|referee set', 'referee whistle', 'stopwatch'],
  ['agility set|agility training kit', 'agility ladder', 'agility hurdles', 'training cones'],
]);

// Court, club and table sports
const net = (width, top, depth) => pair(r(10, top - 8, 7, 84 - top, wood)) + r(17, top, 62, depth, sky, 1)
  + repeat(width - 1, i => l(`M${17 + (i + 1) * 62 / width} ${top}v${depth}`, 1.8))
  + repeat(3, i => l(`M17 ${top + i * depth / 3}h62`, 2));
add('volleyball net|beach volleyball net', () => net(7, 17, 30));
add('pickleball net|portable pickleball net', () => net(10, 34, 33) + l('M8 78H26M70 78H88', 4));
add('badminton net', () => net(9, 20, 22) + place(use('shuttlecock'), 23, 41, .48));
add('shuttlecock|shuttlecocks|badminton birdies', () => rotate(-20, p('M15 23L32 61H64L81 23L70 14L60 23L48 14L36 23L25 14Z', cream)
  + l('M36 23L42 60M60 23L54 60M48 15V60M25 45H71') + r(32, 58, 32, 24, gold, 10)));
add('pickleballs|pickleball balls', () => ball(repeat(6, i => rotate(60 * i, c(48, 27, 5, moss))) + c(48, 48, 6, moss)));
add('ping pong paddle|table tennis paddle|ping pong paddles', () => pole(c(48, 34, 26, clay) + r(42, 55, 12, 30, wood)));
add('ping pong balls|table tennis balls', () => c(36, 37, 20, cream) + c(64, 58, 20, gold) + c(28, 65, 16, cream));
add('ping pong table|table tennis table', () => l('M20 57V79M76 57V79M20 76L76 56M76 76L20 56', 4)
  + p('M10 62L24 22H72L86 62Z', moss) + l('M48 22V62') + r(16, 33, 64, 12, sky));
add('tennis ball basket|tennis hopper', () => l('M27 57L69 80M69 57L27 80', 4)
  + grid(3, 2, 16, 12, () => c(32, 24, 10, gold)) + p('M15 31H81L72 59H24Z', sage) + l('M20 44H76M33 31L36 59M48 31V59M63 31L60 59'));
add('tennis ball machine', () => pair(wheel(28, 73, 8)) + r(20, 35, 56, 35, sage) + p('M15 16H81L68 35H28Z', gold) + c(48, 52, 14, ink)
  + c(48, 52, 8, cream));
add('padel racket|padel racquet', () => pole(e(48, 33, 23, 26, sky) + grid(4, 4, 8, 8, () => c(36, 21, 2, ink))));
add('racquetball racket|racquetball racquet', () => pole(p('M48 63Q5 10 48 10Q91 10 48 63Z', sage)
  + l('M34 20H62M30 30H66M35 40H61M48 10V60M39 15V46M57 15V46', 2)));
add('golf ball|golf balls', () => ball(repeat(12, i => rotate(i * 30, c(48, 23, 2, peach))) + repeat(6, i => rotate(i * 60, c(48, 35, 2, peach)))
  + c(48, 48, 2, peach)));
add('golf tees|golf tee', () => repeat(3, i => place(p('M11 19H34L26 35L22 77L18 35Z', colors[i]), i * 25, 0)));
add('putter|golf putter', () => rotate(29, l('M48 19V71', 4) + r(43, 9, 10, 25, wood) + r(22, 68, 34, 11, moss)));
add('golf driver|driver golf club', () => rotate(24, l('M48 19V70', 4) + r(43, 10, 10, 25, wood) + e(36, 71, 18, 11, sky)
  + l('M30 65L32 77')));
add('putting mat|putting green', () => p('M16 80L29 15H67L80 80Z', moss) + e(48, 26, 11, 6, ink)
  + l('M48 24V9H67L48 17M48 36V51') + c(41, 67, 8, cream));
add('golf push cart|golf trolley', () => pair(wheel(23, 68, 11)) + l('M23 68L46 32L73 68M46 32L62 13H80', 5)
  + place(use('golf clubs'), 15, 4, .7));
add('bowling ball|bowling balls', () => ball(c(34, 37, 6, ink) + c(52, 30, 6, ink) + c(49, 52, 7, ink)));
add('bowling pins|bowling pin|skittles', () => repeat(3, i => place(p('M13 75Q7 58 18 40V26Q10 10 23 10Q36 10 28 26V40Q39 58 33 75Z', cream)
  + r(16, 28, 14, 9, clay), 25 * i, i === 1 ? 0 : 6)));
add('pool cues|pool cue|billiard cues', () => pair(p('M12 74L33 12L39 14L23 78Z', wood) + l('M21 49L30 52M27 33L35 36'))
  + c(48, 65, 14, cream));
add('pool balls|billiard balls|pool triangle', () => p('M48 10L87 77H9Z', wood)
  + repeat(3, j => repeat(j + 1, i => c(48 - 9 * j + 18 * i, 32 + 16 * j, 9, colors[i + j]))));
add('pool table|billiards table', () => r(9, 17, 78, 62, wood) + r(15, 23, 66, 50, moss)
  + grid(3, 2, 33, 50, () => c(15, 23, 5, ink)) + c(32, 45, 4, cream) + place(use('pool balls'), 42, 26, .44));
add('air hockey table', () => r(8, 20, 80, 57, sky) + r(15, 27, 66, 43, cream) + l('M48 28V70M16 37V60M80 37V60')
  + c(48, 49, 10, 'none') + c(29, 41, 8, clay) + c(66, 58, 8, moss));
kits([
  ['volleyball set|volleyball kit', 'volleyball net', 'volleyball'],
  ['badminton net set|badminton kit', 'badminton net', 'badminton racket'],
  ['pickleball net set', 'pickleball net', 'pickleball paddle'],
  ['ping pong set|table tennis set', 'ping pong paddle', 'ping pong balls'],
  ['mini golf set|putting set', 'putting mat', 'putter', 'golf ball'],
  ['golf balls and tees', 'golf ball', 'golf tees'],
  ['bowling set|lawn bowling set', 'bowling pins', 'bowling ball'],
  ['billiards set|pool accessories', 'pool cues', 'pool balls'],
]);

// Fitness and home gym
const bar = d => pair(r(16, 27, 11, 42, wood) + r(27, 21, 10, 54, moss)) + l(d, 5);
const bench = () => l('M27 46V78M69 46V78M17 78H36M60 78H79', 5) + r(13, 37, 70, 13, sage);
add('barbell|barbells|olympic bar', () => bar('M9 48H87'));
add('curl bar|ez curl bar', () => rotate(-18, bar('M8 48H34L41 40L54 56L62 48H88')));
add('weight plates|weight plate|bumper plates', () => loop(24, moss) + c(48, 48, 14, wood) + c(48, 48, 6, cream) + repeat(3, i => rotate(i * 120, r(42, 28, 12, 9, sky))));
add('weight bench|workout bench', bench);
add('bench press|bench press station', () => bench() + pair(l('M19 76V17', 5)) + place(use('barbell'), 16, -6, .68));
add('squat rack|power rack', () => pair(l('M18 80V15H48M10 80H31M18 27H26M18 40H26M18 53H26', 5)) + l('M18 65H78'));
add('pull up bar|pullup bar|chin up bar', () => pair(l('M48 48H15L9 60M29 48V24H48', 5) + r(14, 42, 22, 12, wood) + r(30, 18, 18, 12, sky)));
add('dip bars|parallettes', () => pair(l('M12 77V29L40 18V66', 5) + p('M9 24L38 12L42 22L14 34Z', gold) + l('M9 77H23M33 66H46')));
add('ab roller|ab wheel', () => r(8, 43, 80, 13, wood) + e(48, 48, 20, 32, moss) + e(54, 48, 14, 31, sage)
  + r(49, 42, 39, 13, wood) + l('M65 43V55M72 43V55M79 43V55', 2));
add('push up bars|pushup handles', () => pair(l('M13 69V37L37 23V55M10 69H24M27 55H45', 6) + p('M8 32L35 16L42 26L15 43Z', sky)));
add('medicine ball|slam ball', () => c(48, 48, 33, moss) + p('M16 41Q48 21 80 41Q48 53 16 41ZM18 59Q48 45 78 59Q48 71 18 59Z', cream));
add('exercise ball|stability ball|yoga ball', () => c(48, 48, 33, sky)
  + repeat(5, i => l(`M${16 + Math.abs(i - 2) * 3} ${28 + i * 10}Q48 ${39 + i * 10} ${80 - Math.abs(i - 2) * 3} ${28 + i * 10}`, 2)));
add('yoga blocks|yoga block', () => repeat(2, i => place(p('M14 30L29 20H81L68 30V51H14Z', colors[i + 1]) + p('M68 30L81 20V41L68 51Z', wood)
  + l('M14 30H68'), 0, i * 29)));
add('yoga wheel', () => loop(21, peach) + c(48, 48, 26, 'none') + repeat(6, i => rotate(60 * i, c(48, 24, 2, wood))));
add('foam roller|massage roller', () => rotate(-26, r(12, 26, 72, 45, sage, 17) + e(69, 48, 14, 22, moss) + e(69, 48, 8, 13, cream)
  + l('M22 37H50M18 47H47M22 57H50')));
add('resistance bands|exercise bands|loop bands', () => repeat(3, i => place(e(48, 28, 35, 14, colors[i]) + e(48, 25, 27, 7, cream), 0, 19 * i)));
add('resistance tubes|resistance band with handles', () => pair(p('M9 19H39L25 44Z', sage) + r(9, 15, 30, 9, wood))
  + l('M25 44C9 92 87 92 71 44M25 44Q48 92 71 44', 4));
add('gymnastics rings|gym rings', () => pair(r(19, 12, 10, 40, wood) + c(25, 61, 17, gold) + c(25, 61, 10, cream)));
add('punching bag|heavy bag|boxing bag', () => l('M30 28L48 9L66 28M48 9V28')
  + r(27, 25, 42, 56, clay, 10) + r(27, 34, 42, 11, cream) + l('M29 68H67'));
add('speed bag|boxing speed ball', () => r(11, 13, 74, 9, wood) + l('M48 22V33', 4)
  + p('M48 30C43 42 25 44 26 60C29 88 67 88 70 60C71 44 53 42 48 30Z', clay) + e(48, 60, 9, 20, peach));
add('treadmill|walking pad', () => l('M61 68L73 22H53M68 34H40', 5) + r(56, 15, 29, 13, sky)
  + r(9, 62, 77, 17, moss, 8) + r(17, 65, 48, 9, cream));
add('stationary bike|exercise bike|spin bike', () => l('M15 78H82M25 78L33 32M69 78L63 19H76M33 38L56 58', 5)
  + r(19, 25, 24, 9, wood) + c(61, 58, 17, sage) + r(32, 52, 32, 14, sky) + l('M40 58L35 69H26'));
add('rowing machine|indoor rower', () => l('M15 78L19 60H77L82 78M66 52L58 25H45', 5)
  + r(16, 50, 25, 10, wood) + c(66, 51, 19, sky) + c(66, 51, 9, moss) + r(44, 18, 21, 12, cream));
add('elliptical|cross trainer', () => c(29, 59, 19, sage) + l('M13 78H84M28 58H72L59 16M67 78L71 26H83M24 65L60 68L44 18', 5)
  + r(42, 54, 21, 9, wood) + r(36, 63, 21, 8, gold));
add('step platform|aerobic step', () => pair(r(14, 46, 22, 27, moss) + l('M14 60H36')) + p('M8 44L23 23H77L88 44V54H8Z', sage)
  + l('M9 44H87M24 35H73M28 29H70', 2.5));
add('trampoline|rebounder', () => pair(l('M14 49V72M30 55V79', 5)) + e(48, 47, 39, 15, wood)
  + e(48, 40, 39, 16, sky) + e(48, 40, 29, 10, moss) + l('M29 40H67M48 30V50', 2));
add('balance board|wobble board', () => p('M24 52Q48 104 72 52Z', sage) + e(48, 47, 39, 13, wood)
  + e(48, 40, 39, 13, peach) + pair(e(28, 40, 8, 5, cream)));
add('pilates ring|magic circle', () => loop(28, sky) + pair(r(10, 33, 13, 31, wood, 5) + r(22, 39, 9, 19, sage)));
kits([
  ['yoga set|yoga kit', 'yoga mat', 'yoga blocks'],
  ['boxing set|boxing kit', 'punching bag', 'boxing gloves'],
  ['barbell set|weight set', 'barbell', 'weight plates'],
  ['pilates set', 'pilates ring', 'exercise ball', 'yoga mat'],
]);

// Swimming, pool and beach
const wave = l('M10 77Q17 71 25 77T41 77T57 77T73 77T87 77', 2.5);
const float = () => e(48, 53, 37, 21, gold) + e(48, 47, 37, 20, peach) + e(48, 47, 20, 9, cream);
add('pool float|swim ring|pool tube', () => float() + wave);
add('life ring|life buoy|lifebuoy', () => loop(18, cream) + repeat(4, i => rotate(45 + i * 90, p('M40 16H56V31H40Z', clay))));
add('baby pool float|baby swim float', () => p('M22 49V23Q48 5 74 23V49Z', sky) + float() + c(48, 39, 11, gold));
add('unicorn float|unicorn pool float', () => float() + p('M52 52V24L68 11L69 22L84 35L77 42L66 36V52Z', cream)
  + p('M63 19L79 8L70 25Z', gold) + c(65, 29, 2, ink));
add('duck float|duck pool float', () => float() + c(65, 30, 17, gold) + p('M72 31H88Q85 41 72 38Z', clay) + c(69, 25, 2, ink));
add('inflatable raft|pool raft', () => rotate(24, r(25, 9, 46, 78, sky, 16) + r(30, 15, 36, 17, cream, 7)
  + repeat(3, i => r(31 + i * 12, 34, 10, 45, sage, 5))));
add('beach ball|beach balls', () => c(48, 48, 33, cream) + p('M33 30Q57 60 38 79Q20 74 15 51Z', clay)
  + p('M33 30Q60 27 80 55Q72 80 52 80Q62 53 33 30Z', gold) + p('M33 30Q31 20 47 15Q66 14 77 32Z', sky) + c(33, 30, 6, cream));
add('pool noodles|pool noodle', () => repeat(3, i => place(p('M11 67L17 19Q22 12 31 19L24 72Z', colors[i])
  + e(17, 70, 7, 5, cream) + c(17, 70, 2, ink), 24 * i, 4)));
add('swim goggles|swimming goggles', () => e(48, 44, 37, 23, sky) + e(48, 44, 30, 16, cream) + pair(r(10, 39, 31, 27, gold, 10)
  + r(15, 44, 21, 17, sky, 6) + l('M21 54L25 49')) + l('M41 52Q48 46 55 52'));
add('swim cap|swimming cap', () => p('M11 65Q8 18 48 18Q86 18 85 65Q48 82 11 65Z', sky) + l('M12 57Q48 73 84 57M27 44Q27 31 40 28'));
add('kickboard|kick board|swim board', () => p('M19 77V40Q19 12 48 12Q77 12 77 40V77L48 66Z', gold) + pair(r(27, 29, 12, 22, cream, 6))
  + l('M27 60H68'));
add('swim paddles|hand paddles', () => pair(p('M15 73L8 36Q14 9 34 18L43 48L36 70Z', sage)
  + r(19, 30, 12, 28, cream) + l('M13 49H39M15 61H38')));
add('arm floaties|water wings|swim armbands', () => pair(r(10, 23, 34, 47, gold, 8) + e(27, 41, 11, 12, cream) + l('M18 60H35')));
add('wetsuit|wet suit', () => p('M18 18L38 12L48 23L58 12L78 18L87 55L75 60L64 32L71 81H54L48 51L42 81H25L32 32L21 60L9 55Z', moss)
  + l('M48 24V49M31 39H65M27 64H43M53 64H68M23 25L31 29M73 25L65 29'));
add('scuba tank|dive tank', () => r(40, 9, 16, 18, wood) + l('M49 13H68V21') + r(27, 21, 42, 61, sky, 14)
  + r(26, 38, 44, 13, gold) + r(29, 69, 38, 12, moss));
add('dive weights|weight belt', () => e(48, 47, 38, 19, wood) + e(48, 42, 29, 10, cream)
  + repeat(4, i => r(13 + 18 * i, 51 - Math.abs(i - 1.5) * 5, 16, 24, sky)));
add('dive buoy|marker buoy', () => r(34, 12, 28, 59, clay, 13) + r(34, 31, 28, 18, cream) + l('M48 71V80M35 15L25 11') + wave);
add('kiddie pool|inflatable pool|paddling pool', () => repeat(3, i => e(48, 61 - i * 11, 39, 17, colors[i + 1])) + e(48, 39, 31, 10, sky)
  + l('M31 39H54'));
add('pool slide|inflatable slide', () => l('M14 69L23 19H45L36 69M18 49H38M20 33H42', 4)
  + p('M27 21Q52 12 59 42Q63 56 85 54V68Q57 73 47 49Q42 35 27 35Z', gold) + wave);
add('pool skimmer|pool leaf net', () => rotate(38, l('M48 44V86', 5) + r(22, 14, 52, 36, sky, 10) + l('M30 23H66M30 36H66M38 15V47M48 15V47M58 15V47', 2)));
add('pool basketball hoop', () => place(use('basketball hoop'), 10, 0, .78) + place(float(), 0, 10));
add('pool volleyball net', () => place(use('volleyball net'), 4, 6, .9) + pair(e(18, 71, 10, 8, gold)) + wave);
add('pool lounge chair|float lounger', () => p('M8 64L15 18Q38 13 43 56H84V72H10Z', sage) + r(11, 18, 28, 14, gold)
  + l('M38 63H78M49 56V71M66 56V71') + wave);
add('diving rings|pool rings', () => repeat(3, i => place(loop(24, colors[i]), 6 + 20 * i, 8 + 12 * i, .5)) + wave);
kits([
  ['snorkeling set|snorkeling kit', 'snorkel', 'swim fins'],
  ['scuba gear|scuba set', 'scuba tank', 'snorkel', 'swim fins'],
  ['swimming kit|swim set', 'swim cap', 'swim goggles'],
  ['swim training set', 'kickboard', 'swim paddles', 'swim fins'],
  ['pool toys|pool toy set', 'pool noodles', 'diving rings', 'beach ball'],
  ['pool basketball set', 'pool basketball hoop', 'basketball'],
  ['pool volleyball set', 'pool volleyball net', 'volleyball'],
  ['swim float set', 'pool float', 'arm floaties'],
]);

// Outdoor play, sand and snow
add('sand bucket|beach pail|sand pail', () => p('M15 32H81L71 79H25Z', gold) + r(11, 26, 74, 10, clay)
  + l('M21 36C20 4 76 4 75 36M29 46H67M32 69H64'));
add('sand shovel|beach shovel|sand spade', () => rotate(32, l('M48 25V62', 6)
  + r(32, 10, 32, 20, cream) + p('M27 48H69V68Q48 90 27 68Z', clay) + l('M48 48V68')));
add('sand castle mold|sand molds|sandcastle molds', () => p('M14 75L17 25H26V35H36V25H43V35H53V25H61V35H71V25H79L82 75Z', gold)
  + p('M38 75V61Q48 45 58 61V75Z', cream) + l('M48 31V10L62 16L48 21'));
add('sand sifter|sand sieve', () => pair(r(9, 38, 16, 14, wood)) + e(48, 50, 33, 22, gold) + e(48, 43, 31, 19, sky)
  + grid(5, 3, 9, 8, () => c(30, 35, 2, moss)));
add('bodyboard|boogie board', () => rotate(24, p('M24 82V27Q25 13 48 13Q71 13 72 27V82Q48 69 24 82Z', sky)
  + p('M24 28L48 47L72 28V42L48 61L24 42Z', gold) + l('M63 22C86 18 77 56 84 62')));
add('skimboard|skim board', () => rotate(32, p('M48 9C13 26 19 71 48 86C77 71 83 26 48 9Z', wood)
  + p('M29 52L48 30L67 52L48 44Z', cream) + l('M38 62L48 57L58 62')));
add('beach tent|beach sun shelter', () => p('M9 75Q10 14 51 17Q83 19 86 75Z', gold)
  + p('M12 73Q22 30 42 31Q63 34 65 73Z', sky) + l('M49 17Q70 28 71 75M12 75H86'));
add('beach mat|beach blanket|picnic blanket', () => p('M11 38L61 15L85 57L32 78Z', cream)
  + l('M20 34L42 74M38 25L61 66M51 21L75 61M18 50L68 28M25 64L77 43')
  + repeat(7, i => l(`M${32 + 8 * i} ${78 - 3.2 * i}l3 5`, 2.4)));
add('frisbee|flying disc|flying disk', () => rotate(-17, e(48, 53, 39, 20, wood) + e(48, 45, 39, 20, gold)
  + e(48, 44, 30, 13, cream) + e(48, 44, 17, 8, sage)));
add('disc golf basket', () => l('M48 13V80M25 80H71M24 22L35 58M36 22L42 58M60 22L54 58M72 22L61 58')
  + r(18, 13, 60, 11, gold) + p('M16 51H80L72 64H24Z', sky));
add('bocce set|bocce balls|petanque set', () => grid(2, 2, 32, 31, (i, j) => c(31, 31, 16, i === 0 ? sage : clay) + l('M19 23Q31 33 43 23', 2))
  + c(48, 48, 8, cream));
add('cornhole board|cornhole boards|bean bag toss', () => p('M10 77L30 15H70L86 77Z', wood)
  + p('M10 77L30 15H70L59 77Z', gold) + e(47, 31, 10, 8, ink) + p('M23 71L39 45L53 71Z', cream));
add('cornhole bags|cornhole bean bags', () => grid(2, 2, 31, 28, (i, j) => p('M17 22Q34 28 45 20L44 46Q30 41 18 46Z', colors[i + j * 2]) + l('M21 39H35', 2)));
add('ring toss|ring toss game', () => p('M11 62L21 54L78 68L70 78ZM17 74L76 54L84 62L26 80Z', wood)
  + r(43, 21, 10, 45, gold) + e(48, 48, 21, 7, 'none') + e(48, 41, 26, 10, 'none'));
add('croquet mallet|croquet mallets', () => rotate(-23, l('M48 14V68', 6) + r(42, 10, 12, 24, sage)
  + r(20, 58, 56, 20, wood) + l('M30 59V78M66 59V78')));
add('croquet set|croquet', () => l('M13 63V43Q26 25 39 43V63M52 54V25Q66 9 80 25V54')
  + place(use('croquet mallet'), 10, 12, .8) + c(20, 70, 10, clay) + c(40, 72, 9, sage));
add('skis|downhill skis|pair of skis', () => pair(p('M20 81L26 19Q30 4 42 13L35 81Z', gold)
  + r(27, 37, 10, 17, moss) + l('M23 65H36M25 27H40')));
add('ski poles|ski pole', () => pair(l('M23 20L37 82M23 69L45 65', 4)
  + p('M14 12L25 10L31 33L19 35Z', sage) + l('M16 14Q6 33 19 33')));
add('ski boots|ski boot', () => p('M17 14H49L51 48L78 60Q86 67 83 79H15Z', sky)
  + r(13, 70, 73, 11, wood) + repeat(3, i => r(28, 21 + i * 13, 26, 8, gold, 2)) + l('M58 54L51 65'));
add('ski helmet|snowboard helmet', () => p('M14 50Q8 13 46 13Q80 13 83 49L64 51L50 78H30Z', sage)
  + r(38, 32, 48, 19, sky, 9) + c(34, 58, 10, cream) + l('M28 31L37 24M41 28L50 21M59 37L52 45'));
add('snow tube|snow tubing tube', () => l('M67 35Q66 7 85 19L79 24')
  + e(48, 55, 38, 22, sky) + e(48, 48, 38, 22, moss) + e(48, 48, 22, 12, cream) + pair(r(14, 40, 11, 16, gold)));
add('snow saucer|saucer sled', () => c(48, 48, 35, clay) + c(48, 48, 25, peach)
  + pair(r(15, 36, 9, 24, cream)) + l('M32 60Q48 75 64 60'));
add('hockey puck|hockey pucks', () => r(16, 42, 64, 24, ink, 9) + e(48, 61, 32, 11, ink) + e(48, 40, 32, 14, moss)
  + e(48, 40, 24, 9, sage));
add('hockey goal|hockey net', () => p('M10 67L25 24H74L86 67Z', sky)
  + l('M21 67L34 24M35 67L46 24M48 67L58 24M62 67L70 24M17 46H79M14 57H83', 2)
  + p('M21 76V22H79V76H71V30H29V76Z', clay));
kits([
  ['beach toys|sand toys|sand bucket set', 'sand bucket', 'sand shovel', 'sand castle mold'],
  ['beach set|beach kit', 'beach tent', 'beach ball', 'beach mat'],
  ['bodyboarding kit', 'bodyboard', 'swim fins'],
  ['disc golf set|disc golf', 'disc golf basket', 'frisbee'],
  ['cornhole set|cornhole', 'cornhole board', 'cornhole bags'],
  ['ski set|ski equipment', 'skis', 'ski poles', 'ski boots'],
  ['hockey set|street hockey set', 'hockey goal', 'hockey stick', 'hockey puck'],
  ['ice hockey gear', 'ice skates', 'hockey stick', 'hockey puck'],
]);

// Camping, travel and trails
const caseHandle = () => l('M36 28V12H60V28', 5);
const luggage = (face, wheels = true) => caseHandle() + (wheels ? pair(wheel(29, 76, 6)) : '')
  + r(19, 23, 58, 51, sage, 9) + face;
add('suitcase|suitcases|luggage|travel suitcase', () => luggage(pair(r(28, 23, 9, 51, wood)) + r(41, 40, 14, 11, gold)));
add('carry on|carry on bag|carry on suitcase', () => luggage(r(25, 42, 46, 25, cream, 7)
  + l('M25 34H70M32 51H64M60 51V58')));
add('hard shell suitcase|spinner suitcase|hardside luggage', () => luggage(repeat(5, i => r(26 + i * 10, 31, 5, 35, sky, 2))));
add('travel trunk|steamer trunk', () => r(9, 21, 78, 56, wood, 9) + r(8, 33, 80, 11, peach) + pair(r(18, 21, 11, 56, gold))
  + r(40, 35, 16, 16, cream));
add('duffel bag|duffle bag|gym bag', () => l('M28 42Q48 -8 68 42', 5)
  + r(9, 33, 78, 42, peach, 17) + pair(r(26, 32, 9, 43, wood)) + r(38, 47, 20, 18, sage));
add('garment bag|suit bag|dress bag', () => l('M47 21Q62 9 48 8L42 12') + p('M16 79V33L48 19L80 33V79Z', sage)
  + l('M48 20V77M32 27L48 49L64 27M53 40V49'));
add('packing cubes|packing organizers', () => repeat(3, i => place(r(13, 21, 64, 23, colors[i], 8) + l('M17 29H71M62 29V36', 2), i * 3, i * 18)));
add('toiletry bag|toiletry kit|wash bag', () => r(18, 23, 60, 56, wood, 10) + r(27, 13, 14, 36, cream)
  + r(48, 19, 16, 35, sky) + r(15, 42, 66, 36, sage) + l('M23 53H73M35 53V62'));
add('hanging toiletry bag|hanging organizer', () => l('M48 22Q61 8 48 8L41 13') + r(19, 22, 58, 58, peach)
  + repeat(3, i => r(25, 28 + 16 * i, 46, 13, cream) + l(`M28 ${33 + 16 * i}h37`, 2)));
add('travel pillow|neck pillow', () => p('M45 63Q26 38 48 35Q70 38 51 63C46 84 77 89 82 60C93 1 3 1 14 60C19 89 50 84 45 63Z', sky)
  + l('M19 52Q26 11 61 27M28 69L34 71M62 71L68 69'));
add('sleep mask|eye mask|travel mask', () => e(48, 43, 37, 23, wood) + e(48, 43, 27, 16, cream)
  + p('M10 45Q12 32 48 37Q84 32 86 45Q85 87 48 60Q11 87 10 45Z', sky) + pair(l('M20 51Q30 61 40 51')));
add('luggage tags|luggage tag|baggage tag', () => pair(e(29, 25, 10, 13, wood) + p('M11 73L16 34L29 27L40 37V78Z', gold)
  + r(20, 40, 15, 28, cream) + l('M24 51H31M24 58H30', 2)));
add('luggage cart|suitcase cart', () => l('M24 74L39 15H56M25 74H83', 5) + r(39, 32, 37, 35, peach)
  + l('M50 32V22H65V32M47 39V60M67 39V60') + wheel(26, 71, 11));
add('luggage scale|suitcase scale', () => r(11, 16, 74, 30, sage, 14) + r(29, 22, 38, 17, cream)
  + l('M48 46V68Q61 65 59 74Q49 86 39 74M37 30H57', 4));
add('passport holder|passport cover|travel wallet', () => r(23, 13, 50, 68, wood) + c(48, 44, 16, gold)
  + e(48, 44, 7, 16, 'none') + l('M32 44H64M36 67H60'));
add('fanny pack|waist pack|belt bag', () => e(48, 37, 39, 19, wood) + e(48, 37, 30, 12, cream)
  + p('M11 40H85L72 67Q48 79 24 67Z', sage) + l('M23 49H71M58 49V58'));
add('dome tent|family tent', () => p('M9 75C9 0 87 0 87 75Z', moss)
  + p('M17 75Q42 3 64 75Z', cream) + l('M43 41V75M40 20Q70 31 75 75M9 75H87'));
add('backpacking tent|hiking tent', () => p('M8 73L28 24L67 17L88 65L48 76Z', sage)
  + p('M8 73L28 24L48 76Z', gold) + p('M17 73L28 39L38 75Z', cream) + l('M67 17L48 76M65 45L76 42'));
add('tent stakes|tent pegs|tent pins', () => repeat(3, i => place(p('M9 77L23 16H37V25H29L16 75Z', sky)
  + l('M20 32L29 34'), i * 24, 0)));
add('tent poles|tent pole', () => repeat(3, i => place(p('M13 74L25 14L34 16L22 76Z', wood)
  + l('M22 34L30 36M17 56L25 58'), 23 * i, 0)));
add('rain fly|camp tarp|camping tarp', () => l('M14 25V78M83 25V78M45 12V65', 4)
  + p('M9 25L44 12L87 25L52 50Z', sage) + l('M44 12L52 50M52 50L65 78'));
add('camping pillow|inflatable pillow', () => p('M12 31Q9 17 23 23Q48 29 73 23Q87 17 84 31Q79 48 84 65Q87 79 73 73Q48 67 23 73Q9 79 12 65Q17 48 12 31Z', sage)
  + e(48, 48, 23, 11, cream) + c(71, 64, 4, wood));
add('camping stool|tripod stool', () => l('M18 37L74 80M78 37L22 80M48 48V79', 5) + p('M10 25H86L48 52Z', gold) + c(48, 58, 5, wood));
add('camp table|camping table', () => l('M14 44L78 78M82 44L18 78M14 79H83', 4)
  + p('M8 44L20 22H76L88 44Z', wood) + r(8, 44, 80, 8, sage) + l('M28 24L22 43M42 24V43M55 24V43M69 24L75 43', 2));
add('camp shower|solar shower|portable shower', () => r(11, 17, 43, 50, moss, 12) + r(20, 23, 25, 8, cream)
  + l('M37 67C48 98 90 73 75 32', 4) + p('M66 39Q55 33 77 21L84 33Z', sky) + l('M64 43L59 52M71 43L67 56'));
add('camping toilet|portable toilet|camp toilet', () => r(19, 40, 58, 40, sky, 8) + e(48, 38, 33, 16, cream)
  + e(48, 38, 23, 9, moss) + l('M24 61H72M42 69H54'));
add('camp saw|folding saw', () => p('M9 69L53 31L78 14L83 24L62 47L56 43L57 51L49 48L43 57L35 60L26 70Z', sky)
  + p('M12 69L54 35L64 46L21 81Z', wood) + c(52, 46, 5, cream));
add('camping headlamp|headlamp|head torch', () => e(48, 41, 38, 20, wood) + e(48, 41, 30, 12, cream)
  + r(14, 42, 68, 21, moss) + c(48, 54, 21, sky) + c(48, 54, 14, gold) + l('M41 52L47 46'));
kits([
  ['camping set|camping kit', 'dome tent', 'camping cot', 'camping stool'],
  ['tent repair kit|tent hardware', 'tent stakes', 'tent poles'],
  ['travel comfort kit|travel sleep kit', 'travel pillow', 'sleep mask'],
  ['luggage set|suitcase set', 'suitcase', 'carry on'],
]);

// Nursery and early years
const bottle = () => r(28, 31, 40, 50, cream, 10) + p('M33 25Q32 17 41 17Q48 4 55 17Q64 17 63 25Z', peach)
  + r(26, 24, 44, 12, sky) + l('M30 46H45M30 55H40M30 64H45M30 73H40', 2.6);
add('baby bottle|baby bottles|feeding bottle', bottle);
add('bottle warmer|baby bottle warmer', () => place(bottle(), 12, 1, .75) + r(18, 42, 60, 38, sky, 12)
  + c(48, 61, 11, cream) + l('M48 61L51 55M14 15Q6 24 14 34M82 15Q90 24 82 34'));
add('bottle drying rack|baby bottle rack', () => r(8, 66, 80, 14, sage)
  + repeat(3, i => place(l('M24 68V23', 4) + r(13, 17, 22, 35, sky, 9) + r(16, 47, 16, 10, cream), i * 24, 0)));
add('baby bottle sterilizer|bottle sterilizer', () => r(19, 22, 58, 48, sky, 13) + r(30, 14, 36, 10, wood)
  + place(bottle(), 14, 21, .5) + place(bottle(), 36, 21, .5) + r(15, 56, 66, 24, sage) + c(48, 68, 7, cream));
add('pacifier|dummy|soother', () => e(48, 31, 12, 20, peach) + e(48, 43, 35, 16, sky) + c(48, 62, 17, gold)
  + c(48, 62, 9, cream) + r(34, 38, 28, 14, wood));
add('teether|teething ring|teething toy', () => loop(20, peach) + repeat(9, i => rotate(i * 40, c(48, 19, 8, colors[i % 6]))));
add('rattle|baby rattle|rattles', () => rotate(30, r(41, 42, 14, 33, wood) + c(48, 33, 23, gold)
  + r(25, 27, 46, 11, sky) + e(48, 75, 13, 9, clay) + l('M35 27V38M48 27V38M61 27V38')));
add('baby bib|bibs|bib', () => p('M34 12C22 51 74 51 62 12Q82 18 79 52Q78 81 48 81Q18 81 17 52Q14 18 34 12Z', sage)
  + p('M21 56Q48 63 75 56Q72 79 48 79Q24 79 21 56Z', cream));
add('sippy cup|training cup|toddler cup', () => pair(r(11, 35, 19, 26, gold, 9) + r(17, 42, 10, 11, cream))
  + p('M23 29H73L67 79H29Z', sky) + r(20, 23, 56, 12, sage) + p('M34 23L39 12H57L62 23Z', gold));
add('baby spoons|toddler spoons', () => repeat(3, i => place(r(20, 34, 10, 44, colors[i], 5) + e(25, 26, 10, 14, cream), 23 * i, 0)));
add('baby plate|divided plate|toddler plate', () => c(48, 48, 35, sage) + c(48, 48, 28, cream) + l('M20 48H76M48 20V48', 5));
add('nursing pillow|feeding pillow', () => p('M44 63C44 91 9 82 9 49C9 2 87 2 87 49C87 82 52 91 52 63Q48 57 44 63Z', peach)
  + e(48, 49, 14, 16, cream) + pair(l('M23 43Q28 28 39 27', 2)));
add('diapers|diaper|nappies', () => p('M12 20H84L81 51Q67 55 63 77H33Q29 55 15 51Z', cream)
  + r(12, 21, 72, 12, sky) + pair(r(15, 36, 19, 10, sage) + l('M24 50Q37 58 39 73', 2)));
add('cloth diapers|cloth nappies|reusable diapers', () => p('M12 20H84L81 48Q60 56 68 76H28Q36 56 15 48Z', sage)
  + pair(p('M13 23H40V42H15Z', cream) + c(31, 33, 4, wood)) + l('M41 70Q48 63 55 70'));
add('baby wipes|wipes', () => r(11, 35, 74, 42, sky, 8) + r(23, 39, 50, 17, cream)
  + p('M35 47L21 23L36 13L52 21L72 16L61 47Z', cream) + l('M16 67H80M41 31L48 43'));
add('changing pad|diaper changing mat|changing mat', () => r(17, 15, 62, 66, sky, 9)
  + pair(r(17, 15, 12, 66, sage, 6)) + r(26, 45, 44, 10, wood) + r(42, 43, 12, 14, cream));
add('changing table|diaper changing table', () => r(16, 27, 64, 53, wood) + repeat(2, i => r(23, 35 + 20 * i, 50, 17, cream) + c(48, 43 + 20 * i, 3, gold))
  + r(11, 17, 74, 14, sage) + l('M15 17V9M81 17V9', 4));
add('diaper pail|nappy bin', () => r(24, 24, 48, 56, cream, 10) + r(20, 19, 56, 16, sky, 7)
  + r(31, 11, 34, 11, sage) + r(33, 65, 30, 11, wood) + l('M28 43H68'));
add('potty|potty chair|training potty', () => r(21, 17, 54, 42, sky, 14) + p('M18 48H78L84 78H12Z', moss)
  + e(48, 49, 32, 14, cream) + e(48, 49, 20, 8, sky) + l('M34 27H62'));
add('potty seat|toilet training seat', () => pair(r(9, 32, 18, 30, gold, 9) + r(15, 39, 7, 16, cream))
  + e(48, 48, 29, 35, sky) + e(48, 48, 15, 20, cream));
add('booster seat|child booster seat', () => p('M16 44L24 25H72L80 44V71H16Z', sage) + r(12, 57, 72, 20, sky)
  + pair(r(12, 30, 17, 28, moss) + r(10, 27, 23, 12, cream)) + r(35, 62, 26, 9, gold));
add('baby bouncer|bouncer seat', () => l('M12 78H84L56 41M20 78L37 58', 5)
  + p('M15 28Q15 8 35 12Q53 15 67 48Q84 66 58 67H34Z', sage)
  + l('M24 26L51 52L46 29M28 53H68') + r(40, 47, 16, 12, gold));
add('playpen|play yard|baby playpen', () => p('M10 28L48 13L86 28V65L48 80L10 65Z', sky)
  + p('M10 28L48 13L86 28L48 43Z', cream) + l('M48 43V80M29 36V72M67 36V72M10 34L48 49L86 34', 3));
add('baby play gym|baby activity gym|play gym', () => e(48, 70, 39, 11, sky)
  + l('M16 68Q48 -46 80 68M27 70Q48 -36 69 70', 4) + l('M34 26V44M48 15V37M62 26V44')
  + c(34, 48, 6, gold) + c(62, 48, 6, sage) + c(48, 37, 7, clay));
add('crib mobile|baby mobile|cot mobile', () => l('M48 10V24M14 37L48 24L82 37M20 35V60M48 24V51M76 35V60')
  + c(20, 65, 10, sky) + p('M48 42L62 57L48 72L34 57Z', gold) + p('M76 54L87 76H65Z', peach));
add('stacking rings|ring stacker', () => r(42, 13, 12, 62, wood) + repeat(5, i => r(13 + 5 * i, 67 - 11 * i, 70 - 10 * i, 13, colors[i], 7)));
add('stacking cups|nesting cups', () => repeat(4, i => place(p('M13 77H83L79 59H17Z', colors[i]) + l('M16 73H79'), 5 * i, 8 - 7 * i, 1 - i * .105)));
add('shape sorter|shape sorting toy', () => r(15, 27, 66, 52, sage) + r(11, 20, 74, 11, wood) + c(33, 54, 10, gold)
  + p('M48 65L61 41L74 65Z', clay) + r(23, 9, 21, 11, sky));
kits([
  ['bottle feeding set', 'baby bottle', 'baby bib'],
  ['toddler feeding set|baby feeding set', 'baby plate', 'sippy cup', 'baby spoons'],
  ['diapers and wipes|diaper kit', 'diapers', 'baby wipes'],
  ['bath toys|baby bath toys', 'toy boat', 'stacking cups'],
]);

export default drawings;
