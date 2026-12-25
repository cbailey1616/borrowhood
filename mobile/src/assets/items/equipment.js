import { p, r, e, c, l, g, sage, moss, cream, gold, peach, wood, sky, clay, ink } from './shapes';
import workshop from './workshop';
import trades from './trades';

const equipment = [];
export default equipment;

// Shared parts of the actual objects. Coordinates are in the item's 96 unit frame.
const at = (x, y, part, scale = 1) => g(`translate(${x} ${y}) scale(${scale})`, part);
const tilt = (a, part) => g(`rotate(${a} 48 46)`, part);
const repeat = (count, dx, dy, draw) => Array.from({ length: count }, (_, i) => at(i * dx, i * dy, draw(i))).join('');
const ray = (count, part) => repeat(count, 0, 0, i => tilt(i * 360 / count, p(part)));
const pipe = (d, color = sky, w = 7) => l(d, w + 4) + `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}"/>`;
const tire = (x, y, size = 10) => c(x, y, size, ink) + c(x, y, size * .6, cream) + c(x, y, size * .24, wood);
const axle = (x = 24, end = 72, size = 10) => tire(x, 81 - size, size) + tire(end, 81 - size, size);
const grille = (x, y) => at(x, y, p('M0 0H12M0 6H12'));
const rail = () => r(8, 57, 80, 10, wood, 3);

// Car bodies are drawn independently of the shared running gear.
const car = (shell, windows, paint, trim = '') => p(shell, paint) + p(windows, sky)
  + r(76, 51, 11, 7, cream, 2) + p('M10 55H17M38 57H45') + trim + axle();
const van = (rear, paint, trim = '') => p('M10 67V29Q10 22 18 22H59Q67 22 74 44L85 50V67Z', paint)
  + p('M56 29H63L70 45H56Z', sky) + p('M52 27V66M56 51H61M78 55H85')
  + rear + trim + axle();
const pickup = (load = '', paint = clay) => load + p('M9 43H42V23H63L74 44L86 49V68H9Z', paint)
  + p('M49 29H60L67 44H49Z', sky) + p('M16 51H36M42 43V66M49 51H56M77 53H85') + axle();
const motorbike = frame => axle(22, 74, 13) + l('M22 68L38 46L68 40L74 68M67 42L61 24H50', 5)
  + frame + c(69, 34, 6, gold);

equipment.push(
  ['car|sedan|passenger car', () => car('M9 65V43H24L36 25H58L73 43L87 47V67H9Z',
    'M30 43L40 30H56L67 43ZM48 30V43', sage, p('M48 44V66'))],
  ['hatchback|compact car', () => car('M9 66V36L19 24H49Q61 25 70 45L86 50V67Z',
    'M16 43L23 30H52L63 43ZM35 30V43', gold, p('M12 19H31M35 44V65'))],
  ['station wagon|estate car', () => car('M8 65V28H59L74 45L87 51V67H8Z',
    'M14 45V34H56L66 45ZM29 34V45M48 34V45', moss, l('M18 28V20H52V28'))],
  ['suv|sport utility vehicle', () => car('M10 65V24H56L72 41H85V67H10Z',
    'M18 44V30H54L65 44ZM41 30V44', peach, r(7, 33, 10, 25, wood) + p('M22 18H53M31 18V24M48 18V24'))],
  ['convertible|convertible car', () => car('M8 47H51L42 30H52L65 47H86V68H8Z',
    'M47 33H52L60 46H55Z', clay, p('M19 46L15 35H27L35 46Z', wood))],
  ['sports car|coupe', () => car('M8 52L35 30H52L76 47L87 53V67H8Z',
    'M25 45L38 35H52L65 45Z', gold, p('M18 43L12 33H24M41 65H58L65 57'))],
  ['electric car|electric vehicle|ev', () => car('M10 66V42L29 24H51L72 43L86 50V66Z',
    'M21 41L32 29H49L62 41Z', sage, p('M50 43L40 55H48L44 66L58 51H50Z', gold))],
  ['pickup truck|pickup|truck|pick up truck', () => pickup()],
  ['ladder rack truck|work pickup', () => pickup(l('M17 44V18H70M38 43V18M8 11H78M20 12V18M31 12V18M42 12V18M53 12V18'), moss)],
  ['cargo van|van|panel van', () => van(r(16, 31, 31, 22, cream) + p('M20 61H43'), gold)],
  ['minivan|mini van|passenger van', () => van(r(15, 30, 32, 16, sky) + p('M31 30V66M36 51H44'), sage)],
  ['camper van|campervan', () => van(r(15, 32, 17, 14, sky) + r(36, 31, 12, 35, cream), peach,
    p('M11 22L44 9H66L59 22Z', moss))],
  ['motorhome|rv|recreational vehicle', () => van(r(15, 28, 19, 19, sky) + r(37, 29, 12, 36, wood), cream,
    r(13, 12, 65, 12, sage) + p('M12 52H30M12 58H33'))],
  ['shuttle bus|minibus', () => van(r(14, 28, 33, 17, sky) + p('M25 28V45M36 28V45M15 54H44'), sky,
    r(22, 12, 28, 10, wood))],
  ['food truck|concession truck', () => van(r(14, 29, 34, 21, cream) + r(11, 48, 40, 7, wood), sage,
    p('M9 30L15 17H47L51 30Q45 38 39 30Q31 38 24 30Q16 38 9 30Z', clay))],
  ['motorcycle|motorbike', () => motorbike(p('M22 37H44Q67 28 64 49L49 61H35Z', clay)
    + r(15, 33, 26, 9, wood) + c(44, 56, 10, sky))],
  ['motor scooter|moped', () => motorbike(p('M11 56Q16 33 42 40L46 60H54L63 30H73L64 65H33Z', sage)
    + r(20, 34, 25, 9, wood))],
  ['dirt bike|motocross bike', () => motorbike(p('M9 32L49 39L66 26L56 53L33 57L25 42Z', gold)
    + p('M65 45L84 42M13 25L32 30', 'none', 5))],
  ['atv|quad bike|four wheeler', () => p('M9 52L16 38H46L57 30L85 43V62H8Z', moss)
    + l('M12 32H38M54 40L48 19H38', 5) + axle(23, 73, 15) + r(39, 49, 18, 17, wood)],
  ['utility vehicle|utv|side by side', () => pickup(l('M39 44V14H68L75 44M42 17L58 44', 4), gold)],
  ['golf cart|golf buggy', () => l('M23 24V58M66 24L72 61M56 60L63 43M56 40L68 46', 4)
    + r(12, 16, 68, 10, sage) + r(17, 44, 27, 15, wood) + rail() + axle()],
  ['cargo trike|cargo tricycle', () => axle(19, 74, 12) + l('M19 68L38 38H64L74 68M64 39V23H53M31 30H44', 5)
    + p('M9 32H37L33 55H13Z', gold) + tire(42, 72, 9)],
  ['snowmobile|snow machine', () => p('M8 42H43L61 22L83 54H13Z', clay)
    + p('M55 31L51 12L69 34Z', sky) + r(11, 54, 45, 22, moss, 10)
    + tire(22, 65, 8) + tire(45, 65, 8) + l('M68 55L75 76M62 76H82L88 69', 5)],
  ['pedicab|cycle rickshaw', () => axle(24, 73, 12) + l('M24 69L41 42L55 64H24M55 64L65 37L73 69M64 37H55', 4)
    + p('M11 18H51L43 49H16Z', gold) + r(17, 27, 23, 15, sky)],
  ['moving van|rental box van', () => r(8, 14, 48, 50, sage) + p('M56 29H73L87 53V66H56Z', gold)
    + p('M61 35H70L79 48H61Z', sky) + p('M15 22H49V55H15ZM15 33H49M15 44H49') + axle()],
);

const cab = (body, paint = gold) => body + p('M58 61V26H75L86 44V62Z', paint)
  + p('M64 32H72L79 44H64Z', sky) + p('M65 51H70') + rail() + axle();
const deck = (body, paint = moss) => cab(body + r(8, 51, 51, 8, paint));
const tank = (paint, top) => r(8, 25, 49, 34, paint, 15) + top + p('M22 26V57M42 26V57');
const slats = () => repeat(4, 11, 0, () => p('M16 36V50'));

// Payloads and access equipment
equipment.push(
  ['flatbed truck|stake bed truck', () => deck(r(10, 31, 46, 23, wood) + slats())],
  ['box truck|moving truck', () => cab(r(8, 14, 50, 45, sky) + p('M14 22H51M14 28H44'), clay)],
  ['dump truck|tipper truck', () => cab(p('M9 19L52 34L48 56L12 43Z', clay) + p('M19 26V44M30 30V47M41 34V51'))],
  ['tow truck|wrecker', () => deck(pipe('M48 48L27 20H12', wood) + l('M12 23V41Q24 46 22 35'))],
  ['crane truck|mobile crane', () => deck(r(34, 38, 22, 18, clay) + pipe('M48 36L13 11', gold) + l('M12 13V33L18 28'))],
  ['bucket truck|cherry picker truck', () => deck(pipe('M20 48L53 28L25 14', sky) + r(8, 11, 23, 18, clay))],
  ['logging truck|log truck', () => deck(repeat(3, 0, 11, i => r(9, 18 + i, 47, 11, wood) + c(15, 23 + i, 5, gold)) + l('M23 21V53M45 21V53'))],
  ['garbage truck|trash truck|refuse truck', () => cab(p('M9 57L19 20H56V57Z', moss) + p('M18 50H47V29H24ZM32 30L40 49'))],
  ['recycling truck', () => cab(r(9, 22, 46, 37, sage) + p('M18 49L32 28L46 49ZM18 49H29V41M38 36L32 28L26 36'))],
  ['tanker truck|tank truck', () => cab(tank(sky, r(22, 17, 20, 8, wood)))],
  ['water truck|water tanker', () => cab(tank(sage, p('M32 30Q15 51 32 52Q49 51 32 30Z', sky)) + l('M10 27V17H48'))],
  ['cement truck|concrete truck|mixer truck', () => cab(g('rotate(25 32 37)', r(11, 20, 42, 34, sage, 15)
    + e(13, 37, 6, 12, wood) + p('M29 20V54M37 20V54')))],
  ['livestock truck|cattle truck', () => cab(r(9, 14, 47, 44, wood) + r(13, 22, 39, 21, cream) + l('M23 22V43M33 22V43M43 22V43'))],
  ['fire truck|fire engine', () => cab(r(9, 27, 47, 30, clay) + c(30, 43, 10, cream) + c(30, 43, 5, sage)
    + r(10, 14, 62, 9, wood) + p('M22 14V23M35 14V23M48 14V23M61 14V23'), clay)],
  ['street sweeper', () => deck(p('M9 23H56V50H24Z', sky) + grille(29, 32)) + p('M42 60H55L61 79H34Z', gold) + p('M45 68V78M52 68V78')],
  ['snow plow|snowplow|plow truck', () => pickup(r(15, 31, 23, 13, wood)) + p('M78 42H88Q74 55 88 75H73Z', gold)],
  ['roll off truck|dumpster truck', () => cab(p('M8 31H54L48 57H14Z', moss) + slats() + l('M51 26V17H40'))],
  ['semi truck|tractor truck|tractor unit', () => cab(r(35, 16, 24, 42, clay) + r(26, 10, 8, 43, sky) + grille(40, 39), clay) + tire(43, 71)],
  ['car transporter|car carrier truck', () => deck(at(4, 4, car('M9 65V44L36 23H53L76 44H86V65Z', 'M22 42L40 28H51L66 42Z', clay), .61))],
  ['service truck|utility truck', () => deck(r(9, 24, 49, 32, sage) + repeat(3, 15, 0, () => r(12, 29, 13, 20, cream) + p('M16 34H20')))],
  ['flatbed tow truck|rollback truck', () => cab(p('M9 13L52 48L44 55L8 24Z', sage) + p('M23 38V54H42Z', wood))],
  ['refrigerated truck|reefer truck', () => cab(r(9, 17, 49, 41, cream) + r(46, 10, 24, 14, sky) + l('M30 25V51M19 32L41 45M19 45L41 32'))],
  ['grain truck|grain hauler', () => cab(p('M9 17H56V41L40 56H26L9 42Z', gold) + p('M15 27H49M15 35H49M33 18V52'), moss)],
  ['septic truck|vacuum truck', () => cab(tank(peach, c(32, 42, 13, gold) + c(32, 42, 6, cream)) + l('M13 30Q15 9 38 12H53V29', 5))],
  ['towable lift|trailer mounted lift', () => rail() + axle(27, 65, 10) + pipe('M58 56L24 35L60 14', gold)
    + r(56, 10, 27, 16, sage) + p('M65 11V24M73 11V24')],
);

const cockpit = (x = 22, y = 19) => at(x, y, p('M0 0H24L31 35H0Z', moss) + p('M5 5H20L24 22H5Z', sky));
const crawler = body => body + r(10, 56, 69, 24, moss, 12) + repeat(4, 15, 0, () => c(22, 68, 6, cream));
const excavate = () => pipe('M38 45L60 14L79 43', gold, 8) + c(60, 14, 6, wood) + p('M73 39L87 55H63Z', sky);
const loader = () => pipe('M45 43L75 66', wood) + p('M66 49L86 73H60Z', gold);
const tractor = (front, rear = '') => rear + cockpit(17, 14) + r(29, 41, 46, 21, sage)
  + grille(54, 47) + tire(26, 62, 19) + tire(64, 69, 12) + front;

// Earthmoving, lifting and farm machines
equipment.push(
  ['excavator|track hoe|digger', () => crawler(cockpit(11) + excavate())],
  ['mini excavator|compact excavator', () => crawler(r(12, 40, 33, 17, clay) + l('M17 42V21H40') + at(16, 13, excavate(), .79))],
  ['bulldozer|dozer', () => crawler(cockpit() + r(43, 36, 24, 20, gold)) + p('M72 39H86Q77 62 87 79H70Z', wood)],
  ['skid steer|skid loader|bobcat', () => cockpit(14) + r(10, 44, 54, 20, gold) + axle(23, 53, 13) + loader() + l('M25 25V39M32 25V39')],
  ['backhoe|backhoe loader', () => at(19, 15, tractor(loader()), .8) + pipe('M41 52L18 12L10 47', gold, 6) + p('M8 44L21 55H8Z', wood)],
  ['front end loader|wheel loader', () => tractor(loader())],
  ['tractor|farm tractor', () => tractor(l('M55 40V22H60', 5))],
  ['tractor with mower|mowing tractor', () => tractor(r(46, 71, 41, 9, wood) + p('M56 59L79 70'))],
  ['road roller|steamroller', () => cockpit(17) + r(12, 47, 59, 16, gold) + tire(25, 66, 15) + c(68, 62, 19, sky) + c(68, 62, 7, wood)],
  ['forklift|fork lift', () => cockpit(20) + r(10, 46, 50, 21, gold) + axle(21, 52) + l('M62 14V68H87M69 13V62', 5)],
  ['telehandler|telescopic handler', () => cockpit(16) + r(10, 48, 60, 17, clay) + axle(24, 61, 12)
    + pipe('M14 44L75 11', gold) + l('M75 12V31H87', 5)],
  ['motor grader|road grader', () => cockpit(18) + rail() + axle(22, 76, 10) + tire(41, 71) + p('M52 76L65 43H75L60 77Z', gold)],
  ['scissor lift|electric scissor lift', () => rail() + axle() + l('M20 56L75 42L20 26M75 56L20 42L75 26', 5) + r(13, 10, 70, 16, gold) + p('M28 11V25M48 11V25M68 11V25')],
  ['boom lift|man lift', () => crawler(r(16, 39, 26, 18, gold)) + pipe('M26 43L39 19L68 26', gold) + r(61, 13, 25, 21, clay)],
  ['crawler crane|track crane', () => crawler(cockpit(14) + pipe('M41 52L79 13', gold) + l('M80 15V43L72 38'))],
  ['dump buggy|site dumper', () => cockpit(11) + p('M42 32H87L76 63H52Z', gold) + rail() + axle(24, 71, 13)],
  ['stump grinder', () => l('M12 19H23L43 61', 5) + r(25, 34, 29, 26, clay) + r(20, 55, 56, 14, gold)
    + tire(30, 69, 12) + c(70, 62, 17, sky) + at(22, 16, ray(8, 'M48 29V36'))],
  ['trencher|ditch digger', () => crawler(r(14, 32, 36, 25, clay) + l('M24 36L13 19H8', 4))
    + pipe('M42 53L83 74', gold) + p('M53 59L49 68M64 64L60 74M75 69L72 79')],
  ['combine harvester|combine', () => cockpit(47, 11) + r(10, 23, 40, 36, moss) + tire(22, 69, 12) + tire(55, 63, 18)
    + l('M60 45L77 69H87M24 23V13H45', 4) + c(79, 59, 8, gold)],
  ['tracked tractor|crawler tractor', () => crawler(cockpit() + r(13, 36, 62, 21, sage) + grille(54, 42) + l('M64 37V17', 5))],
  ['lawn tractor with bagger|bagging mower', () => r(17, 48, 64, 20, sage) + r(48, 34, 33, 18, gold) + p('M9 24H27L30 61H10Z', moss)
    + l('M32 34V48H41M49 43L43 27', 5) + axle(29, 71, 12)],
  ['zero turn mower|zero turn lawn mower', () => r(12, 43, 51, 20, gold) + l('M21 44V14H51V42M61 58L69 33', 5)
    + r(18, 64, 68, 12, clay) + tire(27, 64, 17) + tire(73, 74, 7)],
  ['robot mower|robotic lawn mower', () => p('M11 65Q10 26 48 26Q86 26 85 65Z', sage) + r(32, 20, 32, 19, moss, 6)
    + grille(43, 48) + axle(22, 73, 11)],
  ['snowcat|snow groomer', () => crawler(cockpit(28, 14) + r(11, 40, 57, 16, clay)) + p('M68 37H85L89 79H74Z', sky) + p('M74 46L81 72')],
  ['pallet jack|pallet truck', () => l('M27 61L40 25', 6) + r(23, 10, 36, 16, gold) + p('M12 38H29V60H87V69H12Z', clay)
    + p('M33 54H80') + axle(22, 74, 8)],
);

const trailer = (body, wheels = 1) => body + r(9, 56, 62, 10, wood)
  + l('M71 61L87 70H72', 4) + (wheels === 1 ? tire(36, 71) : axle(25, 51));
const hitch = () => l('M10 48H32L56 20L77 48M30 48H85', 5);

// Resolve existing ingredients only if a bundle is actually requested.
let items;
function component(name) {
  if (!items) {
    items = new Map();
    for (const section of [workshop, trades, equipment]) {
      for (const [names, render] of section) {
        for (const label of names.split('|')) items.set(label, render);
      }
    }
  }
  return items.get(name)();
}
function kits(sets) {
  for (const [left, right, title] of sets) {
    const both = left + ' and ' + right;
    equipment.push([title ? title + '|' + both : both, () =>
      at(2, 5, component(left), .7) + at(35, 34, component(right), .59)]);
  }
}

// Farm implements and animal care
equipment.push(
  ['tractor plow|moldboard plow', () => hitch() + repeat(2, 28, 0, () => p('M29 48V67L15 78Q44 82 45 64L37 48Z', sky))],
  ['disc harrow|disk harrow', () => hitch() + repeat(5, 13, 0, () => e(25, 62, 8, 17, sky))],
  ['cultivator attachment|tractor cultivator', () => hitch() + repeat(4, 17, 0, () => pipe('M24 49V72H16', wood, 5))],
  ['box blade|land scraper', () => hitch() + r(13, 47, 72, 29, gold) + p('M22 47V75M75 47V75M22 65H75')],
  ['rotary cutter mower|brush hog|bush hog', () => hitch() + r(13, 46, 65, 18, moss) + tire(75, 72, 9) + p('M19 71H54L43 63')],
  ['hay rake|hay tedder', () => hitch() + repeat(2, 34, 0, () => c(31, 57, 18, gold) + at(-17, 11, ray(8, 'M48 25V53')))],
  ['hay baler|round baler', () => trailer(r(10, 19, 56, 39, sage, 8) + c(39, 39, 17, gold) + c(39, 39, 8, wood))],
  ['hay wagon|hay trailer', () => trailer(repeat(2, 28, 0, () => r(13, 31, 26, 24, gold) + p('M22 31V55M30 31V55')) + r(26, 12, 29, 18, wood), 2)],
  ['grain cart|grain wagon', () => trailer(p('M9 24H67L54 56H26Z', sage) + l('M30 49L57 10H79', 5), 2)],
  ['seed drill|no till drill', () => trailer(r(11, 21, 54, 19, gold) + repeat(5, 11, 0, () => l('M16 41V53L21 69', 4)))],
  ['manure spreader|tow behind spreader', () => trailer(p('M10 26H68L52 56H18Z', moss) + c(22, 43, 15, sky) + grille(43, 37))],
  ['farm sprayer|boom sprayer', () => trailer(tank(cream, r(18, 18, 28, 8, moss)) + l('M15 30H84V48M67 30V48M75 30V48'))],
  ['hay bale|straw bale|bale of hay', () => r(10, 27, 76, 45, gold, 8) + l('M29 28V71M67 28V71M37 40H58M16 51H25M46 59H61')],
  ['round bale|round hay bale', () => r(10, 26, 70, 50, wood, 16) + c(58, 51, 26, gold) + c(58, 51, 17, peach) + c(58, 51, 8, gold)],
  ['hay fork|bale spear', () => r(14, 16, 13, 62, sage) + p('M26 26L83 32L26 38ZM26 58L83 69L26 72Z', sky)],
  ['stock tank|livestock trough|water trough', () => r(10, 30, 76, 42, sage, 12) + e(48, 31, 38, 14, sky) + p('M17 51Q48 63 79 51')],
  ['chicken feeder|poultry feeder', () => r(28, 25, 40, 47, wood) + p('M20 31L48 11L76 31Z', clay) + e(48, 70, 36, 10, gold) + p('M36 40V63M60 40V63')],
  ['chicken waterer|poultry waterer', () => r(22, 16, 52, 53, cream, 18) + r(14, 62, 68, 17, clay) + p('M33 26Q48 6 63 26') + r(37, 53, 22, 15, sky)],
);
kits([
  ['tractor', 'disc harrow', 'tractor and harrow'], ['tractor', 'box blade'], ['tractor', 'hay rake'],
  ['tractor', 'brush hog'], ['tractor', 'seed drill'], ['chicken feeder', 'chicken waterer', 'poultry supplies'],
  ['hay bale', 'pitchfork'],
]);

// Towing, cargo storage and loading
equipment.push(
  ['enclosed trailer|covered trailer|box trailer', () => trailer(r(10, 15, 60, 45, sage) + r(16, 20, 27, 37, cream) + p('M34 37H42M56 24V49'), 2)],
  ['car trailer|car hauler', () => trailer(p('M8 46H70V56H8Z', sky) + l('M11 45L25 24H55L68 44M28 37H51', 5), 2)],
  ['horse trailer|livestock trailer', () => trailer(r(11, 12, 57, 47, gold, 8) + r(16, 21, 47, 20, cream) + p('M29 21V41M40 21V41M51 21V41'), 2)],
  ['dump trailer|tipper trailer', () => trailer(p('M9 31L70 13L66 38L20 53Z', clay) + p('M26 27L32 49M48 20L54 42M43 46L53 56'), 2)],
  ['boat trailer|marine trailer', () => trailer(p('M9 29L68 29L52 50H26Z', sky) + l('M25 56V37M55 56V37M74 60V20', 4))],
  ['travel trailer|camper trailer|caravan', () => trailer(r(9, 16, 60, 44, cream, 10) + r(15, 25, 24, 17, sky) + r(45, 23, 17, 34, wood))],
  ['teardrop trailer|teardrop camper', () => trailer(p('M10 56Q21 12 45 15Q71 17 69 56Z', sage) + c(44, 33, 9, cream))],
  ['pop up trailer|pop up camper', () => trailer(r(13, 39, 54, 18, gold) + p('M13 39L21 18H54L68 39Z', cream) + r(10, 12, 57, 10, wood))],
  ['tow dolly|car dolly', () => trailer(r(13, 40, 51, 17, wood) + tire(35, 34, 17))],
  ['hitch cargo carrier|cargo basket', () => p('M10 27H86L74 61H20Z', sky) + repeat(5, 13, 0, () => l('M22 34V57')) + l('M48 61V76H73', 7)],
  ['roof box|cargo box|rooftop carrier', () => p('M9 52Q9 17 68 31L87 48L77 60H16Z', moss) + p('M12 48H84M17 67H79M28 60V68M65 60V68')],
  ['bike rack|bicycle rack|hitch bike rack', () => pipe('M68 77H27V20H78', sky) + repeat(3, 15, 0, () => r(37, 12, 10, 20, clay)) + l('M27 40L55 23', 5)],
  ['kayak rack|kayak carrier', () => repeat(2, 34, 0, () => pipe('M24 18L12 58Q22 72 38 57L43 39', sky)) + r(8, 65, 79, 10, wood)],
  ['cargo net|truck bed net', () => p('M13 21Q48 11 83 21L74 73Q48 81 22 73Z', sage) + p('M19 37H79M20 52H77M31 17L37 73M63 17L57 73M48 17V76')],
  ['bungee cords|bungee|bungie cords', () => repeat(3, 24, 0, i => l('M14 23Q28 5 28 24L16 66Q9 86 30 71', 4) + r(16, 28, 12, 35, [gold, clay, sage][i]))],
  ['ratchet strap|ratchet straps', () => c(36, 46, 26, gold) + c(36, 46, 13, cream) + p('M36 72H78V51H55Z', gold) + r(58, 31, 22, 32, moss) + l('M69 31V14H54', 5)],
  ['hitch lock|coupler lock', () => pipe('M22 58V32C22 4 74 4 74 32V58', sky) + r(15, 44, 66, 31, clay) + c(48, 56, 13, gold) + l('M48 50V62')],
  ['trailer jack|tongue jack', () => r(36, 20, 24, 44, sky) + r(23, 33, 50, 14, wood) + l('M48 21V12H78V27', 5) + tire(48, 69, 12)],
);
kits([
  ['pickup', 'dump trailer'], ['pickup', 'horse trailer'], ['hitch lock', 'hitch pin'],
  ['ratchet straps', 'cargo net', 'cargo tie down kit'], ['wheel chocks', 'trailer jack'],
  ['car trailer', 'loading ramps'], ['roof box', 'kayak rack'],
]);

const wheel = (hub, outer = sky) => c(48, 46, 35, outer) + hub + c(48, 46, 6, cream);
const rotor = count => wheel(ray(count, 'M48 13L38 28L48 38') + c(48, 46, 13, gold));
const shaft = (top, body) => tilt(28, r(41, 18, 14, 61, sky) + top + body);
const filter = (body, paint = wood) => r(26, 20, 44, 55, paint, 7) + e(48, 21, 22, 10, sky) + body;

// Powertrain and ignition parts
equipment.push(
  ['engine|car engine|motor', () => r(16, 32, 60, 36, moss) + r(27, 21, 35, 13, wood)
    + p('M16 41H8V58H16M76 38H87V66H76M36 39L47 60L58 39', 'none', 5)],
  ['transmission|gearbox', () => p('M10 25H32L46 32H59L73 41H86V59H73L52 71H10Z', sky) + p('M26 25V70M38 29V70M51 34V67M65 38V62M11 45H50')],
  ['clutch plate|clutch disc', () => wheel(c(48, 46, 27, sage) + ray(4, 'M39 26H56V35H39Z') + c(48, 46, 10, wood))],
  ['flywheel|engine flywheel', () => wheel(ray(20, 'M48 11V17') + c(48, 46, 24, wood) + c(48, 46, 13, sky))],
  ['engine fan|radiator fan', () => r(12, 12, 72, 68, moss, 9) + c(48, 46, 29, cream)
    + repeat(5, 0, 0, i => tilt(i * 72, p('M48 46Q25 24 48 18L54 30Z', sky))) + c(48, 46, 9, gold)],
  ['piston|engine piston', () => shaft(r(25, 15, 46, 30, sage) + p('M25 23H71M25 30H71'), c(48, 71, 13, wood) + c(48, 71, 6, cream))],
  ['camshaft', () => shaft(e(49, 25, 20, 9, wood), e(38, 44, 17, 9, moss) + e(57, 63, 17, 9, wood))],
  ['drive shaft|driveshaft', () => shaft(r(29, 14, 38, 14, gold) + c(48, 21, 5, cream), r(29, 65, 38, 14, gold) + c(48, 72, 5, cream))],
  ['starter motor|engine starter', () => tilt(25, r(26, 26, 44, 48, sage, 8) + r(38, 11, 20, 19, sky)
    + r(57, 35, 17, 31, wood) + p('M28 56H55M45 12V22M51 12V22'))],
  ['ignition coil|coil pack', () => shaft(r(28, 14, 40, 28, moss) + r(59, 24, 15, 12, wood), r(36, 55, 24, 27, gold))],
  ['spark plug wires|ignition leads', () => repeat(3, 21, 0, i => pipe('M20 26L13 56L22 69', [clay, gold, sage][i], 6) + r(14, 14, 15, 19, wood) + r(16, 64, 15, 16, sky))],
  ['timing chain|engine chain', () => tilt(25, r(24, 11, 48, 70, moss, 24) + c(48, 34, 18, sky) + c(48, 34, 7, wood)
    + c(48, 65, 10, gold) + p('M30 52L36 65M66 52L60 65'))],
  ['engine thermostat|coolant thermostat', () => r(33, 16, 30, 58, sky, 12) + e(48, 40, 35, 9, gold) + p('M31 61L64 51M33 71L64 61M48 16V31', 'none', 4)],
  ['water pump|engine water pump', () => p('M12 27L47 10L82 29V63L48 81L12 64Z', sage)
    + c(48, 45, 24, sky) + c(48, 45, 11, wood) + r(68, 53, 19, 14, gold)],
  ['fuel pump|electric fuel pump', () => filter(r(39, 11, 18, 18, gold) + r(30, 51, 36, 15, moss) + l('M67 59H80V28H69', 4), cream)],
  ['muffler|exhaust silencer', () => tilt(-26, pipe('M11 48H85', sky, 12) + r(24, 25, 48, 45, moss, 10) + p('M33 27V68M62 27V68'))],
  ['exhaust pipe|tailpipe', () => pipe('M17 67H33Q45 67 45 50V34Q45 23 59 23H78', sky, 17)
    + e(17, 67, 7, 11, moss) + r(70, 10, 13, 26, wood)],
  ['oil pan|engine sump', () => p('M11 28H85L75 49L67 72H31L25 50H16Z', moss)
    + e(48, 28, 37, 10, sky) + c(58, 62, 6, gold) + p('M27 49H72')],
);
kits([
  ['clutch plate', 'flywheel', 'clutch kit'], ['engine', 'transmission'], ['spark plugs', 'ignition leads', 'tune up kit'],
  ['timing belt', 'engine water pump', 'timing belt kit'], ['muffler', 'tailpipe', 'exhaust kit'],
  ['engine thermostat', 'coolant'], ['radiator fan', 'radiator'],
]);

const lens = (shape, body, color = cream) => tilt(-12, p(shape, color) + body);
const glass = marks => p('M21 19H75L87 69Q48 80 9 69Z', sky) + marks;

// Vehicle body, lighting and interior
equipment.push(
  ['headlight|headlamp assembly|headlights', () => lens('M10 26L69 32L85 61H32Q10 60 10 26Z', c(37, 44, 13, gold) + c(60, 47, 8, sky))],
  ['tail light|taillight|rear light', () => lens('M16 21H56L77 37V71H35L16 52Z', r(23, 32, 40, 14, gold) + grille(40, 54), clay)],
  ['fog lights|fog lamps', () => repeat(2, 39, 0, () => c(28, 46, 18, moss) + c(28, 46, 12, cream) + p('M18 43H38M18 49H38'))],
  ['car mirror|side mirror|wing mirror', () => lens('M14 22H59Q82 23 82 54L58 65H15Z',
    r(22, 31, 42, 25, sky) + p('M28 43L35 36M18 65L8 76H37L47 63Z', wood), sage)],
  ['rearview mirror|rear view mirror', () => l('M48 18V36', 8) + r(8, 31, 80, 36, wood, 8)
    + r(15, 37, 66, 24, sky) + p('M28 55L41 42M40 55L52 42M42 68V73H55V68')],
  ['windshield|windscreen', () => glass(p('M25 49L43 28M42 53L66 25M17 66L44 57M47 66L75 58'))],
  ['sun shade|windshield sun shade|car sunshade', () => glass(repeat(5, 12, 0, () => p('M24 19V70')) + r(37, 15, 22, 16, cream))],
  ['car door|replacement door', () => p('M17 27L31 13H60L79 41V74H17Z', clay)
    + p('M23 31L34 20H56L69 40H23Z', sky) + l('M27 51H42M24 65H69')],
  ['bumper|car bumper', () => p('M12 25L28 39H68L84 25V60L68 72H28L12 60Z', sage)
    + r(33, 48, 30, 16, cream) + c(22, 53, 4, gold) + c(74, 53, 4, gold)],
  ['car grille|radiator grille', () => p('M8 25H88L74 70H22Z', sky) + l('M17 35H79M20 46H76M23 57H73', 5) + c(48, 46, 9, gold)],
  ['hubcap|wheel cover|hub caps', () => rotor(6)],
  ['alloy wheel|wheel rim|wheel rims', () => wheel(c(48, 46, 27, cream) + ray(5, 'M48 19L42 43L55 46Z') + c(48, 46, 10, sky), wood)],
  ['steering wheel', () => wheel(c(48, 46, 25, cream) + p('M19 40H77L58 51L48 74L38 51Z', sky), moss)],
  ['gear shift knob|shift knob', () => tilt(24, r(39, 36, 18, 39, wood) + c(48, 31, 23, sky) + p('M37 21V42M48 21V42M59 21V42M37 31H59'))],
  ['seat belt|seatbelt', () => tilt(24, r(35, 11, 26, 68, moss) + r(28, 41, 40, 25, wood)
    + r(34, 47, 28, 10, clay) + p('M31 36H65V27H31Z', sky))],
  ['car floor mats|car mats|floor liners', () => repeat(2, 37, 0, () => p('M17 18H42L46 75H10Z', moss) + r(20, 30, 17, 24, wood) + p('M17 63H39'))],
  ['car key|key fob|car keys', () => tilt(32, p('M40 33H55V76L48 84L40 76L47 66L40 55Z', sky)
    + r(26, 12, 44, 38, moss, 12) + c(48, 23, 5, gold) + r(37, 34, 22, 9, cream))],
  ['license plate frame|number plate holder', () => r(9, 22, 78, 50, wood) + r(16, 30, 64, 34, cream)
    + repeat(2, 42, 0, () => c(27, 26, 2, ink) + c(27, 68, 2, ink))],
);
kits([
  ['alloy wheel', 'lug nuts'], ['headlight', 'headlight bulb'], ['headlights', 'tail light', 'car light set'],
  ['wiper blades', 'windshield'], ['steering wheel', 'shift knob'], ['car floor mats', 'car sunshade'],
  ['hubcap', 'wheel wrench'],
]);

const jug = (color, icon) => p('M19 32L28 18H43L50 25H68Q79 25 79 40V78H18Z', color)
  + r(23, 11, 24, 13, wood) + r(53, 31, 19, 12, cream) + icon;
const spray = (color, icon) => p('M39 28H58Q54 41 73 49V77H22L32 46Q43 35 39 28Z', color)
  + p('M18 14H59L71 29H37V22H18Z', wood) + p('M35 23L23 39') + icon;
const brush = end => tilt(29, r(41, 32, 14, 51, wood) + c(48, 72, 3, cream) + end);
const gauge = body => body + c(37, 36, 25, wood) + c(37, 36, 18, cream) + l('M26 43H48M37 36L47 25');

// Detailing and diagnostic equipment
equipment.push(
  ['car wash soap|car shampoo', () => jug(sage, c(36, 48, 9, cream) + c(50, 62, 11, sky) + c(32, 66, 4, cream))],
  ['windshield washer fluid|washer fluid|screen wash', () => jug(sky, p('M27 52Q47 36 70 52L60 69H37Z', cream) + p('M47 64V52M39 56L35 51M56 56L60 51'))],
  ['car wax|auto wax', () => filter(e(48, 23, 16, 6, gold) + p('M27 47H69V61H27Z', cream), clay) + e(69, 68, 18, 10, gold)],
  ['tire shine|tyre dressing', () => spray(moss, tire(47, 59, 14))],
  ['wheel cleaner|rim cleaner', () => spray(gold, c(47, 59, 13, cream) + p('M47 46V72M34 59H60M38 50L56 68M38 68L56 50'))],
  ['wash mitt|car wash mitt', () => p('M21 64Q9 37 28 19C41 8 68 14 62 44C84 22 89 50 68 66Z', sky)
    + r(19, 62, 51, 17, moss) + p('M26 40L36 27M37 51L51 30M51 55L58 46')],
  ['wheel brush|rim brush', () => brush(r(24, 13, 48, 38, moss, 17) + p('M33 17V46M42 13V51M53 13V51M63 19V44'))],
  ['detailing brushes|car detailing brush', () => repeat(3, 25, 0, i => r(18, 34, 10, 43, wood) + r(12, 16 + i * 3, 22, 25, i ? gold : sage) + p('M13 33H33M23 23V32'))],
  ['car polisher|orbital polisher|car buffer', () => r(20, 44, 62, 23, sage) + r(15, 64, 70, 15, gold)
    + pipe('M26 43V22H66V43', wood) + l('M11 43H22', 6)],
  ['foam cannon|snow foam lance', () => r(20, 38, 48, 42, cream, 10) + r(31, 24, 25, 17, wood) + r(10, 15, 73, 15, gold)
    + r(8, 10, 15, 25, moss) + p('M28 53H45M28 61H40M28 69H45')],
  ['compression tester|compression gauge', () => gauge(pipe('M36 56Q38 86 67 73Q79 67 79 41', moss, 6) + r(72, 22, 14, 27, sky))],
  ['vacuum gauge|engine vacuum tester', () => gauge(pipe('M53 51L77 77', sky) + r(62, 22, 21, 22, moss) + p('M58 34H72V13'))],
  ['timing light|ignition timing light', () => p('M12 25H75V45H56L47 79H29L33 45H12Z', clay)
    + r(68, 21, 17, 28, sky) + r(20, 30, 25, 9, cream) + l('M12 34Q5 65 30 63')],
  ['battery tester|car battery tester', () => r(25, 18, 46, 61, wood) + r(32, 25, 32, 24, cream) + c(48, 63, 7, gold)
    + p('M48 43L58 32M25 71H11V21M72 71H85V21', 'none', 4)],
  ['spark tester|ignition tester', () => shaft(r(32, 12, 32, 41, cream) + p('M49 20L40 36H48L46 46L57 29H50Z', gold), p('M41 63H55M41 69H55'))],
  ['inspection mirror|telescoping mirror', () => brush(c(48, 29, 22, sage) + c(48, 29, 16, sky) + p('M38 32L48 21M44 38L57 25'))],
  ['feeler gauge|feeler gauges', () => repeat(5, 0, 0, i => g(`rotate(${i * 16 - 32} 48 74)`, r(41, 13, 14, 68, i ? sky : gold, 6))) + c(48, 74, 5, wood)],
  ['mechanics stethoscope|engine stethoscope', () => pipe('M30 14Q10 47 41 49Q73 49 55 14', sky, 6)
    + l('M41 49Q41 82 72 73L80 22', 4) + c(72, 68, 11, gold)],
);
kits([
  ['car shampoo', 'wash mitt', 'car wash kit'], ['car buffer', 'car wax', 'car polishing kit'],
  ['wheel brush', 'wheel cleaner', 'wheel cleaning kit'], ['tire shine', 'wheel cleaner'],
  ['washer fluid', 'wiper blades'], ['spark tester', 'compression tester'], ['ignition timing light', 'feeler gauge'],
]);

const spool = (stripes, tint = gold) => r(17, 26, 62, 42, tint) + r(11, 16, 74, 12, wood)
  + r(11, 66, 74, 12, wood) + p(stripes);
const pulley = color => p('M48 10L72 40V60H24V40Z', color) + c(48, 23, 6, cream)
  + c(48, 55, 27, sky) + c(48, 55, 17, color) + c(48, 55, 6, wood);

// Recovery, roadside safety and garage equipment
equipment.push(
  ['jumper cables|jump leads|booster cables', () => c(49, 47, 29, clay) + c(49, 47, 19, moss) + c(49, 47, 10, cream)
    + l('M27 65L12 53V35M69 67L84 53V35', 4) + r(7, 14, 15, 26, clay) + r(74, 14, 15, 26, sage) + p('M14 14V26M81 14V26')],
  ['winch|electric winch', () => tilt(-10, spool('M20 37H77M20 47H77M20 57H77', sky))
    + r(12, 25, 17, 45, clay) + r(65, 27, 19, 42, moss) + l('M49 55V78Q61 86 63 72')],
  ['hand winch|boat winch', () => pulley(gold) + pipe('M48 55L76 29H84', wood, 5)],
  ['snatch block|winch pulley', () => pulley(clay) + l('M23 46L35 12H61L73 46')],
  ['recovery boards|traction mats|traction boards', () => repeat(2, 36, 0, () => r(14, 13, 31, 67, clay)
    + repeat(4, 0, 13, () => p('M19 24L29 18L39 24')) + r(22, 69, 15, 7, cream))],
  ['tire plug kit|tire repair kit|tyre repair kit', () => r(12, 13, 72, 67, sage)
    + repeat(2, 31, 0, () => l('M32 30V71', 5) + r(19, 22, 26, 13, gold)) + p('M45 45V70M52 45V70')],
  ['valve stem tool|valve core remover', () => tilt(38, r(39, 10, 18, 70, sky) + r(18, 35, 60, 18, gold) + p('M48 10V22M18 43H31M42 68H55M42 74H55'))],
  ['locking wheel nut key|lug nut key', () => tilt(19, r(30, 16, 36, 57, sky) + e(48, 26, 20, 16, gold)
    + p('M35 24L42 18L51 24L60 19L57 35H38ZM30 56H66M30 64H66', cream))],
  ['wheel dolly|tire dolly', () => r(11, 46, 74, 22, moss) + r(11, 31, 17, 32, gold) + r(68, 31, 17, 32, gold)
    + tire(48, 36, 22) + axle(21, 75, 8)],
  ['tire changer|tire changing machine', () => r(21, 47, 54, 33, clay) + pipe('M28 51V16H59V39', sky)
    + r(26, 36, 60, 17, moss, 8) + grille(34, 62)],
  ['engine stand', () => rail() + axle() + r(24, 19, 16, 41, clay) + l('M21 29H67M54 14V43M53 29L73 13M53 29L74 46', 6)],
  ['transmission jack', () => rail() + axle() + r(39, 27, 18, 31, gold) + p('M14 13L27 31H69L82 13V37H14Z', sage)],
  ['oil extractor|fluid extractor pump', () => filter(l('M48 24V11H70M29 51Q9 51 11 23M69 51Q86 51 83 14', 5) + grille(40, 54), cream)],
  ['brake bleeder|vacuum bleeder', () => gauge(r(56, 34, 26, 42, cream) + r(53, 30, 33, 10, wood) + l('M37 56V77H61M71 30V14', 5))],
  ['brake spring pliers', () => p('M19 77L46 38L17 14H30L72 77M74 79L24 12M52 38L74 15V29', 'none', 7)
    + c(47, 40, 8, gold) + pipe('M18 78L30 60M74 78L61 60', clay, 8)],
  ['ball joint separator|pickle fork', () => shaft(p('M27 12L40 30H56L69 12L63 44H33Z', sky), r(35, 70, 26, 11, wood))],
  ['coil spring compressor|strut compressor', () => repeat(2, 35, 0, () => r(24, 10, 12, 71, sky)
    + repeat(2, 0, 36, () => p('M15 16V31H45V16H38V23H22V16Z', moss)))],
  ['garage jack pad|jack pad', () => e(48, 57, 34, 22, moss) + e(48, 42, 34, 22, sky) + p('M16 39L75 29L82 44L20 55Z', wood)],
);
kits([
  ['jumper cables', 'warning triangle', 'roadside emergency kit'], ['tire gauge', 'tire plug kit'],
  ['recovery boards', 'tow strap', 'off road recovery kit'], ['engine stand', 'engine hoist'],
  ['brake bleeder', 'brake fluid', 'brake bleeding kit'], ['tire changer', 'tire iron'], ['winch', 'snatch block'],
]);

const sprayLines = () => p('M41 32L26 14M32 38L14 30M48 27V9M55 32L70 14M64 38L82 30');
const waterBase = () => r(12, 64, 72, 14, moss) + r(39, 39, 18, 28, wood);
const coupling = body => tilt(22, r(34, 29, 28, 49, sage) + r(27, 59, 42, 16, gold)
  + grille(42, 41) + body);

// Irrigation and rainwater collection
equipment.push(
  ['sprinkler|sprinklers|lawn sprinkler|garden sprinkler', () => waterBase() + sprayLines() + r(25, 36, 46, 13, gold)],
  ['oscillating sprinkler|oscillating lawn sprinkler', () => r(9, 55, 78, 23, wood) + r(16, 43, 64, 18, sage)
    + repeat(5, 12, 0, i => p(`M24 49L${9 + 8 * i} 21`))],
  ['impact sprinkler|impulse sprinkler', () => waterBase() + pipe('M22 28L46 43H77', gold, 9) + p('M14 12L21 18M9 24H16M58 26H74V36')],
  ['rotary sprinkler|rotating sprinkler', () => waterBase() + c(48, 44, 10, gold) + l('M40 43H15V26M56 43H81V55M48 35V15H61', 5)],
  ['sprinkler head|pop up sprinkler', () => r(25, 39, 46, 38, moss) + r(34, 18, 28, 24, wood)
    + r(31, 12, 34, 12, gold) + r(21, 36, 54, 12, sky) + p('M35 56V70M48 56V70M61 56V70')],
  ['sprinkler controller|irrigation controller', () => r(13, 17, 70, 62, sage) + r(20, 25, 56, 22, cream)
    + c(33, 62, 11, gold) + p('M33 62L38 54M56 56H71M56 66H71M31 34H55')],
  ['soaker hose|porous hose', () => wheel(c(48, 46, 26, moss) + c(48, 46, 16, sage) + ray(8, 'M48 16V19'), wood)
    + r(70, 50, 17, 24, gold)],
  ['shower nozzle|watering rose', () => coupling(e(48, 29, 27, 16, sky) + repeat(3, 11, 0, () => c(37, 25, 2, ink) + c(37, 34, 2, ink)))],
  ['hose adapter|tap adapter', () => coupling(r(24, 13, 48, 22, wood) + e(48, 14, 23, 7, sky))],
  ['drip emitter|drippers', () => repeat(2, 36, 0, () => r(23, 33, 13, 40, moss) + c(29, 33, 17, clay) + c(29, 33, 8, cream) + p('M19 57H40M21 65H38'))],
  ['drip irrigation stakes|watering spikes', () => repeat(3, 23, 0, () => p('M14 35H36L25 81Z', sage) + r(13, 22, 24, 16, wood) + p('M25 22V12H36'))],
  ['watering globe|plant watering bulb', () => tilt(24, p('M39 42L48 84L57 42Z', sky) + c(48, 32, 24, sky) + p('M30 31Q42 18 48 19M33 41Q48 35 66 41'))],
  ['hose hanger|hose holder', () => p('M14 76V31Q48 5 82 31V76Q48 54 14 76Z', sage)
    + p('M14 44Q48 20 82 44M28 36V58M67 36V58') + c(48, 48, 6, gold)],
  ['irrigation valve|sprinkler valve', () => r(10, 49, 76, 21, sky) + r(28, 29, 40, 49, moss)
    + r(34, 12, 28, 23, gold) + l('M46 14L74 9H84V34') + grille(42, 52)],
  ['pond pump|submersible pump', () => r(21, 28, 50, 50, moss, 9) + l('M30 28V14H60V28', 5)
    + r(60, 42, 26, 18, gold) + c(41, 53, 15, sky) + grille(35, 50)],
  ['sump pump|basement pump', () => filter(r(18, 62, 61, 15, moss) + pipe('M35 41H14V22', sky)
    + l('M69 42H82V67', 4) + c(81, 67, 8, clay))],
  ['rain chain|gutter rain chain', () => l('M48 10V83', 4) + repeat(3, 0, 23, () => p('M24 13H72L58 31H38Z', wood) + e(48, 13, 24, 6, sky))],
  ['rainwater diverter|downspout diverter', () => r(23, 10, 32, 71, sky) + r(17, 26, 44, 16, sage) + pipe('M55 36H78V61', wood, 10) + p('M24 60H54M24 69H54')],
);
kits([
  ['hose timer', 'sprinkler', 'lawn watering kit'], ['sprinkler head', 'irrigation valve', 'sprinkler repair kit'],
  ['soaker hose', 'hose timer'], ['hose reel', 'hose connector'], ['rain barrel', 'downspout diverter', 'rainwater collection kit'],
  ['drip emitter', 'drip line'], ['watering wand', 'shower nozzle'],
]);

// Garden supplies, soil care and plant supports
const sack = (color, face) => p('M20 15H76L71 26Q84 53 77 80H19Q11 53 25 26Z', color)
  + p('M23 24H73M26 71H70') + face;
const flowerpot = (fill, body = '') => p('M17 34H79L69 79H27Z', fill)
  + r(11, 21, 74, 17, fill) + e(48, 22, 36, 9, wood) + body;
const grid = (x, y, w, h, color) => repeat(w, 17, 0, () => repeat(h, 0, 17, () => r(x, y, 16, 16, color)));
equipment.push(
  ['potting soil|potting mix|soil', () => sack(sage, p('M27 59Q35 32 54 46Q68 42 73 59Z', wood)
    + p('M48 48V31L38 36L48 42L60 32'))],
  ['mulch|bark mulch|wood chips', () => sack(peach, repeat(3, 12, 0, () => p('M29 38L39 48L34 53L24 43Z', wood))
    + p('M37 57L55 61M60 53L69 60'))],
  ['compost|garden compost', () => sack(wood, p('M26 53Q25 32 46 34L38 28M48 63Q72 65 70 44L62 52', 'none', 4) + c(48, 48, 8, sage))],
  ['grass seed|lawn seed', () => sack(gold, p('M27 60L21 38L40 54L47 32L52 51L70 36L65 60Z', moss))],
  ['fertilizer|plant food|plant fertilizer', () => jug(sage, p('M41 73Q22 65 27 45Q41 46 41 60Q51 45 67 50Q60 71 41 73Z', cream))],
  ['peat moss|peat', () => sack(cream, r(25, 34, 46, 28, wood) + p('M32 41L43 49L49 40L60 55M28 53L39 58'))],
  ['seed starter tray|seed tray|seedling tray', () => r(9, 22, 78, 57, moss) + grid(15, 25, 4, 3, wood)],
  ['propagation dome|humidity dome', () => r(11, 53, 74, 26, wood) + p('M13 53V30Q13 14 30 14H66Q83 14 83 30V53Z', sky)
    + e(48, 25, 13, 6, cream) + repeat(4, 16, 0, () => p('M23 58V71'))],
  ['seedling heat mat|seed heat mat', () => r(10, 21, 59, 52, moss) + p('M21 31H57V40H21V52H57V62H21M69 58Q82 58 82 35') + r(76, 16, 12, 21, wood)],
  ['soil test kit|soil testing kit', () => r(12, 18, 72, 62, sky) + repeat(3, 21, 0, i => r(19, 27, 15, 43, cream)
    + r(20, 47, 13, 22, [clay, gold, moss][i]) + r(17, 23, 19, 10, wood))],
  ['terra cotta pot|terracotta pot|clay pot', () => flowerpot(clay, p('M29 46L34 69M67 46L62 69'))],
  ['grow bag|fabric pot|grow bags', () => flowerpot(moss, p('M21 38Q6 32 9 58H22M75 38Q90 32 87 58H74', 'none', 4) + r(34, 47, 28, 15, cream))],
  ['window box|window planter', () => p('M9 35H87L77 72H19Z', clay) + e(48, 35, 39, 9, wood) + p('M30 46V66M48 46V66M66 46V66')],
  ['hanging planter|hanging basket', () => p('M14 49L48 14L82 49M48 49V13Q60 6 61 16', 'none', 3)
    + p('M10 48Q48 114 86 48Z', gold) + e(48, 48, 38, 9, wood) + p('M27 64H68')],
  ['plant saucer|pot saucer', () => p('M10 36L19 62Q48 80 77 62L86 36Z', clay) + e(48, 36, 38, 15, peach) + e(48, 36, 24, 9, wood)],
  ['peat pots|biodegradable pots', () => repeat(3, 25, 0, i => at(0, i === 1 ? -10 : 0, p('M8 42H38L33 77H13Z', wood) + e(23, 42, 15, 7, gold)))],
  ['garden twine|jute twine|twine', () => spool('M21 37L73 54M23 49L56 65M42 28L74 42M73 34L25 59M79 57L87 72', peach)],
  ['plant clips|tomato clips', () => repeat(2, 35, 0, () => c(30, 44, 21, sage) + c(30, 44, 12, cream)
    + p('M24 25L21 14H39L36 25M30 16V34M30 56V72', gold))],
);
kits([
  ['seed tray', 'humidity dome', 'seed starting kit'], ['potting mix', 'grow bags'], ['plant clips', 'garden stakes'],
  ['terra cotta pot', 'plant saucer'], ['plant food', 'potting soil'], ['garden twine', 'garden stakes'],
  ['lawn seed', 'seed spreader', 'lawn repair kit'],
]);

const frame = (inside, top = '') => r(14, 19, 68, 57, wood, 1) + r(21, 26, 54, 43, cream, 1) + inside + top;
const roof = paint => p('M9 34L48 10L87 34Z', paint);
const gardenLight = head => r(43, 35, 10, 45, moss) + head;

// Landscape structures, garden lighting and boundaries
equipment.push(
  ['greenhouse|garden greenhouse', () => frame(p('M22 27H74V67H22Z', sky) + p('M39 68V42H58V68M30 34V68M66 34V68'), roof(sage))],
  ['cold frame|garden cold frame', () => p('M12 22H69L84 50V74H26L12 57Z', wood)
    + p('M12 22H69L84 50H26Z', sky) + p('M40 22L55 50M26 50V74')],
  ['raised garden bed|raised bed|planter box', () => p('M9 32L60 19L87 35V66L35 79L9 61Z', wood)
    + p('M9 32L60 19L87 35L35 49Z', moss) + p('M35 49V79M9 47L35 64L86 51')],
  ['garden trellis|trellis', () => frame(p('M22 41H75M22 56H75M39 26V69M57 26V69M17 75V82M78 75V82', 'none', 4))],
  ['garden arch|rose arch', () => pipe('M16 76V43C16 4 80 4 80 43V76', wood, 13)
    + p('M10 44H22M10 60H22M74 44H86M74 60H86M28 15L35 24M68 15L61 24')],
  ['garden shed|storage shed|shed', () => frame(r(31, 36, 34, 36, sage) + p('M48 37V72M31 37L64 71M64 37L32 71'), roof(clay))],
  ['deer netting|garden netting', () => r(19, 24, 63, 51, sage)
    + p('M30 39H82M30 57H82M46 24V75M64 24V75') + r(12, 14, 21, 63, wood, 8) + e(22, 16, 10, 6, cream)],
  ['garden gate|wooden gate', () => frame(repeat(4, 14, 0, () => r(21, 22, 12, 50, sage, 1)) + pipe('M23 66L72 29', gold, 5) + c(68, 62, 4, ink))],
  ['chain link fence|chain link fencing', () => frame(p('M22 48L43 26M22 66L61 26M39 69L76 31M57 67L77 49M23 26L65 69M41 26L77 62M22 45L45 68M60 26L76 42'))],
  ['garden edging|lawn edging|landscape edging', () => e(39, 39, 28, 16, moss) + e(39, 39, 16, 9, cream)
    + p('M11 40V60Q14 76 83 76V54Q14 60 11 40Z', sage) + p('M29 55V70M65 56V74')],
  ['beehive|bee hive|hive box', () => r(18, 26, 60, 49, gold)
    + p('M18 39H78M18 55H78M37 45H59M37 65H59') + r(12, 14, 72, 12, wood) + r(12, 73, 72, 8, moss)],
  ['bee smoker|beekeeping smoker', () => r(16, 33, 39, 46, sky) + p('M15 33L31 15H51L37 25L54 33Z', wood)
    + p('M56 44L76 32L83 71L56 66Z', gold) + p('M23 43V68M34 43V68M45 43V68')],
  ['pond liner|garden pond liner', () => p('M13 27L70 41L84 73L24 64Z', moss)
    + r(11, 18, 68, 28, sky, 14) + c(67, 32, 14, wood) + c(67, 32, 7, cream) + p('M33 55L67 61')],
  ['solar garden lights|path lights|landscape lights', () => gardenLight(r(30, 26, 36, 30, gold) + p('M20 27L48 11L76 27Z', moss) + p('M41 27V56M55 27V56'))],
  ['tiki torch|garden torch', () => gardenLight(p('M27 30L69 30L56 59H40Z', wood)
    + p('M48 8Q25 29 49 33Q65 28 48 8Z', gold) + p('M35 41H62M39 49H57'))],
  ['bug zapper|insect zapper', () => l('M34 21Q48 4 62 21', 4) + r(21, 20, 54, 58, sky, 8)
    + r(16, 19, 64, 12, moss) + r(16, 66, 64, 12, moss) + repeat(4, 10, 0, () => p('M33 32V66')) + p('M22 45H74M22 56H74')],
  ['log splitter|wood splitter', () => trailer(r(15, 34, 32, 18, gold)
    + p('M41 42H66L73 52L82 32L66 39Z', sky) + r(17, 15, 22, 20, clay) + p('M24 23H32M47 47H66'))],
  ['log tongs|timber tongs', () => c(48, 16, 9, wood)
    + pipe('M48 22Q89 36 39 51Q8 62 29 79M48 22Q7 36 57 51Q88 62 67 79', sky, 7) + c(48, 47, 6, gold)],
);
kits([
  ['beehive', 'bee smoker', 'beekeeping kit'], ['pond liner', 'pond pump', 'pond kit'], ['log splitter', 'log tongs'],
  ['garden gate', 'gate hinge'], ['garden trellis', 'plant clips'], ['raised bed', 'compost'],
  ['greenhouse', 'seedling tray'],
]);

const bench = tool => r(9, 61, 78, 16, moss) + r(16, 52, 64, 10, sky) + tool;
const pincers = end => pipe('M22 78L45 41L72 78', clay, 9) + p(end, sky) + c(46, 44, 7, gold);
const floorTool = head => tilt(18, r(43, 10, 10, 53, wood) + r(34, 9, 28, 10, moss) + head);

// Tile, masonry, carpet and flooring
equipment.push(
  ['tile cutter|manual tile cutter|tile cutters', () => bench(r(16, 28, 8, 28, wood) + r(73, 28, 8, 28, wood)
    + r(10, 23, 76, 10, sky) + c(45, 44, 8, gold) + pipe('M45 39L65 13', clay, 6))],
  ['tile saw|wet saw|wet tile saw', () => bench(r(15, 15, 13, 38, wood) + r(21, 15, 42, 14, gold)
    + c(56, 36, 18, sky) + p('M33 35Q48 4 79 29Z', clay) + c(56, 36, 6, wood))],
  ['tile nippers|tile pliers', () => pincers('M28 14H45L35 24L45 32L57 24L48 14H65V32L56 45H36L28 32Z')],
  ['glass cutter|glass cutting tool', () => brush(p('M39 31L29 24L39 9H57L68 24L57 31V40H39Z', sky) + c(48, 15, 6, wood))],
  ['grout saw|grout rake', () => tilt(-12, p('M13 58L28 34H75V51H42L34 65Z', gold)
    + r(12, 60, 41, 12, sky) + p('M24 63V71M35 63V71M47 40H66'))],
  ['tile suction cup|glass suction cup', () => l('M23 61V33Q23 23 37 23H69V48', 8)
    + r(26, 42, 49, 18, gold) + p('M12 72L31 56H68L85 72Z', moss) + e(48, 71, 36, 8, sky)],
  ['tile leveling clips|tile leveling system', () => repeat(2, 36, 0, () => r(13, 27, 33, 41, cream)
    + p('M10 64L46 34V64Z', clay) + p('M12 69H49M35 52H44'))],
  ['brick bolster|masonry chisel|brick chisel', () => shaft(r(37, 13, 22, 40, gold) + r(26, 47, 44, 11, moss),
    p('M41 59L25 77H71L55 59Z', sky))],
  ['brick jointer|mortar jointer', () => tilt(32, pipe('M32 19L47 26V66L63 73', sky, 11) + r(37, 29, 20, 32, wood))],
  ['concrete float|bull float', () => floorTool(r(15, 63, 66, 11, sky) + p('M32 62L48 48L64 62Z', wood))],
  ['concrete vibrator|cement vibrator', () => pipe('M33 29C81 5 85 61 72 71', sky)
    + r(14, 16, 29, 36, gold) + r(23, 46, 13, 32, moss) + r(64, 58, 16, 22, wood)],
  ['floor scraper|tile scraper', () => floorTool(p('M42 54H54L77 74H19Z', sky) + r(19, 71, 58, 7, wood))],
  ['carpet stretcher|power stretcher', () => tilt(-16, pipe('M13 48H81', sky, 10) + r(11, 28, 15, 41, gold)
    + r(65, 26, 20, 45, moss) + l('M55 47L37 19', 7))],
  ['knee kicker|carpet kicker', () => tilt(-24, r(8, 31, 25, 34, moss) + r(32, 40, 38, 16, sky)
    + r(59, 32, 26, 29, gold) + p('M64 61V72M72 61V72M80 61V72'))],
  ['seam roller|carpet roller', () => floorTool(r(19, 53, 58, 9, sky) + repeat(5, 11, 0, () => r(21, 56, 10, 20, gold)))],
  ['carpet stripper|floor stripper', () => floorTool(r(25, 44, 46, 24, clay) + p('M22 66H74L80 75H16Z', sky)
    + grille(42, 50))],
  ['floor sander|drum sander', () => l('M15 18H25L44 63', 7) + r(36, 30, 29, 30, gold) + r(27, 53, 56, 19, wood)
    + tire(34, 69, 11) + c(72, 66, 13, sky) + grille(44, 39)],
  ['flooring nailer|floor nail gun', () => bench(r(15, 27, 49, 16, clay) + l('M48 43V56M70 52L42 24V14H26', 6) + r(10, 22, 11, 23, sky))],
);
kits([
  ['tile cutter', 'tile nippers', 'tile cutting kit'], ['tile spacers', 'tile leveling clips'],
  ['grout saw', 'grout float', 'regrouting kit'], ['brick hammer', 'brick bolster'], ['carpet kicker', 'carpet stretcher', 'carpet fitting kit'],
  ['floor sander', 'sanding belt'], ['carpet stripper', 'floor scraper'],
]);

const ticks = () => repeat(7, 10, 0, i => l(i % 2 ? 'M17 41V48' : 'M17 41V53', 2));
const screen = extra => r(25, 11, 46, 70, gold, 7) + r(31, 22, 34, 19, cream)
  + p('M39 28H50M39 34H58') + extra;

// Measurement, surveying and inspection
equipment.push(
  ['digital caliper|vernier calipers|digital calipers', () => r(8, 41, 80, 16, sky) + ticks()
    + p('M13 61V13L24 25V61ZM42 61V27L53 13V61Z', sage) + r(31, 39, 33, 28, moss) + r(37, 44, 20, 12, cream)],
  ['micrometer|outside micrometer', () => pipe('M21 37V57Q21 80 54 71L64 38', moss, 11)
    + r(13, 27, 17, 17, gold) + r(43, 29, 34, 13, sky) + r(60, 23, 24, 25, wood) + p('M67 23V48M75 23V48')],
  ['steel ruler|metal ruler|straight edge', () => tilt(-31, r(8, 41, 80, 22, sky) + ticks() + c(80, 56, 4, cream))],
  ['combination square|combo square', () => r(8, 41, 80, 16, sky) + ticks() + p('M13 19H27V56H55L32 80H13Z', moss) + c(24, 65, 7, gold)],
  ['sliding bevel|bevel gauge', () => p('M18 69L55 10L68 19L34 78Z', sky) + r(12, 57, 71, 22, wood)
    + c(26, 68, 7, gold) + p('M32 58L54 23M44 67H71')],
  ['contour gauge|profile gauge', () => r(10, 37, 76, 17, moss)
    + repeat(10, 7, 0, i => r(13, 10 + Math.abs(i - 5) * 5, 6, 46, i % 2 ? gold : peach, 1)) + r(10, 39, 76, 10, wood)],
  ['angle finder|digital angle gauge', () => r(9, 59, 78, 19, gold) + g('rotate(-47 19 66)', r(11, 58, 76, 17, sky))
    + c(20, 67, 11, moss) + r(42, 62, 30, 12, cream)],
  ['plumb bob|plumb line', () => l('M47 32Q68 12 48 10Q27 10 47 32') + p('M23 50L38 29H58L73 50L48 82Z', gold)
    + r(31, 27, 34, 10, wood) + p('M24 50H72M48 51V81')],
  ['chalk line|chalk reel', () => p('M17 56Q8 29 43 22L70 39L62 75Q26 88 17 56Z', sky)
    + c(41, 52, 17, gold) + c(41, 52, 7, cream) + l('M65 41L83 17H71')],
  ['laser measure|laser distance meter|laser tape measure', () => screen(r(33, 47, 30, 12, clay) + p('M34 68H45M54 68H62M39 14H57'))],
  ['infrared thermometer|temperature gun|ir thermometer', () => p('M14 21H67V49H53L43 79H21L29 49H14Z', gold)
    + r(61, 16, 15, 38, moss) + r(20, 27, 26, 14, cream) + p('M79 31H88M79 38H86M29 60H42')],
  ['measuring wheel|distance wheel', () => pipe('M30 62L71 15H82', wood, 6) + r(50, 20, 18, 16, cream)
    + c(30, 58, 22, gold) + c(30, 58, 15, sky) + l('M30 43V73M16 58H44')],
  ['survey level|transit level|builders level', () => l('M48 38L16 81M48 38L80 81M48 38V81', 5)
    + r(16, 14, 64, 21, gold) + r(66, 9, 14, 31, moss) + r(28, 32, 38, 12, wood)],
  ['inspection camera|borescope|endoscope camera', () => r(12, 37, 44, 44, gold, 6) + r(18, 43, 32, 23, sky) + c(34, 73, 4, moss)
    + l('M34 38C34 6 83 6 83 44L74 64', 5) + r(64, 56, 17, 21, wood)],
  ['metal detector|metal detectors', () => l('M27 71L69 15H82', 5) + e(28, 68, 22, 12, sky)
    + e(28, 68, 13, 6, cream) + r(42, 24, 25, 20, moss) + r(47, 28, 15, 9, cream)],
  ['thermal camera|thermal imager', () => r(37, 48, 22, 32, moss) + r(18, 13, 60, 48, wood)
    + r(25, 21, 46, 32, sky) + e(44, 36, 14, 11, gold) + c(47, 37, 6, clay)],
  ['dial indicator|dial gauge', () => gauge(l('M37 61V80M60 35H77V74', 6) + r(53, 70, 33, 11, moss))],
  ['wall scanner|cable detector', () => screen(c(48, 60, 12, moss) + c(48, 60, 5, cream) + p('M17 21Q5 42 17 64M79 21Q91 42 79 64'))],
);
kits([
  ['digital caliper', 'micrometer', 'precision measuring kit'], ['chalk line', 'tape measure'],
  ['laser measure', 'laser level'], ['survey level', 'measuring wheel', 'survey tools'], ['plumb bob', 'chalk line'],
  ['contour gauge', 'angle finder'], ['thermal camera', 'moisture meter', 'home inspection kit'],
]);

const sawHandle = blade => tilt(-24, blade + r(58, 27, 26, 39, wood, 8)
  + r(65, 35, 12, 22, cream, 6));
const plane = detail => tilt(-10, r(10, 51, 76, 19, wood) + r(10, 65, 76, 10, sky) + detail);
const handGrip = blade => tilt(33, r(38, 10, 20, 32, wood, 7) + r(35, 34, 26, 11, gold) + blade);

// Joinery, restoration and fine woodworking
equipment.push(
  ['coping saw|fret saw', () => pipe('M16 57V29Q16 16 30 16H52Q64 16 64 29V57', sky)
    + l('M10 59H68') + r(59, 51, 29, 17, wood, 8)],
  ['dovetail saw|back saw|backsaw', () => sawHandle(r(11, 28, 55, 27, sky) + r(12, 24, 51, 10, gold)
    + repeat(6, 7, 0, () => p('M14 55L18 50')))],
  ['japanese pull saw|pull saw|ryoba', () => handGrip(p('M23 45L34 38H62L73 45V77H23Z', sky)
    + p('M29 45V73M66 45V73M45 46V73'))],
  ['flush cut saw|dowel saw', () => sawHandle(p('M9 39H56V60H9Z', sky) + p('M12 60L18 55M24 60L30 55M36 60L42 55'))],
  ['drawknife|draw knife', () => p('M21 24Q48 12 75 24V49Q48 37 21 49Z', sky) + p('M21 40Q48 29 75 40')
    + r(11, 36, 17, 43, wood, 7) + r(68, 36, 17, 43, wood, 7)],
  ['spokeshave|spoke shave', () => tilt(-18, r(8, 36, 80, 18, wood, 9) + r(29, 24, 38, 47, moss)
    + r(34, 34, 28, 26, sky) + p('M35 52H61') + c(48, 37, 5, gold))],
  ['block plane|low angle plane', () => plane(p('M15 51L33 38L62 29L71 51Z', moss)
    + r(36, 25, 23, 14, gold) + p('M20 58H75'))],
  ['router plane', () => plane(c(25, 42, 12, gold) + c(71, 42, 12, gold) + r(41, 22, 14, 42, moss) + l('M36 22H60', 6))],
  ['wood scraper|card scraper', () => tilt(23, r(15, 23, 66, 47, sky, 1) + p('M15 60H81M29 44L41 31M33 51L54 30'))],
  ['nail puller|cats paw', () => shaft(p('M43 41L22 25L30 10L48 27L62 11L73 25L53 41Z', moss), p('M41 68L29 80H55L57 72Z', sky))],
  ['nail set|nail punch', () => shaft(r(35, 12, 26, 31, wood) + grille(42, 21), p('M41 58L49 86L55 58Z', sky))],
  ['corner clamp|angle clamp', () => p('M12 15H24V68H81V80H12Z', moss)
    + p('M45 30V49H64L82 30H72L59 43L53 35Z', gold) + pipe('M26 65L64 26', sky) + l('M57 13L81 37', 6)],
  ['pipe clamp|woodworking pipe clamp', () => tilt(-14, r(11, 30, 74, 13, sky) + r(15, 23, 15, 50, clay)
    + r(65, 23, 14, 50, clay) + l('M57 58H87M60 51V68', 5))],
  ['dowel jig|doweling jig', () => r(11, 31, 74, 41, sky) + r(22, 18, 52, 21, gold)
    + repeat(3, 21, 0, () => c(27, 53, 8, moss) + c(27, 53, 4, cream))],
  ['pocket hole jig|pocket screw jig', () => p('M13 74V29H30V56H47L63 14H82V74Z', sky)
    + p('M24 40H51M17 50V20H33', 'none', 6) + p('M67 24L57 54M76 24L67 54') + r(10, 68, 76, 11, moss)],
  ['miter box|mitre box', () => r(9, 22, 76, 48, gold) + r(9, 38, 76, 22, wood) + p('M24 22L52 69M48 22V68M72 22L40 69', 'none', 4)],
  ['wood lathe|lathe', () => bench(r(13, 18, 22, 39, sage) + r(67, 21, 16, 34, gold)
    + p('M35 31H42Q50 40 59 31H67V46H59Q50 39 42 46H35Z', wood) + c(24, 27, 5, cream))],
  ['thickness planer|wood planer|planer', () => bench(r(15, 19, 66, 42, gold) + r(25, 39, 46, 20, moss)
    + p('M27 49H69L83 66H13Z', wood) + l('M32 28H64M72 18V9H59', 4))],
);
kits([
  ['dowel jig', 'wood dowels', 'doweling kit'], ['pocket hole jig', 'screws', 'pocket hole kit'],
  ['miter box', 'back saw', 'mitre saw set'], ['drawknife', 'spokeshave'], ['nail puller', 'claw hammer'],
  ['nail set', 'finishing nails'], ['dovetail saw', 'wood chisel', 'dovetail tools'],
]);

const bit = head => tilt(29, r(41, 32, 14, 50, sky) + p('M41 67H55M41 74H55') + head);
const punch = head => handGrip(r(43, 43, 10, 26, sky) + head);

// Metalworking, specialty drivers and cutters
equipment.push(
  ['hex bit|hex shank bit|allen bit', () => bit(p('M34 36V15L48 9L62 15V36L48 43Z', gold) + p('M34 15L48 22L62 15M48 22V42'))],
  ['masonry bit|concrete drill bit', () => bit(p('M37 45V21H30V10H66V21H59V45Z', sky)
    + p('M37 33L59 22M37 43L59 32M45 55L55 48'))],
  ['center punch|centre punch', () => handGrip(p('M36 44H60L48 85Z', sky) + p('M39 50H57M41 59H55'))],
  ['pin punch|roll pin punch', () => punch(r(39, 45, 18, 18, moss) + l('M48 63V84', 5))],
  ['cold chisel|metal chisel', () => handGrip(p('M37 44H59L55 75L48 85L41 75Z', sky)
    + p('M48 46V75M41 75H55'))],
  ['deburring tool|deburrer', () => punch(pipe('M48 61L37 70L50 81H60', sky, 6))],
  ['tap wrench|thread tap wrench', () => tilt(-23, r(11, 27, 74, 14, sky) + r(29, 19, 38, 30, moss)
    + r(40, 25, 16, 56, gold) + p('M40 53L56 48M40 64L56 59M40 75L56 70'))],
  ['die stock|die wrench', () => tilt(-31, r(7, 39, 82, 14, wood) + c(48, 46, 23, sky)
    + c(48, 46, 13, cream) + ray(3, 'M48 32V39'))],
  ['thread gauge|thread pitch gauge', () => tilt(21, r(36, 36, 25, 46, gold)
    + repeat(4, 0, 0, i => g(`rotate(${i * 22 - 33} 48 47)`, r(42, 15, 12, 34, sky) + p('M42 22H48M42 29H48'))) + c(48, 48, 6, wood))],
  ['file set|metal files|needle files', () => repeat(3, 24, 0, i => r(15 + i * 2, 11, 16 - i * 4, 47, sky)
    + r(14, 53, 18, 28, i ? sage : gold) + p('M18 29L26 24M18 40L26 35'))],
  ['cutting torch|oxy acetylene torch', () => tilt(24, r(35, 44, 26, 36, wood) + pipe('M39 44V24H27', sky, 5)
    + pipe('M55 45V19H27', gold, 5) + r(23, 16, 14, 21, moss))],
  ['solder sucker|desoldering pump', () => shaft(r(33, 24, 30, 40, sky) + r(30, 15, 36, 12, wood), r(50, 35, 17, 11, clay))],
  ['welding rods|stick electrodes', () => repeat(4, 15, 0, i => at(0, i % 2 * 5, l('M25 9V75', 6) + r(20, 25, 10, 44, sky)))],
  ['welding magnet|magnetic welding holder', () => p('M14 71V39L42 11H61L84 35V71Z', clay)
    + c(48, 48, 13, cream) + c(24, 53, 4, sky) + c(73, 53, 4, sky)],
  ['metal brake|sheet metal brake', () => bench(r(13, 30, 68, 14, sky) + l('M17 46V21M78 45V16M36 43L56 64', 5) + r(18, 11, 54, 12, gold))],
  ['anvil|blacksmith anvil', () => p('M8 24H84L73 44H59V62L76 77H23L34 62V44Q17 42 8 24Z', sky)
    + p('M19 33H75M35 62H59M28 71H68')],
  ['rivets|pop rivets', () => repeat(3, 24, 0, () => r(19, 12, 8, 65, sky) + r(15, 40, 16, 36, wood) + r(12, 35, 22, 10, gold))],
  ['nutsert tool|rivet nut tool', () => pincers('M20 32L34 20H58L72 32L56 45H36Z') + r(38, 8, 16, 24, wood) + l('M27 29H66')],
);
kits([
  ['tap wrench', 'die wrench', 'tap and die set'], ['cold chisel', 'ball peen hammer'],
  ['welding rods', 'welding magnet', 'welding supplies'], ['hammer drill', 'masonry bit'],
  ['pop rivets', 'rivet gun', 'rivet kit'], ['solder sucker', 'soldering iron', 'desoldering kit'],
  ['anvil', 'sledgehammer'],
]);

// Rigging, chains and mounting hardware
const link = (x, y, a = 0) => g(`translate(${x} ${y}) rotate(${a})`, r(-13, -19, 26, 38, sky, 12) + r(-6, -12, 12, 24, cream, 6));
const hook = () => pipe('M47 15V39Q26 70 49 77Q76 80 75 53', gold, 10);
equipment.push(
  ['chain|steel chain|metal chain', () => link(28, 27, 39) + link(69, 64, 39) + link(48, 45, -33)],
  ['chain hoist|chain block', () => c(45, 29, 20, clay) + c(45, 29, 11, gold)
    + l('M28 40V74M45 49V73Q54 84 61 70M70 26V66Q78 74 82 64V36', 4)],
  ['come along|cable puller|ratchet puller', () => r(17, 36, 57, 33, wood) + c(40, 53, 14, sky)
    + pipe('M40 53L74 15', gold, 7) + l('M18 53H9V34M73 53H86V68')],
  ['block and tackle|pulley system', () => r(22, 12, 52, 66, gold, 21) + c(48, 30, 15, sky)
    + c(48, 61, 12, sky) + p('M14 62V29Q14 11 48 10Q82 10 82 29V82', 'none', 5)],
  ['rope|utility rope|nylon rope', () => spool('M22 29L53 64M39 29L70 64M56 29L79 55M17 42L38 66') + l('M65 37Q91 46 83 78', 5)],
  ['wire rope|steel cable', () => wheel(c(48, 46, 26, sage) + c(48, 46, 16, sky)) + l('M55 47Q85 68 84 29', 5) + link(75, 29)],
  ['s hook|s hooks', () => pipe('M68 23C62 3 24 12 27 30Q31 43 50 45Q73 52 66 68Q57 86 34 73L26 65', sky, 11)],
  ['lifting hook|crane hook', () => hook() + r(29, 19, 36, 19, clay) + c(47, 18, 9, sky) + l('M52 38L69 65')],
  ['shackle|d shackle|bow shackle', () => pipe('M26 64C9 29 27 15 48 15C69 15 87 29 70 64', sky, 12)
    + r(12, 57, 72, 16, gold) + r(10, 51, 14, 28, wood)],
  ['turnbuckle|wire tensioner', () => tilt(27, r(31, 26, 34, 42, sky) + r(39, 33, 18, 28, cream)
    + c(48, 17, 10, gold) + c(48, 76, 10, gold) + p('M48 19V43M48 52V75'))],
  ['wire rope clips|cable clamps', () => repeat(2, 37, 0, () => pipe('M17 70V28Q30 12 43 28V70', sky, 6)
    + r(13, 41, 34, 13, gold) + grille(23, 60))],
  ['d ring|tie down ring', () => pipe('M22 60Q14 15 48 15Q82 15 74 60Z', sky, 12)
    + r(12, 54, 72, 23, wood) + c(26, 65, 6, cream) + c(70, 65, 6, cream)],
  ['cleat|rope cleat|dock cleat', () => tilt(-20, p('M9 30H87Q81 42 61 43V56H72V70H24V56H35V43Q15 43 9 30Z', sky)
    + c(32, 63, 3, cream) + c(64, 63, 3, cream))],
  ['u bracket|u bracket mount', () => p('M14 16H30V65H66V16H82V80H14Z', sky)
    + repeat(2, 52, 0, () => c(22, 29, 5, cream) + c(22, 50, 5, cream))],
  ['mending plate|flat bracket', () => tilt(34, r(29, 9, 38, 73, sky)
    + repeat(2, 17, 0, () => repeat(3, 0, 23, () => c(40, 23, 5, cream))))],
  ['toggle bolts|toggle anchors', () => shaft(p('M46 43L14 28L27 47L48 54L69 47L82 28L50 43Z', sage),
    r(33, 11, 30, 10, wood) + grille(42, 64))],
  ['zip ties|cable ties|tie wraps', () => repeat(3, 23, 0, i => p('M17 24L24 80L29 25Z', sky) + r(11, 14, 23, 17, [sage, wood, gold][i]) + p('M17 22H27'))],
  ['hose clamps|hose clamp|jubilee clip', () => c(48, 51, 30, sky) + c(48, 51, 19, cream) + r(24, 14, 50, 18, wood)
    + p('M32 14V32M42 14V32M52 14V32M62 14V32')],
);
kits([
  ['wire rope', 'cable clamps', 'wire rope kit'], ['chain hoist', 'lifting hook'], ['chain', 'shackle'],
  ['turnbuckle', 'steel cable'], ['wire rope', 'come along'], ['mending plate', 'screws'], ['utility rope', 's hooks'],
]);

const panel = detail => r(15, 15, 66, 63, cream, 6) + r(23, 23, 50, 47, sage) + detail;
const fan = () => c(48, 46, 27, sky) + repeat(4, 0, 0, i => tilt(i * 90,
  p('M48 46Q19 40 41 23Q53 24 48 46Z', cream))) + c(48, 46, 7, gold);

// Home maintenance, heating, ventilation and electrical
equipment.push(
  ['smoke detector|smoke alarm', () => wheel(c(48, 46, 25, cream) + ray(12, 'M48 22V29'), sage) + c(48, 46, 9, clay)],
  ['carbon monoxide detector|co detector|carbon monoxide alarm', () => panel(r(31, 30, 34, 18, cream)
    + c(38, 59, 5, clay) + c(58, 59, 5, gold))],
  ['doorbell|doorbell button', () => r(28, 10, 40, 73, wood, 11) + c(48, 55, 14, gold) + c(48, 26, 6, sky)],
  ['circuit tracer|breaker finder', () => r(15, 25, 30, 54, wood, 9) + r(23, 12, 14, 21, gold) + c(30, 49, 8, cream)
    + r(54, 36, 28, 40, moss) + l('M61 20V36M75 20V36M61 50H75M61 60H75')],
  ['security light|motion sensor light', () => r(32, 25, 32, 48, moss) + repeat(2, 41, 0, () => c(27, 30, 18, wood)
    + c(27, 30, 11, gold)) + c(48, 61, 13, cream)],
  ['thermostat|room thermostat|wall thermostat', () => panel(r(29, 32, 26, 27, cream)
    + p('M37 41H47V50H37ZM61 40L65 33L69 40ZM61 50L65 57L69 50Z', wood))],
  ['smart thermostat|wifi thermostat', () => wheel(c(48, 46, 26, moss), cream)
    + p('M32 34Q48 21 64 34M39 39Q48 32 57 39M39 61H57')],
  ['exhaust fan|bathroom fan|extractor fan', () => panel(fan())],
  ['duct fan|inline fan', () => tilt(-17, r(12, 22, 71, 52, wood, 8) + r(20, 17, 15, 62, sky)
    + at(16, 6, fan(), .85))],
  ['dryer vent|vent cover|air vent', () => panel(repeat(4, 0, 11, () => p('M30 25H66L72 34H24Z', sky)))],
  ['dryer duct|flex duct|dryer vent hose', () => tilt(-17, r(11, 24, 71, 46, sky, 10) + repeat(5, 9, 0, () => l('M19 26V68'))
    + e(74, 47, 10, 23, moss))],
  ['furnace filter|hvac filter|ac filter', () => frame(repeat(5, 10, 0, () => p('M23 65L32 29M23 29L32 65')))],
  ['water heater|hot water tank', () => r(24, 18, 48, 62, sky, 10) + e(48, 21, 24, 8, cream)
    + pipe('M34 21V10H15', clay, 5) + pipe('M62 21V10H82', sage, 5) + r(34, 40, 28, 28, moss) + c(48, 54, 7, cream)],
  ['ac condenser|condenser unit', () => r(12, 17, 72, 57, wood, 7) + at(-4, 8, fan(), .8)
    + grille(65, 33) + grille(65, 49) + p('M24 75V81M70 75V81')],
  ['manifold gauges|refrigerant gauges', () => repeat(2, 41, 0, i => c(28, 30, 18, i ? sky : clay)
    + c(28, 30, 12, cream) + l('M28 30L36 22M28 47V72')) + r(13, 49, 70, 13, wood) + l('M48 59V80', 5)],
  ['torpedo heater|forced air heater', () => tilt(-14, r(12, 22, 69, 34, gold, 11)
    + e(74, 39, 11, 17, moss) + e(74, 39, 5, 10, sky) + r(16, 55, 58, 14, wood) + tire(24, 68, 9))],
  ['heat shield|radiant barrier', () => tilt(12, r(25, 22, 55, 50, sky)
    + p('M40 59L69 29M57 60L73 44M39 44L52 30') + r(15, 15, 22, 58, wood) + e(26, 17, 11, 7, cream))],
  ['extension cord reel|cable reel|cord reel', () => l('M34 59L17 80H79L62 59', 6) + c(48, 41, 32, gold)
    + c(48, 41, 22, moss) + repeat(2, 19, 0, () => r(31, 29, 15, 23, cream) + p('M36 34V39M41 34V39'))],
);
kits([
  ['smoke detector', 'carbon monoxide alarm', 'home safety alarms'], ['duct fan', 'flex duct'], ['dryer duct', 'hose clamps', 'dryer vent kit'],
  ['voltage pen', 'electrical tape'], ['cord reel', 'work light'], ['air vent', 'exhaust fan'], ['furnace filter', 'thermostat'],
]);

// Plumbing repairs and drains
equipment.push(
  ['plumbers tape|thread seal tape|ptfe tape', () => wheel(c(48, 46, 29, cream) + c(48, 46, 17, sky), moss)
    + p('M49 75L82 50L88 63L67 81Z', cream)],
  ['plumbers putty|plumbing putty', () => filter(r(20, 21, 56, 13, moss) + r(32, 43, 32, 21, sky)
    + p('M38 54H58M48 47V60'), cream)],
  ['pipe bender|tube bender', () => tilt(19, p('M36 79L45 40H54L50 79Z', wood) + c(48, 30, 21, gold)
    + c(48, 30, 12, sky) + pipe('M27 29L15 59', moss))],
  ['flaring tool|tube flaring tool', () => r(10, 52, 76, 23, sky) + repeat(4, 17, 0, () => c(22, 63, 6, cream))
    + l('M29 53V26H67V53M48 14V45M31 14H65', 6) + p('M38 34L48 51L58 34Z', gold)],
  ['pvc cutter|plastic pipe cutter', () => pincers('M26 42L25 16H66L44 30L59 37L70 14L75 33L58 49Z')],
  ['pex crimper|pex crimp tool', () => pincers('M30 43V25L44 12L60 14L69 31L53 45Z') + c(48, 28, 9, cream)],
  ['plumbers strap|pipe strap', () => repeat(2, 0, 30, () => p('M11 39H27C26 4 70 4 69 39H85V48H60Q48 11 36 48H11Z', sky) + p('M18 44H24M73 44H79'))],
  ['drain wrench|tub drain wrench', () => tilt(-22, r(39, 9, 18, 73, sky)
    + r(23, 34, 50, 19, wood) + p('M32 34V24M64 34V24M32 53V63M64 53V63M48 9V20M48 70V82', 'none', 5))],
  ['drain stopper|sink stopper|bath plug', () => r(24, 47, 48, 27, moss) + e(48, 48, 29, 14, sky)
    + c(48, 32, 11, gold) + p('M47 31L76 14L82 44', 'none', 4)],
  ['hair catcher|drain cover|shower drain cover', () => wheel(ray(8, 'M48 17V32M53 19L54 29') + c(48, 46, 20, sage), gold)],
  ['sink basin|bathroom sink', () => e(48, 49, 38, 27, cream) + e(48, 49, 26, 15, sky)
    + pipe('M39 32V15H54V39', wood, 5) + c(48, 55, 4, cream)],
  ['toilet seat|toilet seat cover', () => e(48, 46, 31, 37, cream) + e(48, 47, 19, 25, sky)
    + r(24, 14, 48, 12, wood) + p('M35 14V26M60 14V26')],
  ['toilet fill valve|fill valve', () => r(28, 16, 17, 64, sky) + r(18, 12, 37, 18, moss)
    + r(19, 35, 35, 24, gold) + l('M51 20H76V64', 5) + p('M28 68H46M28 75H46')],
  ['wax ring|toilet wax ring', () => e(48, 55, 37, 23, wood) + e(48, 43, 37, 23, gold)
    + e(48, 43, 22, 13, cream) + p('M27 45Q48 34 68 45')],
  ['toilet flange|closet flange', () => wheel(c(48, 46, 22, cream) + ray(4, 'M37 19H58M48 18V24'), sky)],
  ['shower arm|shower pipe', () => e(21, 40, 13, 23, wood) + pipe('M21 40H59L79 65', sky, 12)
    + p('M69 62L80 52M74 68L84 57')],
  ['bath spout|tub spout', () => p('M16 22H59Q79 22 79 48V70H56V53H16Z', sky)
    + r(10, 16, 14, 43, wood) + r(54, 62, 27, 12, gold) + l('M64 24V11', 6)],
  ['pipe insulation|foam pipe wrap', () => tilt(-20, r(11, 29, 72, 37, sage, 10) + e(72, 47, 13, 19, moss)
    + e(72, 47, 7, 11, sky) + p('M12 46H65'))],
);
kits([
  ['toilet flapper', 'fill valve', 'toilet repair kit'], ['toilet flange', 'wax ring'], ['shower arm', 'shower head'],
  ['thread seal tape', 'pipe wrench'], ['pipe bender', 'tube cutter'], ['pipe strap', 'screws'],
  ['plumbers putty', 'sink strainer'],
]);

const site = detail => l('M24 81V35M72 81V35', 6) + detail;
const cart = detail => rail() + axle() + detail;

// Renovation, moving and site equipment
equipment.push(
  ['scaffolding|scaffold|rolling scaffold', () => cart(l('M14 60V15M82 60V15M16 21L82 58M16 58L80 21', 4)
    + r(9, 12, 78, 11, wood))],
  ['platform ladder|podium ladder', () => l('M15 81L37 27H59L81 81M38 29V10H58V29M28 47H65M21 62H71', 5)
    + r(25, 24, 45, 11, gold)],
  ['telescoping ladder|telescopic ladder', () => r(19, 13, 10, 66, sky) + r(67, 13, 10, 66, sky)
    + repeat(5, 0, 13, i => r(16, 14 + i * 2, 64, 8, i > 2 ? gold : wood))],
  ['drywall lift|panel lift|sheetrock lift', () => l('M48 18V69L18 81M48 69L78 81M25 36L48 57L71 36', 5)
    + r(10, 15, 76, 13, clay) + c(56, 53, 11, gold)],
  ['panel carrier|drywall carrier', () => tilt(19, pipe('M29 40V17H65V40', gold)
    + p('M17 38H78V71H51V57H30V80H17Z', moss) + p('M26 48H66'))],
  ['furniture sliders|moving sliders', () => repeat(2, 32, 0, () => repeat(2, 0, 31, () => e(31, 33, 16, 13, wood) + e(31, 28, 16, 12, sky)))],
  ['moving straps|lifting straps', () => repeat(2, 35, 0, () => r(15, 13, 31, 65, gold, 15)
    + r(23, 22, 15, 47, cream) + r(10, 37, 19, 17, moss))],
  ['furniture lifter|furniture jack', () => pipe('M23 66L50 42L80 13', wood, 9) + p('M9 51H35V73H9Z', sky) + tire(32, 69, 12) + c(75, 18, 8, gold)],
  ['furniture dolly|flat dolly', () => cart(r(8, 34, 80, 26, wood)
    + p('M17 41H76L66 53H23Z', cream) + r(8, 31, 12, 30, sage) + r(76, 31, 12, 30, sage))],
  ['pallet|wood pallet|pallets', () => r(13, 15, 11, 64, wood) + r(72, 15, 11, 64, wood)
    + repeat(5, 0, 13, () => r(9, 16, 78, 10, gold, 1))],
  ['caution tape|barrier tape', () => c(33, 42, 24, gold) + c(33, 42, 13, cream)
    + p('M25 65L82 49L86 68L35 80Z', gold) + p('M41 61L51 74M57 56L67 70M73 53L82 65', 'none', 6)],
  ['safety barrier|road barrier|barricade', () => site(r(10, 22, 76, 21, gold) + r(10, 51, 76, 16, clay)
    + repeat(4, 17, 0, () => l('M16 41L27 24M16 65L26 53', 5)))],
  ['work platform|portable platform', () => site(r(8, 28, 80, 15, sky) + l('M24 61H72M14 81H34M62 81H82', 5))],
  ['saw stand|miter saw stand', () => r(9, 26, 78, 13, moss) + r(23, 16, 50, 11, sky)
    + l('M26 39L72 79M70 39L25 79', 6) + axle(23, 73, 7)],
  ['dust collector|shop dust collector', () => site(r(24, 10, 48, 34, cream, 14) + r(22, 39, 52, 32, sage)
    + r(16, 32, 64, 13, wood) + pipe('M22 40H11V62', sky))],
  ['air mover|floor dryer|carpet fan', () => p('M13 71V43Q13 18 37 18H55Q78 18 78 49L87 71Z', clay)
    + c(39, 47, 21, sky) + at(-9, 1, ray(8, 'M48 26V42')) + r(62, 57, 24, 16, wood)],
  ['fire extinguisher|fire extinguishers', () => r(29, 28, 41, 53, clay, 10) + r(39, 13, 21, 16, wood)
    + l('M40 14H71M36 21Q13 22 14 59', 5) + r(36, 42, 27, 25, cream) + grille(43, 49)],
  ['chain saw chaps|chainsaw chaps', () => p('M19 15H77L71 80H51L48 41L42 80H22Z', clay)
    + r(17, 12, 62, 13, wood) + r(40, 11, 16, 15, gold) + p('M31 38L34 70M65 38L62 70')],
);
kits([
  ['moving straps', 'furniture sliders', 'furniture moving kit'], ['pallet jack', 'pallet'],
  ['furniture dolly', 'moving straps'], ['safety barrier', 'traffic cones'], ['air mover', 'moisture meter', 'water damage kit'],
  ['chainsaw chaps', 'face shield', 'chainsaw safety kit'], ['miter saw', 'miter saw stand'],
]);
