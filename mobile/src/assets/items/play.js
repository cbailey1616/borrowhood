import { p, r, e, c, l, g, sage, moss, cream, gold, peach, wood, sky, clay, ink } from './shapes';

// Court and field equipment
const soccerPanel = () => p('M38 16L48 23L58 16Q48 13 38 16Z', ink)
  + l('M48 23V34', 2.5);
const volleyballPanel = fill =>
  p('M48 48Q59 33 48 15A33 33 0 0 1 76.58 64.5Q55.5 65 48 48Z', fill)
  + l('M54.5 57.4Q69 39 61 17.7M64 62.9Q78 46 72 25.4', 2.4);
const stringBed = () => e(48, 29, 19, 23, sage) + e(48, 29, 14, 18, cream)
  + l('M42 14V44M48 12V46M54 14V44M37 19H59M35 26H61M35 33H61M38 40H58', 1.6);
const racketGrip = () => r(43, 62, 10, 26, wood, 3) + l('M44 70L52 66M44 78L52 74M44 85L52 81', 2);

const wheel = (x, y, size) => c(x, y, size, moss) + c(x, y, size * 0.45, cream);
const dumbbellEnd = () => r(8, 40, 8, 16, sky, 3) + r(14, 28, 10, 40, moss)
  + r(24, 23, 11, 50, sage);
const skateBoot = color => p('M18 19H46L50 37Q55 45 72 47Q82 48 82 60H18Q14 51 18 43Z', color)
  + r(15, 14, 33, 10, cream) + p('M18 43Q33 44 35 60H18Q14 51 18 43Z', peach)
  + l('M39 31H48M42 39L51 37M46 46L56 42M53 51L62 45', 2.5)
  + r(15, 58, 68, 7, wood, 3);
const snowshoe = () => p('M48 81Q33 57 33 33Q33 11 48 11Q63 11 63 33Q63 57 48 81Z', wood)
  + p('M48 70Q38 48 38 32Q38 17 48 17Q58 17 58 32Q58 48 48 70Z', cream)
  + l('M39 28L54 20M42 20L57 28M42 55L55 48M41 48L54 55M44 60H52', 2)
  + r(41, 29, 14, 21, moss, 6) + r(35, 34, 26, 9, gold, 2);

export default [
  ['basketball|basketballs|indoor basketball|outdoor basketball|youth basketball', () =>
    c(48, 48, 33, clay)
    + g('rotate(23 48 48)', l('M15 48H81M48 15V81M23 27C49 35 49 61 23 69M73 27C47 35 47 61 73 69'))],
  ['basketball hoop|basketball hoops|basketball goal|portable basketball hoop|basketball net', () =>
    r(14, 12, 68, 45, sage, 8) + r(20, 18, 56, 33, cream, 5) + r(34, 29, 28, 18, gold, 1)
    + p('M27 47L34 78Q48 83 62 78L69 47Z', cream)
    + l('M28 50L58 79M42 49L64 69M55 49L66 60M68 50L38 79M54 49L32 69M41 49L30 60', 1.8)
    + r(22, 43, 52, 8, clay)],
  ['soccer ball|soccer balls|kids soccer ball|size 5 soccer ball|youth soccer ball', () =>
    c(48, 48, 33, cream)
    + [0, 72, 144, 216, 288].map(a => g(`rotate(${a} 48 48)`, soccerPanel())).join('')
    + p('M48 34L61 44L56 59H40L35 44Z', ink)],
  ['soccer goal|soccer goals|soccer net|soccer nets|portable soccer goal|pop up soccer goal', () =>
    p('M13 26H70L87 70H31L13 78Z', sky)
    + l('M13 26L31 70M24 26L42 70M35 26L53 70M46 26L64 70M57 26L75 70M13 37H74M13 48H78M13 59H82M13 69L27 60M13 57L23 51M13 44L19 41', 1.8)
    + p('M10 78V26Q10 21 15 21H67Q73 21 73 27V78H66V28H17V78Z', cream)
    + p('M66 78L87 70V75L73 81H66Z', gold) + l('M10 71H17M66 71H73')],
  ['football|footballs|american football|youth football|rugby ball|rugby balls', () =>
    g('rotate(-34 48 48)', p('M7 48C19 13 77 13 89 48C77 83 19 83 7 48Z', clay)
      + p('M19 31Q29 48 19 65L26 69Q37 48 26 27Z', cream)
      + p('M77 31Q67 48 77 65L70 69Q59 48 70 27Z', cream)
      + l('M7 48H89', 2) + r(30, 45, 36, 6, cream, 3)
      + l('M38 42V54M45 42V54M52 42V54M59 42V54', 2.5))],
  ['baseball|baseballs|softball|softballs|practice baseballs', () =>
    c(48, 48, 33, cream)
    + g('rotate(-20 48 48)', l('M27 23C44 34 44 62 27 73M69 23C52 34 52 62 69 73', 2)
      + l('M29 32L37 27M33 40L41 37M34 48H43M33 56L41 59M29 64L37 69M67 32L59 27M63 40L55 37M62 48H53M63 56L55 59M67 64L59 69', 2.7))],
  ['baseball bat|baseball bats|softball bat|softball bats|kids baseball bat|t ball bat', () =>
    p('M14 73L38 50L65 15Q71 7 80 16Q89 25 81 31L46 58L23 82Z', gold)
    + p('M14 73L33 55L41 63L23 82Z', moss) + p('M11 76Q8 73 13 70L26 83Q23 88 20 85Z', wood)
    + l('M19 69L30 75M24 64L35 70M57 39L73 20', 2.4)
    + c(70, 68, 13, cream) + l('M62 58Q71 68 62 78M78 58Q69 68 78 78', 2)],
  ['baseball glove|baseball gloves|baseball mitt|softball glove|softball mitt|catchers mitt', () =>
    p('M20 65L10 34Q8 23 19 25L27 40L20 24Q18 15 28 15L39 34L32 17Q31 8 41 10L51 31L47 17Q47 8 57 13L67 47L74 34Q83 27 86 39Q84 55 69 69L62 79H35Z', wood)
    + p('M27 45Q44 34 59 36L65 52L53 70H36Z', gold)
    + l('M22 55L34 48M33 64L45 61M60 22L69 25L65 31L73 35L68 42M15 32L21 30M25 23L32 20M37 18L44 15', 2.3)
    + c(55, 48, 16, cream) + l('M44 37Q57 48 44 59M66 37Q53 48 66 59', 2)
    + p('M29 68L36 80H64L69 68Z', clay) + r(42, 71, 14, 6, cream, 2)],
  ['volleyball|volleyballs|beach volleyball|indoor volleyball', () =>
    volleyballPanel(sky) + g('rotate(120 48 48)', volleyballPanel(gold))
    + g('rotate(240 48 48)', volleyballPanel(cream))],
  ['tennis ball|tennis balls|practice tennis balls|can of tennis balls', () =>
    c(61, 37, 22, gold) + l('M45 23Q70 32 54 58M79 24Q64 38 79 49', 2.6)
    + c(35, 55, 26, sage) + l('M11 45C29 55 36 48 39 30M32 81C29 63 44 55 61 60', 3)],
  ['tennis racket|tennis rackets|tennis racquet|tennis racquets|kids tennis racket|squash racket', () =>
    g('rotate(40 48 48)', p('M33 43L44 64H52L63 43H56L48 57L40 43Z', moss) + stringBed() + racketGrip())
    + c(72, 69, 11, gold) + l('M62 66Q74 68 73 58M70 80Q68 71 83 71', 2)],
  ['pickleball paddle|pickleball paddles|pickleball racket|pickleball set|pickleball racquet', () =>
    g('rotate(38 48 48)', p('M42 64L28 49Q24 45 24 38V24Q24 10 38 10H58Q72 10 72 24V38Q72 45 68 49L54 64Z', moss)
      + p('M24 32L48 44L72 32V40L48 53L24 40Z', cream)
      + p('M35 10H61L48 27Z', gold) + racketGrip())
    + c(71, 68, 13, gold) + c(65, 65, 1.6, ink) + c(74, 62, 1.6, ink)
    + c(77, 71, 1.6, ink) + c(68, 74, 1.6, ink)],
  ['badminton racket|badminton rackets|badminton racquet|badminton set|badminton racquets', () =>
    g('rotate(36 48 48)', l('M48 46V68', 4) + stringBed() + racketGrip())
    + p('M50 51L76 54Q81 56 77 61Q84 63 79 68Q86 71 80 74L54 63Z', cream)
    + l('M54 55L77 61M54 59L79 68', 2) + p('M51 51Q41 53 47 62Q50 65 56 63L59 52Z', gold)],
  ['golf clubs|golf club set|set of golf clubs|golf bag|golf set|junior golf clubs', () =>
    l('M32 41L23 18M42 39L39 11M51 41L59 18M57 41L71 26', 4)
    + r(10, 13, 16, 10, gold) + r(25, 8, 16, 9, sky) + r(56, 10, 19, 11, sage)
    + r(68, 21, 16, 9, sky)
    + p('M59 39Q84 43 79 61Q76 72 58 74V67Q72 64 72 55Q72 47 59 46Z', wood)
    + p('M21 36H65L59 80H27Z', moss) + r(18, 32, 50, 10, sage)
    + r(32, 49, 22, 24, cream, 6) + l('M33 57H53M46 57V62', 2.4)],
  ['hockey stick|hockey sticks|ice hockey stick|street hockey stick|field hockey stick', () =>
    p('M70 10L78 14L46 74Q44 79 37 79H14Q9 79 9 73V66Q9 62 14 62L36 66Z', wood)
    + p('M70 10L78 14L67 34L59 30Z', sage)
    + p('M15 62L30 65L27 79H12Z', cream) + l('M22 64L19 78M67 17L74 21M64 23L71 27', 2)
    + r(58, 67, 28, 13, ink, 5) + e(72, 68, 14, 5, moss)],
  ['boxing gloves|boxing glove|sparring gloves|kids boxing gloves|training gloves', () =>
    p('M25 60C17 54 11 46 13 32C15 13 37 9 56 15Q75 22 69 41L61 59Z', clay)
    + p('M42 49C59 47 53 34 65 33Q82 28 82 41Q81 54 63 63L39 65L23 57', peach)
    + r(22, 57, 45, 23, clay, 5) + r(28, 62, 32, 12, cream, 2)
    + l('M22 32Q23 23 34 22M63 44Q64 40 70 40M36 68H50', 2.5)],
  ['dumbbells|dumbbell|hand weights|free weights|weights|dumbbell set|pair of dumbbells', () =>
    g('rotate(-28 48 48)', r(25, 42, 46, 12, sky, 2) + dumbbellEnd()
      + g('translate(96 0) scale(-1 1)', dumbbellEnd()) + l('M43 43L39 53M50 43L46 53M57 43L53 53', 2))],
  ['kettlebell|kettlebells|kettle bell|kettle bells|kettlebell set', () =>
    p('M30 48L22 29Q16 11 36 11H60Q80 11 74 29L66 48L56 44L63 28Q65 22 57 22H39Q31 22 33 28L40 44Z', sky)
    + p('M28 80C6 63 22 35 48 35C74 35 90 63 68 80Z', moss)
    + c(48, 58, 14, sage) + p('M51 47L40 60H47L45 69L56 55H49Z', gold, 2)],
  ['yoga mat|yoga mats|exercise mat|exercise mats|pilates mat|workout mat', () =>
    p('M12 30L53 17L86 65L39 80L12 51Z', sage)
    + p('M58 25L63 32L20 47L15 40ZM30 71L77 55L81 60L35 76Z', cream)
    + p('M19 61Q11 59 9 49Q6 33 19 29L57 16Q73 11 78 29Q81 45 69 49L29 62Z', moss)
    + e(23, 46, 14, 16, sage) + l('M34 54Q25 65 17 54Q9 42 21 37Q31 35 31 46Q31 53 24 52Q20 52 20 47', 2.4)
    + p('M35 24Q51 30 49 56L59 52Q61 28 45 21Z', gold)],
  ['jump rope|jump ropes|skipping rope|skipping ropes|speed rope', () =>
    l('M27 43C10 57 9 80 32 80C66 80 64 40 47 40C30 40 30 73 58 73C87 73 90 49 69 39', 4)
    + g('rotate(30 32 30)', r(26, 12, 12, 39, clay, 6) + r(24, 10, 16, 10, gold) + l('M27 36H37M27 42H37', 2))
    + g('rotate(-30 64 30)', r(58, 12, 12, 39, clay, 6) + r(56, 10, 16, 10, gold) + l('M59 36H69M59 42H69', 2))],

  // Wheels and winter sports
  ['skateboard|skateboards|longboard|longboards|kids skateboard|cruiser skateboard', () =>
    g('rotate(-29 48 48)', r(8, 32, 80, 32, wood, 16) + r(8, 27, 80, 32, gold, 16)
      + p('M36 27H59L48 43L59 59H36L47 43Z', clay)
      + l('M21 41H24M21 48H24M72 41H75M72 48H75M27 64V69M69 64V69', 3)
      + wheel(27, 70, 7) + wheel(69, 70, 7))],
  ['scooter|scooters|kick scooter|kids scooter|folding scooter|push scooter', () =>
    wheel(21, 71, 10) + wheel(76, 71, 10)
    + p('M21 63H53L67 48L72 53L57 71H25Z', gold)
    + p('M72 69L59 16H66L79 69Z', sage) + r(43, 12, 36, 8, wood)
    + p('M63 35L71 33L74 43L65 45Z', clay) + l('M10 63Q16 55 27 58M56 13V19', 3)],
  ['roller skates|roller skate|quad skates|kids roller skates|roller skating shoes', () =>
    skateBoot(sage) + l('M26 65V71H63V65M75 65L78 72', 4) + r(74, 70, 11, 7, clay, 3)
    + wheel(26, 72, 9) + wheel(63, 72, 9) + p('M23 31H32L28 37H23Z', gold)],
  ['ice skates|ice skate|figure skates|hockey skates|kids ice skates', () =>
    p('M20 59H31V74H20ZM57 60H67V74H57Z', sky)
    + p('M13 73H69Q78 73 81 68L85 72Q80 80 69 80H13Z', sky)
    + skateBoot(cream) + l('M39 29C46 14 64 27 49 31C61 42 67 25 48 30', 2.2)],
  ['sled|sleds|sledge|snow sled|toboggan|kids sled|wooden sled', () =>
    l('M12 58Q10 36 30 23Q43 15 53 33M22 69L72 69M24 48V69M62 48V69', 4)
    + p('M27 51L37 48V74H27ZM60 51L70 48V74H60Z', wood)
    + p('M86 74H25Q14 74 14 63Q14 54 23 55V49Q8 46 8 63Q8 81 24 81H86Z', clay)
    + p('M13 41L25 30H83L72 41Z', gold) + l('M20 35H77', 2)
    + r(12, 40, 63, 9, wood, 2)],
  ['snowshoes|snow shoes|pair of snowshoes|kids snowshoes', () =>
    g('translate(-16 0) rotate(-12 48 46)', snowshoe())
    + g('translate(16 0) rotate(12 48 46)', snowshoe())],
  ['snowboard|snowboards|kids snowboard|snowboard with bindings', () =>
    g('rotate(35 48 48)', r(32, 7, 32, 81, sky, 16) + p('M32 37L64 49V60L32 48Z', moss)
      + p('M33 20L45 10L50 16L56 11L63 20Z', cream)
      + g('rotate(18 48 30)', r(35, 23, 26, 14, wood, 5) + r(43, 21, 10, 18, gold))
      + g('rotate(-18 48 65)', r(35, 58, 26, 14, wood, 5) + r(43, 56, 10, 18, gold))
      + l('M41 79H55', 2))],

  // Camping, fishing and the beach
  ['backpack|backpacks|hiking backpack|camping backpack|backpacking pack|daypack|rucksack', () =>
    l('M39 23V16Q39 8 48 8Q57 8 57 16V23', 4)
    + r(22, 19, 52, 59, moss, 13)
    + r(13, 46, 16, 29, sage, 5) + r(67, 46, 16, 29, sage, 5)
    + p('M21 27Q21 17 31 17H65Q75 17 75 27V37Q48 49 21 37Z', sage)
    + r(28, 52, 40, 29, cream, 8) + l('M29 61H67M58 61V67M14 54H21M75 54H82', 2.4)
    + r(30, 33, 8, 14, wood, 2) + r(58, 33, 8, 14, wood, 2)
    + p('M41 31L48 23L55 31L48 37Z', gold)],
  ['trekking poles|hiking poles|walking poles|hiking sticks|trekking pole|hiking pole', () =>
    g('rotate(21 48 48)', l('M48 30V84M41 76H55', 4) + r(43, 12, 10, 25, wood, 5)
      + r(44, 48, 8, 13, sky, 2) + l('M52 15C72 9 65 43 53 32M44 26H52', 2.5))
    + g('rotate(-21 48 48)', l('M48 30V84M41 76H55', 4) + r(43, 12, 10, 25, gold, 5)
      + r(44, 48, 8, 13, sky, 2) + l('M44 15C24 9 31 43 43 32M44 26H52', 2.5))],
  ['hammock|hammocks|camping hammock|portable hammock|double hammock|hammock with stand', () =>
    p('M9 18L15 16L34 72H62L81 16L87 18L68 79H28Z', wood)
    + l('M11 21L23 39L30 31L11 21M85 21L73 39L66 31L85 21M21 79H75')
    + p('M21 35Q48 61 75 35Q69 66 48 66Q27 66 21 35Z', gold)
    + p('M21 35Q48 51 75 35Q48 79 21 35Z', sage)
    + l('M30 44Q48 66 66 44M24 31L19 39M72 31L77 39', 2)],
  ['camping cot|camp cot|camp bed|folding cot|folding camp bed|camping bed', () =>
    l('M30 55L81 79M82 50L32 79M12 40L65 67M64 40L14 67', 4)
    + p('M9 37L64 27L87 46L30 56Z', sage)
    + p('M9 37L30 56V63L9 45ZM30 56L87 46V53L30 63Z', moss)
    + p('M16 34L29 31L45 45L31 48Q24 49 16 34Z', cream)
    + c(57, 65, 4, gold) + l('M47 50L79 45', 2.4)],
  ['sleeping pad|sleeping pads|camping mat|camping mats|sleeping mat|foam sleeping pad', () =>
    p('M14 32L56 13L83 58L39 81Z', moss)
    + p('M13 27L55 9L83 54L38 76Z', sage)
    + l('M28 30L54 19M32 37L58 25M36 44L62 32M40 51L66 39M44 58L70 46M48 65L74 53', 3)
    + p('M23 45L67 26L71 33L28 53Z', wood)
    + p('M54 31L62 28L68 37L59 41Z', gold)],
  ['compass|hiking compass|camping compass|pocket compass|orienteering compass', () =>
    c(48, 16, 8, gold) + c(48, 16, 3, cream) + c(48, 51, 31, gold) + c(48, 51, 25, cream)
    + l('M48 27V33M48 69V75M24 51H30M66 51H72M32 35L35 38M61 64L64 67', 2.6)
    + p('M34 67L42 46L62 35L54 56Z', sky) + p('M42 46L62 35L54 56Z', clay)
    + c(48, 51, 3, gold)],
  ['binoculars|pair of binoculars|birding binoculars|bird watching binoculars|compact binoculars', () =>
    r(24, 15, 17, 17, wood) + r(55, 15, 17, 17, wood)
    + r(30, 30, 36, 28, moss) + r(40, 31, 16, 18, gold)
    + p('M10 63L21 25H42L43 64ZM86 63L75 25H54L53 64Z', sage)
    + l('M19 35H42M54 35H77M46 35V45M51 35V45', 2.4)
    + c(26, 64, 17, moss) + c(70, 64, 17, moss) + c(26, 64, 12, sky) + c(70, 64, 12, sky)
    + l('M18 65Q18 58 25 56M62 65Q62 58 69 56', 2.3)],
  ['fishing rod|fishing rods|fishing pole|fishing poles|rod and reel|fly rod', () =>
    p('M12 74Q45 5 81 12Q46 18 19 78Z', wood)
    + l('M80 12L78 60Q78 76 67 73Q60 71 61 61L66 66M68 59L62 61', 2)
    + g('rotate(34 21 65)', r(15, 47, 12, 36, moss) + l('M16 55H26M16 76H26', 2.4))
    + c(39, 57, 12, gold) + c(39, 57, 6, cream) + l('M40 58L49 68H53M42 29L47 34M59 17L62 21', 3)
    + e(78, 46, 8, 11, cream) + p('M70 46Q70 35 78 35Q86 35 86 46Z', clay)],
  ['tackle box|fishing tackle box|fishing tackle|fishing kit|tackle kit', () =>
    p('M18 47L12 24Q11 19 17 19H79Q85 19 84 24L78 47Z', moss)
    + p('M20 43L18 26H78L76 43Z', cream)
    + l('M27 26V34Q27 40 34 39Q38 39 37 33L34 35M57 26V35Q57 40 64 39Q68 38 67 32L64 34', 2)
    + e(47, 32, 4, 7, clay) + p('M10 49L19 41H77L86 49L81 79H15Z', gold)
    + r(9, 48, 78, 9, sage) + l('M27 49V56M69 49V56M22 67H34M62 67H74', 2.6)
    + r(41, 52, 14, 14, wood, 2)],
  ['fishing net|fishing nets|landing net|fish net|dip net|bait net', () =>
    p('M13 74L45 42L53 50L21 82Z', wood) + p('M13 74L29 58L37 66L21 82Z', gold)
    + p('M36 43Q28 27 59 13Q80 6 84 31Q86 52 66 66Q52 73 36 43Z', sky)
    + l('M35 37L59 62M41 26L72 57M51 19L80 48M63 15L83 35M40 48L73 15M46 56L81 22M54 64L84 34', 1.6)
    + p('M37 45Q25 27 57 12Q82 3 85 29Q88 47 55 60Z', 'none', 4)],
  ['canoe|canoes|two person canoe|fishing canoe|canoe with paddles', () =>
    p('M9 36Q44 47 87 36Q80 71 48 71Q16 71 9 36Z', clay)
    + p('M9 36Q48 15 87 36Q50 57 9 36Z', wood)
    + p('M17 36Q48 22 79 36Q49 50 17 36Z', cream)
    + p('M30 31L37 30V43L30 41ZM58 30L65 31V41L58 43Z', gold)
    + l('M17 50Q50 65 79 50M23 76Q29 71 35 76T47 76M52 79Q58 74 64 79T76 79', 2.5)],
  ['paddle board|paddle boards|paddleboard|paddleboards|stand up paddle board|inflatable paddle board|sup', () =>
    g('rotate(30 48 48)', p('M35 79L32 35Q32 18 48 8Q64 18 64 35L61 79Q48 88 35 79Z', sky)
      + r(39, 31, 18, 37, sage, 7) + l('M44 48H52M38 70L57 76M57 70L38 76M41 21H55', 2.4))
    + l('M16 13L64 63M11 18L21 8', 3.5)
    + p('M60 60L67 54Q80 56 87 69L76 80Q62 74 60 60Z', gold) + l('M66 60L78 71', 2)],
  ['snorkel|snorkel mask|snorkel set|snorkeling gear|snorkelling gear|mask and snorkel|diving mask', () =>
    p('M52 67Q81 84 78 59L75 12H84L87 60Q89 91 49 76Z', gold)
    + r(73, 9, 13, 14, clay, 2) + r(41, 65, 17, 13, moss)
    + p('M9 36Q9 27 21 27H59Q72 27 72 36V50Q72 62 60 62H20Q9 62 9 50Z', sage)
    + p('M16 35H65V48Q65 55 58 55H49L40 44L31 55H23Q16 55 16 48Z', sky)
    + l('M27 39L21 46M34 39L27 48M58 39L54 44', 2.3)],
  ['surfboard|surfboards|surf board|surf boards|foam surfboard|shortboard', () =>
    g('rotate(34 48 48)', p('M48 7C76 30 60 73 59 84L48 79L37 84C36 73 20 30 48 7Z', cream)
      + p('M32 33L63 46L62 58L33 46Z', gold) + p('M34 53L62 65L60 74L35 63Z', clay)
      + l('M48 8V79', 2) + p('M49 59Q60 67 50 75Z', sky))
    + l('M45 81Q53 73 60 79T76 77', 2.4)],
  ['swim fins|swimming fins|snorkel fins|flippers|diving fins|swim flippers', () =>
    p('M9 71L20 28Q24 9 38 12Q51 13 45 36L41 81Q27 70 9 71Z', sky)
    + p('M87 71L76 28Q72 9 58 12Q45 13 51 36L55 81Q69 70 87 71Z', sage)
    + g('rotate(14 33 31)', e(33, 31, 10, 16, moss) + e(33, 27, 7, 11, cream))
    + g('rotate(-14 63 31)', e(63, 31, 10, 16, moss) + e(63, 27, 7, 11, cream))
    + l('M26 51L21 65M37 54L35 69M70 51L75 65M59 54L61 69', 2.5)],
  ['kite|kites|kids kite|stunt kite|beach kite|diamond kite', () =>
    l('M32 56C10 66 15 81 32 79C49 77 53 60 75 73', 2.5)
    + p('M12 26L50 9L76 34L32 61Z', gold) + p('M12 26L50 9L42 30ZM42 30L76 34L32 61Z', clay)
    + p('M13 61L21 66L29 60L27 74L21 68L13 72ZM45 64L52 72L61 68L58 80L52 74L42 78Z', sage, 2)],

  // Baby gear and toys
  ['tricycle|tricycles|trike|kids trike|toddler tricycle|kids tricycle', () =>
    wheel(19, 59, 10) + l('M20 60L32 70', 5)
    + p('M26 64L35 43L64 34L67 44L42 51L37 66Z', clay)
    + l('M35 46L30 33M24 63H37M69 59L59 19H48M59 19L68 15', 4)
    + p('M18 26Q14 39 35 38Q43 38 43 31H26L24 25Z', gold)
    + wheel(32, 69, 12) + wheel(69, 62, 19)
    + l('M69 62L77 67H82M46 19H52M65 16L70 14', 3)],
  ['high chair|high chairs|highchair|highchairs|baby high chair|toddler high chair', () =>
    p('M23 15Q48 5 73 15L66 49H30Z', sage)
    + p('M31 18Q48 13 65 18L63 36H33Z', cream)
    + p('M30 43H37L25 80H17ZM59 43H66L79 80H71Z', wood)
    + r(31, 45, 34, 9, moss, 3) + r(13, 34, 70, 11, gold, 5)
    + r(26, 62, 44, 7, wood, 2) + l('M42 23L48 29L54 23M43 45V53M53 45V53', 2.4)],
  ['car seat|car seats|carseat|baby car seat|infant car seat|toddler car seat|child car seat|convertible car seat', () =>
    p('M28 61L16 30Q13 11 34 11H62Q83 11 80 30L68 61Z', sky)
    + r(30, 17, 36, 49, cream, 14) + p('M35 39H61V62H35Z', sage)
    + r(17, 25, 17, 22, moss, 8) + r(62, 25, 17, 22, moss, 8)
    + p('M15 69V54Q15 46 25 46L37 58H59L71 46Q81 46 81 54V69Z', sky)
    + r(12, 65, 72, 15, moss, 6) + l('M38 33L48 54L58 33M48 54V65M33 73H63', 4)
    + r(41, 49, 14, 12, clay, 3)],
  ['baby gate|baby gates|safety gate|stair gate|stair gates|pet gate|dog gate|child safety gate', () =>
    r(14, 24, 68, 50, cream, 2)
    + l('M25 27V71M36 27V71M47 27V71M58 27V71M69 27V71', 3.5)
    + r(12, 21, 72, 9, wood, 2) + r(12, 68, 72, 9, wood, 2)
    + r(8, 15, 9, 66, sage, 3) + r(79, 15, 9, 66, sage, 3)
    + r(59, 18, 20, 14, gold, 3) + l('M66 25H72M9 38H16M9 60H16', 2.5)],
  ['crib|cribs|baby crib|crib bed|mini crib|portable crib|travel crib|baby cot', () =>
    p('M13 64V27Q48 4 83 27V64Z', sage)
    + l('M23 25V52M33 21V52M43 18V52M53 18V52M63 21V52M73 25V52', 2)
    + r(13, 47, 70, 19, cream, 7)
    + l('M27 38V66M37 38V66M48 38V66M59 38V66M69 38V66', 3)
    + r(12, 32, 72, 8, gold) + r(12, 62, 72, 10, wood)
    + r(9, 23, 10, 58, wood) + r(77, 23, 10, 58, wood)
    + c(14, 21, 6, gold) + c(82, 21, 6, gold)],
  ['bassinet|bassinets|baby bassinet|bedside bassinet|moses basket|cradle|baby cradle', () =>
    l('M25 55L67 77M71 55L29 77', 4)
    + p('M15 72Q48 81 81 72L79 79Q48 86 17 79Z', wood)
    + p('M15 36Q17 9 49 10V36Z', sky) + l('M27 36Q30 17 46 11M38 36L49 11', 2)
    + p('M12 34H84L80 51Q76 62 63 62H33Q20 62 16 51Z', gold)
    + p('M12 35H84V42Q76 54 66 43Q57 55 48 43Q39 55 30 43Q20 54 12 42Z', cream)
    + r(10, 31, 76, 8, sky) + l('M30 55H66', 2.4)],
  ['baby carrier|baby carriers|infant carrier|baby sling|baby wrap|front baby carrier|baby backpack carrier', () =>
    p('M25 50C9 32 15 11 28 11Q40 11 40 34H31Q31 22 27 22Q20 22 34 44Z', wood)
    + p('M71 50C87 32 81 11 68 11Q56 11 56 34H65Q65 22 69 22Q76 22 62 44Z', wood)
    + r(12, 63, 72, 15, sage, 7)
    + p('M24 36Q48 23 72 36L64 52L71 67Q48 78 25 67L32 52Z', moss)
    + p('M23 35Q25 25 48 25Q71 25 73 35Q48 48 23 35Z', sage)
    + r(35, 47, 26, 18, cream, 7)
    + p('M48 60C35 52 47 49 48 54C49 49 61 52 48 60Z', clay, 1.8)],
  ['baby swing|baby swings|infant swing|portable baby swing|electric baby swing', () =>
    l('M16 77L32 18H64L80 77M32 20L27 49M64 20L69 49', 4)
    + r(10, 74, 76, 8, wood) + r(27, 13, 42, 10, sage)
    + c(29, 18, 7, gold) + c(67, 18, 7, gold)
    + p('M25 47Q27 30 48 30Q69 30 71 47Q71 66 48 66Q25 66 25 47Z', sky)
    + p('M25 47Q48 58 71 47Q71 66 48 66Q25 66 25 47Z', cream)
    + l('M39 37L48 50L57 37', 2.5) + r(41, 48, 14, 10, gold)],
  ['baby bath|baby bathtub|baby bath tub|infant bath tub|baby tub|infant tub|toddler bathtub', () =>
    p('M11 46Q31 44 47 46Q68 46 76 26H85L79 60Q77 79 63 79H29Q17 79 15 61Z', sky)
    + p('M10 51Q5 44 12 42H47Q65 42 73 25Q76 18 85 21L88 30Q80 28 79 32Q69 51 49 51Z', cream)
    + p('M29 42Q18 35 23 25L17 21L25 20C27 7 45 14 38 27Q46 32 54 26Q56 39 45 42Z', gold)
    + c(30, 21, 1.4, ink) + l('M32 31Q36 38 43 34M27 67H62', 2.4) + c(64, 17, 4, sky)],
  ['diaper bag|diaper bags|nappy bag|changing bag|diaper backpack|baby changing bag', () =>
    p('M28 36V26Q28 9 48 9Q68 9 68 26V36H60V25Q60 17 48 17Q36 17 36 25V36Z', wood)
    + p('M18 34H78L85 70Q87 80 74 80H22Q9 80 11 70Z', peach)
    + r(15, 29, 66, 12, clay, 5) + r(26, 47, 44, 27, cream, 7)
    + l('M14 54H26M70 54H82M31 32V42M65 32V42', 2.4)
    + p('M48 67C27 54 44 48 48 57C52 48 69 54 48 67Z', clay)],
  ['baby walker|baby walkers|infant walker|activity walker|sit in baby walker', () =>
    wheel(23, 75, 6) + wheel(73, 75, 6)
    + r(10, 62, 76, 11, sage) + l('M23 41L68 62M73 41L28 62', 4)
    + r(27, 13, 42, 32, gold, 15) + r(34, 20, 28, 24, cream, 10)
    + p('M16 34H80L85 42Q86 47 80 47H16Q10 47 11 42Z', sage)
    + c(48, 52, 5, clay) + c(26, 32, 6, sky) + c(70, 32, 6, clay) + l('M37 40H59', 2)],
  ['building blocks|wooden blocks|toy blocks|stacking blocks|kids blocks|block set|wooden building blocks', () =>
    r(13, 48, 34, 33, gold, 3) + r(48, 48, 34, 33, sky, 3) + r(30, 17, 34, 31, sage, 3)
    + l('M39 40L47 24L55 40M42 35H52M23 73V56H30C40 56 40 64 30 64H23M30 64C41 64 41 73 30 73H23M71 58C56 48 51 79 71 71', 3)],
  ['toy train|toy trains|train set|wooden train set|model train|toy train set|wooden train', () =>
    r(13, 24, 32, 41, clay) + r(9, 18, 40, 10, gold) + r(20, 34, 18, 16, cream, 3)
    + p('M59 45L56 23H73L70 45Z', wood) + r(53, 19, 23, 7, gold)
    + r(43, 40, 37, 24, sage, 5) + r(11, 58, 74, 11, wood)
    + l('M54 41V57M69 41V57', 2.4) + wheel(28, 69, 12) + wheel(57, 72, 9) + wheel(77, 72, 9)],
  ['teddy bear|teddy bears|stuffed bear|plush bear|stuffed animal|stuffed animals|plush toy', () =>
    c(28, 21, 11, wood) + c(68, 21, 11, wood) + c(28, 21, 6, peach) + c(68, 21, 6, peach)
    + e(24, 52, 11, 13, wood) + e(72, 52, 11, 13, wood)
    + e(48, 58, 24, 22, wood) + e(48, 60, 15, 14, cream)
    + c(26, 71, 11, wood) + c(70, 71, 11, wood) + c(26, 71, 6, peach) + c(70, 71, 6, peach)
    + e(48, 31, 24, 20, wood) + c(38, 29, 2, ink) + c(58, 29, 2, ink)
    + e(48, 39, 11, 8, cream) + e(48, 36, 4, 2, ink) + l('M48 38V42', 2)],
  ['rocking horse|rocking horses|wooden rocking horse|ride on horse|rocking pony', () =>
    p('M28 47Q14 51 13 64L9 52Q11 37 29 37Z', gold)
    + p('M25 72L29 56Q18 45 30 39L52 38L62 13L70 19L84 28Q88 38 78 40L67 36L65 52L72 72H63L53 55H42L34 72Z', wood)
    + p('M47 36L53 21L58 24L61 14L68 21L56 39Z', gold)
    + p('M32 37H53L49 48H35Z', clay)
    + c(71, 27, 1.7, ink) + l('M80 26L74 38M55 30L65 32', 2.4)
    + p('M11 65Q48 82 85 65V73Q48 90 11 73Z', sage)],
  ['dollhouse|doll house|dolls house|wooden dollhouse|toy house|dollhouses', () =>
    p('M16 80V37L48 13L80 37V80Z', cream)
    + r(63, 14, 10, 19, clay, 1) + p('M8 35L48 8L88 35L83 42L48 18L13 42Z', clay)
    + r(25, 38, 14, 13, sky, 1) + r(57, 38, 14, 13, sky, 1)
    + r(14, 55, 68, 5, wood, 1) + r(39, 61, 18, 19, sage, 2)
    + l('M48 33V55M32 38V51M64 38V51M25 45H39M57 45H71M45 70H46M11 80H85', 2.4)
    + c(48, 27, 4, gold)],

  // Pet supplies
  ['dog leash|dog leashes|leash|leashes|dog lead|puppy leash|pet leash', () =>
    p('M35 45C8 40 7 8 24 10Q45 11 44 37Q80 24 84 51C90 81 51 82 36 70L41 64C58 75 82 71 76 51Q72 37 44 45Z', clay)
    + p('M37 37C36 23 23 10 20 22Q18 34 37 37Z', cream)
    + r(33, 35, 14, 13, gold) + g('rotate(20 30 66)', r(26, 57, 17, 13, wood)
      + p('M27 60H18C3 60 6 80 17 78Q26 76 24 70L18 73Q10 72 15 66H27Z', sky))],
  ['pet bed|dog bed|dog beds|cat bed|cat beds|puppy bed|pet beds', () =>
    p('M10 52Q9 25 48 25Q87 25 86 52V66Q81 80 48 80Q15 80 10 66Z', sage)
    + e(48, 53, 30, 17, cream) + l('M25 52L32 53M64 53L71 52M45 48L51 51M51 48L45 51', 2.2)
    + p('M10 46Q17 38 25 44L31 56Q48 63 65 56L71 44Q79 38 86 46V67Q82 80 48 80Q14 80 10 67Z', moss)
    + r(37, 65, 22, 9, gold)],
  ['dog bowl|dog bowls|pet bowl|cat bowl|cat bowls|water bowl|pet bowls|dog water bowl', () =>
    p('M20 35H76L86 68Q48 83 10 68Z', clay) + e(48, 35, 28, 11, cream) + e(48, 35, 21, 6, sky)
    + p('M11 65Q48 78 85 65L87 71Q48 86 9 71Z', wood)
    + p('M38 55C30 53 37 45 40 52H56C59 45 66 53 58 55C66 61 59 66 56 60H40C37 66 30 61 38 55Z', cream, 2)],
  ['litter box|cat litter box|kitty litter box|litter tray|cat litter tray|litter pan', () =>
    p('M42 52L68 13Q74 8 77 16L49 58Z', moss)
    + p('M28 40L45 28L65 44L53 62L29 57Z', sage)
    + l('M39 42L51 51M44 38L55 46', 2.2)
    + p('M9 49L19 35H77L87 49L80 78H16Z', sky)
    + p('M14 49Q28 32 46 42Q64 36 82 49Z', cream) + l('M27 45H29M41 47H43M60 44H62', 2)
    + p('M9 49H30Q33 59 48 59Q63 59 66 49H87L80 78H16Z', sage)
    + l('M24 71H72M18 56H26M70 56H78', 2.4)],
  ['cat tree|cat trees|cat tower|cat condo|cat scratching post|scratching post|cat climbing tree', () =>
    r(22, 20, 14, 57, wood, 2) + r(61, 42, 13, 35, wood, 2)
    + l('M23 31L35 27M23 39L35 35M23 47L35 43M62 58L73 54M62 65L73 61M62 72L73 68M48 20V39', 2)
    + r(10, 12, 46, 11, sage) + r(53, 37, 32, 10, sage)
    + c(48, 40, 5, gold) + r(12, 49, 44, 28, peach, 5)
    + p('M24 76V66Q24 56 34 56Q44 56 44 66V76Z', moss) + r(9, 74, 78, 8, wood)],
  ['aquarium|fish tank|fish tanks|fishtank|aquariums|small aquarium', () =>
    r(12, 22, 72, 53, sky, 3) + r(9, 15, 78, 11, moss) + r(9, 72, 78, 9, wood)
    + p('M13 32Q21 37 30 32T48 32T66 32T83 32V26H13Z', cream, 2)
    + p('M27 51Q42 31 60 51Q42 69 27 51L18 59V42Z', gold)
    + c(51, 49, 1.6, ink) + l('M42 43Q37 50 42 58M66 72Q75 56 66 50M69 64L77 54', 2)
    + c(64, 41, 3, cream) + c(73, 37, 2, cream)
    + p('M13 68Q25 61 44 66Q70 72 83 63V72H13Z', peach)],
];
