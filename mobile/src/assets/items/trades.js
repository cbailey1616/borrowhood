import { p, r, e, c, l, g, sage, moss, cream, gold, peach, wood, sky, clay, ink } from './shapes';
import workshop from './workshop';

const trades = [];
const parts = new Map();
function register([names, draw]) {
  for (const name of names.split('|')) parts.set(name, draw);
}
workshop.forEach(register);

const turn = (angle, body) => g(`rotate(${angle} 48 46)`, body);
const move = (x, y, body, scale = 1) => g(`translate(${x} ${y}) scale(${scale})`, body);
const row = (count, step, draw) => Array.from({ length: count }, (_, i) => move(step * i, 0, draw(i))).join('');
const plate = (body, fill = sage) => r(18, 12, 60, 69, fill, 6) + c(25, 19, 2, cream) + c(71, 74, 2, cream) + body;
const line = (d, color = sky, width = 10) => l(d, width + 4) + `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
const wheel = (x, y, size) => c(x, y, size, moss) + c(x, y, size * .53, cream);

// Related tools often travel together. Draw the actual contents, keeping both
// silhouettes visible, with the smaller part in the foreground.
function section(entries, sets) {
  entries.forEach(register);
  trades.push(...entries);
  for (const [left, right, name] of sets) {
    const pair = left + ' and ' + right;
    const one = parts.get(left), two = parts.get(right);
    trades.push([name ? name + '|' + pair : pair, () =>
      move(2, 8, one(), .69) + move(36, 34, two(), .59)]);
  }
}

const haft = (head, angle = 20) => turn(angle,
  r(42, 15, 12, 68, wood, 5) + p('M48 50V67') + c(48, 76, 2, cream) + head);
const shaft = head => turn(34, r(41, 9, 14, 33, gold, 6) + r(39, 34, 18, 8, wood) + head);

// Timber, joinery and layout
section([
  ['axe|ax|felling axe', () => haft(p('M21 26L60 18L76 23V41L54 38L19 51Q12 37 21 26Z', sky) + p('M30 25Q24 34 29 47'))],
  ['hatchet|hand axe', () => haft(p('M26 20L65 19L69 30L51 33L42 47L16 46Z', sage) + p('M21 39H46'), 34)],
  ['splitting maul|log maul', () => haft(p('M11 33L40 19H68L78 24V42H38Z', sky) + r(60, 20, 12, 22, wood), 12)],
  ['sledgehammer|sledge hammer', () => haft(r(16, 22, 64, 23, sky, 5) + r(31, 19, 34, 29, moss, 5) + p('M24 29V38M72 29V38'))],
  ['pickaxe|pick ax|pick axe', () => haft(p('M9 45Q43 5 85 25L83 38Q52 25 9 45Z', sky) + r(40, 16, 16, 21, sage), -14)],
  ['mattock|grub axe', () => haft(p('M13 45L20 24L69 23L82 34L70 49L61 32H33Z', moss) + p('M19 31L31 35'), 14)],
  ['ball peen hammer|ball pein hammer', () => haft(r(22, 20, 41, 16, sky) + r(15, 16, 14, 24, moss) + c(68, 28, 12, sky), -19)],
  ['brick hammer|masonry hammer', () => haft(p('M14 41L25 21H75V36H59L52 30H30Z', sky) + r(60, 18, 14, 21, wood))],
  ['adze|wood adze', () => haft(p('M36 15H60V32L79 46L62 55L32 38Z', sky) + p('M55 49L72 41'), -8)],
  ['splitting wedge|log splitting wedge', () => turn(19, p('M25 20L42 79L55 82L71 20Z', sky) + e(48, 20, 23, 8, gold) + p('M42 29L48 69L56 29'))],
  ['felling wedge|tree wedge', () => p('M13 66L50 23L84 33L51 76Z', gold) + p('M51 76L84 33V53Z', wood) + p('M29 55L53 61M37 45L61 51M46 35L69 41')],
  ['wood file|flat file', () => shaft(r(36, 42, 24, 42, sky) + p('M37 54L59 45M37 65L59 56M37 76L59 67'))],
  ['wood rasp|rasp', () => shaft(p('M36 42H60L54 83H42Z', sage) + p('M41 50L48 56L55 50M43 64L48 70L53 64'))],
  ['awl|scratch awl', () => shaft(p('M42 42H54L48 87Z', sky) + e(48, 17, 14, 12, wood))],
  ['gouge|wood carving gouge', () => shaft(p('M43 42H53L61 79Q48 89 35 79Z', sky) + p('M43 60Q48 95 53 60'))],
  ['carving knife|whittling knife', () => shaft(p('M40 42H55Q66 70 40 84Q48 68 40 42Z', sky) + p('M48 16V27'))],
  ['hand plane|wood plane|jack plane', () =>
    p('M19 53L33 23H44L38 54M41 57L56 17L65 21L54 58', wood) + c(71, 44, 10, gold) + r(9, 50, 78, 22, moss)
    + r(8, 70, 80, 8, sky)],
  ['framing square|steel square', () => p('M14 11H33V62H82V80H14Z', sky) + p('M14 24H23M14 38H26M14 52H23M42 70V80M56 72V80M70 70V80')],
  ['marking gauge|mortise gauge', () => turn(27, r(41, 9, 14, 76, wood) + r(19, 41, 58, 20, gold) + c(48, 51, 6, sage) + p('M42 18H30V25'))],
  ['carpenter pencil|carpenters pencil', () =>
    turn(35, p('M37 14H59V65L48 86L37 65Z', gold) + p('M37 65H59L48 86Z', cream) + p('M42 20V58M53 20V58M45 80H51'))],
], [
  ['axe', 'felling wedge', 'tree felling kit'], ['splitting maul', 'splitting wedge', 'log splitting kit'],
  ['sledgehammer', 'crowbar', 'demolition kit'], ['axe', 'hatchet'], ['ball peen hammer', 'bench vise'],
  ['carving knife', 'gouge', 'wood carving kit'], ['wood file', 'wood rasp', 'wood file set'],
  ['framing square', 'carpenter pencil', 'framing layout kit'], ['marking gauge', 'awl', 'wood marking kit'],
  ['chisel', 'mallet', 'chisel and mallet set'], ['hand plane', 'chisel'], ['tape measure', 'carpenter pencil'],
]);

const jaws = (head, body = '') => p('M39 37Q17 61 21 80H34Q35 57 48 49Q61 57 62 80H75Q78 61 57 37Z', clay)
  + p(head, sky) + c(48, 40, 7, gold) + body;
const stem = (head, color = sage) => turn(28, r(40, 21, 16, 63, color, 8) + c(48, 76, 3, cream) + head);

// Holding, bending, cutting and fastening
section([
  ['needle nose pliers|long nose pliers', () => jaws('M36 40L42 8L48 32L54 8L60 40Z')],
  ['round nose pliers|jewelry pliers', () => jaws('M34 40V12Q40 6 44 14L48 31L52 14Q56 6 62 12V40Z')],
  ['end cutters|end nippers', () => jaws('M39 43Q15 13 42 11L48 19Q25 23 48 32Q71 23 48 19L54 11Q81 13 57 43Z')],
  ['wire cutters|diagonal cutters|side cutters', () => jaws('M30 33L33 20L48 9L63 20L66 33L56 42H40Z', p('M48 10V32M32 22L47 30L64 22'))],
  ['wire strippers|wire stripper', () => jaws('M28 11H68V24L56 42H40L28 24Z', c(39, 20, 5, cream) + c(56, 20, 3, cream) + p('M28 20H68'))],
  ['crimper|crimping tool|wire crimpers', () => jaws('M24 10H72V22L61 43H35L24 22Z', row(3, 13, () => r(31, 14, 8, 13, moss)))],
  ['tin snips|aviation snips|metal shears', () => jaws('M33 43L55 9L53 26L74 11L57 43Z', p('M30 50L40 56M66 50L56 56'))],
  ['locking pliers|vise grips|vice grips', () => jaws('M28 14L45 11V20L38 28H58L51 20V11L68 14L62 41H34Z', l('M29 55H62L44 72'))],
  ['hose clamp pliers', () => jaws('M26 10H40V16H35L45 29H51L61 16H56V10H70L63 42H33Z', p('M39 58L49 64L58 58'))],
  ['adjustable wrench|crescent wrench', () =>
    stem(p('M25 16L37 25H55V13L70 16L64 38L53 47H32L21 30Z', sky) + r(33, 29, 22, 10, gold) + p('M41 29V39M48 29V39'))],
  ['box wrench|ring spanner', () => stem(c(48, 26, 18, sky) + p('M39 21L48 16L57 21V31L48 36L39 31Z', cream))],
  ['strap wrench|rubber strap wrench', () => stem(e(48, 30, 27, 18, wood) + e(48, 29, 18, 10, cream) + r(36, 39, 24, 10, moss))],
  ['chain wrench', () => stem(row(5, 9, i => c(29, 14 + Math.abs(i - 2) * 6, 6, gold)) + p('M26 31L40 43H61L70 30', 'none', 6))],
  ['basin wrench|sink wrench', () => stem(p('M33 35L41 14L65 12L69 22H48V28H62L57 41Z', sky) + r(24, 70, 47, 7, wood))],
  ['bar clamp|f clamp', () =>
    r(18, 11, 10, 72, sky) + p('M14 13H72V29H58V24H14ZM14 55H71V66H14Z', moss) + r(60, 39, 8, 41, wood)
    + r(54, 35, 20, 8, gold)],
  ['spring clamp|spring clip', () => turn(180, jaws('M22 11H43L37 20L44 34H52L59 20L53 11H74L63 42H33Z'))],
  ['quick grip clamp|trigger clamp', () =>
    r(11, 19, 73, 8, sky) + p('M14 13H30V31H23V54H12ZM58 14H79V30L72 53H55Z', gold)
    + p('M52 51H72L80 79H66ZM48 52H55V71H47Z', moss)],
  ['rivet gun|pop riveter|hand riveter', () => jaws('M15 20H60V42H35L29 31H15Z', r(9, 15, 11, 21, gold))],
  ['leather punch|revolving punch', () => jaws('M29 27H66V41H30Z', c(48, 24, 15, moss) + c(48, 24, 5, cream) + p('M36 14L60 34M60 14L36 34'))],
  ['phillips screwdriver|cross head screwdriver', () => shaft(r(44, 39, 8, 39, sky) + p('M39 76L48 87L57 76Z', sky) + l('M48 15V29M42 22H54'))],
], [
  ['needle nose pliers', 'wire cutters', 'pliers set'], ['round nose pliers', 'wire cutters', 'jewelry tool set'],
  ['wire strippers', 'crimper', 'wire crimping kit'], ['wire strippers', 'wire cutters'], ['tin snips', 'rivet gun', 'sheet metal tools'],
  ['locking pliers', 'adjustable wrench'], ['box wrench', 'socket set'], ['basin wrench', 'pipe wrench'],
  ['bar clamp', 'spring clamp', 'clamp set'], ['quick grip clamp', 'wood glue', 'wood gluing kit'],
  ['phillips screwdriver', 'flathead screwdriver', 'screwdriver set'], ['hose clamp pliers', 'needle nose pliers'],
]);

const bit = head => turn(32, r(42, 39, 12, 43, sky) + p('M42 69H54M42 76H54') + head);
const disc = (outer, detail) => c(48, 46, 35, outer) + detail + c(48, 46, 7, cream);
const radial = (count, d) => Array.from({ length: count }, (_, i) => turn(i * 360 / count, p(d))).join('');

// Drill accessories, blades and sanding
section([
  ['spade bit|paddle bit', () => bit(p('M27 19H43L48 8L53 19H69L61 42L48 49L35 42Z', sage) + c(48, 32, 5, cream))],
  ['auger bit|wood auger', () => bit(p('M34 46V21L48 9L62 21V46Z', gold) + p('M34 30L60 18M34 42L62 29M46 47L62 40'))],
  ['forstner bit', () => bit(r(23, 19, 50, 20, moss) + e(48, 20, 25, 9, sky) + p('M32 25L63 14M45 20L48 11L52 18'))],
  ['step drill bit|step bit', () => bit(p('M42 9H54V18H61V28H68V39H74V50H22V39H28V28H35V18H42Z', gold) + p('M48 10L39 49'))],
  ['countersink bit', () => bit(p('M23 33L48 9L73 33L64 47H32Z', sage) + p('M48 10L40 40L65 26'))],
  ['hole saw|hole cutter', () =>
    bit(p('M22 18L29 23L37 16L47 23L56 16L65 23L76 16V48H20Z', clay) + r(31, 27, 8, 16, cream)
    + r(57, 27, 8, 16, cream))],
  ['paint mixer drill bit|mixing paddle', () => bit(e(48, 29, 27, 16, sky) + p('M27 21L63 40M34 16L69 34') + c(48, 29, 5, wood))],
  ['wire wheel|wire brush drill attachment', () => bit(c(48, 29, 21, gold) + move(0, -17, radial(12, 'M48 26V35')) + c(48, 29, 10, moss))],
  ['drill chuck|keyless chuck', () => bit(r(29, 25, 38, 29, moss) + p('M29 25L39 12H57L67 25Z', sky) + row(4, 8, () => p('M36 32V46')))],
  ['nut driver|hex nut driver', () => bit(r(32, 18, 32, 31, sky) + e(48, 18, 16, 7, cream) + p('M39 18L44 14H53L57 18L53 22H44Z', wood))],
  ['saw blade|circular saw blade', () => disc(sky, radial(12, 'M48 11L43 21L55 15') + c(48, 46, 19, gold))],
  ['diamond blade|masonry blade', () => disc(wood, radial(8, 'M48 11V25') + c(48, 46, 24, sky))],
  ['grinding wheel|grinding disc', () => disc(moss, c(48, 46, 23, sage) + c(48, 46, 14, sky))],
  ['sanding discs|sanding disc', () => disc(peach, Array.from({ length: 8 }, (_, i) => turn(i * 45, c(48, 24, 4, cream))).join(''))],
  ['flap disc|flap wheel', () => disc(wood, radial(16, 'M48 11L38 34') + c(48, 46, 15, sky))],
  ['buffing pad|polishing pad', () => e(48, 55, 35, 22, gold) + e(48, 43, 35, 22, cream) + e(48, 42, 21, 12, sage)],
  ['sanding belt|sander belt', () => turn(-16, r(14, 27, 68, 42, wood, 18) + e(48, 32, 34, 14, gold) + e(48, 32, 22, 7, cream) + p('M23 41L36 67'))],
  ['sandpaper|sand paper', () => turn(12, r(20, 17, 55, 61, wood) + p('M20 34L49 17H20Z', cream) + row(4, 11, () => p('M31 42v3M27 55v3M34 65v2')))],
  ['sanding block|sanding sponge', () =>
    p('M10 44L59 27L85 42L35 60Z', gold) + p('M10 44V61L35 78L85 60V42L35 60Z', wood) + p('M35 60V78M47 63L74 53')],
  ['sharpening stone|whetstone', () => turn(-18, r(13, 31, 70, 36, moss) + r(13, 31, 70, 20, sky) + p('M23 42H73M27 59H63'))],
], [
  ['hole saw', 'spade bit', 'door boring kit'], ['wood drill bits', 'countersink bit'], ['nut driver', 'impact driver'],
  ['wire wheel', 'angle grinder'], ['angle grinder', 'diamond blade'], ['circular saw', 'saw blade'],
  ['sanding block', 'sandpaper', 'hand sanding kit'], ['sanding discs', 'buffing pad', 'polishing kit'],
  ['drill chuck', 'drill bits'], ['sharpening stone', 'wood file', 'sharpening kit'],
  ['forstner bit', 'spade bit', 'wood boring kit'], ['paint', 'mixing paddle'],
]);

const neck = (x, y) => r(x - 16, y - 7, 32, 14, gold, 3) + p(`M${x-14} ${y}h28`);
const ferrule = (x, y) => r(x - 7, y - 16, 14, 32, sage, 3) + p(`M${x} ${y-14}v28`);
const valve = d => line(d, sky, 19) + ferrule(17, 55) + ferrule(79, 55);

// Pipe fittings, water supply and drainage
section([
  ['pipe elbow|elbow fitting|90 degree elbow', () => line('M25 69V42Q25 24 46 24H77', sky, 23) + neck(25, 71) + ferrule(78, 24)],
  ['tee fitting|pipe tee|tee connector', () => line('M19 33H77M48 34V70', sky, 19) + neck(48, 72) + ferrule(16, 33) + ferrule(80, 33)],
  ['pipe cross|cross fitting', () => line('M19 45H77M48 18V72', sky, 19) + neck(48, 16) + neck(48, 75) + ferrule(16, 45) + ferrule(80, 45)],
  ['wye fitting|pipe wye', () => line('M26 18V73M26 60L73 22', sky, 19) + neck(26, 18) + neck(26, 73) + turn(42, neck(49, 13))],
  ['pipe coupling|pipe coupler', () => turn(-20, r(15, 29, 66, 39, sky) + ferrule(19, 48) + ferrule(77, 48) + p('M44 30V67M52 30V67'))],
  ['pipe reducer|reducing coupling', () => turn(-23, p('M21 22H44L63 35H76V61H63L44 74H21Z', sky) + r(16, 19, 13, 58, moss) + ferrule(76, 48))],
  ['pipe cap|end cap', () => r(23, 26, 50, 49, sky, 10) + e(48, 29, 25, 13, gold) + e(48, 29, 16, 7, cream) + p('M25 59Q48 72 71 59')],
  ['pipe flange|floor flange', () => disc(sky, c(48, 46, 23, gold) + c(48, 46, 15, cream) + radial(6, 'M45 17H51'))],
  ['pipe union|compression fitting', () =>
    turn(-12, valve('M20 55H74') + p('M30 43L38 33H58L66 43V63L58 77H38L30 63Z', gold) + p('M30 43H66M30 63H66'))],
  ['ball valve|shutoff valve', () => valve('M19 55H77') + c(48, 55, 18, gold) + r(43, 23, 10, 18, wood) + r(39, 16, 46, 11, clay)],
  ['gate valve|water shutoff valve', () =>
    valve('M19 55H77') + r(33, 34, 30, 42, gold, 7) + l('M48 20V41', 6) + e(48, 20, 26, 10, clay)
    + p('M24 20H72M48 11V29')],
  ['hose bib|outdoor faucet|garden tap', () =>
    line('M19 44H59Q73 44 73 58V71', gold, 16) + ferrule(18, 44) + neck(73, 72) + l('M43 21V41', 7)
    + r(24, 16, 38, 11, clay)],
  ['p trap|sink trap|drain trap', () => line('M18 27V56C18 80 55 80 55 56V41Q55 31 66 31H78', sky, 15) + neck(23, 25) + ferrule(79, 31)],
  ['drain strainer|sink strainer', () => disc(sky, c(48, 46, 26, cream) + radial(10, 'M48 24V34'))],
  ['shower head|showerhead', () =>
    line('M26 16H65V40', wood) + p('M30 54Q33 30 66 31L83 58Z', sky) + e(56, 57, 28, 8, cream)
    + p('M37 69L34 78M53 70L51 81M70 70V78')],
  ['kitchen faucet|sink faucet|faucet', () =>
    line('M29 69V39C29 8 74 8 74 37V44', sky, 12) + r(13, 67, 40, 12, moss) + r(64, 41, 20, 10, gold)
    + p('M32 57L50 46', 'none', 6)],
  ['toilet flapper|flush valve flapper', () =>
    p('M16 69V14H32L38 33H58L64 14H80V69Z', clay) + e(48, 60, 34, 21, wood) + c(48, 54, 11, gold)
    + p('M48 54L38 30L54 16')],
  ['supply line|braided hose', () => line('M19 25V54C19 82 76 82 76 54V25', sky, 12) + neck(23, 22) + neck(73, 22) + p('M13 46L25 39M70 46L82 39')],
  ['plumbing torch|propane torch', () =>
    r(22, 40, 40, 41, moss, 9) + r(32, 27, 20, 16, gold) + line('M44 31L59 17H80', wood, 7) + r(29, 51, 26, 18, cream)],
  ['solder|solder wire', () =>
    r(19, 26, 54, 45, sky) + e(46, 25, 31, 13, wood) + e(46, 25, 12, 6, cream)
    + p('M16 71Q45 85 76 71M20 44H72M20 52H72M20 60H79L85 39')],
], [
  ['pipe elbow', 'pipe tee', 'pipe fitting set'], ['pipe cutter', 'pipe wrench', 'pipe repair kit'],
  ['supply line', 'ball valve', 'water supply kit'], ['sink trap', 'drain strainer', 'sink drain kit'],
  ['shower head', 'supply line'], ['pipe reducer', 'pipe coupling'], ['pipe flange', 'pipe elbow'],
  ['hose bib', 'pipe elbow'], ['propane torch', 'solder', 'pipe soldering kit'], ['soldering iron', 'solder', 'soldering set'],
  ['faucet', 'supply line', 'faucet kit'], ['faucet', 'basin wrench', 'faucet replacement kit'],
]);

const lock = face => line('M29 43V31C29 7 67 7 67 31V44', sky, 9) + r(16, 37, 64, 44, gold, 7) + face;
const fastener = head => turn(29, r(42, 25, 12, 58, sky, 4)
  + p('M40 55L56 50M40 63L56 58M40 71L56 66M40 79L56 74') + head);
const hinge = outline => p(outline, gold) + r(40, 14, 16, 65, sky) + p('M40 31H56M40 46H56M40 61H56');

// Door and cabinet hardware, fasteners and hanging supplies
section([
  ['padlock|keyed lock', () => lock(c(48, 54, 8, moss) + p('M45 59L40 71H56L51 59Z', moss))],
  ['combination lock|dial lock', () => lock(c(48, 59, 18, moss) + c(48, 59, 10, sky) + p('M48 45V54'))],
  ['combination padlock|luggage padlock', () => lock(row(3, 15, () => r(27, 44, 12, 29, cream) + p('M27 54H39M27 63H39')))],
  ['key|house key', () => stem(c(48, 24, 17, gold) + c(48, 19, 6, cream) + p('M53 53H67V64H60V74H53Z', gold), gold)],
  ['door knob|doorknob', () => c(48, 48, 31, sky) + c(48, 42, 25, gold) + c(48, 41, 10, wood) + p('M48 36V46M23 61L27 64')],
  ['door lever|lever handle', () => c(32, 50, 23, sky) + c(32, 50, 15, wood) + r(27, 39, 60, 17, gold, 7) + p('M39 46H78')],
  ['deadbolt|dead bolt', () => r(20, 12, 56, 69, wood, 14) + c(48, 44, 22, gold) + turn(36, r(41, 26, 14, 36, cream, 6))],
  ['barrel bolt|slide bolt|door bolt', () =>
    r(10, 27, 54, 42, sage) + r(72, 27, 15, 42, moss) + r(19, 39, 65, 14, sky) + r(28, 43, 10, 31, gold)
    + c(33, 73, 7, wood)],
  ['door hinge|butt hinge|hinges', () => hinge('M13 20H83V73H13Z') + row(2, 44, () => c(26, 33, 4, cream) + c(26, 59, 4, cream))],
  ['strap hinge|gate hinge', () => hinge('M9 38L47 19L87 38V54L48 73L9 54Z') + c(23, 46, 4, cream) + c(73, 46, 4, cream)],
  ['cabinet pull|drawer handle', () => turn(-16, line('M19 59V35H77V59', gold, 12) + r(10, 56, 18, 12, wood) + r(68, 56, 18, 12, wood))],
  ['drawer knob|cabinet knob', () => r(32, 52, 32, 21, wood) + r(23, 66, 50, 12, gold) + c(48, 36, 25, sage) + c(48, 36, 15, cream)],
  ['eye bolt|eyebolt', () => fastener(c(48, 26, 18, gold) + c(48, 26, 9, cream))],
  ['screw hook|cup hook', () => fastener(line('M48 40C15 40 32 3 58 16Q65 19 65 26', gold, 8))],
  ['wing bolt|thumb screw', () => fastener(p('M48 29Q18 1 21 25Q26 41 48 39Q70 41 75 25Q78 1 48 29Z', gold))],
  ['u bolt|u bolts', () => line('M23 77V43C23 9 73 9 73 43V77', sky, 9) + r(13, 55, 70, 9, wood) + r(13, 64, 20, 10, gold) + r(63, 64, 20, 10, gold)],
  ['wall anchors|drywall anchors|wall plugs', () =>
    row(3, 25, () => p('M14 26H32L29 73L23 81L17 73Z', clay) + r(12, 18, 22, 9, sky)
    + p('M23 40V78M14 40H32M15 54H31'))],
  ['washers|flat washers', () =>
    c(33, 33, 23, sky) + c(33, 33, 12, cream) + c(63, 49, 22, gold) + c(63, 49, 9, cream) + c(36, 63, 17, sage)
    + c(36, 63, 7, cream)],
  ['shelf bracket|angle bracket', () =>
    p('M13 14H83V27H28V80H13Z', sky) + p('M28 60L62 27H77L28 76Z', wood) + c(21, 38, 3, cream) + c(44, 21, 3, cream)],
  ['picture hooks|picture hangers', () => row(2, 34, () => p('M18 22L31 11L44 22L38 67Q26 83 16 66V53H24V62H30L25 29Z', gold) + c(31, 22, 5, cream))],
], [
  ['padlock', 'key', 'lock and key'], ['deadbolt', 'door knob', 'door lock set'], ['door lever', 'door hinge', 'door hardware set'],
  ['gate hinge', 'slide bolt', 'gate hardware set'], ['cabinet pull', 'cabinet knob', 'cabinet hardware set'],
  ['wall anchors', 'screws', 'drywall mounting kit'], ['picture hooks', 'nails', 'picture hanging kit'],
  ['shelf bracket', 'screws', 'shelf mounting kit'], ['eye bolt', 'screw hook'], ['washers', 'bolts', 'bolt assortment'],
  ['padlock', 'barrel bolt'], ['hammer', 'nails'],
]);

const outlet = (x, y) => c(x, y, 13, cream) + p(`M${x-5} ${y-5}v5m10 -5v5m-6 5h2`);
const bulb = globe => globe + r(36, 57, 24, 21, sky, 5) + p('M36 62H60M36 69H60M44 78V81H52V78');
const spool = stripe => r(18, 19, 60, 59, stripe, 12) + r(11, 14, 74, 12, wood) + r(11, 70, 74, 11, wood)
  + p('M18 38L78 31M18 49L78 42M18 60L78 53M18 70L78 64');

// Wiring devices, lighting and installation
section([
  ['light switch|toggle switch', () => plate(r(35, 25, 26, 41, cream) + p('M40 48L42 29H54L58 48Z', sky) + r(40, 47, 18, 9, wood))],
  ['dimmer switch|light dimmer', () => plate(c(48, 46, 22, cream) + c(48, 46, 15, wood) + l('M48 46L58 36'))],
  ['double switch|dual light switch', () => plate(row(2, 23, () => r(27, 27, 19, 40, cream) + r(31, 34, 11, 20, gold)))],
  ['electrical outlet|wall outlet|duplex outlet', () => plate(outlet(48, 31) + outlet(48, 62))],
  ['gfci outlet|gfi outlet', () => plate(outlet(48, 27) + outlet(48, 66) + r(34, 41, 28, 11, clay) + p('M48 41V52'), sky)],
  ['outlet cover|wall plate|switch plate', () => plate(r(33, 27, 30, 39, cream) + p('M42 20H54M42 72H54'), wood)],
  ['circuit breaker|breaker switch', () => plate(r(32, 15, 31, 62, sky) + r(39, 23, 18, 44, moss) + r(28, 31, 40, 14, clay) + p('M37 72H59'))],
  ['breaker box|electrical panel|fuse box', () =>
    plate(row(2, 24, () => r(25, 25, 21, 44, cream) + r(29, 32, 13, 10, moss) + r(29, 51, 13, 10, moss)), sky)],
  ['junction box|electrical box', () => plate(r(26, 22, 44, 47, sky) + c(48, 46, 13, cream) + p('M35 22V14M57 22V14M20 36H26M20 57H26'))],
  ['plug adapter|grounding adapter', () => turn(-12, r(30, 12, 9, 28, gold) + r(56, 12, 9, 28, gold) + r(22, 32, 52, 44, sage, 9) + outlet(48, 55))],
  ['candelabra bulb|candle bulb|flame tip bulb', () =>
    bulb(p('M36 60C24 41 47 30 41 9C65 24 70 47 60 60Z', gold) + p('M43 57L43 42L51 49L57 39L54 58'))],
  ['dimmable led bulb|led light bulb', () => bulb(p('M36 61L22 34H74L60 61Z', sage) + p('M18 35Q18 9 48 9Q78 9 78 35Z', cream) + p('M40 47H56'))],
  ['compact fluorescent bulb|cfl bulb', () =>
    bulb(r(30, 43, 36, 18, wood) + g('rotate(-10 48 32)', r(23, 11, 50, 13, cream) + r(23, 24, 50, 13, cream)
    + r(23, 37, 50, 13, cream)))],
  ['floodlight bulb|spotlight bulb', () => bulb(p('M37 61L14 24H82L59 61Z', sky) + e(48, 24, 34, 12, gold) + e(48, 24, 21, 7, cream))],
  ['light socket|lamp holder', () =>
    r(26, 25, 44, 43, cream) + r(14, 65, 68, 14, wood) + e(48, 24, 22, 12, sky) + e(48, 24, 13, 6, gold)
    + p('M26 47H70M26 55H70')],
  ['copper wire|electrical wire', () => spool(peach) + line('M29 65Q9 55 11 39', clay, 5)],
  ['fish tape|electricians fish tape', () => disc(gold, c(48, 46, 23, moss) + c(48, 46, 12, cream)) + line('M59 31L79 17H84', wood, 5)],
  ['wire nuts|wire connectors', () =>
    row(3, 26, i => p('M10 32L16 16H28L34 32L31 67H13Z', [clay, gold, sage][i]) + p('M13 39H31M13 47H31M13 55H31'))],
  ['electrical tape|insulating tape', () => c(42, 44, 31, moss) + c(42, 44, 17, gold) + c(42, 44, 11, cream) + p('M39 75L81 81L87 61L66 65Z', sage)],
  ['voltage tester|non contact voltage tester|voltage pen', () =>
    shaft(r(38, 38, 20, 33, clay) + p('M40 71L48 86L56 71Z', cream) + c(48, 52, 5, sage))],
], [
  ['outlet cover', 'wall outlet', 'outlet kit'], ['switch plate', 'light switch'], ['dimmer switch', 'dimmable led bulb'],
  ['floodlight bulb', 'light socket', 'lamp repair kit'], ['voltage tester', 'multimeter', 'electrical testing kit'],
  ['voltage tester', 'wire strippers', 'electrician tools'], ['wire nuts', 'electrical tape', 'wire splicing kit'],
  ['copper wire', 'wire cutters'], ['breaker box', 'circuit breaker'], ['electrical box', 'outlet cover'],
  ['fish tape', 'copper wire'], ['light switch', 'wall outlet'],
]);

const slab = (top, side, marks = '') => p('M10 40L59 19L86 36L36 58Z', top)
  + p('M10 40V60L36 79L86 57V36L36 58Z', side) + p('M36 58V79' + marks);
const sack = (fill, label) => p('M22 13H74L71 24Q86 59 74 81H22Q10 59 25 24Z', fill)
  + p('M24 22H72M21 72H75') + label;
const board = (fill, detail) => turn(-14, r(17, 20, 62, 58, fill, 2) + p('M18 71H78') + detail);

// Masonry, lumber and construction materials
section([
  ['brick|bricks|clay brick', () => slab(clay, wood) + e(32, 40, 7, 4, cream) + e(48, 34, 7, 4, cream) + e(64, 29, 7, 4, cream)],
  ['cinder block|concrete block|breeze block', () => slab(sky, moss, 'M58 51V67') + p('M21 41L37 33L55 43L38 50ZM46 30L60 24L76 34L62 40Z', cream)],
  ['pavers|paving stones', () => slab(peach, clay, 'M62 47V67M23 50V69M35 30L62 47M23 50L72 27')],
  ['concrete slab|patio slab', () => slab(sky, sage, 'M25 38H29M47 31H52M58 40H62M40 47H43M71 54H75')],
  ['gravel|crushed stone', () => sack(sage, c(35, 53, 9, sky) + c(47, 40, 8, cream) + c(56, 54, 10, wood))],
  ['sand|bag of sand', () => sack(gold, p('M24 56L39 36L48 49L58 39L72 58Z', cream) + p('M35 62H61'))],
  ['cement|concrete mix|bag of concrete', () => sack(sky, r(27, 32, 42, 29, cream) + p('M27 47H69M39 32V46M56 47V61'))],
  ['mortar mix|mortar', () => sack(peach, p('M26 36H70V45H26ZM28 54H48V64H28ZM52 54H70V64H52Z', clay))],
  ['lumber|timber|wood boards', () =>
    row(3, 17, i => move(0, i * 4, p('M11 58L35 17L50 21L26 65L11 62Z', wood)
    + p('M11 58L26 63L50 21V32L26 75L11 70Z', gold) + p('M26 63V75M19 56L36 29')))],
  ['plywood|plywood sheet', () => board(wood, e(40, 40, 13, 7, gold) + p('M24 30Q42 19 65 33M31 58Q48 65 69 43M18 75H78'))],
  ['osb|particle board|chipboard', () => board(gold, row(3, 17, () => p('M24 29L33 37M23 45L32 42M24 51L31 63M36 60L38 48')))],
  ['drywall|plasterboard|sheetrock', () => board(cream, p('M18 20H32V71H18ZM65 20H78V71H65Z', sky) + p('M42 31H56M42 39H52'))],
  ['pegboard|peg board', () => board(peach, row(5, 11, () => c(26, 30, 2, ink) + c(26, 40, 2, ink) + c(26, 50, 2, ink) + c(26, 60, 2, ink)))],
  ['floor tile|ceramic tile|floor tiles', () => board(sky, p('M18 46H78M48 20V71') + p('M23 24L32 24L23 33ZM53 51H64L53 62Z', cream))],
  ['roof shingles|shingles', () => board(moss, p('M17 35H79M17 52H79M30 20V35M60 20V35M48 35V52M30 52V71M60 52V71'))],
  ['insulation|insulation roll', () =>
    r(10, 28, 75, 48, peach, 16) + e(60, 52, 25, 27, cream) + c(60, 52, 18, peach) + c(60, 52, 10, wood)
    + p('M16 47H33M17 59H33')],
  ['rebar|reinforcing bar', () => row(3, 16, () => turn(29, r(28, 18, 11, 72, sky) + p('M28 31L39 24M28 45L39 38M28 59L39 52M28 73L39 66')))],
  ['wire mesh|hardware cloth', () => r(15, 15, 66, 64, sky) + row(5, 11, () => p('M26 16V78')) + p('M15 26H81M15 37H81M15 48H81M15 59H81M15 70H81')],
  ['fence panel|picket fence', () => r(9, 33, 78, 11, wood) + r(9, 60, 78, 11, wood) + row(4, 19, () => p('M12 80V25L19 14L27 25V80Z', gold))],
  ['fence post|wood post', () => turn(19, p('M35 17L49 9L62 17V65L49 84L35 66Z', wood) + p('M35 17L49 24L62 17M49 24V84M42 31V59'))],
  ['baseboard|skirting board|wood trim', () => turn(-21, r(12, 30, 72, 35, cream) + r(12, 26, 72, 11, wood) + p('M12 43H84M12 59H84'))],
  ['corrugated roofing|metal roofing sheet', () => board(sage, row(4, 15, () => r(21, 20, 7, 51, sky, 2)))],
  ['wood dowels|dowel rods|dowels', () => row(4, 13, i => move(0, i * 4, line('M17 62L39 16', wood, 9) + c(17, 62, 5, gold)))],
  ['tar paper|roofing felt', () =>
    p('M17 20H72L84 72H28Z', sage) + r(13, 15, 61, 29, moss, 12) + e(70, 30, 12, 15, cream) + c(70, 30, 6, wood)
    + p('M27 61H79')],
], [
  ['bricks', 'mortar', 'bricklaying supplies'], ['cement', 'sand'], ['pavers', 'gravel', 'patio supplies'],
  ['fence post', 'fence panel', 'fencing supplies'], ['roof shingles', 'roofing felt', 'roofing supplies'],
  ['wood dowels', 'wood glue', 'dowel joint kit'], ['drywall', 'drywall screws'], ['pegboard', 'screw hook', 'pegboard kit'],
]);

const canister = (paint, body) => r(22, 21, 52, 60, paint, 9) + e(48, 22, 26, 11, sky) + body;
const drop = (x, y, color) => move(x, y, p('M0 -14Q20 7 0 12Q-20 7 0 -14Z', color));
const jug = (color, body) => p('M21 20H41V28H66Q79 28 79 44V75Q79 81 71 81H23Q16 81 16 73V36Z', color)
  + r(18, 12, 26, 11, wood) + r(48, 34, 23, 11, cream) + body;

// Engine service and replacement parts
section([
  ['motor oil|engine oil', () => jug(gold, drop(44, 60, moss) + p('M63 55H70M63 62H70M63 69H70'))],
  ['coolant|antifreeze|radiator fluid', () => jug(sky, l('M43 44V74M30 51L56 67M30 67L56 51') + p('M66 53V70'))],
  ['brake fluid', () => jug(clay, c(45, 60, 11, cream) + p('M32 48Q22 59 32 72M58 48Q68 59 58 72'))],
  ['oil filter|engine oil filter', () =>
    canister(clay, c(48, 22, 6, cream) + c(33, 22, 2, ink) + c(63, 22, 2, ink) + row(4, 11, () => p('M31 45V72')))],
  ['air filter|engine air filter', () => turn(-16, r(15, 22, 66, 52, clay) + r(21, 28, 54, 40, cream) + row(7, 7, () => p('M27 28V68')))],
  ['fuel filter', () => turn(21, r(43, 8, 10, 76, wood) + r(26, 24, 44, 41, sky, 8) + r(22, 37, 52, 9, gold) + p('M35 56H61'))],
  ['spark plug|spark plugs', () =>
    turn(22, r(42, 9, 12, 73, sky) + r(35, 20, 26, 34, cream) + r(29, 48, 38, 13, wood)
    + p('M35 28H61M35 36H61M39 70H56M42 82H61V77'))],
  ['spark plug socket', () => turn(24, r(31, 18, 34, 61, sky) + e(48, 19, 17, 9, cream) + r(42, 15, 12, 8, moss) + p('M31 43H65M31 69H65M38 49V62'))],
  ['car battery|automotive battery|12v battery', () =>
    r(15, 17, 16, 16, clay) + r(65, 17, 16, 16, sky) + r(10, 30, 76, 48, moss) + r(8, 28, 80, 11, wood)
    + l('M21 54H35M28 47V61M61 54H75') + p('M46 71L57 56H51V44L40 59H46Z', gold)],
  ['battery terminal|battery clamp', () =>
    c(37, 40, 27, sky) + c(37, 40, 14, cream) + p('M52 37L83 63L67 79L35 57Z', gold) + c(67, 63, 7, sky)
    + p('M67 57V69')],
  ['brake rotor|brake disc', () => disc(sky, radial(12, 'M45 16L49 21') + c(48, 46, 20, wood) + radial(4, 'M48 30V34'))],
  ['brake pads|brake pad', () => row(2, 38, () => p('M12 31L23 20H41V74H23L12 63Z', moss) + r(20, 27, 15, 40, wood) + p('M20 47H35'))],
  ['brake caliper|caliper', () =>
    p('M21 17H72L82 37V62L66 78H48V61L61 54V40H35V73H14V32Z', clay) + c(26, 36, 7, sky) + c(69, 29, 6, gold)
    + p('M36 25H56')],
  ['wheel bearing|ball bearing', () =>
    disc(moss, c(48, 46, 28, cream) + Array.from({ length: 8 }, (_, i) => turn(i * 45, c(48, 26, 6, sky))).join('')
    + c(48, 46, 12, wood))],
  ['lug nuts|wheel nuts', () =>
    row(2, 38, () => r(13, 31, 32, 38, sky) + p('M13 30L29 21L45 30V45L29 54L13 45Z', gold) + c(29, 37, 7, cream)
    + p('M29 54V69'))],
  ['serpentine belt|drive belt|fan belt', () =>
    line('M14 44Q14 18 37 24L71 35C89 42 81 76 62 71L27 61Q14 57 14 44Z', moss, 12)
    + p('M25 22L29 33M40 20L37 30M56 25L52 36M71 30L67 41')],
  ['timing belt', () => disc(wood, c(48, 46, 24, cream) + radial(16, 'M48 12V22') + c(48, 46, 10, cream))],
  ['radiator|car radiator', () =>
    r(13, 24, 70, 48, sky) + r(24, 28, 48, 40, moss) + row(6, 7, () => p('M30 30V67')) + r(10, 14, 18, 10, gold)
    + p('M73 72V79H85')],
  ['radiator hose|coolant hose', () => line('M16 26H43Q51 26 51 39V56Q51 70 63 70H80', moss, 15) + r(19, 14, 10, 24, sky) + r(67, 58, 10, 24, sky)],
  ['alternator', () =>
    r(17, 25, 63, 49, sky, 12) + p('M21 27V15H35V27M62 70V80H76V68') + c(41, 49, 24, gold) + c(41, 49, 13, moss)
    + c(41, 49, 5, cream) + p('M68 40H76M68 49H76M68 58H76')],
  ['shock absorber|shock absorbers', () =>
    turn(28, r(42, 22, 12, 48, sky) + c(48, 17, 9, cream) + c(48, 75, 9, cream) + r(34, 33, 28, 31, moss)
    + p('M30 38L66 30M30 49L66 41M30 60L66 52', 'none', 4))],
  ['wiper blades|windshield wipers', () => row(2, 25, () => p('M13 73Q17 32 53 12L59 18Q29 38 21 79Z', moss) + p('M21 62L31 24L46 21L34 52Z', sky))],
  ['car fuse|blade fuse|automotive fuse', () =>
    r(28, 39, 12, 40, sky) + r(56, 39, 12, 40, sky) + r(17, 19, 62, 39, clay)
    + p('M34 49V31H44L52 43H62V30', 'none', 5)],
  ['headlight bulb|car bulb', () =>
    r(35, 10, 26, 46, cream, 11) + p('M42 48V24L54 34V49') + r(21, 47, 54, 11, wood) + r(31, 58, 34, 16, sky)
    + p('M38 74V82M58 74V82')],
], [
  ['engine oil', 'oil filter', 'oil change kit'], ['spark plugs', 'spark plug socket', 'spark plug kit'],
  ['brake pads', 'brake rotor', 'brake kit'], ['car battery', 'battery clamp'], ['coolant', 'radiator hose'],
  ['oil filter', 'air filter', 'engine filter kit'], ['brake pads', 'brake caliper'], ['spare wheel', 'lug nuts'],
]);

const chassis = body => body + r(12, 60, 72, 11, moss)
  + wheel(23, 72, 9) + wheel(72, 72, 9);
const strap = (clasp, color) => line('M22 21C7 25 10 69 44 69C76 69 84 30 65 22C40 9 23 36 40 48L83 70', color, 9) + clasp;

// Garage equipment, towing and roadside gear
section([
  ['floor jack|hydraulic jack|trolley jack|car jack', () =>
    chassis(line('M29 60L11 16', wood, 6) + p('M19 60L60 33L69 38L49 61Z', clay) + r(53, 26, 28, 11, sky)
    + c(34, 56, 5, cream))],
  ['bottle jack|hydraulic bottle jack', () =>
    r(20, 68, 58, 12, wood) + r(27, 32, 36, 37, clay) + r(37, 14, 16, 22, sky) + r(28, 10, 34, 9, moss)
    + line('M62 58L82 31', gold, 6)],
  ['scissor jack', () =>
    line('M48 21L17 49L48 75L79 49Z', sky, 9) + r(29, 12, 38, 11, gold) + r(22, 70, 52, 11, moss)
    + p('M9 48H86', 'none', 5) + c(18, 48, 7, wood) + c(78, 48, 7, wood)],
  ['wheel chocks|wheel stops', () => row(2, 37, () => p('M9 71Q33 61 38 26H49V74H9Z', gold) + p('M22 68L45 59M32 54L45 48'))],
  ['car ramps|service ramps', () => p('M9 59L54 20H81V59Z', sky) + p('M14 79L58 41H85V79Z', wood) + p('M58 41V79M69 51V71M32 31L43 41M31 64L41 73')],
  ['mechanics creeper|garage creeper', () =>
    turn(21, row(2, 45, () => c(25, 31, 7, sky) + c(25, 63, 7, sky)) + r(27, 12, 42, 70, clay, 9)
    + r(32, 18, 32, 14, wood) + p('M36 41V72M60 41V72'))],
  ['engine hoist|shop crane|cherry picker', () =>
    chassis(line('M24 59V20L79 12', gold, 10) + line('M24 46L52 19', sky, 6) + l('M78 15V38Q68 49 65 37', 4))],
  ['car battery charger|trickle charger', () =>
    p('M33 26V16H63V26M17 43Q8 43 8 66M78 43Q87 43 87 66', 'none', 4) + r(15, 26, 65, 53, gold)
    + r(23, 33, 49, 22, cream) + p('M47 51L60 39M32 50H63') + c(32, 66, 6, clay) + c(63, 66, 6, moss)],
  ['tire inflator|portable tire inflator|tyre inflator', () =>
    r(11, 21, 48, 55, moss, 9) + c(35, 42, 15, cream) + p('M35 42L42 34M21 65H49')
    + line('M57 62Q82 84 82 48V27', wood, 5) + r(73, 16, 14, 19, gold)],
  ['oil drain pan|drain pan', () =>
    p('M12 37L21 72Q45 85 76 72L84 37Z', moss) + e(48, 37, 36, 16, sage) + e(48, 37, 25, 10, wood)
    + p('M16 37L9 18L33 27Z', sky)],
  ['oil filter wrench|filter wrench', () => stem(c(48, 29, 22, gold) + c(48, 29, 15, cream) + r(36, 40, 24, 10, sky), clay)],
  ['oil funnel|automotive funnel', () =>
    p('M12 24L39 53V80H53L58 53L84 24Z', clay) + e(48, 25, 36, 13, gold) + e(48, 25, 22, 6, cream)
    + p('M39 54H57M39 65H55')],
  ['grease gun|grease pump', () =>
    turn(26, r(36, 25, 24, 47, sky) + r(30, 22, 36, 11, gold) + l('M47 71V82M38 82H56M64 27L77 69M37 24L29 19H20', 5))],
  ['bearing puller|gear puller', () =>
    r(42, 15, 12, 54, gold) + r(25, 14, 46, 9, moss) + r(16, 35, 64, 12, sky)
    + p('M21 43L13 68L26 78M75 43L83 68L70 78', 'none', 7) + p('M43 52L53 48M43 61L53 57')],
  ['tow strap|recovery strap', () => strap(e(20, 21, 12, 8, gold) + e(20, 21, 6, 3, cream) + c(78, 67, 9, gold) + c(78, 67, 4, cream), gold)],
  ['tow rope|tow cable', () =>
    strap(p('M23 20Q32 6 37 18M79 68Q72 83 64 71', 'none', 5)
    + p('M15 37L24 31M16 50L27 44M24 60L33 53M53 66L61 54'), sage)],
  ['trailer hitch|ball mount|tow hitch', () =>
    p('M10 42H55V54H83V71H45L35 58H10Z', moss) + c(24, 50, 5, cream) + r(61, 35, 12, 19, wood) + c(67, 28, 14, sky)],
  ['hitch pin|trailer hitch pin', () => turn(25, line('M30 19H54V79', sky, 10) + line('M72 66H34Q25 74 37 79L75 69', gold, 4))],
  ['utility trailer|cargo trailer|flatbed trailer', () =>
    r(11, 30, 59, 32, wood) + r(10, 56, 62, 11, moss) + p('M25 30V56M42 30V56M58 30V56M72 62H86L80 54')
    + wheel(37, 69, 13)],
  ['loading ramps|trailer ramps', () => row(2, 35, () => p('M8 77L28 16H53L33 77Z', sky) + p('M25 27H49M21 40H45M17 53H41M13 66H37'))],
  ['warning triangle|roadside triangle', () =>
    p('M48 11L88 75H8Z', clay) + p('M48 33L66 63H30Z', cream) + p('M19 75H77M23 76L17 82M73 76L79 82', 'none', 5)],
  ['traffic cone|safety cone|traffic cones', () =>
    r(11, 69, 74, 12, wood) + p('M20 69L41 11H55L76 69Z', clay) + p('M35 27H61L67 43H29Z', cream) + p('M24 57H72')],
  ['tire chains|snow chains', () => disc(moss, c(48, 46, 20, cream) + radial(8, 'M48 11L39 23L48 30M57 23H39'))],
  ['ice scraper|windshield scraper', () => shaft(p('M39 40H57L73 68H23Z', sky) + r(21, 65, 54, 9, moss) + p('M44 53L36 61M52 53L60 61'))],
], [
  ['floor jack', 'jack stands', 'car lift kit'], ['lug wrench', 'scissor jack', 'tire change kit'],
  ['car ramps', 'wheel chocks'], ['oil filter wrench', 'oil drain pan', 'oil change tools'],
  ['trailer hitch', 'hitch pin', 'trailer hitch kit'], ['tow strap', 'wheel chocks', 'vehicle recovery kit'],
  ['warning triangle', 'traffic cone', 'roadside safety kit'], ['tire inflator', 'tire gauge'],
]);

const yard = (head, angle = 31) => turn(angle, r(43, 8, 10, 60, wood) + r(41, 8, 14, 20, gold) + head);
const water = face => r(36, 54, 24, 26, sky) + r(31, 49, 34, 15, gold) + p('M37 70H59M37 76H59') + face;

// Cultivation and irrigation
section([
  ['hand cultivator|garden claw', () => shaft(p('M21 67V53L48 43L71 53V64M48 44V70M21 67L28 74M48 70L55 77M71 64L77 70', 'none', 5))],
  ['hand fork|garden hand fork', () => shaft(p('M26 75V52L48 42L70 52V74M48 42V82', 'none', 6))],
  ['dandelion weeder|hand weeder|weed puller', () => shaft(p('M43 42H53V62L63 80L48 72L33 80L43 62Z', sky))],
  ['bulb planter|bulb planting tool', () =>
    p('M32 41V17H64V41', 'none', 5) + r(22, 11, 52, 11, wood) + p('M21 39H75L65 81L56 74L48 81L40 74L31 81Z', sage)
    + p('M51 49H68M56 60H66')],
  ['dibber|seed dibbler|dibble', () =>
    turn(24, p('M35 22H61L56 63L48 86L40 63Z', wood) + r(23, 14, 50, 15, gold, 7) + p('M37 39H52M38 49H47M40 59H51'))],
  ['soil scoop|compost scoop', () => shaft(p('M18 49Q48 31 78 49L71 75Q48 86 25 75Z', sage) + p('M30 49Q48 41 66 49L61 68H35Z', moss))],
  ['stirrup hoe|hula hoe|oscillating hoe', () => yard(line('M48 57L23 63V71H73V63Z', sky, 6))],
  ['lawn edger|half moon edger', () => yard(p('M18 57H78Q75 82 48 82Q21 82 18 57Z', moss) + p('M29 65Q47 84 67 65'), 23)],
  ['bow rake|soil rake|metal rake', () => yard(p('M19 63L48 49L77 63M19 63H77', 'none', 4) + row(7, 9, () => l('M21 64V75', 4)), 20)],
  ['lawn aerator|manual aerator', () => yard(r(24, 52, 48, 13, moss) + row(4, 13, () => p('M26 65L30 80L34 65Z', sky)), 14)],
  ['garden tamper|soil tamper|hand tamper', () => yard(r(14, 65, 68, 15, moss) + p('M30 66L48 50L66 66Z', sky), 12)],
  ['fruit picker|apple picker', () =>
    yard(p('M24 35V61Q48 82 72 61V35L63 48L56 35L48 48L40 35L32 48Z', gold) + p('M25 57H71M41 49V68M55 45V68'), -15)],
  ['loppers|tree loppers|branch cutters', () =>
    p('M22 76L47 34L74 76', 'none', 8) + p('M43 39Q22 11 50 10Q36 23 53 26L70 12Q72 33 52 40Z', sky) + c(48, 36, 7, gold)
    + p('M25 66L17 79M70 66L79 79', 'none', 11)],
  ['hedge shears|hedge clippers', () =>
    p('M14 14L52 36L76 76L63 79L40 40Z', sky) + p('M82 14L44 36L20 76L33 79L56 40Z', sky) + c(48, 39, 6, wood)
    + line('M24 76L36 58M72 76L60 58', clay, 10)],
  ['pruning saw|tree saw', () => shaft(p('M37 40H58Q60 70 33 86L36 76L29 75L38 68L33 65L39 57L34 53Z', sky) + p('M43 64L49 49'))],
  ['bow saw|bucksaw', () =>
    turn(-17, line('M19 61L26 34Q30 22 40 22H67L80 61', clay, 8) + r(13, 56, 70, 10, sky)
    + p('M24 65L31 61M40 65L47 61M56 65L63 61'))],
  ['hose nozzle|spray nozzle', () =>
    p('M24 39L33 79H50L42 47L72 39L61 18L22 27Z', moss) + p('M62 14L75 10L87 38L74 44Z', gold)
    + p('M45 45L59 64M31 71H48', 'none', 4)],
  ['hose splitter|y connector', () => water(p('M41 50L13 26L27 13L48 31L69 13L83 26L55 50Z', moss) + c(32, 31, 7, wood) + c(64, 31, 7, wood))],
  ['hose timer|watering timer', () => water(r(34, 11, 28, 14, wood) + r(22, 22, 52, 40, moss, 7) + c(48, 41, 15, cream) + p('M48 31V41H57'))],
  ['hose connector|hose coupler', () => water(r(32, 16, 32, 38, sage) + neck(48, 16) + p('M41 30V45M48 30V45M55 30V45'))],
  ['hose repair kit|hose mender', () => water(r(37, 16, 22, 36, moss) + p('M37 22H59M37 31H59M37 40H59') + c(72, 39, 11, sky) + c(72, 39, 6, cream))],
  ['drip irrigation tubing|drip line', () =>
    c(44, 46, 31, moss) + c(44, 46, 22, sage) + c(44, 46, 13, cream) + line('M47 47L78 66V41', wood, 5)
    + drop(78, 24, sky)],
  ['hose reel|garden hose reel', () =>
    l('M32 49L20 79H74L60 49', 6) + c(46, 42, 30, sage) + c(46, 42, 21, moss) + c(46, 42, 11, cream)
    + line('M46 42L77 28H83', gold, 5)],
  ['watering wand|garden wand', () => turn(-29, line('M46 77V31L60 21', sky, 7) + r(38, 55, 16, 29, moss) + p('M54 15L74 16L80 32L65 35Z', gold))],
], [
  ['hand fork', 'garden trowel', 'planting kit'], ['bulb planter', 'dibber', 'bulb planting kit'],
  ['loppers', 'pruning saw', 'tree trimming kit'], ['pruning shears', 'hand weeder', 'garden hand tools'],
  ['hose nozzle', 'hose connector'], ['hose splitter', 'hose timer', 'automatic watering kit'],
  ['drip line', 'hose timer', 'drip irrigation kit'], ['bow rake', 'garden tamper', 'soil leveling tools'],
]);

const cart = bin => chassis(p('M22 60L13 23H8', 'none', 5) + bin);

// Yard equipment and outdoor maintenance
section([
  ['garden cart|yard cart|utility wagon', () => cart(p('M20 33H85L76 61H28Z', gold) + p('M33 40L37 55M48 40V55M65 40L62 55'))],
  ['garden kneeler|kneeling bench', () =>
    line('M18 78V26Q18 19 26 19H32M78 78V26Q78 19 70 19H64', sky, 6) + r(11, 45, 74, 19, moss)
    + r(21, 37, 54, 14, sage, 7)],
  ['lawn roller|yard roller', () =>
    line('M12 11H24L45 48', wood, 5) + r(20, 36, 65, 43, sage, 19) + e(65, 57, 20, 22, moss) + c(65, 57, 6, cream)
    + p('M25 39L32 66H45')],
  ['lawn sweeper|tow behind sweeper', () =>
    p('M12 22H64L60 63H22Z', moss) + p('M27 34H57M42 64H86', 'none', 5) + wheel(32, 66, 15) + c(64, 55, 16, gold)
    + move(16, 9, radial(8, 'M48 30V40'))],
  ['reel mower|manual mower', () =>
    line('M12 13H24L51 62', wood, 6) + r(17, 45, 62, 26, gold) + p('M28 48L43 69M44 48L58 69M60 48L74 69')
    + wheel(23, 64, 15) + wheel(75, 64, 13)],
  ['riding mower|lawn tractor|ride on mower', () =>
    r(14, 51, 68, 17, moss) + r(47, 34, 37, 27, gold) + p('M29 54V41H18V21M52 45L39 24M32 29L47 19', 'none', 6)
    + wheel(24, 64, 17) + wheel(72, 69, 12) + p('M57 43H75M57 50H70')],
  ['wood chipper|garden shredder|branch shredder', () =>
    chassis(p('M35 60L30 37L15 13H51L49 36L61 60Z', moss) + p('M51 54Q54 19 80 23L85 33Q69 33 70 60Z', gold)
    + c(43, 48, 10, sky))],
  ['dethatcher|scarifier|lawn dethatcher', () => cart(r(23, 32, 36, 19, moss) + r(15, 46, 65, 17, gold) + row(5, 8, () => p('M32 64V79L36 80')))],
  ['earth auger|power auger|post hole auger', () =>
    r(13, 20, 70, 13, wood) + r(30, 10, 36, 32, clay) + l('M48 41V81', 6)
    + p('M33 45L61 52L34 62L61 69L47 77', 'none', 6) + p('M37 21H59M37 29H52')],
  ['pole saw|pole pruner', () =>
    yard(r(33, 46, 30, 20, moss) + p('M42 58Q27 60 21 74L29 70L35 77L41 70L47 74L55 61Z', sky)
    + c(48, 54, 5, gold), -31)],
  ['brush cutter|brushcutter', () =>
    yard(r(26, 33, 44, 9, sky) + r(33, 11, 30, 20, clay) + c(48, 67, 14, moss)
    + p('M27 75L48 62L69 74L52 76L46 82L43 76Z', gold))],
  ['trimmer line|weed eater string|strimmer line', () =>
    c(44, 44, 31, moss) + c(44, 44, 23, gold) + c(44, 44, 10, cream)
    + p('M23 45Q23 64 51 60C72 57 62 76 86 78', 'none', 4)],
  ['chainsaw chain|replacement saw chain', () =>
    turn(-17, r(12, 22, 72, 49, sky, 24) + r(23, 33, 50, 27, cream, 13)
    + row(4, 11, () => p('M28 23V16L35 22M28 71V78L35 71')) + c(18, 46, 3, wood) + c(77, 46, 3, wood))],
  ['mower blade|lawn mower blade', () =>
    turn(-34, p('M9 30L37 35L47 40L83 35V62L58 57L47 52L9 60Z', sky) + c(47, 46, 6, cream)
    + p('M15 37L31 40M61 51L77 55'))],
  ['rain barrel|water barrel', () =>
    canister(sage, p('M22 40H74M22 67H74') + r(42, 14, 12, 11, moss) + line('M59 58H82V68', gold, 6)
    + p('M63 48H79M71 48V58'))],
  ['compost bin|composter', () =>
    p('M21 24H75L83 81H13Z', moss) + r(19, 15, 58, 13, wood, 5) + r(28, 55, 40, 25, sage)
    + p('M33 36H62M33 43H62M42 62H54')],
  ['compost tumbler|rotating composter', () =>
    l('M15 80L27 49L40 80M80 80L68 49L55 80M18 76H77', 5) + r(15, 16, 66, 45, moss, 16) + e(64, 38, 16, 22, sage)
    + c(64, 38, 5, gold) + r(21, 27, 21, 19, wood)],
  ['yard waste bags|lawn bags|leaf bags', () =>
    row(2, 34, () => p('M10 28L22 12L28 19L39 13L50 30L46 78H14Z', gold) + p('M10 28H50M20 37V67M43 37V67'))],
  ['garden hose cart|hose reel cart', () => cart(c(53, 41, 26, moss) + c(53, 41, 18, sage) + c(53, 41, 9, cream) + p('M46 42H69V31H78', 'none', 4))],
  ['rain gauge|garden rain gauge', () =>
    r(44, 44, 8, 39, wood) + p('M25 13H71L63 65H33Z', cream) + p('M29 37H67L63 65H33Z', sky)
    + p('M38 23H55M38 33H49M38 43H55M38 53H49')],
  ['soil moisture meter|moisture meter', () =>
    l('M36 42V80M60 42V80', 5) + r(19, 12, 58, 41, sage, 12) + r(27, 19, 42, 25, cream) + p('M36 38H61M48 38L57 24')],
  ['garden stakes|plant stakes|bamboo stakes', () =>
    row(4, 14, i => turn(i * 7 - 10, p(`M${22+i} 12h7v55l-4 14l-3 -14Z`, wood))) + r(18, 40, 62, 12, gold)],
  ['tomato cage|plant cage|plant support', () =>
    l('M15 17L34 80M81 17L62 80M48 20V81', 4) + e(48, 18, 35, 9, sage) + e(48, 41, 28, 7, sage)
    + e(48, 61, 22, 6, sage)],
  ['landscape fabric|weed barrier|weed mat', () =>
    p('M17 26L60 13L84 67L41 80Z', moss) + p('M33 38L49 72M47 33L62 68M31 54L74 41') + r(12, 13, 24, 66, sage, 9)
    + e(24, 17, 12, 7, cream)],
], [
  ['wood chipper', 'yard waste bags'], ['string trimmer', 'trimmer line'], ['chainsaw', 'chainsaw chain'],
  ['mower blade', 'spark plug', 'mower tune up kit'], ['garden kneeler', 'garden gloves'],
  ['lawn roller', 'seed spreader', 'lawn seeding kit'], ['rain barrel', 'hose bib', 'rain barrel kit'],
  ['garden cart', 'leaf bags', 'yard cleanup kit'],
]);

const motor = (attachment, details = '') => r(21, 17, 54, 27, gold, 8) + r(17, 19, 16, 23, moss)
  + p('M39 24H59M39 31H54') + attachment + details;
const machine = body => r(14, 69, 68, 12, wood) + r(22, 17, 12, 52, sky) + body;

// Power tools, bench equipment and worksite safety
section([
  ['hammer drill|rotary hammer|sds drill', () =>
    motor(r(69, 22, 13, 17, sky) + l('M82 30H88M56 44V70', 6)
    + r(48, 53, 15, 24, wood), p('M19 24H9V61H38V44H29V53H19Z', clay))],
  ['electric screwdriver|cordless screwdriver', () =>
    shaft(r(35, 31, 26, 25, moss) + p('M36 56L43 66H53L60 56Z', sky) + l('M48 66V83', 6) + r(30, 20, 36, 22, gold, 9)
    + c(48, 32, 5, cream))],
  ['rotary tool|dremel|rotary multitool', () =>
    turn(34, r(32, 10, 32, 52, sage, 10) + r(39, 57, 18, 14, wood) + r(42, 27, 12, 18, clay) + l('M48 69V82', 5)
    + r(33, 78, 30, 5, sky) + p('M40 17H56'))],
  ['oscillating tool|oscillating multi tool', () =>
    turn(31, r(33, 10, 30, 53, moss, 7) + r(39, 18, 18, 18, gold) + p('M40 57L25 78H71L56 57Z', sky) + c(48, 54, 9, wood)
    + p('M41 48H56M36 71H60'))],
  ['reciprocating saw|sawzall|sabre saw', () =>
    turn(-23, r(27, 31, 41, 29, clay, 7) + r(9, 29, 28, 40, gold, 8) + r(15, 37, 15, 22, cream)
    + p('M66 41H88L84 53L77 50L70 54H66Z', sky) + r(60, 26, 9, 42, moss) + p('M43 40H54M43 47H54'))],
  ['table saw|bench saw', () =>
    p('M22 47L14 80M74 47L82 80M18 67H77', 'none', 6) + c(51, 39, 21, sky) + move(3, -7, radial(10, 'M48 24V31'))
    + r(9, 39, 78, 10, wood) + r(24, 49, 47, 17, moss) + r(34, 52, 13, 10, clay)],
  ['band saw|bandsaw', () =>
    machine(r(14, 10, 54, 28, moss, 8) + c(53, 24, 9, cream) + p('M53 32V68') + r(17, 52, 66, 9, gold)
    + r(41, 59, 25, 13, sage))],
  ['drill press|pillar drill', () =>
    machine(r(15, 11, 54, 22, moss, 6) + r(42, 32, 18, 12, gold) + l('M51 44V54M64 21L80 37', 4) + c(80, 37, 5, clay)
    + r(22, 55, 51, 8, sky))],
  ['scroll saw|scrollsaw', () =>
    machine(p('M15 31V15H59Q77 15 77 35H57V27H32V35Z', sage) + p('M66 35V57') + r(17, 51, 66, 10, sky)
    + c(44, 65, 9, gold))],
  ['wood router|plunge router|trim router', () =>
    r(29, 14, 38, 42, moss, 6) + p('M29 36H14M67 36H82M34 56V71M62 56V71M48 56V78', 'none', 6) + r(9, 27, 14, 21, gold)
    + r(73, 27, 14, 21, gold) + r(16, 67, 64, 9, sky) + p('M36 23H60M36 30H60')],
  ['belt sander|electric belt sander', () =>
    line('M26 46V22H55L65 43', wood, 8) + r(14, 36, 68, 31, gold, 9) + r(10, 53, 76, 26, moss, 12) + c(24, 66, 8, sky)
    + c(72, 66, 8, sky) + p('M36 66H60M29 44H52')],
  ['bench grinder|bench grinders', () =>
    r(33, 37, 30, 40, moss) + r(25, 69, 46, 12, wood) + r(15, 29, 66, 17, sky) + row(2, 45, () => c(25, 38, 17, sky)
    + c(25, 38, 7, gold) + r(12, 16, 26, 11, moss)) + c(48, 60, 5, clay)],
  ['air hose|compressor hose', () =>
    row(5, 11, () => e(26, 47, 12, 28, gold) + e(26, 47, 6, 21, cream)) + r(9, 57, 15, 16, sky)
    + r(72, 21, 15, 16, moss)],
  ['generator|portable generator', () =>
    r(11, 18, 74, 58, moss, 8) + r(17, 28, 62, 41, cream) + r(25, 15, 46, 14, gold) + c(37, 49, 17, clay)
    + c(37, 49, 8, wood) + p('M60 40H73M60 48H73M60 56H73M20 76V81M76 76V81')],
  ['welding machine|welder|mig welder', () =>
    p('M26 27V16H56V27M58 61Q86 83 83 52L76 32', 'none', 5) + r(10, 25, 55, 53, clay, 7) + c(26, 40, 7, cream)
    + c(48, 40, 7, cream) + p('M20 58H54M20 66H54') + r(68, 19, 17, 21, sky)],
  ['welding helmet|welding mask', () =>
    p('M16 30Q16 12 48 12Q80 12 80 30L69 74Q48 88 27 74Z', moss) + r(24, 27, 48, 24, wood) + r(30, 31, 36, 15, sky)
    + l('M37 60H59M40 68H56')],
  ['safety glasses|protective glasses', () =>
    p('M12 42L24 20H41M84 42L72 20H55', 'none', 6) + p('M10 36H86L80 63Q62 76 50 53H46Q35 76 16 63Z', sky)
    + p('M24 54L33 42M60 55L70 42M11 40H85')],
  ['ear defenders|ear protection|hearing protection', () =>
    line('M15 57V38C15 6 81 6 81 38V57', wood, 7) + row(2, 50, () => r(11, 39, 24, 37, gold, 11)
    + r(26, 37, 12, 41, moss, 6))],
  ['respirator|respirator mask', () =>
    p('M22 49Q6 16 33 15H63Q90 16 74 49', 'none', 4) + p('M24 53L40 27H56L72 53L59 79H37Z', sage) + c(21, 57, 14, gold)
    + c(75, 57, 14, gold) + c(48, 61, 10, sky) + p('M43 61H53')],
  ['face shield|safety visor|protective face shield', () =>
    p('M15 25Q48 14 81 25L75 66Q48 91 21 66Z', sky) + p('M13 18Q48 6 83 18V32Q48 20 13 32Z', gold)
    + p('M27 41L38 32M29 55L51 34') + c(22, 23, 3, wood) + c(74, 23, 3, wood)],
  ['knee pads|kneepads|work knee pads', () =>
    row(2, 40, () => p('M11 19H45L42 70L28 80L14 70Z', wood) + r(15, 27, 26, 35, sky, 10) + p('M20 39H36M20 48H36'))],
  ['tool belt|toolbelt', () =>
    e(48, 31, 37, 17, wood) + e(48, 29, 30, 10, cream) + row(2, 39, () => r(12, 41, 33, 36, gold)
    + r(17, 47, 23, 19, wood)) + r(39, 33, 18, 16, sky)],
  ['tool chest|rolling tool chest', () =>
    chassis(r(14, 15, 68, 48, clay) + row(2, 32, () => r(18, 20, 28, 11, wood))
    + p('M15 35H81M15 49H81M37 41H60M37 56H60'))],
  ['work light|portable work light|construction light', () =>
    l('M35 49L17 80H79L61 48', 6) + r(13, 12, 70, 46, moss) + r(19, 18, 58, 34, gold) + c(48, 35, 13, cream)
    + p('M25 35H31M65 35H71')],
], [
  ['welder', 'welding helmet', 'welding kit'], ['air hose', 'air compressor', 'air compressor kit'],
  ['ear protection', 'safety glasses', 'hearing and eye protection'], ['hard hat', 'face shield', 'site safety kit'],
  ['tool belt', 'hammer'], ['drill press', 'bench vise'], ['bench grinder', 'safety glasses'],
  ['circular saw', 'speed square', 'carpentry starter kit'],
]);

const trowel = blade => shaft(p(blade, sky) + l('M48 41V59', 4));
const float = blade => blade + p('M26 45V29Q26 22 33 22H63Q70 22 70 29V45H60V32H36V45Z', wood);
const tub = (color, mark) => p('M16 29H80L74 76Q48 84 22 76Z', color) + r(12, 19, 72, 14, wood)
  + p('M23 67H73') + mark;

// Masonry, paint and finishing
section([
  ['brick trowel|masonry trowel|bricklaying trowel', () => trowel('M19 48L48 42L77 48L48 87Z')],
  ['pointing trowel|joint trowel', () => trowel('M29 59L48 41L67 59L48 86Z')],
  ['margin trowel', () => trowel('M32 43H64V78H32Z')],
  ['finishing trowel|plastering trowel', () => float(p('M13 42H80L86 74H20Z', sky) + p('M22 51H74M25 65H76'))],
  ['notched trowel|tile trowel', () => float(p('M9 41H85V64H77V72H67V64H57V72H47V64H37V72H27V64H17V72H9Z', sky))],
  ['grout float|rubber float', () => float(r(11, 41, 74, 33, moss) + r(11, 41, 74, 17, gold))],
  ['plaster hawk|drywall hawk', () => r(39, 38, 18, 43, wood) + p('M11 30L57 12L85 33L40 54Z', sky) + p('M11 30V37L40 60L85 39V33L40 54Z', sage)],
  ['cement mixer|concrete mixer', () =>
    chassis(l('M24 57L51 39L67 59', 6) + turn(28, r(20, 17, 50, 37, gold, 17) + r(55, 17, 18, 36, wood)
    + e(70, 35, 9, 19, sky) + p('M37 18V53')))],
  ['mortar pan|mixing tub', () => p('M11 37H85L73 73H23Z', moss) + e(48, 37, 37, 14, sky) + e(48, 37, 26, 8, wood) + p('M28 57H66M31 64H61')],
  ['tile spacers|tile crosses', () => row(2, 39, () => p('M21 21H33V37H45V49H33V67H21V49H9V37H21Z', gold))],
  ['grout|tile grout', () => tub(cream, r(32, 38, 32, 22, sky) + p('M48 38V60M32 49H64'))],
  ['joint compound|drywall mud', () => tub(sage, p('M29 55L64 40V55Z', cream) + p('M15 32Q48 70 81 32'))],
  ['spackle|wall filler|spackling paste', () => tub(gold, p('M35 42H61V59H35Z', cream) + p('M39 53L46 46L51 53L58 46'))],
  ['drywall tape|joint tape', () =>
    turn(-12, e(46, 44, 33, 27, cream) + e(46, 44, 18, 13, wood) + p('M36 70L70 83L83 64L74 57Z', sky)
    + p('M54 70H74M61 75H71'))],
  ['drywall saw|keyhole saw|jab saw', () => shaft(p('M35 42H57L51 48L56 53L51 57L55 61L50 67L53 71L48 88Z', sky) + p('M42 46L46 64'))],
  ['drywall knife set|taping knives', () =>
    row(2, 40, i => r(21, 52, 13, 30, wood) + p(i ? 'M7 20H47L42 50L27 58L12 50Z' : 'M12 12H42L40 44L27 58L14 44Z', sky)
    + p('M18 33H36'))],
  ['paint edger|edging pad', () =>
    r(15, 29, 66, 45, gold) + r(20, 34, 56, 29, cream) + r(32, 39, 32, 19, moss) + c(28, 24, 8, sky)
    + c(68, 24, 8, sky)],
  ['foam brush|foam paint brush', () => turn(19, r(41, 32, 14, 50, wood) + p('M24 20L72 10V51H24Z', moss) + p('M24 30L72 20M32 41H64'))],
  ['roller cover|paint roller sleeve|roller sleeve', () =>
    turn(-24, r(13, 31, 68, 33, sage, 14) + e(71, 48, 11, 16, cream) + e(71, 48, 6, 10, wood)
    + p('M22 43L49 36M27 53L47 48'))],
  ['painters tape|masking tape|blue tape', () => e(41, 47, 30, 28, sky) + c(41, 47, 16, cream) + p('M35 74Q67 50 75 23L87 40Q68 74 53 80Z', sage)],
  ['caulk|silicone caulk|sealant', () =>
    turn(34, r(33, 32, 30, 49, cream) + p('M40 32L46 9H50L56 32Z', gold) + r(33, 41, 30, 27, moss)
    + p('M43 47H53M43 53H53M43 59H50'))],
  ['wood stain|stain', () => canister(wood, r(29, 41, 38, 25, cream) + e(48, 53, 12, 6, peach) + p('M32 72H64'))],
  ['spray paint|aerosol paint', () =>
    r(31, 32, 34, 49, clay) + r(37, 21, 22, 12, sky) + r(42, 11, 12, 13, gold)
    + p('M32 42H64M32 69H64M61 16L77 11M61 21L78 24') + drop(48, 56, cream)],
  ['wallpaper|wallpaper roll', () =>
    r(12, 20, 72, 59, cream) + row(3, 16, () => p('M32 21L43 34L32 49L43 64L32 79', 'none', 3))
    + r(12, 17, 25, 63, sage, 8) + e(24, 18, 12, 7, wood)],
], [
  ['tile spacers', 'notched trowel', 'tiling tools'], ['grout', 'grout float', 'grouting kit'],
  ['drywall tape', 'joint compound', 'drywall finishing kit'], ['spackle', 'putty knife', 'wall repair kit'],
  ['brick trowel', 'mortar pan', 'bricklaying kit'], ['paintbrush', 'painters tape', 'painting kit'],
  ['wood stain', 'foam brush', 'wood staining kit'], ['caulk gun', 'caulk', 'caulking kit'],
]);

export default trades;
