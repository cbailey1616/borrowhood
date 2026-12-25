import { p, r, e, c, l, g, sage, moss, cream, gold, peach, wood, sky, clay, ink } from './shapes';

const tilt = (a, body) => g(`rotate(${a} 48 46)`, body);
const place = (x, y, body) => g(`translate(${x} ${y})`, body);
const series = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('');
const paints = [clay, gold, sage, sky];
const spool = (x, y, color) => place(x, y, r(-9, -11, 18, 22, color)
  + r(-12, -14, 24, 6, wood) + r(-12, 8, 24, 6, wood) + p('M-9 1L9 -5M-9 7L9 1'));
const bow = (x, y) => place(x, y, p('M0 0Q-17 -16 -17 -3Q-17 8 0 3Q17 8 17 -3Q17 -16 0 0Z', clay)
  + p('M-3 2L-9 13L0 8L9 13L3 2Z', clay) + c(0, 1, 4, gold));

const crafts = [
  ['sewing kit|sewing supplies|sewing box', () => r(12, 16, 72, 64, wood, 7)
    + r(17, 22, 62, 34, cream) + spool(33, 39, sky) + spool(63, 39, clay)
    + r(14, 55, 68, 23, sage) + r(41, 51, 14, 14, gold) + p('M26 71H70')],
  ['thread|sewing thread|spool of thread', () => tilt(-14, r(25, 19, 46, 54, clay)
    + r(17, 13, 62, 12, gold) + r(17, 68, 62, 12, gold)
    + p('M25 37L71 27M25 48L71 38M25 59L71 49M40 68L71 60M58 62Q76 60 82 79'))],
  ['pin cushion|pincushion|sewing pins', () => l('M36 57L17 26M46 48L40 15M51 52L70 19M57 56L82 36')
    + c(17, 26, 5, sage) + c(40, 15, 5, gold) + c(70, 19, 5, clay) + c(82, 36, 5, sky)
    + e(46, 59, 35, 21, clay) + e(46, 59, 15, 21, peach) + e(46, 40, 9, 6, moss)],
  ['sewing needles|sewing needle|needle and thread|sewing needle set', () =>
    p('M9 28C31 1 46 52 69 24C87 4 94 61 63 60Q46 60 51 80', 'none', 4)
    + p('M13 81L56 19Q71 3 80 14Q89 25 73 35Z', sky) + p('M57 34L72 18', 'none', 5)],
  ['bobbins|sewing bobbins|sewing machine bobbins', () => series(2, i =>
    place(28 + i * 39, 39 + i * 14, e(0, 18, 19, 10, sky) + r(-14, -9, 28, 29, i ? gold : clay)
      + e(0, -10, 19, 11, cream) + c(0, -10, 5, sky) + p('M-14 6H14M-14 13H14')))],
  ['thimble|sewing thimble', () => p('M20 72L29 26Q32 7 48 11Q64 7 67 26L76 72Z', sky)
    + series(4, i => place(33 + i * 10, 0, c(0, 27, 2, moss) + c(0, 38, 2, moss) + c(0, 49, 2, moss)))
    + r(18, 66, 60, 14, gold, 6)],
  ['embroidery hoop|cross stitch hoop|embroidery frame', () => r(37, 9, 22, 16, gold) + l('M31 14H65')
    + c(48, 50, 32, wood) + c(48, 50, 26, cream)
    + p('M48 33L54 44L67 45L57 55L60 68L48 61L36 68L39 55L29 45L42 44Z', clay)],
  ['knitting needles|knitting needle set', () => p('M16 21L23 14L68 68L76 82L62 76Z', wood)
    + p('M80 21L73 14L28 68L20 82L34 76Z', gold) + c(19, 18, 8, clay) + c(77, 18, 8, sage)
    + p('M37 42Q49 54 59 43M36 49Q49 60 61 49')],
  ['crochet hooks|crochet hook|crochet hook set', () => series(3, i => place(21 * i - 21, 0,
    tilt(14, l('M48 57V20Q48 8 57 12L57 20L52 23', 5) + r(40, 40, 16, 41, paints[i], 7) + p('M45 49H51'))))],
  ['rotary cutter|fabric cutter|quilting cutter', () => tilt(32, r(37, 23, 22, 62, gold, 10)
    + c(48, 29, 21, sky) + c(48, 29, 12, sage) + c(48, 29, 5, wood) + r(44, 55, 8, 20, clay))],
  ['fabric|fabric scraps|quilting fabric', () => series(3, i => place(i === 1 ? -4 : 1, i * 19,
    r(18, 18, 64, 23, paints[i], 9) + r(18, 18, 51, 23, paints[i], 9) + p('M26 34H56M31 25H35M46 25H50')))],
  ['weaving loom|loom|frame loom', () => r(18, 12, 60, 68, wood) + r(26, 20, 44, 51, cream)
    + series(5, i => l(`M${32 + i * 8} 10V81`, 2))
    + r(24, 47, 48, 12, clay) + r(24, 59, 48, 12, gold) + p('M20 30L80 37L75 44L17 37Z', sage)],
  ['beads|craft beads|beading supplies', () => p('M20 22Q45 8 77 21Q89 76 48 76Q9 76 20 22Z')
    + series(10, i => tilt(i * 36, c(48, 16, 10, paints[i % 4]) + c(48, 16, 3, cream)))],
  ['canvas|blank canvas|painting canvas', () => p('M13 24L72 13L82 21V70L25 81L13 74Z', wood)
    + p('M13 24L72 13V63L13 74Z', cream) + p('M72 63L82 70M23 34L33 26M23 45L44 29')],
  ['oil paints|paint tubes|acrylic paints', () => series(3, i => place(25 * i, i === 1 ? 0 : 8,
    r(17, 10, 12, 16, wood, 2) + p('M12 71V27L17 20H29L34 27V71Z', cream)
    + r(12, 31, 22, 24, paints[i]) + p('M12 64H34M19 39H27M19 46H25')))],
  ['palette knife|painting knife', () => tilt(34, r(39, 9, 18, 32, wood, 8)
    + l('M48 40L54 45L46 54', 5) + p('M45 45L64 59L48 87L32 59Z', sky) + p('M36 65L46 61L59 69L48 87Z', sage))],
];


const strings = body => tilt(31, body + r(43, 15, 10, 40, wood, 2) + r(39, 8, 18, 15, gold)
  + p('M36 13H60M36 19H60M48 22V66M39 67H57'));
const wind = (tube, extra) => tilt(33, tube + series(5, i => c(48, 28 + i * 9, 3, gold)) + extra);

const instruments = [
  ['electric guitar|electric guitars|bass guitar', () => strings(
    p('M43 50Q35 47 31 34Q21 38 28 55C11 82 44 90 61 80Q78 75 64 59Q60 55 66 41L54 50Z', clay)
    + p('M41 46H59L54 64H35Z', cream) + c(60, 72, 3, wood))],
  ['banjo|banjos', () => strings(c(48, 59, 23, wood) + c(48, 59, 17, cream) + p('M28 59H34M62 59H68M48 76V81'))],
  ['mandolin|mandolins', () => strings(p('M48 30C14 56 20 83 48 83C76 83 82 56 48 30Z', peach)
    + p('M38 54Q30 50 35 62M58 54Q66 50 61 62') + e(48, 55, 7, 5, moss))],
  ['harp|lap harp', () => p('M16 16Q36 30 52 16Q69 6 81 25L58 80H34V72H40Z', gold)
    + p('M28 30Q49 36 66 21L70 25L49 68Z', cream) + p('M38 31V46M47 30V61M56 27V48M66 22L74 23')],
  ['xylophone|glockenspiel', () => r(10, 28, 76, 9, wood) + r(10, 60, 76, 9, wood)
    + series(6, i => r(13 + i * 12, 16 + i * 3, 11, 63 - i * 5, paints[i % 4]))
    + l('M24 72L73 26', 4) + c(74, 24, 8, gold)],
  ['saxophone|alto saxophone|sax', () => p('M27 15Q40 10 45 26L56 62Q62 72 68 60L55 41L84 31L82 60Q80 81 57 81Q40 81 37 61Z', gold)
    + e(69, 36, 16, 7, wood) + l('M33 17H14L10 25', 6)
    + series(4, i => c(33 + i * 4, 30 + i * 10, 4, cream))],
  ['clarinet|woodwind clarinet', () => wind(r(39, 15, 18, 58, moss), p('M44 17L48 7L54 17ZM39 68L30 81H66L57 68Z', wood) + p('M39 22H57M39 50H57'))],
  ['flute|concert flute|silver flute', () => wind(r(40, 8, 16, 75, sky), e(48, 17, 11, 6, sage)
    + p('M40 73H56M40 78H56M39 33H31V54H40'))],
  ['trombone|slide trombone', () => tilt(-24, r(10, 31, 69, 35, gold, 17) + r(18, 40, 53, 17, cream, 8)
    + p('M33 40L20 20L37 23L42 40H63L84 28V62L63 49H33Z', gold) + p('M29 41V57M51 49V57'))],
  ['harmonica|mouth organ', () => tilt(-19, r(10, 30, 76, 39, sky, 9)
    + r(10, 44, 76, 18, wood) + series(7, i => r(14 + i * 10, 48, 7, 10, cream, 1)) + l('M28 37H68'))],
  ['accordion|concertina', () => r(21, 27, 54, 41, clay) + series(6, i => r(30 + i * 7, 23, 6, 49, gold, 2))
    + r(10, 17, 21, 61, cream) + r(70, 17, 16, 61, moss)
    + series(5, i => place(0, i * 10, l('M11 27H23') + c(78, 27, 2, cream)))],
  ['maracas|maraca|pair of maracas', () => series(2, i => tilt(i ? 28 : -28, r(43, 30, 10, 55, wood, 5)
    + e(48, 25, 16, 19, i ? gold : clay) + p('M33 21L40 29L48 21L56 29L63 21')))],
  ['tambourine|hand tambourine', () => c(48, 46, 32, clay) + c(48, 46, 23, cream)
    + series(8, i => tilt(45 * i, e(48, 18, 8, 6, gold) + p('M41 18H55')))],
  ['cymbals|cymbal|crash cymbals', () => series(2, i => place(0, i * 33,
    e(48, 31, 37, 12, gold) + e(48, 29, 18, 8, peach) + r(43, 16, 10, 13, wood)))],
  ['metronome|mechanical metronome', () => p('M36 11H60L78 80H18Z', wood)
    + p('M41 19H55L60 59H36Z', cream) + l('M48 64L25 24', 4)
    + r(25, 28, 18, 12, gold) + c(48, 66, 7, moss) + p('M45 27H53M45 35H53')],
  ['guitar stand|instrument stand', () => l('M48 20V62L18 81M48 62L78 81M48 62V82M32 14V24H64V14', 6)
    + p('M17 44V55H79V44', 'none', 5) + r(25, 10, 14, 14, wood) + r(57, 10, 14, 14, wood)
    + r(10, 36, 14, 15, gold) + r(72, 36, 14, 15, gold) + c(48, 55, 7, moss)],
];

const lantern = (x, y, shade) => place(x, y, l('M0 -32V-18M0 18V30')
  + r(-8, -22, 16, 44, gold) + e(0, 0, 16, 18, shade) + p('M-12 -8H12M-16 0H16M-12 8H12'));
const cake = (x, y) => place(x, y, p('M-8 0H8L6 10H-6Z', peach) + p('M-9 0Q-6 -14 1 -10Q8 -9 9 0Z', cream)
  + c(0, -11, 3, clay));

const parties = [
  ['balloon pump|hand balloon pump|balloon inflator', () => tilt(27,
    r(40, 22, 16, 26, sky) + r(31, 36, 34, 35, clay) + r(28, 29, 40, 10, gold)
    + r(29, 12, 38, 12, moss) + p('M40 71V79L48 85L56 79V71Z', wood) + p('M39 49H56M39 58H56'))],
  ['balloon arch|balloon garland|balloon stand', () => l('M16 79V50C16 8 80 8 80 50V79M9 79H23M73 79H87', 4)
    + [[16,60],[16,40],[28,25],[48,19],[68,25],[80,40],[80,60]].map(([x, y], i) => c(x, y, 10, paints[i % 4])).join('')],
  ['confetti|party popper|confetti poppers', () => p('M13 80L29 28L65 64Z', gold) + p('M22 49L44 71L55 67L26 38Z', clay)
    + l('M44 36Q39 22 55 12M59 47Q66 29 84 35M66 55L79 50') + c(76, 19, 6, sage) + c(28, 13, 5, sky) + c(74, 73, 5, clay)],
  ['party horns|party blowers|party horn', () => tilt(-26, r(9, 44, 29, 14, gold) + r(24, 40, 44, 23, sage)
    + c(67, 42, 21, clay) + c(67, 42, 12, peach) + p('M67 42H80M32 44L42 60M44 44L54 60'))],
  ['pinata|pinatas|donkey pinata', () => p('M33 40L24 12H14L12 35L23 41V78H36L39 63H61L64 78H76V35L66 41Z', clay)
    + p('M11 22L18 10L27 21H41V36H24Z', gold) + c(24, 25, 3, ink)
    + p('M23 44H76V56L69 53L62 58L55 53L48 58L41 53L34 58L23 54Z', sage) + l('M75 41Q85 38 85 63M48 41V13')],
  ['favor boxes|party favor boxes|favour boxes', () => series(2, i => place(9 + i * 39, i ? 31 : 17,
    r(0, 12, 38, 39, i ? sage : gold) + r(0, 10, 38, 10, wood) + p('M19 18V49') + bow(19, 5)))],
  ['paper lantern|paper lanterns|hanging lanterns', () => lantern(27, 39, clay) + lantern(68, 52, sage)],
  ['photo booth props|photo props|photobooth props', () => l('M33 32L43 81M70 44L61 81', 4)
    + p('M10 15H32V33H10ZM39 15H61V33H39Z', sky) + l('M32 22H39', 5)
    + p('M59 46Q46 28 33 49L24 44Q26 68 59 57Q87 68 88 44L78 49Q69 30 59 46Z', wood)],
  ['backdrop stand|photo backdrop stand|background stand', () => l('M16 72V16H80V72M8 81L16 72L25 81M71 81L80 72L88 81', 5)
    + p('M23 16H73V66H23Z', sage) + p('M31 29V57M66 24V50M24 24H72')],
  ['balloon weights|balloon weight', () => series(2, i => place(26 + i * 42, i ? 46 : 40,
    l('M0 5L-4 -22L4 -30M0 5L11 -23') + p('M-11 -12H11L6 4Q35 33 0 34Q-35 33 -6 4Z', i ? gold : clay)
    + r(-11, 1, 22, 8, sage)))],
  ['streamers|party streamers|crepe paper', () => series(3, i => place(6 + i * 24, 4 + i * 4,
    e(18, 22, 12, 12, paints[i]) + c(18, 22, 5, cream)
    + p('M9 30Q28 37 12 46Q1 60 20 67L27 60Q14 53 24 45Q35 32 27 28Z', paints[i])))],
  ['chair covers|chair cover|wedding chair covers', () => p('M24 22Q48 4 72 22V45L83 74Q73 83 48 77Q24 84 13 74L24 45Z', cream)
    + p('M23 36L48 44L73 36V49L48 52L23 49Z', sage) + p('M29 55L24 77M67 55L72 77') + bow(48, 45)],
  ['table runner|table runners|wedding table runner', () => p('M12 35L59 16L85 29L38 51Z', wood)
    + p('M12 35V64L38 79V51L85 29V58L38 79Z', cream) + p('M31 28L46 22L70 36V66L55 72V43Z', clay)
    + p('M55 57L70 50M28 55L18 49')],
  ['chafing dish|chafing dishes|buffet warmer', () => p('M18 42V78M78 42V78M18 71H78M37 22V14H59V22', 'none', 5)
    + r(11, 22, 74, 20, sky, 8) + p('M12 35H84L73 55H23Z', sage)
    + r(36, 61, 24, 12, gold) + p('M8 35H88M24 29H72')],
  ['drink dispenser|beverage dispenser|lemonade dispenser', () => r(22, 16, 51, 49, cream, 9)
    + p('M22 35Q36 29 48 35T73 35V55Q73 65 63 65H32Q22 65 22 55Z', gold)
    + r(19, 11, 57, 10, wood) + r(26, 65, 44, 14, sage) + p('M55 52H82V62M73 52V42', 'none', 5)
    + c(38, 48, 9, peach) + p('M38 39V57M29 48H47')],
  ['cupcake stand|cupcake tower|tiered stand', () => l('M48 15V78', 6)
    + cake(48, 24) + cake(33, 43) + cake(63, 43) + cake(22, 64) + cake(48, 64) + cake(74, 64)
    + r(25, 33, 46, 6, gold) + r(15, 53, 66, 6, sage) + r(8, 74, 80, 7, wood)],
];

const star = (x, y, scale = 1) => place(x, y, g(`scale(${scale})`,
  p('M0 -15L5 -5L16 -4L8 4L10 14L0 9L-10 14L-8 4L-16 -4L-5 -5Z', gold)));
const evergreen = () => r(42, 63, 12, 17, wood) + p('M48 15L25 40H35L18 56H30L12 70H84L66 56H78L61 40H71Z', sage);
const egg = (x, y, color) => place(x, y, p('M0 -22C12 -22 25 20 0 20C-25 20 -12 -22 0 -22Z', color)
  + p('M-13 -2L-6 4L0 -2L6 4L13 -2M-11 11H11'));
const flames = (x, y) => place(x, y, p('M0 -12Q-11 1 0 2Q11 1 0 -12Z', gold));
const bat = (x, y) => place(x, y, p('M0 0L7 -6L9 1Q15 -7 20 -4L14 11L7 8L0 17L-7 8L-14 11L-20 -4Q-15 -7 -9 1L-7 -6Z', moss));

const holidays = [
  ['christmas tree|artificial christmas tree|holiday tree', () => evergreen() + star(48, 18, .76)
    + l('M35 37L65 49M28 57L60 66', 2) + c(39, 43, 4, clay) + c(60, 51, 4, gold) + c(39, 61, 4, sky)],
  ['christmas stocking|christmas stockings|holiday stocking', () => p('M28 20H67V63Q64 80 27 80Q4 76 14 59L30 49Z', clay)
    + r(23, 12, 50, 20, cream, 6) + p('M15 58Q37 56 34 80Q3 79 15 58ZM67 47Q48 51 54 72L67 61Z', sage) + star(48, 45, .55)],
  ['christmas ornaments|ornaments|baubles|tree ornaments', () => series(2, i => place(28 + i * 40, 46 + i * 13,
    c(0, -30, 7, cream) + r(-8, -27, 16, 12, wood) + c(0, 0, 21, i ? gold : clay)
    + p('M-20 -5L-10 4L0 -5L10 4L20 -5M-16 12H16')))],
  ['holiday wreath|christmas wreath|door wreath', () => c(48, 45, 32, moss) + c(48, 45, 19, cream)
    + series(9, i => tilt(40 * i, c(48, 20, 6, i % 3 ? sage : clay))) + bow(48, 70)],
  ['tree topper|christmas tree topper|star tree topper', () => p('M44 50L35 81H61L52 50Z', wood)
    + star(48, 40, 2) + p('M48 12L48 40L68 67M48 40L19 32M48 40L29 67M48 40L77 32')],
  ['sleigh bells|jingle bells', () => bow(48, 18) + l('M41 22L29 44M53 22L67 47', 4)
    + series(2, i => place(29 + i * 38, 52 + i * 8, c(0, 0, 20, gold) + p('M-18 -5H18M0 0V20') + c(0, 4, 4, wood)))],
  ['snowman decoration|snowman', () => c(48, 58, 23, cream) + c(48, 30, 17, cream)
    + r(31, 10, 34, 13, moss) + r(24, 18, 48, 6, wood) + r(29, 42, 38, 8, clay)
    + c(42, 30, 2, ink) + c(54, 30, 2, ink) + p('M46 33L57 37H46Z', gold) + l('M48 58V60M48 68V70M26 55L11 43M70 55L85 43')],
  ['snow globe|snowglobe', () => c(48, 41, 32, sky) + g('translate(19 20) scale(.6)', evergreen())
    + p('M26 64H70L79 81H17Z', wood) + c(30, 30, 2, cream) + c(65, 23, 2, cream) + c(69, 43, 2, cream)],
  ['menorah|hanukkah menorah|chanukiah', () => series(4, i => place(9 * i, 0,
    p(`M12 35V49Q12 59 ${48 - 9 * i} 59`, 'none', 3) + p(`M${84 - 18 * i} 35V49Q${84 - 18 * i} 59 ${48 - 9 * i} 59`, 'none', 3)
    + flames(12, 32) + flames(84 - 18 * i, 32))) + l('M48 21V76', 5) + flames(48, 20) + r(25, 73, 46, 8, gold)],
  ['dreidel|dreidels', () => tilt(20, r(41, 9, 14, 24, gold) + p('M18 28H78V57L48 82L18 57Z', sky)
    + p('M57 28V57L48 82L75 59V28Z', sage) + p('M18 57H78') + star(37, 42, .62))],
  ['easter basket|easter baskets', () => l('M18 55Q18 9 48 9Q78 9 78 55', 5)
    + egg(30, 47, sky) + egg(65, 47, clay) + egg(48, 41, gold)
    + p('M12 48H84L73 79H23Z', wood) + p('M18 62H78M33 49L39 78M63 49L57 78') + bow(48, 58)],
  ['easter eggs|plastic easter eggs|decorated eggs', () => egg(48, 35, sage) + egg(26, 58, peach) + egg(69, 58, sky) + egg(48, 62, gold)],
  ['jack o lantern|jackolantern|halloween pumpkin', () => p('M42 30L44 11H61L51 31Z', wood)
    + e(48, 51, 37, 29, clay) + e(48, 51, 24, 29, peach) + p('M25 46L35 34L42 46ZM54 46L61 34L71 46Z', gold)
    + p('M24 55L35 59L42 55L48 61L56 56L63 60L72 54Q48 84 24 55Z', ink)],
  ['ghost decoration|halloween ghost|ghost decorations', () => p('M16 79L20 36C20 2 76 2 76 36L80 79L64 68L48 79L32 68Z', cream)
    + e(36, 38, 5, 9, moss) + e(60, 38, 5, 9, moss) + e(48, 54, 6, 8, wood)],
  ['bat garland|halloween garland|bat decorations', () => l('M9 18Q48 44 87 18M26 27V37M70 27V37M48 31V61')
    + bat(26, 37) + bat(70, 37) + bat(48, 61)],
  ['heart garland|valentine decorations|valentines day decorations', () => l('M9 15Q48 51 87 15M24 26V42M72 26V42M48 33V56')
    + [24, 48, 72].map(x => place(x, x === 48 ? 54 : 38, p('M0 4C-19 -15 -25 11 0 26C25 11 19 -15 0 4Z', x === 48 ? clay : peach))).join('')],
];

export default [...crafts, ...instruments, ...parties, ...holidays];
