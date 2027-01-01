import { p, r, e, c, l, g, sage, moss, cream, gold, peach, wood, sky, clay, ink } from './shapes';
import recreation from './recreation';
import play from './play';

// Store geometry as recipes so importing the catalog does not render the artwork.
const catalog = [];
const add = (name, render) => catalog.push([name, render]);
const mirror = body => body + g('translate(96 0) scale(-1 1)', body);
const turn = (angle, body) => g(`rotate(${angle} 48 48)`, body);
const move = (x, y, body, scale = 1) => g(`translate(${x} ${y}) scale(${scale})`, body);
const repeat = (count, part) => Array.from({ length: count }, (_, i) => part(i)).join('');
const row = (count, x, y, part) => repeat(count, i => move(i * x, i * y, part(i)));
const radial = (count, part) => repeat(count, i => turn(i * 360 / count, part));
const tones = [sage, gold, sky, clay, wood, peach];
const wheel = (x, y, size = 9) => c(x, y, size, ink) + c(x, y, size * .56, cream);
const ring = (x, y, n, fill = gold) => c(x, y, n, fill) + c(x, y, n * .62, cream);
const path = (name, color, outer, lines, accent) => add(name, () =>
  p(outer, color) + (lines ? l(lines, 2.6) : '') + (accent ? accent() : ''));
const twins = (name, color, outer, lines, accent) => add(name, () =>
  mirror(p(outer, color) + l(lines, 2.5) + (accent ? accent() : '')));

// Resolve reusable parts only on first use. A kit depicts the items listed together.
let parts;
function art(name) {
  if (!parts) {
    parts = new Map();
    for (const entries of [play, recreation, catalog]) {
      for (const [names, render] of entries) parts.set(names.split('|')[0], render);
    }
  }
  return parts.get(name)();
}
function kits(...rows) {
  for (const [name, large, small, third] of rows) {
    add(name, () => third
      ? move(2, 2, art(large), .67) + move(43, 8, art(small), .52) + move(30, 42, art(third), .52)
      : move(1, 1, art(large), .78) + move(36, 33, art(small), .59));
  }
}

// Bike security, carrying and storage
path('bike lock|bicycle lock|u lock', sky, 'M21 66V34C21 2 75 2 75 34V66H64V34C64 17 32 17 32 34V66Z', '',
  () => r(12, 57, 72, 23, moss) + c(49, 68, 7, cream) + l('M49 66V71'));
add('bike cable lock|cable lock', () => ring(44, 43, 30, moss) + ring(44, 43, 18, sage)
  + l('M55 42Q74 47 69 66H37', 6) + r(24, 59, 34, 18, gold) + l('M32 60V75M40 60V75M48 60V75'));
add('bike chain lock|chain lock', () => radial(8, r(34, 14, 28, 14, sky, 7) + r(39, 19, 18, 4, cream))
  + r(31, 56, 34, 25, clay) + c(48, 67, 5, gold));
path('folding bike lock|folding lock', sage, 'M18 73L11 33L34 12H65L85 33L74 73H63L72 36L61 24H38L24 37L30 73Z',
  'M16 35H24M35 13L38 24M61 24L65 13M73 35H84', () => r(17, 61, 60, 18, wood) + r(41, 64, 14, 11, sky));
add('bike stand|floor bike stand', () => l('M11 78H85M21 65H76M19 77L34 54V25Q46 10 46 26V51L39 78M56 77L65 54V25Q77 10 77 26V52L68 77', 5));
path('wall bike rack|bike wall mount', wood, 'M16 13H33V55H70V40H83V68H33V80H16Z', 'M25 20V25M25 68V73M34 49L40 55',
  () => r(33, 47, 39, 12, sage));
add('vertical bike rack|bike storage tower', () => l('M15 78H81M48 77V12M19 22H77M19 47H77', 6)
  + mirror(r(14, 15, 13, 15, sky) + r(14, 40, 13, 15, sky)) + r(30, 72, 36, 9, wood));
add('wheel truing stand|bike wheel truing stand', () => mirror(l('M22 36V75M22 49H37', 6) + r(15, 31, 14, 15, wood))
  + r(13, 70, 70, 11, moss) + e(48, 40, 10, 31, cream) + e(48, 40, 5, 24, sky) + l('M24 36H72'));
add('bike trainer|indoor bike trainer', () => l('M13 77L32 24H64L83 77M17 76H80M32 24L42 34M64 24L54 34', 5)
  + r(31, 53, 34, 17, sky) + wheel(48, 61, 14) + mirror(r(20, 18, 16, 13, sage)));
add('bike rollers|cycling rollers', () => mirror(r(15, 11, 9, 70, moss)) + row(3, 0, 24, () => r(20, 15, 56, 12, sky, 6) + l('M29 16V26M67 16V26')));
path('bike child seat|child bike seat|baby bike seat', sky, 'M13 13H36L48 44H78L70 78H53L54 61H27Z',
  'M19 22L30 47L45 52M37 34H61V44M30 67H52', () => r(49, 69, 29, 11, wood));
path('saddle bag|bike saddle bag', sage, 'M12 24H84L75 61L47 77L22 66Z', 'M24 24V14H36V24M60 24V14H72V24M17 48H79',
  () => r(37, 38, 22, 21, gold));
path('bike frame bag|triangle bike bag', moss, 'M9 21H87L39 78Z', 'M20 30H68L40 63M27 21V13H39V21M62 21V13H74V21',
  () => r(36, 28, 9, 17, gold));
add('handlebar bag|bike handlebar bag', () => r(11, 29, 74, 46, sage, 16) + mirror(r(21, 25, 11, 51, wood)
  + l('M27 27V17H36V28')) + r(38, 44, 20, 17, cream));
path('bike trunk bag|rear rack bag', peach, 'M9 69L17 29H69L86 69Z', 'M31 29V17H55V29M14 41H74M16 77H78',
  () => r(24, 49, 43, 15, sage));
add('bike bottle cage|water bottle cage', () => l('M35 16V68Q47 84 63 67L74 27M25 26L34 57H66M26 39H70', 6)
  + r(21, 15, 10, 62, moss) + c(26, 24, 2, cream) + c(26, 66, 2, cream));
path('cycling bottle|bike water bottle', sky, 'M29 22H67V34L61 41L67 49V79H29V49L35 41L29 34Z',
  'M30 54H66M30 67H66', () => r(25, 16, 46, 11, moss) + r(41, 9, 14, 9, gold));
add('bike mirror|handlebar mirror', () => l('M25 73L65 57V35', 6) + e(57, 29, 23, 18, sky)
  + l('M44 33L55 21M56 33L64 24') + ring(23, 70, 11, wood));
path('bike kickstand|bicycle kickstand', sky, 'M19 23L33 12L49 27L77 74L65 78L35 36Z', 'M49 42L59 36M63 67L73 62',
  () => c(34, 26, 8, wood) + r(58, 72, 26, 9, moss));
add('bike reflector|bike reflectors', () => mirror(r(11, 23, 32, 48, wood, 12) + r(16, 28, 22, 38, gold, 9)
  + l('M19 45L32 33M19 57L35 41M23 63L35 52M27 23V15M27 71V79', 2)));
kits(
  ['bike lock set', 'bike lock', 'bike cable lock'],
  ['bike light reflector kit|bike visibility kit', 'bike reflector', 'bike light'],
  ['bike touring bags|bikepacking bags', 'bike frame bag', 'handlebar bag', 'saddle bag'],
  ['bike bottle and cage', 'cycling bottle', 'bike bottle cage'],
  ['bike touring rack set', 'bike cargo rack', 'bike panniers'],
);

// Bike components and maintenance
add('bike light|bike headlight|bicycle headlight', () => r(14, 23, 59, 34, moss) + e(69, 40, 16, 21, gold)
  + e(70, 40, 10, 15, cream) + r(20, 17, 22, 8, wood) + ring(35, 67, 14, sky));
add('bike tail light|rear bike light', () => r(25, 13, 46, 67, ink, 15) + r(31, 18, 34, 55, clay, 11)
  + row(3, 0, 15, () => c(48, 30, 5, cream)));
add('bike computer|cycling computer', () => r(22, 12, 52, 68, moss, 10) + r(28, 18, 40, 44, cream)
  + l('M34 45Q48 21 62 45M48 43L55 30M35 53H60M32 71H39M56 71H63') + c(48, 43, 3, clay));
path('bike phone mount|handlebar phone holder', sky, 'M21 13H75V27H65V66H75V81H21V66H31V27H21Z',
  'M35 14V24M61 14V24M34 68V80M62 68V80', () => r(36, 27, 24, 39, moss) + c(48, 46, 7, gold));
add('bike fork|bicycle fork', () => l('M48 13V35M25 79V36H71V79', 7) + r(20, 30, 56, 13, gold)
  + mirror(r(19, 48, 12, 26, sky) + c(25, 76, 5, wood)));
add('bike spokes|wheel spokes', () => row(5, 10, 0, () => l('M12 72L40 15H44', 2.3) + r(9, 67, 7, 12, sky, 2)));
add('bike hub|wheel hub', () => r(9, 40, 78, 16, wood) + r(25, 30, 46, 36, moss)
  + mirror(e(25, 48, 11, 30, sky)) + e(71, 48, 6, 18, sage) + r(68, 42, 18, 12, wood));
add('bike crankset|crank set', () => ring(36, 38, 26, sky) + l('M36 38L71 73', 10) + wheel(36, 38)
  + r(58, 68, 28, 12, wood));
add('bike derailleur|rear derailleur', () => l('M25 54L64 74L77 61L41 32M31 18L65 38', 7)
  + wheel(25, 54, 16) + wheel(65, 70, 12) + r(20, 13, 34, 25, sky) + c(30, 25, 6, gold));
path('bike brake lever|bicycle brake lever', sky, 'M15 22H48L84 67L76 75L42 44H15Z',
  'M46 39Q40 66 18 66', () => ring(26, 32, 15, wood));
twins('bike brake pads|bicycle brake pads', moss, 'M11 25L38 17L42 68L16 77Z', 'M18 35L33 31M20 47L34 43M21 59L35 55');
add('bike brake rotor|bike disc rotor', () => ring(48, 48, 34, sky) + radial(6, p('M44 48L39 21L49 22L53 48Z', wood)
  + c(48, 20, 2, cream)) + c(48, 48, 9, cream));
add('brake cable|bike brake cable', () => ring(47, 47, 30, ink) + l('M27 24L65 10H80M68 65L43 81H12')
  + r(9, 76, 17, 9, wood) + r(61, 8, 19, 10, sky));
path('chain tool|bike chain breaker', wood, 'M23 28H73V45H60V78H36V45H23Z', 'M48 13V44M14 13H82M40 54H56M40 64H56',
  () => r(13, 24, 22, 19, sky) + r(61, 24, 22, 19, sky));
path('chain whip|cassette whip', sage, 'M13 73L62 17L78 31L26 82Z', 'M37 46L54 61',
  () => row(5, 3, 9, () => ring(69, 32, 6, wood)));
add('spoke wrench|spoke key', () => ring(48, 48, 32, sky) + radial(8, r(44, 12, 8, 13, cream, 1)));
add('bike chain cleaner|chain scrubber', () => r(10, 32, 76, 41, sky, 9) + l('M27 32V19H68V32M9 52H87')
  + row(3, 23, 0, () => ring(25, 52, 10, gold)));
path('bike chain lube|chain lubricant', gold, 'M26 77V40L40 29H56L70 40V77Z', 'M27 50H70M27 65H70',
  () => r(36, 22, 24, 13, wood) + p('M42 22L48 8L54 22Z', sky));
add('mini bike pump|hand bike pump', () => turn(35, r(39, 39, 18, 45, sage) + r(44, 15, 8, 26, sky)
  + r(33, 9, 30, 11, wood) + l('M39 50H57M39 72H57M57 79H70')));
add('bike patch kit|tire patches', () => r(12, 24, 49, 47, cream) + row(2, 0, 21, () => row(2, 21, 0, () => ring(26, 37, 9, clay)))
  + p('M64 36H84L80 79H68Z', sky) + r(68, 22, 12, 14, gold));
kits(
  ['bike light set|bike lights', 'bike light', 'bike tail light'],
  ['bike brake kit', 'bike brake rotor', 'bike brake pads'],
  ['bike drivetrain tools', 'chain tool', 'chain whip'],
  ['bike cleaning set', 'bike chain cleaner', 'bike chain lube'],
  ['roadside bike kit', 'mini bike pump', 'bike patch kit', 'bike tire levers'],
);

// Skating and scooters
const skate = (name, deck, wheels) => add(name, () => p(deck, sage) + wheels() + l('M32 50H63'));
skate('skateboard deck|skate deck', 'M8 36Q13 18 28 31H68Q83 18 88 36V59Q82 75 66 64H30Q12 74 8 59Z',
  () => mirror(r(22, 38, 12, 19, wood)));
skate('electric skateboard|motorized skateboard', 'M8 33L26 41H70L87 33V44L72 53H24L8 44Z',
  () => mirror(wheel(22, 62, 12)) + r(36, 53, 24, 15, gold));
skate('caster board|wave board', 'M14 21L40 36H56L82 21Q94 48 82 66L56 56H40L14 66Q3 48 14 21Z',
  () => mirror(wheel(23, 67)) + r(40, 37, 16, 19, gold));
skate('fingerboard|finger skateboard', 'M10 31Q48 49 86 31L81 47Q48 61 15 47Z',
  () => mirror(wheel(28, 60, 9)) + l('M43 13V29M55 16V31', 6));
add('skateboard trucks|skate trucks', () => row(2, 0, 34, () => r(13, 25, 70, 10, sky) + r(32, 15, 32, 26, wood) + c(48, 28, 7, cream)));
add('skateboard wheels|skate wheels', () => row(2, 0, 33, () => row(2, 33, 0, () => ring(31, 31, 15, gold) + c(31, 31, 5, sky))));
add('skate bearings|skateboard bearings', () => ring(48, 48, 34, sky) + radial(10, c(48, 21, 5, wood)) + ring(48, 48, 18, sage));
add('skate tool|skateboard tool', () => l('M13 29H83M48 29V78', 9) + mirror(r(10, 19, 18, 20, gold)) + r(37, 61, 22, 18, sky));
path('skate ramp|quarter pipe', wood, 'M11 75Q52 74 62 17H85V75Z', 'M35 74L84 44H54M61 18H87M69 30V76');
path('jump ramp|launch ramp', gold, 'M10 73L73 23H85V73Z', 'M31 68L74 36V68ZM48 55V69M76 24V34');
add('grind rail|skate rail', () => l('M10 33H86M22 33V74M74 33V74M10 74H34M62 74H86', 6) + r(10, 27, 76, 11, sky));
path('inline skates|rollerblades', sky, 'M17 13H46L53 37L76 42L84 58H14Z', 'M19 22H45M23 31H47M43 41L56 37M51 50L65 41M13 60H83',
  () => row(4, 18, 0, () => wheel(21, 70)));
twins('skate guards|blade guards', sage, 'M12 76L24 13L40 17L28 80Z', 'M22 25L37 29M19 39L35 43M16 54L32 58M13 67L29 70');
twins('wrist guards|skate wrist guards', sky, 'M17 75L9 33L16 14H34L41 38L35 76Z', 'M14 32H39M15 58H36M19 66H34M26 22V51');
twins('elbow pads|skating elbow pads', moss, 'M12 25L30 16L43 36L37 72L22 78L10 56Z', 'M14 28L34 24M15 61L36 67', () => e(26, 44, 11, 14, cream));
path('skate helmet|skateboard helmet', gold, 'M14 54C9 6 87 6 82 54L66 63H31Z', 'M27 56L40 78H56L71 58M29 34L32 29M44 30L46 24M59 31L62 28',
  () => r(38, 74, 20, 8, wood));
add('electric scooter|e scooter', () => mirror(wheel(22, 68, 12)) + l('M22 62H53L74 66L61 18H46', 6)
  + r(24, 56, 34, 14, moss) + r(55, 17, 13, 21, sky) + l('M44 13H67'));
add('three wheel scooter|toddler scooter', () => wheel(18, 68) + l('M16 62H70V21H47', 6)
  + r(46, 14, 36, 10, wood) + r(24, 57, 56, 12, gold) + wheel(60, 70) + wheel(78, 70));
add('scooter wheels|kick scooter wheels', () => mirror(wheel(26, 52, 18) + c(26, 52, 5, wood) + l('M12 52H40M26 38V66')));
path('hoverboard|self balancing scooter', sky, 'M13 33H39L48 42L57 33H83V64H57L48 55L39 64H13Z', 'M27 42H37M27 50H37M59 42H69M59 50H69',
  () => mirror(r(9, 25, 15, 48, ink)));
kits(
  ['skateboard starter set', 'skateboard', 'skate helmet'],
  ['skateboard hardware kit', 'skateboard trucks', 'skateboard wheels', 'skate tool'],
  ['skate pads|skate protection set', 'elbow pads', 'wrist guards'],
  ['rollerblade set', 'inline skates', 'wrist guards'],
  ['mini skate park', 'skate ramp', 'grind rail', 'jump ramp'],
);

// Court and field accessories
add('tennis net|portable tennis net', () => mirror(r(9, 22, 9, 57, wood)) + p('M18 28Q48 36 78 28V68H18Z', sky)
  + row(9, 6, 0, () => l('M24 33V68', 1.6)) + l('M18 42H78M18 51H78M18 60H78M18 30Q48 38 78 30', 2));
path('tennis bag|racket bag', sage, 'M10 28Q34 2 82 46Q95 74 61 76L17 63Z', 'M19 41L74 62M38 24Q64 9 70 39M26 46L24 55');
path('tennis racket cover|racquet cover', sky, 'M14 78L24 53C18 19 68 2 80 24Q95 57 45 66L32 83Z', 'M27 58L41 68M28 63L45 42Q58 19 73 26');
add('tennis strings|racket strings', () => ring(43, 46, 31, gold) + ring(43, 46, 16, sage)
  + l('M47 44Q86 35 76 78M67 30Q85 29 85 66', 2.5) + r(11, 34, 15, 26, cream));
add('tennis overgrip|racket grip tape', () => e(36, 59, 25, 18, sage) + r(11, 35, 50, 23, moss) + e(36, 35, 25, 15, sage)
  + e(36, 35, 13, 7, cream) + p('M57 43L83 30V58L51 72Z', sage));
path('tennis ball tube|tennis ball collector', sky, 'M30 12H66V80H30Z', 'M30 19H66M30 73H66', () => row(3, 0, 18, () => c(48, 28, 9, gold)));
add('court markers|flat cones|disc cones', () => row(4, 0, -10, i => e(48, 66, 36, 10, tones[i])
  + p('M12 66L36 54H60L84 66Z', tones[i]) + e(48, 54, 12, 4, cream)));
add('referee flags|linesman flags', () => mirror(l('M12 17L21 80', 5) + p('M12 17L38 13L43 44L16 48Z', gold)
  + p('M12 17L25 15L27 30L14 32ZM27 30L40 28L43 44L29 46Z', clay)));
add('corner flags|soccer corner flag', () => row(3, 22, 0, i => l('M16 15V76', 4) + p('M16 15L38 24L16 36Z', tones[i + 1]) + r(10, 74, 14, 6, wood)));
add('football kicking tee|kicking tee', () => p('M13 63L27 34L38 52H58L69 34L83 63Z', clay) + e(48, 64, 36, 12, wood)
  + e(48, 63, 23, 6, peach));
path('football shoulder pads|shoulder pads', sky, 'M10 41Q8 17 33 17L48 36L63 17Q88 17 86 41L71 45V74H25V45Z',
  'M25 45Q15 29 34 24M71 45Q81 29 62 24M48 36V74M34 45H62M34 57H62');
path('sports mouthguard|mouth guard', peach, 'M15 16H32V44C32 66 64 66 64 44V16H81V45C81 94 15 94 15 45Z',
  'M16 27H32M16 41H32M25 63L37 54M48 60V76M59 54L71 63M64 41H81M64 27H81');
path('tackling dummy|football tackle dummy', sage, 'M36 12H60V26L76 35L65 53V81H31V53L20 35L36 26Z',
  'M36 26H60M31 55H65M34 69H63M39 37V47M57 37V47');
path('practice jersey|training bib|pinnie', gold, 'M13 33L21 12H36Q48 34 60 12H75L83 33L71 43V79H25V43Z',
  'M25 19V43M71 19V43M25 65H71M25 72H71');
add('water bottle carrier|team bottle rack', () => row(4, 17, 0, i => r(15, 32, 15, 38, tones[i], 6) + r(18, 23, 9, 11, wood))
  + l('M34 38V13H62V38') + r(11, 50, 74, 26, moss) + l('M22 59H74M22 67H74'));
add('soccer rebounder|rebound net', () => p('M11 72L25 16H82L68 72Z', sky) + l('M82 16L87 72H68M20 31H78M17 45H74M14 59H70M39 16L25 72M53 16L39 72M67 16L53 72'));
add('basketball rim|basketball ring', () => r(30, 14, 36, 20, wood) + p('M18 40H78L64 75H32Z', cream)
  + l('M21 43L58 75M41 45L68 65M75 43L38 75M55 45L28 65', 2) + e(48, 36, 36, 12, clay) + e(48, 36, 28, 7, cream));
add('basketball rack|ball rack', () => mirror(l('M13 75V16', 5) + wheel(16, 75, 6))
  + row(2, 0, 28, () => row(3, 21, 0, () => c(27, 26, 10, clay) + l('M22 18Q31 26 22 34', 2)) + r(10, 36, 76, 8, wood)));
add('sports scoreboard|flip scoreboard', () => r(10, 22, 76, 51, moss) + mirror(r(16, 28, 29, 38, cream) + l('M24 20V32M37 20V32'))
  + c(31, 49, 6, clay) + c(60, 41, 4, sky) + c(67, 56, 4, sky));
add('racquetball balls|squash balls', () => c(40, 40, 25, sky) + c(62, 61, 20, moss) + l('M23 38Q24 27 36 24M51 58Q53 52 59 51'));
kits(
  ['tennis set|tennis equipment', 'tennis net', 'tennis racket', 'tennis ball'],
  ['racket care kit', 'tennis strings', 'tennis overgrip'],
  ['flag football kit', 'flag football belts', 'football', 'training cones'],
  ['football protective gear', 'football shoulder pads', 'lacrosse helmet'],
  ['football kicking set', 'goal posts', 'football kicking tee', 'football'],
);

// Lawn games and targets
const target = () => c(48, 48, 34, sage) + c(48, 48, 25, cream) + c(48, 48, 16, clay) + c(48, 48, 8, gold);
add('dartboard|dart board', () => target() + radial(12, l('M48 14V39', 2)));
add('darts|dart set', () => row(3, 23, 0, i => p('M15 12H37L30 36H20Z', tones[i]) + l('M25 16V78') + r(20, 36, 10, 23, wood)));
add('archery target|bullseye target', target);
add('target stand|archery stand', () => l('M11 79L48 13L85 79M48 13V78M19 54H77', 5) + move(14, 0, target(), .7));
path('toy bow|archery bow', wood, 'M18 14Q91 30 75 83Q96 22 18 14Z', 'M18 14L75 83M17 74L75 19M62 19H75V33');
add('quiver|arrow quiver', () => row(3, 12, 0, i => p('M25 8L37 14V29L25 23Z', tones[i]) + l('M31 15V48'))
  + p('M23 32H66L57 81H30Z', wood) + l('M27 43H63M64 43Q92 54 58 73'));
add('lawn darts|yard darts', () => row(2, 33, 0, i => p('M20 44L14 16L31 24L43 16L38 44Z', tones[i])
  + l('M29 20V67', 4) + e(29, 67, 11, 13, gold)));
path('horseshoes|horseshoe set', sky, 'M15 15H33V45C33 67 63 67 63 45V15H81V45C81 94 15 94 15 45Z',
  'M14 21H34M62 21H82M22 34V38M74 34V38M29 58L32 61M67 58L64 61');
add('horseshoe stakes|horseshoe game poles', () => mirror(p('M20 19H32V59L26 80L20 59Z', sky) + r(15, 14, 22, 9, wood)));
add('ladder toss|ladder golf', () => mirror(l('M22 16V78M9 78H35', 5))
  + row(3, 0, 21, i => r(18, 16, 60, 7, tones[i])) + l('M31 37Q39 26 46 50') + c(31, 37, 5, clay) + c(46, 50, 5, gold));
add('ladder toss bolas|ladder golf balls', () => row(2, 0, 32, i => l('M22 31Q48 7 74 31', 4)
  + mirror(c(22, 31, 11, tones[i]))));
add('washer toss|washers game', () => p('M11 40L54 14L85 39L44 67Z', sage) + p('M11 40L44 67L85 39V56L44 81L11 56Z', wood)
  + ring(46, 39, 12, sky) + ring(71, 70, 8, gold));
add('kubb|viking chess', () => mirror(row(2, 0, 28, () => r(13, 20, 15, 26, wood)))
  + p('M37 18L42 26L48 13L54 26L59 18V78H37Z', gold) + l('M38 35H58M38 60H58'));
add('giant dice|yard dice', () => p('M12 32L48 13L84 32L48 52Z', gold) + p('M12 32L48 52V81L12 62Z', peach)
  + p('M48 52L84 32V62L48 81Z', wood) + c(48, 32, 4, ink) + mirror(c(25, 48, 4, ink) + c(36, 64, 4, ink)) + c(61, 47, 4, ink));
path('hopscotch mat|hopscotch game', sage, 'M37 80V65H18V52H37V38H18V25H37V11H59V25H78V38H59V52H78V65H59V80Z',
  'M37 25H59M37 38H59M37 52H59M37 65H59M48 25V38M48 52V65');
add('tetherball|tetherball set', () => l('M40 13V75M40 13L71 44', 4) + e(40, 74, 29, 7, moss)
  + c(70, 48, 15, gold) + l('M61 37Q76 48 61 59', 2));
add('tug of war rope|tug rope', () => ring(48, 48, 28, wood) + ring(48, 48, 15, gold)
  + l('M11 31L22 44M85 73L68 64M21 56L70 39', 6) + p('M43 36L61 58L43 67Z', clay));
add('bottle bash|disc toss game', () => mirror(l('M20 78V34', 4) + r(9, 34, 22, 7, wood)
  + p('M15 34V21L18 12H22L25 21V34Z', sage)) + e(48, 52, 19, 6, gold));
add('giant bubble wand|bubble wands', () => mirror(l('M17 78L25 21', 5)) + l('M25 21Q48 14 71 21Q48 93 25 21', 2.4)
  + c(49, 37, 10, sky) + c(56, 15, 6, sky));
add('roundnet set|spike ball set', () => mirror(l('M19 56V76M33 64V80', 5)) + e(48, 50, 37, 16, gold)
  + l('M15 46L71 62M32 35L83 51M74 40L27 62M43 35L18 56') + c(62, 21, 11, clay));
kits(
  ['dartboard set', 'dartboard', 'darts'],
  ['archery set', 'archery target', 'toy bow', 'quiver'],
  ['horseshoe game', 'horseshoes', 'horseshoe stakes'],
  ['lawn dart set', 'lawn darts', 'diving rings'],
  ['yard game set', 'ring toss', 'cornhole board', 'cornhole bags'],
);

// Conditioning and gymnastics
add('adjustable dumbbell|adjustable dumbbells', () => mirror(row(3, 9, 0, i => r(10, 29 - i * 5, 9, 38 + i * 10, tones[i])))
  + r(37, 42, 22, 12, sky) + r(11, 73, 74, 8, wood));
add('dumbbell rack|weight rack', () => mirror(l('M14 78L43 15', 6)) + row(3, -5, 20, i =>
  r(27 - i * 4, 24, 42 + i * 17, 7, wood) + move(35, 14 - i * 4, art('dumbbells'), .27 + .08 * i)));
add('trap bar|hex bar', () => p('M10 41H24L36 17H60L72 41H86V55H72L60 79H36L24 55H10Z', sky)
  + p('M31 48L41 26H55L65 48L55 70H41Z', cream) + l('M41 34V62M55 34V62'));
add('barbell collars|weight clamps', () => mirror(ring(26, 56, 17, moss) + p('M14 43L21 17H34L32 41Z', gold)));
path('weight lifting belt|lifting belt', wood, 'M9 36Q48 18 87 36V65Q48 78 9 65Z', 'M10 46H87M10 58H87',
  () => r(34, 38, 28, 26, gold) + r(40, 44, 16, 14, cream));
twins('ankle weights|wrist weights', moss, 'M11 23H42V72H11Z', 'M18 24V71M26 24V71M34 24V71',
  () => r(9, 41, 35, 13, wood));
path('weighted vest|weight vest', sage, 'M23 12H36L48 30L60 12H73V31L82 39V77H14V39L23 31Z',
  'M48 29V77M15 62H81', () => row(4, 15, 0, () => r(20, 38, 11, 21, wood)));
add('battle ropes|battle rope', () => mirror(l('M21 73C50 62 9 54 30 41Q49 32 38 15', 7)
  + r(13, 60, 14, 20, sage)) + r(31, 10, 34, 10, wood));
path('weight sled|push sled', sky, 'M9 66H87L79 78H17Z', 'M23 66V16M73 66V16M48 65V24',
  () => row(3, 0, 8, i => r(32, 40, 32, 8, tones[i])));
add('weighted sandbag|workout sandbag', () => r(10, 30, 76, 39, moss, 16) + mirror(r(21, 29, 10, 41, wood))
  + l('M25 28V18H71V28M36 49H60', 5));
add('gym timer|interval timer', () => r(13, 20, 70, 56, wood) + r(23, 12, 16, 9, gold) + r(57, 12, 16, 9, clay)
  + mirror(c(32, 48, 14, cream)) + l('M32 39V48L39 52M62 38V48L55 45'));
add('gymnastics balance beam|balance beam', () => mirror(l('M24 46L10 72H39L24 46', 5)) + r(8, 28, 80, 20, peach)
  + l('M10 36H86'));
add('gymnastics bar|horizontal bar', () => mirror(l('M20 15V78M10 78H35M20 44L36 78', 5))
  + r(13, 11, 70, 10, wood) + mirror(r(13, 36, 14, 11, gold)));
path('gymnastics mat|tumbling mat', sky, 'M10 46L64 20L86 46L32 74L10 61Z', 'M10 46L32 61L86 34M32 61V74M25 39L45 54M42 31L61 46');
add('gymnastics ribbon|ribbon wand', () => l('M19 79L49 49', 5)
  + p('M49 49C6 49 11 8 49 14C90 20 79 58 57 62L83 75L68 80L43 61C90 33 43 7 30 31Q24 45 49 49Z', clay));
add('hula hoop|hoop', () => ring(48, 48, 35, sky) + radial(8, p('M44 13H52V26H44Z', gold)));
path('vaulting box|plyo box|plyometric box', wood, 'M15 27L57 16L81 31V70L41 81L15 65Z',
  'M15 27L41 42V81M41 42L81 31', () => r(52, 47, 18, 7, ink));
add('stretch strap|yoga strap', () => ring(38, 47, 27, sage) + ring(38, 47, 15, moss)
  + p('M47 72L75 22L86 28L58 79Z', sage) + r(66, 25, 18, 14, gold));
add('yoga bolster|round yoga pillow', () => turn(-26, r(13, 23, 64, 50, peach, 15) + e(70, 48, 15, 25, clay)
  + l('M21 25Q9 48 21 71M65 39H74V57H65')));
add('pilates reformer|reformer', () => l('M12 75V50L22 38H79V67M28 67V78M82 40V14H68', 4)
  + r(9, 49, 78, 14, wood) + r(28, 37, 39, 15, moss) + l('M34 38V29M58 38V29'));
kits(
  ['yoga props', 'yoga bolster', 'stretch strap', 'yoga blocks'],
  ['weight lifting kit', 'weight lifting belt', 'barbell collars'],
  ['home gym weights', 'adjustable dumbbell', 'kettlebell'],
  ['gymnastics set', 'gymnastics bar', 'gymnastics mat'],
  ['sled training kit', 'weight sled', 'weight plates'],
);

// Climbing and alpine equipment
path('carabiner|climbing carabiner', sky, 'M16 47C2 16 39 1 57 22L80 55C90 78 65 87 50 76ZM26 42L57 67Q78 76 68 59L48 28Q28 11 26 42Z',
  'M33 58L42 47M43 67L52 57');
add('quickdraw|climbing quickdraw', () => move(3, 2, art('carabiner'), .55) + move(39, 39, art('carabiner'), .55)
  + p('M29 41L41 28L66 54L53 67Z', sage));
add('climbing rope|dynamic rope', () => ring(42, 45, 30, clay) + ring(42, 45, 17, gold)
  + r(19, 19, 17, 21, moss) + l('M48 45C88 50 89 64 77 78', 6));
add('rope bag|climbing rope bag', () => move(11, 3, art('climbing rope'), .8) + p('M13 44Q48 52 83 44L74 79H22Z', sage)
  + l('M24 43L32 67M72 43L64 67'));
add('belay device|climbing belay device', () => l('M21 37Q48 117 75 37', 5) + r(16, 19, 64, 35, sky, 12)
  + mirror(r(25, 27, 17, 19, cream, 7)));
add('figure eight descender|figure 8 descender', () => ring(48, 33, 23, sky) + ring(48, 67, 15, sky));
add('climbing harness|rock climbing harness', () => mirror(ring(28, 61, 18, wood) + l('M21 36L32 48', 5))
  + r(10, 17, 76, 22, sage) + r(36, 21, 24, 13, gold));
path('chalk bag|climbing chalk bag', gold, 'M19 28H77L70 77H26Z', 'M26 38H70M29 56H49V72H29M67 40V63',
  () => e(48, 27, 30, 12, moss) + e(48, 26, 20, 7, cream));
path('climbing shoes|rock shoes', sage, 'M11 29L31 42L43 24L59 48L85 59Q78 75 52 75L15 63Z',
  'M13 54L56 65L83 63M34 47L46 33M43 53L54 43M57 57L64 51');
add('climbing holds|rock wall holds', () => row(2, 0, 34, j => row(2, 33, 0, i =>
  p('M16 23L28 13L45 18L42 34L23 42L15 33Z', tones[i + 2 * j]) + c(30, 26, 4, cream))));
add('bouldering pad|crash pad', () => turn(-16, r(17, 17, 62, 62, moss, 6) + r(22, 21, 52, 53, sky)
  + l('M48 21V74M33 39V55M62 39V55', 5)));
add('climbing helmet|mountaineering helmet', () => p('M12 56Q12 13 48 13Q84 13 84 56Q48 70 12 56Z', clay)
  + l('M22 58L39 80H57L74 58M29 28L26 36M44 22V30M59 25L63 34') + r(16, 42, 64, 8, cream));
path('ice axe|mountaineering axe', sky, 'M11 26L43 16L82 28L68 37L49 28L36 80L26 76L38 28Z', 'M32 58L40 61M29 67L38 70M46 17L54 28');
twins('crampons|ice cleats', sky, 'M12 17H40L38 64L32 78L27 65L19 78L14 65Z', 'M12 26H40M12 53H38M20 26L34 53M34 26L20 53');
add('ice screw|ice screws', () => turn(36, r(40, 25, 16, 57, sky) + ring(48, 20, 12, wood)
  + row(6, 0, 7, () => l('M38 40L58 35', 2))));
path('avalanche shovel|backcountry shovel', sky, 'M12 52L32 41L57 66L43 82H14Z', 'M28 65L68 23M20 61L34 75',
  () => p('M58 20L67 10L84 26L72 37Z', gold));
add('ski bag|snowboard bag', () => turn(-35, r(9, 30, 78, 33, moss, 12) + l('M32 30V18H65V30M16 45H80M25 31V63M70 31V63')));
add('ski boot bag|boot bag', () => p('M14 77L20 23H56L82 55V77Z', sky) + l('M29 23V13H49V23M53 23L52 77M20 48H51M27 59H44'));
add('ski goggles case|goggle case', () => r(10, 23, 76, 52, sage, 21) + r(18, 29, 60, 38, cream, 17)
  + p('M22 39H74L70 56H56L48 50L40 56H26Z', sky));
twins('snowboard bindings|board bindings', wood, 'M13 16L39 24V71L16 78Z', 'M18 24L33 29M20 65H34', () => r(9, 39, 34, 14, sky));
kits(
  ['rock climbing gear|climbing kit', 'climbing harness', 'climbing rope', 'carabiner'],
  ['belay kit', 'carabiner', 'belay device'],
  ['bouldering kit', 'bouldering pad', 'climbing shoes', 'chalk bag'],
  ['mountaineering kit', 'ice axe', 'crampons', 'climbing helmet'],
  ['ski luggage set', 'ski bag', 'ski boot bag'],
);

// Angling
const hook = l('M48 12V62C48 88 17 82 17 63V48L27 57', 4);
add('fishing hooks|fish hook|fishing hook', () => move(12, 0, hook + c(48, 16, 6, sky)));
add('treble hook|treble hooks', () => mirror(hook) + c(48, 13, 5, gold));
add('fishing line|line spool', () => r(19, 21, 51, 50, sky) + row(6, 0, 6, () => l('M20 30H69', 2))
  + r(13, 15, 63, 11, wood) + r(13, 66, 63, 11, wood) + l('M69 40Q85 47 86 70', 2));
add('fishing reel|spinning reel', () => l('M29 24H72L83 40V56M32 32L17 14M9 14H29', 5) + ring(43, 49, 28, sage)
  + l('M43 49L69 68H81', 5) + c(80, 68, 6, gold));
add('fly reel|fly fishing reel', () => ring(48, 48, 32, wood) + radial(8, c(48, 23, 3, cream))
  + r(30, 10, 36, 8, sky) + l('M48 48L67 62', 4) + c(67, 62, 5, clay));
add('bobbers|fishing floats|fishing bobber', () => mirror(l('M27 14V78', 4) + e(27, 47, 17, 22, cream)
  + p('M10 47Q12 25 27 25Q42 25 44 47Z', clay)));
add('fishing weights|sinkers', () => row(3, 24, 0, () => ring(24, 25, 7, sky) + p('M24 33Q2 73 24 77Q46 73 24 33Z', sky)));
add('fishing lure|fishing lures|crankbait', () => p('M9 35Q28 5 74 29L86 47L71 40Q41 66 9 35Z', gold)
  + c(25, 32, 5, cream) + l('M31 24L42 38M45 22L56 35M41 49V66Q32 79 26 65L23 59M72 42V58Q69 73 57 61'));
add('spinnerbait|spinner lure', () => turn(27, hook + e(48, 34, 15, 21, gold) + l('M46 14L38 40M53 25L48 47')));
add('fishing flies|fly fishing flies', () => row(3, 0, 21, i => p('M15 15L43 24L15 32L21 24Z', tones[i])
  + l('M42 24H72Q86 12 70 13M52 18V30M60 18V30', 2) + c(41, 24, 4, wood)));
add('fly box|fishing fly box', () => r(10, 17, 76, 60, moss) + r(15, 23, 66, 48, cream)
  + move(20, 24, art('fishing flies'), .55) + r(39, 69, 18, 11, gold));
add('bait bucket|minnow bucket', () => p('M14 32H82L73 77H23Z', sky) + l('M18 31Q48 -8 78 31M26 43H71M29 66H67')
  + r(11, 25, 74, 11, wood) + p('M28 55L39 49Q57 41 66 55Q55 65 39 60Z', cream));
add('rod holder|fishing rod holder', () => turn(28, r(33, 15, 30, 42, sky) + e(48, 15, 15, 6, ink)
  + l('M48 56V84M42 84H54', 5)));
add('fishing rod rack|rod stand', () => row(4, 17, 0, () => l('M19 12V75') + r(14, 49, 10, 24, wood))
  + r(8, 70, 80, 10, moss) + r(9, 34, 78, 9, gold));
add('fish scale|fishing scale', () => ring(48, 18, 10, wood) + c(48, 43, 23, sky) + c(48, 43, 16, cream)
  + l('M48 43L56 34M48 66V76Q34 83 36 72'));
path('fishing vest|fly vest', sage, 'M17 20L36 11L48 41L60 11L79 20L71 41L79 79H17L25 41Z',
  'M48 40V79M30 37H39M57 37H66', () => mirror(r(23, 49, 20, 21, gold) + l('M23 58H43')));
twins('fishing waders|chest waders', moss, 'M18 12H31V29H48V43L42 66H27L19 51Z', 'M24 42H47M28 58H41',
  () => p('M27 60H43V78H9L12 69L27 67Z', wood));
add('crab trap|crab pot|lobster trap', () => p('M10 72V45Q24 15 49 22Q77 13 86 42V72Z', sage)
  + l('M10 45H86M10 59H86M24 31V72M39 22V72M56 22V72M71 24V72') + e(48, 45, 15, 11, ink));
add('cast net|casting net', () => p('M48 14L12 69Q48 84 84 69Z', sky)
  + l('M48 14L31 75M48 14V77M48 14L65 75M27 46H69M19 58H77') + ring(48, 14, 6));
add('ice auger|ice fishing auger', () => l('M48 80V29H30V13H61', 5) + r(49, 9, 23, 10, gold)
  + row(3, 0, 13, () => p('M25 46L71 33V43L25 56Z', sky)));
kits(
  ['fishing starter set', 'fishing rod', 'tackle box', 'fishing reel'],
  ['fly fishing kit', 'fly reel', 'fly box', 'fishing vest'],
  ['crabbing kit', 'crab trap', 'bait bucket'],
  ['fishing terminal tackle', 'fishing hooks', 'fishing weights', 'bobbers'],
  ['ice fishing kit', 'ice auger', 'fishing rod'],
);

// Watercraft and marine accessories
const wave = () => l('M10 77Q17 71 25 77T41 77T57 77T73 77T87 77', 2.5);
const boat = (name, deck) => add(name, () => deck() + p('M9 48H87L73 69H23Z', sage) + l('M18 58H78') + wave());
boat('sailboat|sailing dinghy', () => p('M48 9V48H15ZM55 20V48H81Z', cream) + l('M48 9L62 15H48'));
boat('fishing boat|bass boat', () => r(20, 34, 24, 15, wood) + l('M27 34L12 12M31 34L44 14M45 48L54 25H66V48', 4));
boat('rowboat|rowing dinghy', () => l('M36 48H60M15 30L79 68M16 66L79 30', 4)
  + p('M12 22L34 30L24 40L10 32ZM83 22L62 30L72 40L86 32Z', gold));
boat('motorboat|speedboat', () => p('M22 48L35 24H53L73 48Z', sky) + l('M44 25V46M30 36H63M18 45V27'));
boat('pontoon boat', () => r(15, 17, 66, 10, wood) + l('M21 27V48M75 27V48M14 37H81M35 37V48M55 37V48'));
boat('jet ski|personal watercraft', () => p('M18 48L25 34H52L59 22L80 48Z', clay) + l('M63 33L48 21H37', 5));
const hull = (name, color, seat, fittings) => add(name, () => turn(28,
  p('M48 7Q81 34 63 83H33Q15 34 48 7Z', color) + seat() + l(fittings, 2.4)));
hull('tandem kayak|double kayak', gold, () => row(2, 0, 26, () => e(48, 32, 10, 12, moss)), 'M39 76H57');
hull('fishing kayak|angler kayak', sage, () => r(35, 29, 26, 19, cream) + c(48, 63, 10, wood), 'M31 30L17 21M65 39L75 21');
hull('inflatable kayak', clay, () => e(48, 50, 13, 30, sky), 'M37 39H59M36 52H60M39 68H57');
add('inflatable boat|rubber dinghy', () => r(10, 25, 76, 43, sage, 20) + e(48, 38, 36, 19, moss)
  + e(48, 38, 23, 10, sky) + l('M30 58V67M66 58V67M23 42L49 34') + wave());
add('kayak cart|canoe cart', () => mirror(wheel(22, 63, 14)) + l('M21 63L65 27M75 63L31 27M32 46H63', 5)
  + mirror(r(15, 21, 26, 12, gold)));
add('kayak seat|canoe seat', () => r(22, 12, 52, 45, moss, 11) + p('M22 53H74L86 77H10Z', sage)
  + l('M25 49L12 38M71 49L84 38M33 27H63M33 37H63M28 65H68'));
add('kayak spray skirt|spray deck', () => e(48, 56, 37, 23, moss) + p('M23 53L30 23H66L73 53Q48 68 23 53Z', sky)
  + e(48, 23, 18, 8, ink) + l('M48 58V76'));
path('kayak paddle|double paddle', wood, 'M8 17L16 9L36 25L35 32L64 61L72 60L87 79L79 87L60 72L61 65L32 35L25 36Z',
  'M14 15L28 29M68 68L81 81');
add('canoe paddle|sup paddle|single paddle', () => turn(37, l('M48 15V65M37 13H59', 5)
  + p('M48 43L63 57L60 82H36L33 57Z', gold) + l('M48 48V72')));
add('oars|boat oars', () => mirror(move(4, 5, art('canoe paddle'), .91)));
add('boat anchor|anchor', () => ring(48, 20, 11, sky) + l('M48 31V77M27 39H69M16 57Q48 96 80 57', 6)
  + mirror(p('M12 50L32 54L17 68Z', sky)));
path('boat fender|dock bumper', cream, 'M26 65V27L39 15H57L70 27V65L57 79H39Z',
  'M27 29H69M27 63H69M36 35V57M48 35V57M60 35V57', () => ring(48, 16, 7, sky));
add('dock line|mooring rope', () => e(43, 51, 32, 24, wood) + e(43, 52, 22, 14, cream)
  + l('M27 49C35 14 45 14 66 26Q91 32 82 65', 5) + ring(75, 70, 9, wood));
add('outboard motor|boat motor', () => r(31, 13, 49, 28, moss, 10) + l('M32 30H12M39 37V64M51 37V73', 6)
  + p('M39 58H57L64 73H39Z', sky) + e(68, 66, 5, 15, wood));
kits(
  ['kayaking kit', 'inflatable kayak', 'kayak paddle'],
  ['canoe transport kit', 'canoe', 'kayak cart'],
  ['boat mooring kit', 'boat fender', 'dock line', 'boat anchor'],
  ['kayak fishing kit', 'fishing kayak', 'fishing rod', 'fishing net'],
  ['dinghy set', 'inflatable boat', 'oars'],
);

// Surf, swim and water play
const board = (name, edge, top, fittings) => add(name, () => turn(34, p(edge, top) + fittings()));
const wake = 'M32 14Q48 6 64 14L68 75Q48 88 28 75Z';
const strap = () => r(35, 22, 26, 14, cream) + r(34, 56, 28, 14, cream) + l('M43 23V35M53 23V35M43 57V69M53 57V69');
board('wakeboard|wake board', wake, sky, strap);
board('kneeboard|knee board', 'M48 10Q78 15 69 77H27Q18 15 48 10Z', gold,
  () => r(33, 29, 30, 37, sage, 11) + r(25, 42, 46, 13, wood));
board('kiteboard|kite board', 'M25 15L48 20L71 15L67 44L71 81L48 75L25 81L29 44Z', clay,
  () => strap() + r(36, 43, 24, 7, ink));
board('foil board|hydrofoil board', 'M29 18Q43 4 57 18L57 72H29Z', sage,
  () => l('M56 42H76M76 26V62', 5) + r(35, 24, 15, 36, gold));
add('windsurf board|windsurfer', () => p('M44 10L18 55L52 67ZM48 13L81 48L56 61Z', gold)
  + l('M35 29L62 32M26 42L77 46', 2) + e(48, 69, 38, 7, sky) + wave());
twins('water skis|waterskis', sky, 'M17 78L20 26Q26 4 39 14L35 78Z', 'M21 25L38 28M20 64H35', () => r(21, 37, 16, 17, gold));
add('towable tube|boat tube', () => e(49, 56, 36, 21, clay) + e(49, 44, 36, 19, gold) + e(49, 43, 19, 10, moss)
  + l('M24 27V20H37V27M60 27V20H73V27M47 67L15 83', 4));
add('water ski rope|wakeboard rope', () => ring(59, 47, 25, wood) + p('M15 26L51 50L15 73Z', cream)
  + r(10, 21, 13, 55, moss));
add('surf leash|surfboard leash', () => ring(47, 47, 30, gold) + l('M42 42Q82 23 83 51M19 58L35 72', 4)
  + r(10, 57, 33, 20, moss) + r(68, 38, 17, 27, wood));
add('surfboard fins|surf fin set', () => row(3, 23, 7, i => p('M10 59Q28 41 27 15Q42 31 37 59Z', tones[i]) + r(10, 57, 27, 8, wood)));
add('board bag|surfboard bag', () => turn(31, p('M29 77Q22 30 48 9Q74 30 67 77L48 85Z', moss)
  + l('M32 39L66 34M30 52L68 47M48 13V77M68 33Q87 42 68 61')));
add('paddle board pump|sup pump', () => r(22, 27, 26, 46, sage) + l('M35 27V12M12 13H58M14 77H59M47 58C89 93 86 17 67 26V45', 5)
  + c(35, 34, 10, cream) + l('M35 34L40 30'));
add('swim buoy|open water buoy', () => e(48, 56, 32, 17, clay) + r(29, 35, 39, 12, wood) + l('M35 36V27H61V36M61 28Q87 5 86 31') + wave());
add('pull buoy|swim pull buoy', () => p('M13 28C22 7 39 19 48 25C63 12 86 11 84 47C86 82 64 81 48 68C33 81 7 89 13 28Z', sky)
  + l('M28 19V77M67 18V77M40 28V68M56 27V68'));
add('swim training belt|aqua belt', () => l('M10 36H86M10 61H86', 5) + row(4, 18, 0, i => r(14, 25, 15, 48, tones[i], 7)));
add('dive sticks|pool diving sticks', () => row(4, 17, 0, i => r(16, 14, 11, 60, tones[i], 5) + r(14, 64, 15, 13, wood)));
add('water polo ball|waterpolo ball', () => c(48, 48, 32, gold) + l('M17 40Q46 59 79 40M18 54Q46 70 78 54M24 27Q48 42 72 27M42 16V80') + wave());
add('pool ladder|swimming pool ladder', () => mirror(l('M11 36V21Q21 7 28 20V76', 5))
  + row(3, 0, 16, () => r(25, 26, 46, 8, sky)) + wave());
add('pool brush|swimming pool brush', () => l('M48 62V13', 6) + r(13, 51, 70, 14, sage)
  + row(10, 7, 0, () => l('M16 66V77')));
add('water slide mat|slip and slide', () => p('M25 17H65L86 72L10 80Z', sky)
  + l('M28 24L18 75M59 24L77 71M17 55L75 50') + e(46, 21, 24, 9, gold));
kits(
  ['surfing kit', 'surfboard', 'surf leash', 'surfboard fins'],
  ['water skiing kit', 'water skis', 'water ski rope'],
  ['wakeboarding kit', 'wakeboard', 'water ski rope'],
  ['inflatable sup kit', 'paddle board', 'paddle board pump', 'canoe paddle'],
  ['pool cleaning kit', 'pool brush', 'pool skimmer'],
);

// Shelters and sleeping gear
const tent = (name, outline, seams, door, panel) => add(name, () => p(outline, sage) + l(seams, 2.5)
  + p(door, cream) + l('M8 80L17 69M88 80L79 69M12 74H84') + (panel ? panel() : ''));
tent('cabin tent|multi room tent', 'M12 74V30L48 13L84 30V74Z', 'M12 30H84', 'M34 74V39H62V74Z',
  () => mirror(r(16, 38, 14, 16, sky)));
tent('tunnel tent', 'M10 73L12 36Q22 8 54 17Q86 17 86 73Z', 'M23 22Q56 19 58 73M50 17Q69 21 69 73', 'M19 74Q31 12 49 74Z');
tent('bell tent|canvas bell tent', 'M15 74V51L48 10L81 51V74Z', 'M15 51H81M48 10L27 51V74M48 10L69 51V74', 'M30 74L48 35L66 74Z');
tent('teepee|tipi tent', 'M13 74L48 16L83 74Z', 'M41 8L66 47H29L55 8M22 57H74', 'M33 74L48 44L63 74Z');
tent('shower tent|camp shower tent', 'M19 74L25 19Q48 2 71 19L77 74Z', 'M25 19H71M30 25H66', 'M31 74V45Q48 21 65 45V74Z',
  () => l('M62 62V46Q60 35 50 43M43 49L40 56M50 50V56', 2.2) + p('M42 46L51 39L55 47Z', sky));
tent('screen tent|bug shelter', 'M9 74L15 36Q48 4 81 36L87 74Z', 'M15 36H81M28 36V74M68 36V74', 'M36 36H60V74H36Z',
  () => l('M15 40L28 66M68 40L83 66M27 40L14 68M80 40L68 67', 2));
tent('ice fishing shelter|ice fishing tent', 'M11 74L18 29L48 12L78 29L85 74Z', 'M18 29L38 74M78 29L58 74M18 29H78',
  'M38 74V34H58V74Z', () => mirror(r(17, 39, 12, 12, sky)));
add('truck bed tent|truck tent', () => p('M24 55Q28 6 61 12L81 54Z', gold)
  + p('M12 35H31L39 54H84V69H10Z', moss) + l('M35 53L55 24L69 54') + mirror(wheel(24, 70, 10)));
add('rooftop tent|roof top tent', () => p('M12 40L25 12H68L84 40Z', sage) + p('M46 40L64 14L81 40Z', cream)
  + r(11, 40, 74, 9, wood) + l('M50 49L34 79M69 49L54 79M46 57H65M42 66H60M12 54H41'));
add('hammock tent|camp hammock shelter', () => p('M9 47L48 16L87 47Z', sage) + p('M15 46Q48 66 81 46Q48 109 15 46Z', gold)
  + l('M17 39L48 16L71 34M9 47V78M87 47V78'));
path('bivy sack|bivouac bag', sage, 'M11 69Q8 25 37 21Q56 19 61 42L85 55V74Z', 'M43 24L46 63L85 68',
  () => p('M15 63Q18 12 38 43L41 63Z', cream));
path('tent footprint|groundsheet', moss, 'M9 52L37 16L84 40L59 76Z', 'M17 50L39 22L76 42L57 69ZM20 37L70 62M29 66L59 26',
  () => c(13, 55, 4, cream) + c(84, 39, 4, cream));
add('mosquito head net|bug head net', () => p('M16 33H80L73 78H23Z', sky)
  + l('M29 33L34 76M42 33L44 76M55 33L53 76M68 33L63 76M19 47H77M20 60H76', 2)
  + p('M9 35L24 25L29 14H67L72 25L87 35Z', wood) + r(21, 70, 54, 9, sage));
add('camp bunk beds|bunk cots', () => mirror(l('M15 14V80', 5)) + row(2, 0, 33, () => r(14, 24, 68, 10, sage)
  + r(22, 16, 21, 8, cream)) + l('M57 18V78M74 18V78M57 45H74M57 72H74'));
add('double sleeping bag|two person sleeping bag', () => r(16, 11, 64, 70, sage, 16) + mirror(e(33, 28, 12, 9, cream))
  + l('M17 42H79M17 53H79M17 64H79M48 16V80'));
add('sleeping bag liner|sleep sack liner', () => r(24, 11, 47, 70, peach, 8) + p('M25 28L48 48L70 28V36L48 59L25 36Z', cream)
  + l('M33 18H61M48 55V74'));
add('camping quilt|backpacking quilt', () => turn(13, r(20, 13, 56, 68, gold, 8)
  + row(4, 0, 15, () => l('M21 23L34 16L48 25L62 16L75 23', 2)) + r(24, 67, 48, 10, wood)));
add('compression sack|sleeping bag stuff sack', () => r(22, 17, 52, 63, sage, 13)
  + mirror(r(29, 14, 10, 65, wood) + r(27, 39, 14, 10, gold)) + e(48, 18, 25, 7, cream));
add('self inflating mat|inflatable sleeping pad', () => turn(25, r(24, 12, 48, 73, sky, 10)
  + row(6, 0, 10, () => r(30, 20, 36, 8, sage, 4)) + c(61, 16, 4, gold)));
add('camping fan|tent fan', () => c(48, 44, 29, sage) + radial(3, e(48, 31, 8, 15, cream))
  + c(48, 48, 6, gold) + l('M21 34L14 77H82L75 34', 4));
kits(
  ['family camping set', 'cabin tent', 'double sleeping bag'],
  ['ultralight camping kit', 'bivy sack', 'camping quilt'],
  ['tent and groundsheet', 'tunnel tent', 'tent footprint'],
  ['camp shower set', 'shower tent', 'camp shower'],
  ['hammock camping kit', 'hammock tent', 'camping pillow'],
);

// Camp supplies and trail equipment
path('campfire grate|fire grate', sky, 'M9 41L62 20L86 42L32 62Z',
  'M9 41V64M32 62V80M86 42V65M19 37L42 58M29 33L52 54M40 29L63 50M50 25L73 46');
path('portable fire pit|camp fire pit', wood, 'M12 39H84L70 67H26Z', 'M24 49H72M32 57H64M30 66L21 80M66 66L75 80',
  () => p('M37 39Q27 25 42 19L49 28L58 9Q77 32 62 39Z', gold));
path('campfire bellows|fire bellows', wood, 'M15 62Q15 21 69 24L45 75Z', 'M69 24L82 12M15 62L10 75M45 75L42 82',
  () => p('M22 58Q27 32 59 32L42 65Z', peach) + ring(39, 47, 7, sky));
add('campfire tripod|camp cooking tripod', () => l('M12 78L52 11M84 78L44 11M48 20V44M48 20V76', 4)
  + r(29, 48, 38, 23, wood, 9) + l('M30 48L48 35L66 48'));
add('camping mess kit|camp cookware', () => r(15, 39, 56, 37, sage, 12) + r(24, 19, 38, 22, sky)
  + r(13, 33, 60, 10, cream) + l('M63 25H84V63H72M17 56H69M20 65H68'));
add('spork|camping spork', () => turn(30, p('M30 14H66V32L54 45V81H42V45L30 32Z', sky)
  + l('M39 14V26M48 14V29M57 14V26') + c(48, 72, 2, cream)));
add('camping kettle|camp kettle', () => l('M22 45Q41 -14 71 45', 5) + r(19, 38, 56, 39, sky, 12)
  + p('M74 45L87 34L75 66Z', sky) + r(25, 33, 43, 8, wood) + r(39, 24, 16, 9, gold));
path('backpacking stove|single burner camping stove', gold, 'M19 76V59L32 47H64L77 59V76Z',
  'M19 62H77M48 47V26M22 24H74M20 15L35 34H61L76 15', () => r(33, 33, 30, 11, sky));
add('camp fuel canister|camping gas canister', () => r(17, 30, 62, 49, clay, 16) + r(36, 15, 24, 16, sky)
  + r(26, 44, 44, 20, cream) + l('M34 10H62M48 10V15M36 53H60'));
add('camp water jug|camping water container', () => r(14, 23, 61, 56, sky, 8) + r(21, 13, 16, 12, wood)
  + l('M44 23V13H67V23M30 39L58 67M58 39L30 67') + r(69, 57, 16, 11, gold) + l('M82 67V76'));
add('collapsible bucket|folding bucket', () => l('M15 31Q48 -8 81 31') + row(4, 5, 11, i => r(11, 28, 74 - 10 * i, 13, tones[i % 2])));
add('hydration bladder|water bladder', () => r(13, 14, 47, 64, sky, 10) + c(36, 33, 12, moss)
  + l('M25 55H48M25 64H39M57 65Q86 79 81 42L76 20', 5) + r(68, 14, 14, 18, wood));
add('hydration pack|running pack', () => r(25, 15, 46, 65, moss, 16) + mirror(l('M30 22Q5 28 24 64', 5))
  + p('M31 34H65L57 68H39Z', sky) + l('M60 27Q83 7 82 43L71 61'));
add('portable water filter|camp water purifier', () => r(16, 29, 32, 46, sage) + l('M31 29V13M18 13H44M46 42C70 15 83 44 75 71', 5)
  + r(65, 58, 18, 21, sky) + l('M22 42H41M22 56H41'));
add('water filter straw|filter straw', () => turn(30, r(34, 19, 28, 55, sky) + r(40, 9, 16, 14, cream)
  + r(36, 69, 24, 12, sage) + l('M35 33H61M35 62H61M44 38V56M52 38V56')));
add('camping lantern stand|lantern pole', () => l('M14 78H81M48 78V16Q69 7 73 22M30 78L48 54L67 78', 4)
  + r(61, 26, 21, 26, gold) + l('M65 26L73 18L80 26M62 44H81'));
add('camping light|tent light', () => l('M48 24Q67 9 48 9Q39 9 40 15') + r(18, 24, 60, 25, moss, 12)
  + p('M23 46H73Q73 78 48 78Q23 78 23 46Z', cream) + c(48, 34, 5, gold));
path('map case|waterproof map pouch', sky, 'M16 24H80V78H16Z', 'M16 32H80M30 23Q48 1 66 23',
  () => p('M24 44L36 39L55 45L71 40V67L55 71L36 65L24 71Z', cream) + l('M36 40V65M55 45V70', 2));
add('trail map|hiking map', () => p('M11 24L35 15L61 24L85 15V71L61 80L35 71L11 80Z', sage)
  + l('M35 15V71M61 24V80M20 63Q36 28 48 47Q64 57 74 30') + c(74, 30, 5, gold));
add('bear canister|bear barrel', () => r(21, 23, 54, 54, wood, 12) + r(19, 16, 58, 14, moss)
  + l('M22 39H74M22 68H74M32 22H63') + c(48, 54, 10, sky));
kits(
  ['campfire cooking kit', 'campfire tripod', 'portable fire pit'],
  ['backpacking cook set', 'backpacking stove', 'camping mess kit', 'spork'],
  ['hiking hydration kit', 'hydration pack', 'hydration bladder'],
  ['navigation kit|map and compass', 'trail map', 'compass'],
  ['camp water kit', 'camp water jug', 'portable water filter'],
);

// Travel cases, organizers and carriers
const bag = (name, outline, handles, panel) => path(name, sage, outline, handles, panel);
bag('rolling duffel|wheeled duffel', 'M11 67L16 30H73Q84 31 84 67Z', 'M15 30V17H36M35 30V19H60V30M27 30V66M66 30V66',
  () => mirror(wheel(23, 72, 8)));
bag('rolling backpack|wheeled backpack', 'M19 72V39Q19 22 48 22Q77 22 77 39V72Z', 'M35 24V10H61V24',
  () => mirror(wheel(29, 74, 7)) + r(29, 41, 38, 24, peach) + l('M30 49H66'));
bag('underseat bag|personal item bag', 'M10 72V35Q10 25 21 25H74Q86 25 86 35V72Z', 'M25 25V15H71V25M10 36H86M36 36V48M24 59H72',
  () => mirror(r(17, 45, 11, 29, wood)));
bag('weekender bag|overnight bag', 'M10 75L20 34H76L86 75Z', 'M27 53Q26 -21 69 33V53M19 40H77',
  () => mirror(r(25, 37, 10, 25, wood)));
bag('travel shoe bag|shoe pouch', 'M17 15H79V79H17Z', 'M17 27H79M48 27V79M26 15L35 9H61L70 15',
  () => mirror(e(33, 52, 9, 18, cream) + l('M27 56H38')));
bag('travel jewelry case|travel jewellery box', 'M15 44L21 17H75L81 44V76H15Z', 'M15 44H81M48 44V76M48 61H81',
  () => ring(32, 60, 10, gold) + row(3, 14, 0, () => e(34, 30, 5, 9, sky)));
bag('hanging garment organizer|suitcase shelves', 'M21 23H75V80H21Z', 'M21 41H75M21 60H75M25 23L48 10L71 23',
  () => row(3, 0, 18, i => r(29, 30, 37, 10, tones[i + 1])));
bag('compression packing bag|vacuum travel bags', 'M17 14H79L84 76H12Z', 'M18 24H78M16 69H81M32 34L24 60L65 66L71 37Z',
  () => ring(63, 49, 12, gold));
bag('backpack rain cover|pack cover', 'M17 69V35Q17 12 48 12Q79 12 79 35V69Q48 88 17 69Z',
  'M25 27L31 36M22 52L31 55M71 27L65 36M74 52L65 55', () => e(48, 42, 14, 22, sky));
bag('hiking waist pack|trail belt', 'M11 37L34 21H62L85 37L69 73H27Z', 'M21 31L33 60H63L75 31',
  () => mirror(r(12, 38, 16, 26, sky)) + r(35, 39, 26, 15, gold));
bag('money belt|travel security pouch', 'M9 32H87V53H74L65 70H31L22 53H9Z', 'M25 33V53M71 33V53M30 41H67M36 41V50',
  () => r(35, 54, 26, 9, wood));
bag('passport pouch|neck wallet', 'M26 39H70V80H26Z', 'M26 41L38 14Q48 4 58 14L70 41M26 58H70M36 58V67',
  () => r(31, 45, 34, 8, cream));
add('luggage strap|suitcase strap', () => ring(43, 45, 29, clay) + ring(43, 45, 17, peach)
  + r(42, 56, 40, 20, wood) + r(54, 52, 15, 28, gold));
add('luggage lock|suitcase lock|tsa lock', () => l('M33 44V21C33 6 63 6 63 21V44', 6) + r(23, 33, 50, 46, clay)
  + row(3, 0, 12, () => r(28, 40, 19, 9, cream)) + c(60, 56, 7, gold));
add('travel bottles|travel bottle set', () => row(3, 26, 0, i => r(12, 30, 21, 47, tones[i], 9)
  + r(15, 19, 15, 13, wood) + r(14, 45, 17, 17, cream)));
add('travel clothesline|portable clothesline', () => l('M11 19Q48 61 85 19M11 32Q48 75 85 32', 4)
  + mirror(r(21, 31, 10, 34, wood)) + r(43, 42, 10, 34, gold));
add('travel safe|portable safe', () => r(14, 34, 68, 43, sky, 7) + l('M17 47C5 7 66 7 68 35')
  + r(25, 44, 23, 24, moss) + ring(62, 56, 9, wood));
add('ski rack|ski carrier', () => r(9, 53, 78, 12, moss) + r(9, 26, 78, 11, wood)
  + mirror(r(22, 12, 17, 66, gold, 7) + r(14, 36, 32, 16, sky) + l('M24 60H37M18 46H41')));
add('roof cargo bag|rooftop luggage bag', () => r(11, 25, 74, 42, wood, 11) + mirror(r(24, 23, 10, 47, sage))
  + l('M11 45H85M15 74H81M19 66V74M77 66V74'));
add('collapsible travel cup|camp cup', () => row(4, 4, 13, i => r(15, 21, 66 - 8 * i, 15, tones[i % 2], 6))
  + e(48, 21, 33, 9, moss) + e(48, 20, 24, 6, cream));
kits(
  ['travel packing kit', 'packing cubes', 'travel shoe bag'],
  ['luggage security set', 'luggage lock', 'luggage strap', 'luggage tags'],
  ['travel toiletries set', 'toiletry bag', 'travel bottles'],
  ['overnight travel kit', 'weekender bag', 'toiletry bag'],
  ['packing organizer set', 'hanging garment organizer', 'packing cubes', 'compression packing bag'],
);

// Strollers and nursery equipment
const carriage = (seat, wheels) => l('M12 21H21L38 60L70 73M29 72L62 48', 4) + seat() + wheels();
const strollerWheels = () => wheel(28, 71, 10) + wheel(70, 72, 8);
add('double stroller|twin stroller', () => carriage(() => row(2, 31, 0, i => r(23, 34, 32, 24, tones[i], 10)
  + p('M36 35V16Q54 15 54 35Z', peach)), strollerWheels));
add('stroller wagon|push wagon', () => carriage(() => r(12, 34, 72, 29, sage) + l('M20 34V17H76V34M17 44H79M47 35V60')
  + r(12, 12, 72, 9, wood), strollerWheels));
add('running stroller|jogger stroller', () => carriage(() => p('M23 16Q48 10 58 27L48 34L73 49L61 55L31 49Z', sky),
  () => wheel(25, 65, 15) + wheel(76, 68, 11)));
add('stroller frame|car seat stroller frame', () => carriage(() => l('M23 29L66 45M36 45H78L83 35', 5)
  + r(38, 47, 26, 12, wood), strollerWheels));
add('stroller organizer|stroller caddy', () => mirror(r(14, 13, 13, 36, wood)) + r(10, 35, 76, 39, sage)
  + mirror(e(24, 40, 10, 7, cream)) + r(34, 46, 28, 21, gold));
add('stroller board|ride along board', () => l('M25 13V37H71V13M48 37V50', 5) + p('M14 45H82L73 65H23Z', sage)
  + mirror(wheel(28, 72)) + l('M34 55H62'));
path('stroller rain cover|pram rain cover', sky, 'M14 17Q62 2 78 48L84 75H23Z', 'M23 29H59L73 61H29ZM25 70H78M42 39L34 48M52 41L44 50');
path('stroller footmuff|stroller sleeping bag', peach, 'M26 77L17 30C16 5 80 5 79 30L70 77Z',
  'M24 36H72M26 49H70M27 62H69', () => e(48, 25, 19, 9, cream));
path('infant seat base|car seat base', moss, 'M11 60L18 22H32L45 49H71L85 64V76H11Z', 'M19 55H34M20 68H74M54 47V35H69V48');
add('infant bucket seat|infant capsule', () => l('M22 54C10 1 77 1 75 54', 6)
  + p('M12 43L34 51H58L73 26L84 33L75 64Q45 91 17 64Z', sky) + r(28, 59, 40, 13, cream));
add('car seat mirror|baby car mirror', () => mirror(r(24, 13, 13, 67, wood)) + r(11, 23, 74, 47, moss, 12)
  + r(18, 30, 60, 33, sky, 9) + l('M27 48L37 38M32 54L48 38'));
add('baby hiking carrier|child hiking backpack', () => l('M22 13L29 75H74L58 35', 5) + r(22, 20, 38, 52, sage, 12)
  + r(35, 10, 36, 14, gold) + r(53, 29, 22, 26, peach) + l('M31 42H51M31 52H49'));
add('hip seat carrier|baby hip seat', () => e(48, 45, 37, 21, wood) + e(48, 40, 27, 13, cream)
  + p('M35 43H82L75 72H47Z', sage) + r(13, 46, 19, 17, gold));
add('baby rocker|infant rocker', () => p('M17 24Q29 7 41 29L55 47H81L72 58H35Z', gold)
  + l('M13 67Q48 89 83 67M34 58V76M67 58V76M36 44L46 52', 4));
add('baby jumper|doorway jumper', () => l('M27 12H69M48 12V25L22 57M48 25L74 57', 4)
  + r(38, 16, 20, 16, sky) + p('M18 48H78L67 76L48 64L29 76Z', sage) + l('M22 57H74'));
add('baby activity center|exersaucer', () => e(48, 71, 37, 10, sky) + l('M20 43V70M76 43V70', 5)
  + e(48, 39, 39, 15, sage) + e(48, 39, 17, 9, cream) + mirror(c(23, 26, 9, gold)));
add('portable high chair|hook on high chair', () => r(11, 26, 74, 10, wood) + p('M23 46H72L66 78H30Z', sage)
  + mirror(l('M20 32V17H33V49', 5)) + r(20, 41, 56, 14, gold));
path('learning tower|toddler tower|kitchen helper', wood, 'M14 78L20 13H76L82 78H68L64 22H32L27 78Z',
  'M26 34H70M26 50H70M25 65H72', () => r(18, 47, 60, 9, cream));
add('bed rail|toddler bed rail', () => r(10, 17, 76, 48, wood) + r(16, 23, 64, 36, sky)
  + mirror(l('M22 64V76H39', 5)) + l('M29 33L23 44M39 33L30 47'));
add('baby play fence|play yard panels', () => row(4, 19, 0, i => r(10, 22, 19, 50, tones[i], 6)
  + r(15, 31, 9, 28, cream)) + mirror(r(11, 66, 14, 12, wood)));
kits(
  ['double stroller accessories', 'double stroller', 'stroller organizer'],
  ['stroller rain kit', 'stroller rain cover', 'stroller footmuff'],
  ['infant travel system', 'stroller frame', 'infant bucket seat'],
  ['infant seat and base', 'infant bucket seat', 'infant seat base'],
  ['toddler safety set', 'baby gate', 'bed rail'],
);

// Nursery and baby care
add('crib mattress|cot mattress', () => p('M12 29L62 13L85 54L32 78L12 41Z', cream)
  + l('M12 29L32 64L85 42M32 64V78M31 30L57 22M38 40L63 31M44 50L69 40'));
path('crib sheet|fitted crib sheet', sky, 'M12 61L22 20H77L84 61L69 76H24Z', 'M21 28H72L78 57H27ZM27 57L23 74M78 57L69 74');
add('baby blanket|receiving blanket', () => r(16, 14, 64, 64, sage, 8) + r(23, 21, 50, 50, cream, 8)
  + p('M47 24L51 49L77 46L49 77L18 76V47Z', peach) + l('M28 57L46 64L61 55'));
path('swaddle|swaddle blanket', cream, 'M48 11L82 37L61 76Q48 85 35 76L14 37Z', 'M15 38L65 66M81 38L34 72M31 28L49 36L68 26',
  () => p('M20 43L53 60L38 69Z', sage));
path('baby sleep sack|wearable blanket', sky, 'M24 19L37 11L48 23L59 11L72 19L66 37Q93 84 48 81Q3 84 30 37Z',
  'M48 23V74M22 55H74M21 68H74M32 22V35M64 22V35');
add('diaper caddy|diaper organizer', () => l('M30 46Q48 -20 66 46', 5) + row(3, 22, 0, i => r(17, 26, 19, 30, tones[i]))
  + r(11, 43, 74, 33, wood) + l('M36 44V76M60 44V76'));
add('baby bath seat|infant bath support', () => p('M15 65L28 18H66L81 65Z', sage) + e(48, 68, 34, 11, wood)
  + e(48, 42, 32, 14, sky) + e(48, 42, 22, 8, cream) + l('M48 56V66', 5));
add('hooded baby towel|baby towel', () => p('M12 74V30L48 11L84 30V74Z', sky) + p('M26 24Q48 -3 70 24L48 42Z', cream)
  + l('M48 42V74M17 63H80M70 25L80 39M25 25L15 39'));
add('rubber duck set|rubber duck family', () => row(2, 26, 16, i => move(6, 7, p('M16 51Q12 20 34 21Q52 23 43 45L65 39Q66 77 26 68Z', tones[i + 1])
  + p('M14 29L4 35L14 39Z', clay) + c(24, 30, 3, ink), .86)));
path('rubber duck|bath duck', gold, 'M22 46C9 14 61 5 55 39L49 47L71 43L85 34Q85 83 35 78Q15 75 17 53Z',
  'M39 58Q51 54 65 57Q44 76 39 58Z', () => p('M21 31L8 38L22 43Z', clay) + c(31, 30, 3, ink));
add('bath thermometer|baby bath thermometer', () => e(48, 55, 37, 21, gold) + l('M16 64Q25 56 33 64M66 64Q72 56 80 64')
  + r(39, 14, 18, 48, cream, 9) + c(48, 57, 12, clay) + l('M48 23V54', 4));
add('baby hair brush|infant brush', () => turn(31, r(41, 48, 14, 34, wood) + e(48, 34, 21, 25, cream)
  + row(3, 10, 0, () => row(4, 0, 8, () => c(38, 21, 2, ink)))));
add('pacifier clip|soother clip', () => r(13, 14, 22, 18, wood) + l('M23 31Q15 60 65 69')
  + row(5, 9, 7, i => c(24, 40, 7, tones[i])) + ring(74, 69, 11, sage));
add('pacifier case|pacifier holder', () => ring(48, 23, 15, wood) + r(17, 30, 62, 47, sage, 17)
  + l('M17 50H79') + r(40, 43, 16, 15, gold));
add('nursing cover|breastfeeding cover', () => p('M11 76L24 31H72L85 76Z', peach)
  + l('M31 30Q33 7 48 11Q63 7 65 30M41 38L30 72M55 38L66 72') + r(39, 53, 18, 15, cream));
add('milk storage bags|breast milk bags', () => mirror(p('M11 20H44L40 75H16Z', sky)
  + r(10, 21, 35, 10, cream) + l('M18 43H29M18 52H25M18 61H29')));
add('training chopsticks|kids chopsticks', () => l('M22 77L38 25M74 77L58 25', 5)
  + r(30, 13, 36, 16, gold) + mirror(ring(25, 47, 10, sage)));
add('snack cup|toddler snack container', () => mirror(ring(21, 48, 13, wood))
  + r(25, 25, 46, 49, sky, 12) + e(48, 28, 25, 11, cream) + l('M33 23L62 34M36 34L62 23M48 19V37', 2));
add('silicone placemat|baby placemat', () => r(9, 21, 78, 55, sage, 12) + c(35, 48, 20, cream)
  + r(59, 29, 19, 38, peach, 8) + l('M59 48H78'));
path('food catcher bib|silicone bib', peach, 'M13 32L30 11Q48 58 66 11L83 32L72 78H24Z',
  'M28 30Q48 55 68 30', () => p('M16 55Q48 67 80 55L74 79H22Z', sage));
kits(
  ['crib bedding set', 'crib mattress', 'crib sheet', 'baby blanket'],
  ['baby bath set', 'baby bath', 'hooded baby towel', 'rubber duck'],
  ['pacifier set', 'pacifier', 'pacifier case', 'pacifier clip'],
  ['toddler snack set', 'snack cup', 'sippy cup'],
  ['baby mealtime set', 'silicone placemat', 'food catcher bib', 'baby spoons'],
);

// Outdoor play equipment
const frame = () => l('M12 78L24 16H72L84 78M24 16L37 78M72 16L59 78', 5);
add('swing set|garden swing set', () => frame() + l('M36 16V57M60 16V57') + r(31, 55, 34, 10, wood));
add('tire swing|tyre swing', () => l('M48 11V25M32 37L48 25L64 37', 4) + ring(48, 54, 26, ink));
add('tree swing|wooden swing seat', () => mirror(l('M22 14V58M22 29L34 63', 4) + ring(22, 16, 7, sky))
  + p('M12 57H72L84 74H24Z', wood));
add('saucer swing|nest swing', () => mirror(l('M22 57L35 12L48 52', 4)) + e(48, 61, 37, 16, moss)
  + e(48, 59, 29, 10, sky) + l('M26 54L55 69M42 50L70 65M65 52L37 68', 2));
add('toddler swing|bucket swing', () => mirror(l('M23 11V50M36 11V50', 4)) + p('M12 42H84L72 78L48 65L24 78Z', gold)
  + r(10, 39, 76, 11, sky));
add('rope ladder|climbing ladder', () => mirror(l('M26 11Q38 44 24 79', 4)) + row(5, 0, 13, () => r(22, 16, 52, 6, wood)));
add('monkey bars|climbing frame', () => l('M11 78V28L31 14H84V64M64 78V28H11M64 28L84 14M31 14V63', 4)
  + l('M24 28L44 14M37 28L57 14M50 28L70 14'));
add('climbing dome|jungle gym', () => p('M9 75L18 39L48 17L78 39L87 75Z', sky)
  + l('M18 39L33 75L48 17L63 75L78 39H18M9 75L40 39M87 75L56 39'));
add('climbing triangle|pikler triangle', () => l('M9 73L25 21H65L86 73M25 21L44 73H86M65 21L50 67', 5)
  + l('M29 34H70M34 46H75M39 58H80'));
add('seesaw|teeter totter', () => p('M32 76L48 34L64 76Z', gold) + l('M12 28L84 60M29 34V18M67 53V37', 5)
  + c(48, 44, 7, cream) + r(9, 24, 18, 9, wood) + r(69, 52, 18, 9, wood));
path('playground slide|kids slide|toddler slide', gold, 'M20 20Q41 11 56 45Q66 61 86 63V77Q61 74 42 47Q36 30 20 33Z',
  'M23 33L10 77M36 37L25 77M17 48H32M13 62H29');
add('playhouse|kids playhouse', () => r(17, 31, 62, 48, sage) + p('M9 35L48 10L87 35Z', clay)
  + r(25, 42, 18, 19, sky) + r(51, 42, 19, 37, cream) + l('M34 42V61M25 51H43M55 61H58'));
add('sandbox|sandpit', () => p('M9 47L41 24L87 44V64L54 79L9 67Z', wood) + p('M12 46L41 29L84 43L53 62Z', gold)
  + l('M54 62V78M33 48L46 38M63 43V17', 3) + p('M63 15L80 21L63 27Z', clay));
add('water table|sand and water table', () => mirror(l('M23 52V78', 6)) + r(9, 38, 78, 24, gold)
  + e(48, 38, 39, 13, sky) + l('M48 38V15') + p('M30 16H66L55 28H41Z', moss));
add('play tunnel|crawl tunnel', () => p('M12 35L62 15Q96 24 81 60L37 80Z', gold)
  + e(29, 56, 20, 24, sage) + e(29, 56, 14, 17, cream) + l('M37 25Q70 36 59 69M50 21Q81 31 72 63'));
add('ball pit|ball pool', () => r(10, 33, 76, 42, sage, 13)
  + row(2, 0, 14, j => row(4, 17, 0, i => c(22, 28, 9, tones[i + j]))) + r(11, 49, 74, 28, sky));
add('bounce house|bouncy castle', () => r(13, 34, 70, 42, gold) + mirror(r(10, 16, 15, 63, clay, 8))
  + p('M34 68V45Q48 25 62 45V68Z', sky) + r(26, 64, 44, 15, moss));
add('pogo stick', () => l('M17 18H79M48 18V81M29 64H67', 5) + r(39, 23, 18, 36, sage)
  + row(4, 0, 7, () => l('M39 33L56 28')));
add('stilts|kids stilts', () => mirror(l('M22 12V80', 6) + p('M22 48H41L22 65Z', wood) + r(15, 10, 14, 17, sage)));
add('hopper ball|bouncy ball with handle', () => ring(48, 24, 14, sage) + c(48, 51, 30, gold)
  + l('M24 48Q31 28 45 29M38 55Q48 67 58 55') + mirror(c(39, 45, 2, ink)));
kits(
  ['wooden climbing set', 'climbing triangle', 'rope ladder'],
  ['sandbox kit', 'sandbox', 'sand bucket', 'sand shovel'],
  ['toddler play set', 'playground slide', 'playhouse'],
  ['indoor play set', 'ball pit', 'play tunnel'],
  ['backyard swing set', 'swing set', 'toddler swing'],
);

// Construction, sensory and learning toys
const array = (n, dx, dy, part) => row(n, 0, dy, j => row(n, dx, 0, i => part(i, j)));
add('magnetic tiles|magnetic building tiles', () => array(2, 34, 34, (i, j) =>
  r(14, 14, 32, 32, tones[i + j * 2]) + r(20, 20, 20, 20, cream) + l('M20 20L40 40', 2)));
add('magnetic sticks|magnetic building sticks', () => p('M12 71L48 14L84 71Z', cream, 5) + l('M48 14V71M12 71L61 35M84 71L35 35', 4)
  + c(48, 15, 7, gold) + mirror(c(15, 71, 7, sky)));
add('building bricks|interlocking bricks', () => row(3, 0, 21, i => row(4, 16, 0, () => r(18, 12, 11, 8, tones[i], 2))
  + r(13, 18, 70, 20, tones[i], 2)));
add('wooden planks toy|stacking planks', () => row(3, 0, 20, () => p('M11 31L25 21H83L70 31Z', wood)
  + r(11, 31, 59, 8, peach) + p('M70 31L83 21V29L70 39Z', gold)));
add('marble run|marble track', () => mirror(r(15, 14, 12, 66, sky))
  + l('M23 21L69 34L29 48L73 61L27 74', 6) + c(38, 17, 8, clay) + c(59, 44, 7, gold));
add('bead maze|wire bead toy', () => r(10, 69, 76, 12, wood) + l('M17 68C13 5 59 9 63 68M35 68C31 30 82 9 78 68', 4)
  + c(21, 37, 9, gold) + c(50, 29, 8, sage) + c(76, 42, 8, clay));
add('abacus|counting frame', () => r(13, 12, 70, 69, wood) + r(19, 18, 58, 56, cream) + row(4, 0, 13, i =>
  l('M20 27H76', 2) + row(i + 1, 11, 0, () => c(27, 27, 5, tones[i]))));
add('counting bears|counting toys', () => array(3, 24, 23, (i, j) => c(20, 19, 4, tones[i + j]) + c(32, 19, 4, tones[i + j])
  + e(26, 26, 9, 8, tones[i + j]) + c(26, 28, 3, cream)));
add('shape puzzle|wooden shape puzzle', () => r(12, 16, 72, 64, wood) + c(32, 35, 12, sky) + r(51, 24, 23, 23, peach)
  + p('M32 53L46 73H18Z', gold) + p('M52 63L64 51L76 63L64 75Z', sage));
add('peg board toy|pegboard puzzle', () => r(12, 12, 72, 72, peach) + array(4, 17, 17, (i, j) =>
  c(23, 23, i === j ? 3 : 7, i === j ? ink : tones[(i + j) % 6])));
add('learning clock|teaching clock', () => c(48, 48, 36, wood) + c(48, 48, 30, cream)
  + radial(12, c(48, 24, 3, gold)) + l('M37 37L48 48L63 36', 4) + c(48, 48, 5, clay));
add('rainbow stacker|wooden rainbow', () => row(5, 0, 0, i => {
  const left = 10 + 7 * i;
  return p(`M${left} 72V54A${48 - left} ${48 - left} 0 0 1 ${96 - left} 54V72Z`, tones[i]);
}));
add('nesting dolls|nesting doll set', () => row(3, 23, 0, i => move(i * 3, i * 12, p('M12 79Q5 56 17 40C1 8 62 8 47 40Q60 56 51 79Z', tones[i])
  + c(32, 31, 12, cream) + c(32, 58, 6, gold), 1 - i * .16)));
add('spinning top|toy top', () => p('M13 38L48 81L83 38Z', clay) + e(48, 38, 35, 14, gold)
  + r(41, 13, 14, 27, wood) + l('M32 61H64M14 64Q20 73 28 74'));
add('yo yo|yoyo', () => l('M14 18Q48 77 73 16Q77 10 81 17M73 16L59 47')
  + c(39, 50, 26, wood) + c(48, 57, 25, clay) + ring(48, 57, 12, cream));
add('fidget spinner|spinner toy', () => radial(3, r(33, 14, 30, 42, sky, 15) + ring(48, 26, 10, wood)) + ring(48, 48, 13, gold));
add('pop it|bubble fidget toy', () => r(12, 12, 72, 72, sage, 13)
  + array(4, 16, 16, (i, j) => c(24, 24, 7, tones[j])));
add('sensory ball|textured baby ball', () => radial(12, c(48, 18, 7, sky)) + c(48, 48, 30, sage)
  + radial(7, c(48, 29, 5, cream)) + c(48, 48, 6, gold));
add('busy board|activity board', () => r(11, 16, 74, 65, wood) + ring(31, 36, 13, sky)
  + r(51, 23, 24, 25, cream) + r(18, 55, 59, 16, sage) + l('M54 31H71M62 31V42M24 63H71') + c(46, 63, 6, gold));
add('toy gears|gear building set', () => move(1, 1, radial(8, r(42, 9, 12, 14, wood))
  + ring(48, 48, 30, gold), .72) + move(34, 34, radial(8, r(42, 9, 12, 14, gold)) + ring(48, 48, 30, sage), .62));
kits(
  ['magnetic building set', 'magnetic tiles', 'magnetic sticks'],
  ['marble maze set', 'marble run', 'marbles'],
  ['counting set', 'abacus', 'counting bears'],
  ['fidget set|fidget toys', 'fidget spinner', 'pop it'],
  ['sensory play set', 'sensory ball', 'bead maze', 'busy board'],
);

// Dolls and pretend play
const doll = (hair, clothes, face) => add(face, () => hair()
  + l('M40 58L35 79M56 58L61 79M26 57L48 38L70 57', 7)
  + clothes() + c(48, 28, 17, peach) + mirror(c(42, 27, 2, ink)) + l('M44 34Q48 37 52 34', 2));
doll(() => c(48, 30, 21, sky), () => r(31, 41, 34, 25, cream, 11), 'baby doll|doll|dolls');
doll(() => mirror(c(24, 25, 12, wood)) + c(48, 29, 21, wood), () => p('M40 40L25 68H71L56 40Z', clay), 'rag doll|cloth doll');
doll(() => c(48, 30, 22, gold) + r(24, 28, 48, 33, gold),
  () => p('M35 38H61L54 49L64 69H32L42 49Z', sage), 'fashion doll|dress up doll');
doll(() => r(23, 10, 50, 29, sky, 9), () => r(31, 39, 34, 27, moss) + r(37, 45, 22, 12, cream), 'astronaut toy|astronaut figure');
add('doll stroller|toy stroller', () => wheel(29, 73) + wheel(67, 73) + l('M30 71L65 48M65 71L19 23H10', 4)
  + p('M26 39H81Q76 63 48 59Z', sage) + move(23, 5, art('baby doll'), .55));
add('doll crib|doll bed', () => r(13, 35, 70, 39, wood) + move(24, 9, art('baby doll'), .5)
  + r(18, 45, 60, 21, sky) + l('M13 77V22M83 77V22M30 45V66M48 45V66M66 45V66', 3));
add('doll high chair', () => move(0, 2, art('high chair'), .99) + move(28, 4, art('baby doll'), .43));
add('doll carrier|toy baby carrier', () => move(0, 3, art('baby carrier'), .98) + move(26, 4, art('rag doll'), .47));
add('doll clothes|doll outfits', () => p('M13 28L26 17L33 23L41 17L53 28L47 39L42 36L54 72H10L22 36L17 39Z', clay)
  + p('M58 27H83V76H73L70 54L67 76H58Z', sky) + l('M20 42H44M59 37H82'));
add('doll furniture|dollhouse furniture', () => r(35, 42, 52, 11, wood) + l('M44 55V76M78 55V76M15 25V76M32 54V76', 4)
  + r(10, 21, 12, 34, sage) + r(10, 50, 27, 10, sage));
add('toy kitchen|play kitchen|kids kitchen', () => r(12, 31, 72, 49, sage) + r(19, 45, 30, 28, sky)
  + r(54, 36, 23, 39, cream) + l('M11 31H85M63 31V14H76V20M20 21H40M25 38H41M60 45H68') + r(18, 22, 29, 9, wood));
add('toy stove|play oven', () => r(16, 25, 64, 55, sky) + r(25, 46, 46, 25, cream) + mirror(e(31, 23, 12, 5, ink))
  + row(3, 18, 0, () => c(30, 37, 4, gold)) + l('M30 53H66'));
add('toy fridge|play refrigerator', () => r(23, 11, 50, 70, cream, 8) + r(23, 12, 50, 22, sage)
  + l('M32 26H44M31 41V57') + c(58, 48, 7, gold));
add('toy shopping cart|kids shopping trolley', () => p('M21 26H87L76 56H31Z', sky)
  + l('M10 16H18L34 65H76M26 40H81M39 26L44 55M54 26V55M70 26L67 55') + wheel(34, 73) + wheel(72, 73));
add('toy cash register|play cash register', () => r(38, 12, 37, 22, sky) + r(12, 36, 72, 40, sage)
  + array(3, 10, 9, () => r(19, 42, 8, 7, cream, 2)) + r(54, 41, 22, 27, gold) + l('M43 23H68'));
add('toy workbench|kids workbench', () => r(15, 14, 66, 38, sky) + l('M21 49V79M75 49V79M20 69H76M26 23H43M34 23V43M58 20V43', 5)
  + r(9, 47, 78, 11, wood));
add('toy tool box|toy tools|kids tool kit', () => r(11, 40, 74, 36, gold) + r(22, 17, 22, 14, sky)
  + l('M33 30V49M54 47L67 17M17 57H79', 6) + r(37, 52, 22, 15, wood));
add('toy doctor kit|doctor play set', () => r(12, 26, 72, 52, clay) + l('M33 26V14H63V26M40 15H56', 4)
  + p('M42 35H54V46H65V58H54V69H42V58H31V46H42Z', cream));
add('toy train table|train play table', () => l('M14 52V77M82 52V77', 5) + r(8, 29, 80, 31, wood)
  + e(48, 42, 31, 10, sage) + move(26, 6, art('toy train'), .42));
add('puppet theater|puppet theatre', () => r(11, 17, 74, 61, wood) + r(19, 24, 58, 42, cream)
  + move(28, 23, art('bunny puppet'), .46) + mirror(p('M15 20H37L26 45L36 65H15Z', clay)));
kits(
  ['doll nursery set', 'doll crib', 'doll high chair', 'baby doll'],
  ['doll travel set', 'doll stroller', 'doll carrier'],
  ['toy grocery store', 'toy cash register', 'toy shopping cart'],
  ['toy workshop', 'toy workbench', 'toy tool box'],
  ['puppet show set', 'puppet theater', 'monkey puppet', 'lion puppet'],
);

// Table games and puzzles
add('foosball table|table football', () => r(15, 18, 66, 59, wood) + r(21, 24, 54, 46, sage)
  + row(3, 0, 14, i => l('M9 33H87') + row(2, 24, 0, () => r(31, 27, 9, 12, tones[i + 1]))));
add('shuffleboard table|table shuffleboard', () => turn(21, r(26, 13, 44, 71, wood) + r(32, 16, 32, 62, cream)
  + l('M32 23H64M32 30H64M32 64H64M32 71H64') + c(42, 22, 5, clay) + c(55, 59, 5, moss)));
add('carrom board|carrom', () => r(13, 13, 70, 70, wood) + r(18, 18, 60, 60, peach)
  + array(2, 54, 54, () => c(21, 21, 5, ink)) + c(48, 48, 16, gold) + radial(6, c(48, 37, 4, cream)));
add('crokinole board|crokinole', () => c(48, 48, 38, wood) + c(48, 48, 31, cream)
  + c(48, 48, 21, peach) + radial(8, c(48, 33, 2, ink)) + c(48, 48, 6, sage) + c(70, 36, 5, clay));
add('table hockey|rod hockey', () => r(10, 22, 76, 52, sky, 13) + mirror(r(14, 36, 12, 24, cream))
  + l('M48 23V74M9 31H30M9 65H40M62 56H87M58 40H87') + c(33, 31, 6, gold) + c(57, 40, 6, clay));
add('pinball machine|tabletop pinball', () => p('M12 75L25 14H71L84 75Z', moss)
  + mirror(c(37, 32, 8, gold) + l('M24 58L42 67', 5)) + c(48, 48, 7, sky) + r(27, 73, 42, 8, wood));
add('skeeball game|skeeball', () => p('M20 31H76L86 80H10Z', sage) + ring(48, 36, 25, wood)
  + ring(48, 36, 12, gold) + c(32, 69, 7, cream) + c(55, 72, 6, cream));
add('chess clock|chess timer', () => r(10, 26, 76, 46, wood) + mirror(c(31, 49, 15, cream) + r(21, 17, 19, 9, sky))
  + l('M31 39V49L24 46M65 39V49L72 52'));
add('chess knight|knight chess piece', () => p('M29 68L50 39L23 50L16 38L42 17L47 9Q78 16 69 68Z', wood)
  + c(41, 27, 3, cream) + l('M56 19L65 34M22 37L31 42') + r(21, 66, 55, 13, gold));
add('checkers pieces|draughts pieces', () => mirror(row(4, 0, -9, i => e(29, 66, 17, 9, i % 2 ? moss : wood)))
  + e(47, 27, 17, 9, gold));
add('domino rack|tile rack', () => r(10, 54, 76, 18, wood) + row(4, 17, 0, i => r(15, 24, 15, 37, cream)
  + l('M15 42H30') + c(23, 33, 2, ink) + c(23, 51, 3, tones[i])));
add('dice tower', () => p('M20 12H31V21H43V12H54V21H66V12H77V67H20Z', sky)
  + p('M35 64V52Q48 37 61 52V64Z', ink) + r(13, 63, 70, 15, wood) + c(48, 30, 6, cream));
add('dice cup|dice shaker', () => p('M15 23H70L63 73H24Z', wood) + e(42, 24, 27, 11, ink)
  + l('M22 58H62') + move(42, 37, art('dice'), .55));
add('dice tray|rolling tray', () => p('M25 17H71L87 42L73 77H23L9 42Z', wood)
  + p('M30 24H66L77 45L68 69H28L19 45Z', sage) + move(22, 20, art('dice'), .53));
add('playing card holder|playing card rack', () => row(3, 18, 0, i => r(13, 22, 32, 43, tones[i]) + c(29, 38, 6, cream))
  + r(10, 55, 76, 18, wood) + l('M18 65H78'));
add('puzzle board|jigsaw board', () => r(8, 18, 80, 57, wood) + move(9, 17, art('jigsaw puzzle'), .58)
  + row(3, 0, 15, i => r(66, 25, 16, 12, tones[i])));
add('puzzle mat|roll up puzzle mat', () => p('M12 38L58 18L84 59L32 80Z', sage)
  + move(24, 27, art('jigsaw puzzle'), .46) + p('M12 36L56 13L66 25L18 50Z', gold) + c(17, 43, 8, wood));
add('wooden maze|labyrinth game', () => r(12, 12, 72, 72, wood) + r(18, 18, 60, 60, cream)
  + l('M18 31H43V60H61V46H77M32 77V46M57 18V31H66V37M47 69H77') + c(28, 25, 5, clay));
add('sliding puzzle|slide puzzle', () => r(13, 13, 70, 70, wood) + array(3, 20, 20, (i, j) =>
  i === 1 && j === 2 ? '' : r(18, 18, 19, 19, tones[i + j])));
add('wire puzzle|metal brain teaser', () => turn(40, mirror(r(17, 15, 29, 66, sky, 14) + r(26, 23, 11, 50, cream, 5))
  + ring(48, 48, 15, gold)));
kits(
  ['chess tournament set', 'chess set', 'chess clock'],
  ['dominoes and racks', 'dominoes', 'domino rack'],
  ['dice game kit', 'dice tower', 'dice tray', 'dice'],
  ['puzzle storage set', 'puzzle mat', 'puzzle board'],
  ['card game set', 'playing cards', 'playing card holder', 'card shuffler'],
);

// Club, racket and ball sport practice accessories
add('golf practice net|golf hitting net', () => p('M11 72V32Q48 3 85 32V72Z', sky)
  + l('M25 24V71M40 19V71M55 18V71M70 24V71M11 40H84M11 55H84', 2) + ring(48, 40, 16, cream));
add('golf hitting mat|golf practice mat', () => p('M9 57L26 27H85L68 77H14Z', moss)
  + p('M16 56L31 32H57L45 65Z', sage) + c(62, 44, 10, cream) + l('M62 54V62'));
add('golf ball retriever|ball retriever', () => turn(38, l('M48 29V82', 5) + ring(48, 24, 15, sky) + r(41, 58, 14, 26, wood)));
add('golf ball picker|golf shag bag', () => l('M48 10V82', 6) + r(19, 19, 58, 41, sage)
  + r(29, 30, 38, 22, cream) + row(3, 12, 0, () => c(36, 41, 5, gold)));
add('golf alignment sticks|alignment rods', () => mirror(l('M12 73L75 19', 5) + c(15, 71, 6, gold))
  + l('M48 13V77', 4) + c(48, 77, 5, sage));
add('golf headcovers|club covers', () => row(2, 34, 10, i => r(20, 28, 18, 44, wood) + e(29, 30, 17, 19, tones[i])
  + l('M22 52H36M22 61H36')));
add('golf umbrella', () => p('M9 39Q48 -8 87 39H9Z', sage) + p('M28 39Q48 -7 68 39Z', gold)
  + l('M48 39V73Q48 85 36 76M48 15V9', 4));
add('batting cage|baseball practice net', () => r(12, 17, 72, 57, sky) + r(22, 27, 52, 47, sage)
  + l('M22 27L12 17M74 27L84 17M35 27V74M48 27V74M61 27V74M22 43H74M22 58H74', 2));
add('baseball ball bucket|bucket of baseballs', () => p('M14 36H82L74 79H22Z', sky)
  + row(3, 18, 0, () => c(30, 32, 11, cream)) + r(11, 36, 74, 12, wood) + move(32, 46, art('baseball'), .35));
add('bat bag|baseball equipment bag', () => l('M36 71L14 12M58 70L80 12', 6) + r(22, 26, 52, 53, sage, 13)
  + r(31, 46, 34, 24, wood) + l('M31 56H65'));
add('catchers chest protector|baseball chest protector', () => p('M22 15H36L48 30L60 15H74L85 37L69 45V68L48 80L27 68V45L11 37Z', moss)
  + l('M29 35H67M31 45H65M34 56H62M38 66H58M48 31V72'));
twins('catchers leg guards|hockey shin guards', sky, 'M11 29Q24 11 41 29L34 76H19Z', 'M17 45H36M21 57H34M22 66H32',
  () => c(26, 25, 13, sage));
twins('batting gloves|baseball batting gloves', cream, 'M16 76L10 40L15 18L20 25L25 12L31 24L38 17V47L44 39L39 62L35 76Z',
  'M20 25V42M30 24V42M16 55H37', () => r(15, 64, 21, 14, wood));
twins('hockey gloves|ice hockey gloves', moss, 'M12 55L9 27L18 16H35L42 39L38 72H17Z', 'M16 32H38M17 45H38M23 18V45M32 18V45',
  () => r(10, 58, 31, 16, sky));
add('hockey gear bag|hockey bag', () => r(9, 30, 78, 42, sky, 12) + l('M28 30V16H68V30M17 43H79M21 51H74')
  + mirror(wheel(25, 73, 7)));
add('hockey passing pad|hockey shooting pad', () => p('M11 68L25 20H82L71 78Z', cream)
  + l('M27 31H76M17 59H74') + move(24, 19, art('hockey stick'), .62) + e(31, 68, 11, 6, ink));
add('stick tape|hockey tape', () => row(2, 19, 20, i => r(11, 31, 53, 22, tones[i]) + e(37, 31, 26, 13, cream) + e(37, 31, 13, 7, ink)));
twins('goalie pads|hockey goalie pads', cream, 'M14 17H40V75H9L14 55Z', 'M15 27H40M15 36H40M15 45H40M15 54H40M15 64H40M32 18V74');
add('goalie blocker|hockey blocker', () => turn(20, r(18, 15, 48, 66, sky) + r(30, 25, 19, 46, cream)
  + r(63, 29, 15, 36, wood) + l('M21 23H58M21 73H58')));
add('goalie mask|hockey goalie mask', () => p('M19 28Q48 1 77 28L73 58L48 81L23 58Z', cream)
  + p('M28 29H68L64 52L48 67L32 52Z', sky) + l('M30 39H66M32 50H64M41 30V58M55 30V58M48 30V65', 2));
kits(
  ['golf practice set', 'golf practice net', 'golf hitting mat', 'golf ball'],
  ['golf training kit', 'golf alignment sticks', 'golf ball picker'],
  ['batting practice kit', 'batting cage', 'batting tee', 'baseball bat'],
  ['baseball catcher set', 'catchers chest protector', 'catchers leg guards', 'catchers mask'],
  ['hockey goalie gear', 'goalie pads', 'goalie mask', 'goalie blocker'],
);

export default catalog;
