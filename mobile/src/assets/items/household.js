import { p, r, e, c, l, g, sage, moss, cream, gold, peach, wood, sky, clay, ink } from './shapes';
import home from './home';
import play from './play';

const household = [];
const add = (names, draw) => household.push([names, draw]);
const tilt = (angle, body) => g(`rotate(${angle} 48 46)`, body);
const place = (x, y, scale, body) => g(`translate(${x} ${y}) scale(${scale})`, body);
const insetTilt = (angle, body) => place(6, 8, 0.87, tilt(angle, body));
const repeat = (values, draw) => values.map(draw).join('');
const knob = (x, y) => c(x, y, 6, cream) + p(`M${x} ${y}l3 -3`);
const feet = () => r(22, 69, 10, 12, wood, 2) + r(64, 69, 10, 12, wood, 2);
const wheels = () => c(26, 75, 6, moss) + c(70, 75, 6, moss);
const dots = (x, y) => repeat([-8, 0, 8], dx => c(x + dx, y, 1.7, ink));
const slots = () => l('M41 18V32M48 14V32M55 18V32');
const holes = () => dots(48, 21) + dots(48, 30);

// Each utensil has its own working end. The handles share a ferrule and hanging hole.
const utensils = [
  ['ladle|soup ladle', () => c(48, 24, 18, sage) + e(48, 23, 13, 11, sky) + p('M40 23Q40 17 47 17')],
  ['slotted spoon|draining spoon', () => e(48, 25, 15, 21, sky) + slots()],
  ['wooden spoon|wooden cooking spoon', () => e(48, 25, 14, 21, wood) + e(48, 24, 9, 14, peach), wood],
  ['serving spoon|large spoon', () => e(48, 24, 16, 21, cream) + p('M39 27Q36 12 47 10')],
  ['spaghetti spoon|pasta server', () => c(48, 25, 15, sky) + c(48, 25, 6, cream)
    + l('M48 9V4M37 14L32 9M33 25H26M63 25H70M59 14L64 9M37 36L32 41M59 36L64 41', 4)],
  ['skimmer spoon|perforated ladle', () => c(48, 25, 19, sky) + holes() + c(48, 13, 1.5, ink) + c(48, 38, 1.5, ink)],
  ['wire skimmer|spider strainer', () => c(48, 25, 20, cream) + c(48, 25, 13) + c(48, 25, 6)
    + p('M28 25H68M48 5V45M34 11L62 39M62 11L34 39')],
  ['tea strainer|small sieve', () => c(48, 24, 19, wood) + c(48, 24, 15, sky)
    + p('M36 15L57 36M33 22L50 39M45 9L63 27M36 33L57 12M43 38L62 19M33 26L49 9', 'none', 1.8)],
  ['silicone spatula|rubber spatula', () => p('M34 6H56Q64 6 64 19V41H35Z', clay) + p('M48 40V22M41 12H55')],
  ['rice paddle|rice spoon', () => p('M42 46C39 35 30 36 30 21Q30 5 48 5T66 21C66 36 57 35 54 46Z', cream) + holes()],
  ['pastry brush|basting brush', () => r(31, 8, 34, 29, gold, 1) + l('M38 9V24M45 9V23M52 9V23M59 9V24', 2)
    + p('M31 29H65V39L54 44H42L31 39Z', sage)],
  ['potato masher|vegetable masher', () => p('M30 12V30L48 45L66 30V12', 'none', 4)
    + p('M30 12Q36 -1 42 12T54 12T66 12', 'none', 5)],
  ['potato peeler|vegetable peeler|peeler', () => p('M28 9H36V29L48 37L60 29V9H68V34L53 46H43L28 34Z', moss)
    + r(30, 12, 36, 10, sky, 2) + p('M37 17H59')],
  ['pizza cutter|pizza wheel', () => c(48, 24, 19, sky) + c(48, 24, 5, gold) + l('M48 30V43M35 45H61', 4)],
  ['ice cream scoop|melon scoop', () => c(48, 20, 14, sky) + p('M37 11Q55 9 54 32M36 28L45 45M60 27L51 45')
    + p('M53 42L69 35L71 41L53 51Z', gold)],
  ['meat tenderizer|meat mallet', () => r(25, 12, 46, 25, sky, 3)
    + p('M25 12L19 17L25 22L19 27L25 32M71 12V37M33 18H62M33 25H46')],
  ['meat fork|carving fork', () => p('M37 5L42 29Q48 40 54 29L59 5V31Q59 42 48 45Q37 42 37 31Z', sky)],
  ['cake server|pie server', () => p('M48 4L69 39L61 45H35L27 39Z', sky) + p('M48 17L39 34H57')],
  ['cheese slicer|cheese plane', () => p('M32 10H64V34L54 45H42L32 34Z', sky) + r(35, 17, 26, 8, cream, 2)],
  ['lemon zester|citrus zester|rasp grater', () => r(36, 4, 24, 45, sky) + holes() + dots(48, 12) + dots(48, 39)],
  ['apple corer|fruit corer', () => r(38, 10, 20, 35, sky) + e(48, 10, 10, 5, cream) + r(44, 19, 8, 19, sage)],
  ['lemon reamer|citrus reamer', () => p('M48 4Q18 35 48 46Q78 35 48 4Z', gold)
    + p('M48 5Q36 28 48 44Q60 28 48 5'), wood],
  ['honey dipper|honey wand', () => repeat([6, 14, 22, 30, 38], (y, i) =>
    r(33 + Math.abs(2 - i) * 2, y, 30 - Math.abs(2 - i) * 4, 8, gold)), wood],
  ['bottle opener|cap opener', () => r(32, 6, 32, 40, sky, 13)
    + p('M38 15H58V28H53V24H43V28H38Z', cream)],
  ['corkscrew|wine opener', () => p('M48 5L40 11L56 19L40 27L56 35L48 43', 'none', 4) + r(26, 43, 44, 11, wood)],
];
for (const [names, head, shaft = sky] of utensils) {
  add(names, () => tilt(39, r(44, 28, 8, 38, shaft) + head()
    + r(41, 53, 14, 35, shaft === wood ? wood : sage, 6)
    + r(40, 51, 16, 7, gold, 2) + c(48, 80, 2, cream)));
}

const blades = [
  ['chefs knife|chef knife|kitchen knife', 'M42 3Q67 14 67 53H42Z', 'M49 18Q58 28 61 46'],
  ['paring knife|paring knives', 'M48 15Q60 32 55 54H42V30Z', 'M48 25V46'],
  ['cleaver|meat cleaver', 'M39 8H73L70 52H39Z', 'M66 14L64 46'],
  ['bread knife|serrated knife', 'M42 4H54L59 10L55 16L59 22L55 28L59 34L55 40L59 46L54 54H42Z', 'M48 12V47'],
  ['cheese knife|soft cheese knife', 'M42 3L49 13L56 3L64 17V53H42Z', 'M51 21H55M51 32H55M51 43H55'],
  ['offset spatula|icing spatula|palette knife for frosting', 'M38 14Q38 3 48 3T58 14V46L52 53H44L38 46Z', 'M44 14V40'],
  ['knife sharpener rod|honing steel|sharpening steel', 'M45 6H51L54 46H62V53H34V46H42Z', 'M48 18V46'],
];
for (const [name, blade, detail] of blades) {
  add(name, () => tilt(33, p(blade, sky) + l(detail, 2.5) + r(41, 53, 14, 35, wood)
    + c(48, 61, 2, cream) + c(48, 79, 2, cream)));
}
add('fork|dinner fork|forks', () => tilt(37, p('M34 5L36 32Q37 38 44 40L41 82Q48 92 55 82L52 40Q59 38 60 32L62 5H57L55 25H52L51 5H45L44 25H41L39 5Z', sky) + l('M48 57V77')));
add('spoon|spoons|tablespoon', () => tilt(38, p('M44 43C18 36 36 5 48 5S78 36 52 43L55 82Q48 91 41 82Z', sky) + p('M39 29Q38 20 47 14M48 55V78')));
add('chopsticks|pair of chopsticks', () => insetTilt(39, p('M29 4H39L46 88H43ZM55 4H65L54 88H51Z', wood) + p('M30 13H39M32 21H40M54 13H64M53 21H63')));
add('kitchen tongs|tongs|serving tongs', () => insetTilt(32, p('M29 20Q48 141 67 20L58 20L48 64L38 20Z', sky) + e(32, 20, 9, 15, moss) + e(64, 20, 9, 15, moss) + c(48, 81, 5, wood)));
add('garlic press|garlic crusher', () => insetTilt(27, p('M21 8H58L73 83H64L48 36H21Z', sky) + holes() + p('M25 31H36L30 82H19Z', sage) + c(31, 31, 6, gold)));
add('can opener|tin opener', () => tilt(23, p('M47 25L24 78M50 25L67 78', 'none', 9) + r(25, 14, 43, 21, sky) + c(36, 23, 11, sage) + c(36, 23, 4, gold) + r(57, 7, 10, 32, wood)));
add('kitchen shears|poultry shears', () => insetTilt(32, p('M23 6Q40 9 62 59L52 65ZM71 7Q54 10 32 59L42 65Z', sky) + c(48, 44, 4, gold) + e(34, 69, 12, 14, sage) + e(62, 69, 12, 14, sage) + e(34, 69, 6, 9, cream) + e(62, 69, 6, 9, cream)));
add('pastry cutter|dough blender', () => r(20, 15, 56, 16, wood) + repeat([16, 25, 34], x => p(`M${x} 29V55Q${x} 79 48 79T${96 - x} 55V29`, 'none', 4)) + c(19, 25, 6, sky) + c(77, 25, 6, sky));
add('bench scraper|dough scraper', () => r(15, 29, 66, 48, sky) + r(12, 17, 72, 19, wood, 9) + p('M22 27H59M25 77V65M36 77V70M47 77V65M58 77V70M69 77V65'));
add('piping bag|pastry bag|icing bag', () => insetTilt(38, p('M29 5L48 10L66 5L55 20Q83 25 54 70H42Q13 25 41 20Z', cream) + r(35, 14, 26, 8, clay) + p('M42 70H54L51 86H45Z', sky) + p('M37 31Q32 40 41 52')));
add('egg slicer|hard boiled egg slicer', () => tilt(17, r(23, 14, 50, 64, sage, 19) + e(48, 46, 18, 24, cream) + repeat([30, 38, 46, 54, 62], y => l(`M25 ${y}H71`, 2)) + r(33, 8, 30, 9, wood)));
add('pizza peel|pizza paddle', () => tilt(36, r(42, 30, 12, 59, wood) + r(23, 8, 50, 49, gold, 9) + p('M31 49H65M32 18H54M41 26H65') + c(48, 81, 2, cream)));
add('nutcracker|nut cracker', () => tilt(11, p('M43 12Q13 27 27 48L15 78H27L39 46Q26 30 48 20Q70 30 57 46L69 78H81L69 48Q83 27 53 12Z', sky) + c(48, 15, 7, gold) + p('M28 46L37 49M59 49L69 46M28 38H35M61 38H68')));
add('measuring spoons|measuring spoon set', () => repeat([-37, 0, 37], (a, i) => g(`rotate(${a} 48 19)`, r(44, 18, 8, 45, wood) + c(48, 65, 11 + i * 2, [peach, sage, sky][i]) + c(48, 65, 6 + i * 2, cream))) + c(48, 17, 8, gold) + c(48, 17, 3, cream));


// Stemware, drinkware and serving pieces
const stems = [
  ['wine glass|wine glasses', 'M27 13Q13 55 48 55T69 13Z', 21, 13, 55],
  ['champagne flute|flute glasses', 'M35 10Q29 58 48 58T61 10Z', 13, 10, 58],
  ['martini glass|cocktail glass', 'M14 21L48 56L82 21Z', 34, 21, 56],
  ['coupe glass|champagne coupe', 'M15 25Q17 47 48 47T81 25Z', 33, 25, 47],
  ['goblet|water goblet', 'M21 13L26 47Q48 68 70 47L75 13Z', 27, 13, 57],
  ['margarita glass', 'M12 19Q12 36 33 36Q34 55 48 55T63 36Q84 36 84 19Z', 36, 19, 55],
  ['brandy snifter|snifter', 'M29 17Q-2 65 48 65T67 17Z', 19, 17, 65],
  ['sundae glass|dessert cup', 'M16 29L29 58Q48 68 67 58L80 29Z', 32, 29, 63],
];
for (const [names, bowl, width, lip, base] of stems) {
  add(names, () => e(48, 77, 19, 5, sage) + r(44, base - 3, 8, 80 - base, cream) + p(bowl, sky)
    + e(48, lip, width, 5, cream) + p(`M${51 - width / 2} ${lip + 11}l5 8`));
}
add('pint glass|beer glass', () => p('M22 15H74Q80 35 69 41L65 77H31L27 41Q16 35 22 15Z', sky) + e(48, 15, 26, 6, cream) + p('M31 29L34 49M31 70H65M26 39H70'));
add('beer stein|beer mug', () => r(48, 30, 37, 35, peach, 12) + r(56, 37, 22, 21, cream) + r(15, 17, 51, 61, gold, 8) + e(40, 17, 25, 6, cream) + l('M25 34V65M40 34V65M55 34V65'));
add('rocks glass|old fashioned glass|whiskey glass', () => r(19, 31, 58, 47, sky, 7) + e(48, 31, 29, 7, cream) + p('M19 65H77M28 55L39 41M41 55L52 41M54 55L65 41'));
add('travel mug|insulated mug|commuter mug', () => p('M21 23H75L65 80H31Z', sage) + r(18, 16, 60, 13, moss) + r(29, 10, 19, 7, wood) + p('M23 36H73L69 61H27Z', peach) + l('M35 43H61M35 49H61M35 55H61', 2));
add('thermos|vacuum flask|insulated flask', () => r(28, 17, 40, 64, sage, 11) + r(30, 8, 36, 21, wood) + r(27, 27, 42, 7, cream) + p('M37 40V67M29 72H67M31 20H65'));
add('tumbler with straw|straw cup', () => p('M20 30H76L68 79H28Z', peach) + l('M45 31L57 10H76', 6) + r(17, 24, 62, 10, sage) + p('M25 51H71M26 62H69M32 39L34 46'));
add('carafe|water carafe', () => p('M32 14H64L60 36Q85 72 64 79H32Q11 72 36 36Z', sky) + e(48, 14, 16, 5, cream) + p('M37 23H59M38 40Q26 62 33 68M27 72H69'));
add('decanter|wine decanter', () => p('M40 16H56V36C56 51 84 45 84 66Q84 80 48 80T12 66C12 45 40 51 40 36Z', sky) + r(34, 8, 28, 12, wood) + p('M40 30H56M22 63Q23 58 37 55M17 73H79'));
add('gravy boat|sauce boat', () => e(70, 43, 17, 16, gold) + c(70, 43, 10, cream) + r(23, 70, 44, 9, wood) + p('M8 23Q28 35 64 34Q84 68 46 72Q19 72 19 42Z', cream) + p('M19 36Q34 43 67 41M30 60Q41 68 56 61'));
add('cream pitcher|creamer jug|milk jug', () => r(51, 30, 31, 32, sage, 14) + c(69, 46, 9, cream) + p('M10 21H63L57 39Q78 78 45 79Q5 79 24 39Z', cream) + p('M14 25Q32 35 60 27M21 50Q43 58 61 50M20 59Q43 67 62 59'));
add('sugar bowl|sugar pot', () => e(48, 54, 31, 25, cream) + l('M63 42L82 13', 6) + c(48, 21, 7, gold) + p('M17 36Q48 11 79 36Z', moss) + p('M18 47Q48 57 78 47M19 60Q48 70 77 60'));
add('butter dish|covered butter dish', () => r(8, 65, 80, 12, sage) + r(16, 32, 64, 33, cream, 11) + r(37, 21, 22, 11, wood) + p('M24 54V46Q24 40 31 40H52M17 59H79'));
add('serving tray|handled tray', () => r(6, 32, 84, 27, wood, 8) + r(15, 18, 66, 58, gold, 9) + r(21, 24, 54, 46, peach, 6) + p('M28 30H43M49 63H68M9 42V50M87 42V50'));
add('serving platter|oval platter', () => tilt(-16, e(48, 49, 41, 29, sage) + e(48, 49, 35, 23, cream) + e(48, 49, 29, 17, peach) + p('M26 45Q33 37 45 37')));
add('soup tureen|tureen', () => r(6, 40, 84, 10, gold) + r(27, 71, 42, 9, wood) + p('M15 39H81Q76 74 48 74T15 39Z', cream) + c(48, 18, 6, gold) + p('M14 39Q48 9 82 39Z', sage) + p('M19 48Q48 58 77 48M25 59Q48 67 71 59'));
add('egg cup|egg holder', () => e(48, 77, 24, 5, wood) + p('M21 25H75Q70 54 54 59L59 77H37L42 59Q26 54 21 25Z', sage) + e(48, 25, 27, 10, cream) + e(48, 25, 19, 5, sky) + p('M26 42H70M36 52H60'));
add('salt shaker|salt cellar', () => p('M34 29H62L70 72Q48 85 26 72Z', cream) + r(29, 15, 38, 18, sky, 8) + dots(48, 23) + p('M39 40L36 67M57 40L60 67'));
add('pepper grinder|pepper mill', () => p('M30 32H66Q53 52 70 72V79H26V72Q43 52 30 32Z', wood) + c(48, 13, 5, sky) + e(48, 26, 20, 13, peach) + r(29, 36, 38, 7, gold) + p('M28 69H68M38 59L42 48'));
add('chopstick rest set|chopstick holders', () => repeat([18, 43, 68], (y, i) => g(`translate(0 ${y})`, p('M20 0Q48 15 76 0V12Q48 24 20 12Z', [sage, peach, gold][i]) + p('M27 8Q48 16 69 8'))));

// Bakeware and cookery
add('loaf pan|bread pan', () => p('M8 45L58 24L87 38L78 65L34 79L14 68Z', sage) + p('M8 45L58 24L87 38L34 59Z', cream) + p('M18 45L57 30L76 38L34 53Z', sky) + p('M34 59V79M17 56L29 64M43 61L77 48'));
add('bundt pan|bundt cake tin', () => e(48, 57, 34, 22, sage) + repeat([0, 45, 90, 135, 180, 225, 270, 315], a => g(`rotate(${a} 48 43)`, e(48, 23, 13, 15, gold))) + c(48, 43, 15, cream) + c(48, 43, 9, moss));
add('pie plate|pie dish|pie pan', () => p('M10 38H86L71 70Q48 82 25 70Z', peach) + e(48, 38, 38, 18, gold) + e(48, 38, 28, 11, cream) + p('M23 54L30 70M36 58L40 74M51 58L50 74M66 55L60 72'));
add('springform pan|spring form pan', () => r(12, 34, 72, 42, sky, 11) + e(48, 34, 36, 13, sage) + e(48, 34, 30, 9, cream) + p('M13 68H83M48 47V76') + r(38, 50, 25, 13, gold, 2) + p('M45 56H57'));
add('cake pan|round cake tin', () => p('M12 35V60Q12 77 48 77T84 60V35Z', wood) + e(48, 35, 36, 19, gold) + e(48, 35, 29, 13, cream) + p('M19 59Q42 72 76 60'));
add('square cake pan|brownie pan', () => tilt(12, r(18, 22, 60, 56, moss) + r(18, 12, 60, 57, sage) + r(25, 19, 46, 43, cream) + p('M26 53H63V20M63 53L71 62')));
add('cooling rack|wire cooling rack', () => tilt(-13, r(14, 21, 68, 52, sky) + r(14, 16, 68, 52, cream) + repeat([23, 33, 43, 53, 63, 73], x => p(`M${x} 16V68`)) + p('M14 27H82M14 40H82M14 54H82')));
add('pizza stone|baking stone', () => e(48, 51, 37, 28, wood) + e(48, 43, 37, 28, peach) + p('M20 39Q22 26 41 24') + dots(58, 51));
add('ramekin|souffle dish', () => p('M16 30H80L73 70Q48 84 23 70Z', cream) + e(48, 30, 32, 13, sage) + e(48, 30, 25, 8, sky) + l('M27 45L30 68M37 48L39 72M48 49V73M59 48L57 72M69 45L66 68'));
add('flour sifter|hand sifter', () => r(54, 31, 31, 32, wood, 8) + r(57, 37, 21, 20, cream) + r(13, 23, 49, 54, sky) + e(37, 23, 24, 9, cream) + p('M14 64H62M24 42H52M24 49H52M62 47H72V36'));
add('baking mat|silicone baking mat', () => tilt(-10, r(17, 16, 62, 62, clay) + r(23, 22, 50, 50, cream) + c(48, 47, 19) + c(48, 47, 12) + c(48, 47, 5)));
add('pastry board|kneading board', () => tilt(9, r(13, 20, 70, 56, peach) + r(13, 15, 70, 9, wood) + r(13, 66, 70, 10, wood) + p('M20 31H48M36 56H76M22 48H34')));
add('mortar and pestle|mortar pestle', () => tilt(36, r(41, 4, 14, 53, wood, 7)) + r(29, 71, 38, 10, sage) + p('M12 38H84Q80 75 48 75T12 38Z', sky) + r(10, 36, 76, 9, cream) + p('M24 52Q28 64 39 65'));
add('pressure cooker|stovetop pressure cooker', () => r(7, 32, 82, 10, moss) + r(15, 30, 54, 49, sky, 9) + r(12, 27, 60, 11, cream) + r(34, 13, 16, 14, wood) + p('M24 28V20H28M22 46V66M16 70H68') + c(56, 52, 5, sage));
add('double boiler|bain marie', () => r(7, 51, 82, 9, wood) + r(19, 46, 58, 33, sky, 8) + r(22, 23, 52, 26, cream) + r(15, 19, 66, 9, sage) + r(40, 9, 16, 11, gold) + p('M30 32V41M28 56V69M21 70H75'));
add('tagine|tajine', () => p('M8 58H88L76 75Q48 85 20 75Z', clay) + p('M12 57Q39 28 39 13H57Q57 28 84 57Z', peach) + r(36, 10, 24, 10, gold) + p('M23 45H73M19 50H77M14 66Q48 73 82 66'));
add('cast iron griddle|griddle pan|grill pan', () => insetTilt(36, r(40, 36, 16, 51, wood) + r(20, 7, 56, 54, moss, 9) + r(26, 13, 44, 42, sage) + l('M33 19V49M43 19V49M53 19V49M63 19V49') + c(48, 79, 2, cream)));
add('bamboo steamer|steamer basket', () => r(14, 24, 68, 54, gold, 12) + e(48, 25, 34, 13, cream) + r(37, 14, 22, 13, wood) + p('M15 40Q48 52 81 40M15 55Q48 67 81 55M24 43V57M54 46V60M71 60V75M36 61V76'));
add('fondue pot|fondue set', () => l('M26 45L54 10M43 47L78 17M33 55L21 80M63 55L75 80', 5) + r(35, 68, 26, 12, gold) + p('M13 26H76Q75 59 45 59T13 26Z', clay) + r(10, 24, 77, 8, cream) + p('M22 42H66'));
add('kitchen funnel|funnel', () => p('M12 25H84L55 56V77L41 80V56Z', sage) + e(48, 25, 36, 14, cream) + e(48, 27, 12, 5, moss) + p('M41 57H55M48 63V72'));
add('kitchen scale|food scale|baking scale', () => p('M36 31H60L76 79H20Z', moss) + p('M12 16H84Q78 36 48 36T12 16Z', cream) + c(48, 56, 17, sky) + l('M48 56L57 49M48 43V47M35 56H39M57 56H61'));
add('kitchen timer|egg timer', () => r(25, 69, 46, 12, wood) + c(48, 45, 32, clay) + c(48, 45, 25, cream) + l('M48 45L59 32M48 24V29M48 61V66M27 45H32M64 45H69') + c(48, 45, 6, sage));
add('kitchen thermometer|meat thermometer', () => tilt(35, p('M45 29H51L49 85H47Z', sky) + c(48, 26, 22, sage) + c(48, 26, 17, cream) + l('M48 28L57 19M39 36H57')));
add('salad spinner|lettuce spinner', () => p('M12 31H84Q80 79 48 79T12 31Z', sky) + p('M21 38Q27 72 48 72T75 38Z', sage) + p('M30 38L39 68M48 38V71M66 38L57 68M25 50H71') + r(9, 24, 78, 12, moss) + r(35, 12, 26, 13, gold));
add('kitchen utensil holder|utensil crock', () => l('M38 55L24 23M51 53V11M59 57L71 24', 6) + e(24, 21, 10, 13, wood) + r(62, 10, 20, 21, clay) + p('M18 39H78L71 79H25Z', cream) + p('M20 49H76M24 69H72') + c(48, 59, 7, sage));
add('knife block|kitchen knife set', () => tilt(12, repeat([24, 44, 64], (x, i) => r(x, 10 + i * 4, 12, 40, moss) + c(x + 6, 17 + i * 4, 2, cream)) + r(17, 38, 66, 37, wood) + p('M18 46H82M25 58H50M41 66H74')));
add('rolling pastry wheel|fluted pastry cutter', () => tilt(41, r(41, 29, 14, 58, wood, 6) + p('M48 4L56 10L65 9L66 18L72 25L66 32L65 40L56 39L48 46L40 39L31 40L30 32L24 25L30 18L31 9L40 10Z', sky) + c(48, 25, 8, gold)));


// Large appliances and portable cooking appliances
const cabinet = (face, color = sage) => feet() + r(18, 10, 60, 66, color, 5) + face;
const panel = () => r(18, 10, 60, 17, cream) + knob(65, 18) + r(24, 15, 21, 7, sky, 2);
const laundry = (color, window) => cabinet(panel() + c(48, 51, 21, cream) + c(48, 51, 16, sky) + window, color);
add('washing machine|washer|front load washer', () => laundry(sage, p('M32 51Q40 43 48 51T64 51Q62 67 48 67Q34 67 32 51Z', moss)));
add('clothes dryer|tumble dryer|dryer', () => laundry(peach, p('M39 60Q33 54 40 49T41 40M49 62Q43 55 50 49T51 39M59 58Q53 53 60 47')));
add('top load washer|top loading washing machine', () => cabinet(p('M18 28H78L71 11H25Z', cream)
  + r(27, 15, 42, 9, sky) + r(27, 32, 42, 8, moss) + p('M24 48V69H71M34 36H52')));
add('refrigerator|fridge|fridge freezer', () => feet() + r(20, 8, 56, 70, sage, 7) + p('M20 34H76M27 71H67') + l('M31 19V27M31 42V58', 5));
add('french door fridge|double door refrigerator', () => cabinet(p('M48 10V55M18 55H78') + l('M41 24V41M55 24V41M32 63H64', 4) + r(23, 24, 13, 21, sage), sky));
add('mini fridge|compact refrigerator|bar fridge', () => feet() + r(17, 22, 62, 54, peach, 10) + l('M26 35H52', 6) + p('M21 69H75M25 47V58'));
add('chest freezer|deep freezer|freezer', () => feet() + r(9, 31, 78, 45, sky) + r(8, 23, 80, 12, cream) + r(35, 29, 26, 9, wood) + p('M16 54H32M16 61H32M16 68H32') + c(71, 65, 4, gold));
add('wine fridge|wine cooler|beverage fridge', () => cabinet(r(24, 17, 46, 51, sky) + l('M30 25H63M24 37H70M24 50H70M24 62H70')
  + repeat([32, 45, 57], y => repeat([31, 45, 59], x => c(x, y, 4, wood))), moss));
const ovenDoor = () => r(24, 33, 48, 37, moss) + r(29, 45, 38, 19, sky) + l('M32 38H64M34 58H62');
add('oven|wall oven|built in oven', () => cabinet(panel() + ovenDoor(), sky));
add('stove|kitchen range|gas stove', () => feet() + r(12, 22, 72, 54, sage)
  + l('M17 22V14H37V22M59 22V14H79V22M27 18V9M69 18V9', 4) + ovenDoor()
  + repeat([20, 38, 58, 76], x => c(x, 28, 4, gold)));
add('dishwasher|dish washer', () => cabinet(panel() + r(31, 31, 34, 7, wood) + p('M26 47V66H70M18 70H78'), sky));
add('range hood|extractor hood|stove hood', () => r(34, 8, 28, 41, sky) + p('M34 34H62L87 61H9Z', cream) + r(9, 59, 78, 15, sage) + dots(67, 66) + p('M16 66H41M26 52H70'));
const ring = (x, y, size) => c(x, y, size, moss) + c(x, y, size - 5, sky) + c(x, y, size - 10, cream);
add('hot plate|electric burner|single burner', () => r(13, 21, 70, 58, wood, 8) + r(13, 12, 70, 55, sage, 8) + ring(48, 39, 23) + knob(49, 73));
add('double burner|two burner hot plate', () => r(7, 34, 82, 42, sage) + r(7, 25, 82, 39, cream) + ring(28, 44, 16) + ring(68, 44, 16) + knob(28, 70) + knob(68, 70));
add('induction cooktop|electric cooktop|hob', () => tilt(9, r(16, 13, 64, 65, moss)
  + repeat([33, 63], x => repeat([30, 58], y => c(x, y, 12, sky) + c(x, y, 7, sage))) + dots(48, 73)));
add('toaster oven|countertop oven', () => feet() + r(8, 19, 80, 56, peach) + r(13, 26, 50, 42, sky)
  + r(14, 28, 48, 8, cream) + p('M14 53H62M14 61H62M21 46L28 39') + repeat([31, 47, 63], y => knob(75, y)));
add('espresso machine|espresso maker', () => r(18, 16, 23, 61, moss) + r(14, 10, 62, 25, sage) + knob(28, 22)
  + r(41, 16, 25, 11, cream) + r(40, 35, 20, 10, wood) + l('M61 41H84M45 44V50M56 44V50', 5)
  + r(13, 71, 67, 10, moss) + r(58, 55, 15, 11, cream) + r(40, 53, 24, 18, gold) + p('M40 59H64M20 44L29 60'));
add('coffee grinder|burr grinder|electric coffee grinder', () => p('M20 15H75L62 40H35Z', sky) + r(18, 10, 59, 8, wood)
  + r(22, 35, 52, 46, sage, 9) + r(30, 54, 36, 21, cream) + knob(48, 45) + p('M40 61H56'));
add('manual coffee grinder|hand coffee grinder', () => r(23, 32, 50, 48, wood) + r(29, 48, 38, 25, peach) + c(48, 60, 4, gold)
  + e(48, 32, 25, 7, cream) + l('M48 32V19H75V12', 5) + e(75, 13, 9, 6, sage));
add('moka pot|stovetop espresso maker', () => p('M56 19H82V49H75V28H57Z', wood) + p('M9 18H67L57 49H30Z', sky)
  + p('M30 49H57L68 79H18Z', cream) + p('M27 18L35 49L28 79M53 18L50 49L57 79') + r(25, 45, 36, 8, moss) + r(32, 10, 20, 9, wood));
add('coffee urn|coffee percolator', () => feet() + r(7, 22, 82, 9, wood) + r(21, 19, 54, 57, sky, 10)
  + r(18, 15, 60, 9, moss) + r(38, 8, 20, 8, wood) + r(33, 49, 30, 11, gold) + p('M44 60V68H52V60M33 31V41M48 48V36H59'));
add('milk frother|frothing wand', () => tilt(34, l('M48 30V74', 4) + r(36, 7, 24, 45, moss, 12) + c(48, 20, 6, cream) + e(48, 78, 14, 8, sky) + e(48, 78, 7, 3, cream)));
add('immersion blender|stick blender|hand blender', () => tilt(36, r(43, 29, 10, 50, sky) + r(35, 5, 26, 47, sage, 12) + knob(48, 21)
  + p('M30 83Q31 69 48 69T66 83Z', cream) + p('M37 37H59M39 79V83M48 79V83M57 79V83')));
add('hand mixer|electric hand mixer|handheld mixer', () => r(24, 13, 45, 25, peach) + r(32, 20, 29, 12, cream)
  + r(14, 30, 68, 24, sage, 10) + p('M24 38H39M24 45H39') + repeat([49, 69], x => l(`M${x} 54V80`) + e(x, 71, 7, 10)));
add('hand egg beater|rotary egg beater', () => r(25, 9, 46, 13, wood) + l('M40 22V80M56 22V80M48 39H75', 4) + c(48, 39, 17, sky)
  + c(48, 39, 7, cream) + l('M48 39H74', 4) + c(74, 39, 6, gold) + e(39, 68, 8, 13) + e(57, 68, 8, 13));
add('panini press|sandwich press|contact grill', () => feet() + r(9, 51, 78, 23, moss) + r(12, 29, 72, 25, sage, 12)
  + p('M19 38V17H77V38', 'none', 5) + r(25, 12, 46, 10, wood) + knob(47, 63) + p('M31 38H64M31 45H64'));
add('electric skillet|electric frying pan', () => feet() + r(7, 41, 82, 10, wood) + r(14, 36, 68, 37, sage, 10)
  + p('M14 36Q48 9 82 36Z', sky) + r(36, 16, 24, 9, wood) + knob(48, 57) + dots(70, 57));
add('instant pot|multi cooker|electric pressure cooker', () => feet() + r(10, 24, 76, 15, moss) + r(17, 27, 62, 49, sky, 9) + r(15, 17, 66, 16, moss)
  + r(30, 9, 36, 12, wood) + r(28, 40, 40, 29, cream) + r(35, 45, 26, 10, sage) + dots(48, 62));
add('juicer|juice extractor|electric juicer', () => r(36, 8, 23, 20, sky) + r(17, 22, 59, 25, sage)
  + r(13, 41, 64, 34, peach, 9) + r(9, 71, 71, 10, wood) + knob(43, 56) + p('M60 36H82L87 47H77V43H60Z', sky) + l('M27 30V63'));
add('citrus juicer|lemon juicer|orange juicer', () => r(21, 34, 54, 45, sky, 9) + p('M12 33H82L72 48H25Z', sage)
  + p('M29 33Q48 -12 67 33Z', gold) + p('M48 11V32M42 14L37 32M54 14L59 32M30 55H46M30 62H39M30 69H46'));
add('ice cream maker|ice cream machine', () => r(16, 17, 64, 63, wood, 13) + r(21, 23, 54, 47, sky, 11)
  + l('M48 24V65M35 40L61 46M34 52L61 59', 4) + r(14, 17, 68, 13, sage) + r(27, 9, 42, 12, moss) + c(66, 74, 3, gold));
add('ice maker|countertop ice maker', () => r(16, 11, 64, 70, sky, 14) + r(25, 18, 46, 20, sage)
  + p('M17 45H79M32 32L40 24M43 32L51 24') + dots(48, 55) + r(31, 65, 34, 8, cream));
add('bread machine|bread maker|breadmaker', () => r(14, 20, 68, 60, cream, 15) + r(14, 13, 68, 25, peach, 11)
  + r(24, 18, 48, 13, sky) + r(24, 44, 48, 21, moss) + r(30, 49, 20, 10, cream) + c(61, 54, 5, gold));
add('dehydrator|food dehydrator', () => repeat([26, 37, 48, 59], y => r(15, y, 66, 11, sky) + p(`M24 ${y + 5}H72`))
  + r(13, 16, 70, 12, cream) + r(34, 9, 28, 9, wood) + r(11, 65, 74, 16, sage) + knob(48, 73));
add('sous vide|immersion circulator', () => tilt(31, r(37, 22, 22, 64, sky, 8) + r(32, 6, 32, 45, moss, 13)
  + c(48, 21, 10, cream) + dots(48, 39) + p('M42 67V79M48 67V79M54 67V79M62 32H70V62')));
add('vacuum sealer|food saver|food sealer', () => r(8, 23, 80, 34, sage, 9) + r(8, 39, 80, 17, wood)
  + r(25, 43, 46, 38, sky) + l('M13 43H83M25 50H71M32 58V73M38 58V67') + dots(64, 31));
add('popcorn maker|air popper', () => r(23, 38, 43, 43, clay, 12) + p('M20 22Q32 8 52 13L82 27V45L62 36V46H21Z', sky)
  + r(25, 9, 33, 10, gold) + p('M30 53V70M59 53V70') + c(45, 65, 6, cream));
add('deep fryer|electric deep fryer', () => r(12, 24, 65, 55, sky, 8) + r(12, 16, 65, 23, sage)
  + knob(25, 27) + r(38, 24, 30, 7, cream) + r(20, 46, 48, 25, moss) + r(41, 50, 47, 11, wood));
add('food steamer|electric steamer', () => r(14, 60, 68, 21, sage, 6) + knob(48, 70)
  + repeat([18, 39], (y, i) => r(18 - i * 2, y, 60 + i * 4, 21, sky, 7) + dots(48, y + 11))
  + p('M17 20Q48 5 79 20Z', cream) + r(36, 8, 24, 7, wood));
add('electric can opener', () => r(19, 73, 59, 8, wood) + r(25, 14, 29, 61, sage) + r(25, 12, 48, 24, cream)
  + c(61, 33, 9, sky) + c(61, 33, 3, wood) + l('M45 14H81M35 44V63', 4));


// Kitchen storage and pantry organizers
const jar = (lid, front, color = sky) => r(22, 23, 52, 57, color, 11) + lid + front;
const screwTop = () => r(25, 14, 46, 13, wood) + p('M30 20H66');
add('mason jar|canning jar|glass jar', () => jar(screwTop(), r(31, 36, 34, 30, cream, 9) + p('M38 43V57M26 71H69')));
add('cookie jar|biscuit jar', () => jar(p('M20 24Q48 2 76 24Z', peach) + c(48, 12, 6, gold), p('M23 40H73M23 64H73') + c(48, 52, 8, clay), cream));
add('airtight canister|clip top jar', () => jar(r(19, 14, 58, 13, sage), p('M18 22V35H78V22M31 44V68') + r(38, 23, 20, 19, gold)));
add('spice jar|spice bottle', () => r(29, 26, 38, 53, sky, 6) + r(30, 12, 36, 18, moss) + r(32, 40, 32, 24, cream) + p('M38 18V25M48 18V25M58 18V25'));
add('flour bin|flour canister', () => r(18, 22, 60, 58, cream) + r(14, 16, 68, 11, gold) + r(34, 9, 28, 8, wood) + r(24, 35, 14, 35, sky) + p('M25 43H33M25 52H30M25 61H33'));
add('coffee tin|coffee canister', () => r(22, 21, 52, 59, moss, 8) + e(48, 19, 26, 8, gold) + p('M23 34H73M23 68H73') + r(31, 41, 34, 19, peach));
add('bread box|bread bin', () => p('M9 71V45Q9 21 32 21H65Q87 21 87 45V71Z', wood) + r(8, 70, 80, 9, gold)
  + r(15, 28, 66, 42, peach, 13) + p('M18 37H78M16 46H80M16 55H80') + r(34, 55, 28, 8, moss));
add('lunch box|lunchbox', () => r(31, 13, 34, 23, wood) + r(37, 19, 22, 17, cream) + r(12, 30, 72, 48, sage, 10) + p('M12 46H84') + r(23, 39, 12, 15, gold) + r(61, 39, 12, 15, gold));
add('bento box|divided lunch box', () => tilt(-10, r(13, 22, 70, 53, wood) + r(13, 15, 70, 53, clay) + r(19, 21, 29, 41, cream) + r(53, 21, 24, 18, sage) + r(53, 44, 24, 18, sky)));
add('food storage containers|leftover containers|tupperware', () => repeat([54, 31, 9], (y, i) => r(14 + i * 6, y, 68 - i * 12, 26, sky, 7) + r(11 + i * 6, y, 74 - i * 12, 8, [sage, peach, gold][i])));
add('ice cube tray|ice tray', () => tilt(18, r(25, 12, 46, 67, sage) + repeat([17, 37, 57], y => r(30, y, 15, 15, sky) + r(51, y, 15, 15, sky))));
add('egg storage container|egg tray', () => tilt(-12, r(10, 28, 76, 45, sage) + repeat([40, 60], y => repeat([22, 39, 56, 73], x => e(x, y, 7, 9, cream)))));
add('zipper bags|ziplock bags|freezer bags', () => tilt(-12, r(22, 16, 52, 59, sky) + p('M22 25H74M22 31H74')) + r(25, 25, 56, 55, cream) + p('M26 33H80M26 38H80M31 49V69M39 51V63'));
const roll = (sheet, color) => p(sheet, color) + r(14, 20, 68, 28, cream, 12) + e(22, 34, 10, 14, wood) + e(22, 34, 5, 7, cream);
add('aluminum foil|aluminium foil|tin foil', () => roll('M26 41H82L70 77H9Z', sky) + p('M28 70L42 54M42 70L56 54'));
add('parchment paper|baking parchment|baking paper', () => roll('M26 41H82L77 69Q64 80 45 72T16 77Z', peach) + p('M31 55H72M29 63H56'));
add('paper towel roll|paper towels|kitchen roll', () => r(19, 18, 49, 61, cream, 12) + e(43, 18, 24, 10, peach) + e(43, 18, 10, 5, wood)
  + p('M53 34L82 26V69L53 78Z', cream) + p('M28 35V68M62 42V48M62 55V61'));
add('paper towel holder|kitchen roll holder', () => e(48, 73, 35, 9, wood) + r(44, 9, 8, 64, gold) + c(48, 13, 6, wood) + l('M24 40V74', 5) + c(24, 39, 4, sage));
add('napkin holder|napkin dispenser', () => p('M17 68L23 24L78 13V72Z', cream) + p('M22 42L74 24M45 40L76 32') + p('M13 76Q48 2 83 76Z', sage) + r(10, 72, 76, 8, wood));
add('dish rack|dish drainer|dish drying rack', () => repeat([25, 38, 51, 64], x => e(x, 38, 13, 24, cream)) + r(11, 48, 74, 26, sky) + l('M13 48V38M83 48V38M25 48V73M40 48V73M55 48V73M70 48V73') + r(7, 71, 82, 9, wood));
add('spice rack|spice organizer', () => r(14, 12, 68, 68, wood) + repeat([17, 48], y => repeat([20, 40, 60], (x, i) => r(x, y + 3, 16, 23, [sage, cream, peach][i]) + r(x, y, 16, 7, sky) + p(`M${x + 4} ${y + 16}h8`))));
add('wine rack|bottle rack', () => r(13, 20, 70, 59, wood) + p('M13 20L83 79M13 79L83 20') + repeat([27, 48, 69], x => c(x, 49, 9, moss) + c(x, 49, 4, cream)) + c(48, 30, 8, gold) + c(48, 68, 8, gold));
add('lazy susan|turntable organizer', () => e(48, 71, 24, 8, moss) + r(42, 42, 12, 29, wood) + e(48, 42, 39, 21, gold) + e(48, 36, 39, 21, peach) + e(48, 36, 32, 15, cream));
add('silverware organizer|cutlery tray|utensil tray', () => tilt(9, r(18, 12, 60, 66, wood) + repeat([24, 41, 58], x => r(x, 18, 13, 38, cream, 2)) + r(24, 61, 47, 11, sage)));
add('pot lid organizer|lid rack', () => repeat([26, 45, 64], x => e(x, 47, 14, 28, sky) + c(x - 6, 47, 6, wood)) + r(12, 67, 72, 12, sage) + l('M24 67V53M46 67V53M69 67V53'));

// Seating, beds and household furniture
const legs = () => p('M20 50H29L23 81H15ZM67 50H76L81 81H73Z', wood);
const seat = () => r(14, 44, 68, 16, sage, 7);
const pedestal = () => r(42, 45, 12, 28, sky) + e(48, 76, 26, 5, wood);
add('ottoman|footstool|footrest', () => legs() + r(11, 26, 74, 36, peach, 13) + r(11, 26, 74, 20, clay, 9) + dots(48, 37));
add('pouf|floor pouf', () => e(48, 51, 37, 29, sage) + e(48, 51, 22, 29, moss) + e(48, 29, 24, 10, cream) + p('M48 38V79'));
add('bean bag chair|beanbag|bean bag', () => p('M10 62Q16 24 47 10Q64 8 77 39Q102 80 48 80Q8 80 10 62Z', peach) + p('M17 68Q31 62 35 33Q39 54 75 51M47 11Q70 25 63 49'));
add('bench|wooden bench|indoor bench', () => legs() + r(7, 35, 82, 16, wood) + p('M12 42H84M22 66H74', 'none', 4));
add('storage bench|shoe bench', () => feet() + r(9, 35, 78, 38, wood) + r(7, 25, 82, 16, sage, 7) + r(15, 45, 30, 22, cream) + r(51, 45, 30, 22, cream) + p('M25 51H35M61 51H71'));
add('rocking chair|rocker chair', () => l('M13 69Q48 91 83 69M22 17L39 72M65 51L75 72M23 20L43 23', 5) + p('M13 14H33L44 49H26Z', wood) + r(24, 47, 51, 13, peach) + p('M24 34H64V48M35 58L25 74', 'none', 4));
add('office chair|swivel chair|desk chair', () => wheels() + l('M48 51V69H26M48 69H70M16 40V51H80V40', 4) + r(24, 9, 48, 41, moss, 12) + r(30, 15, 36, 26, sage, 11) + seat());
add('recliner|reclining chair', () => feet() + p('M18 54L8 20Q8 10 23 13L47 44H66L74 71H26Z', moss) + r(19, 39, 50, 17, sage, 8) + p('M53 56L67 52L87 72L72 80Z', sage) + c(35, 61, 6, gold));
add('chaise lounge|chaise longue|day lounger', () => feet() + p('M16 71V25Q16 14 27 18Q39 22 38 47H77Q89 47 86 66L79 73Z', peach) + p('M24 28Q35 38 31 57H81') + c(44, 42, 10, cream));
add('sectional sofa|sectional|corner couch', () => feet() + r(9, 23, 78, 44, sage, 12) + r(12, 39, 24, 39, moss) + r(37, 42, 43, 18, cream) + p('M35 23V40M58 23V60M15 52H34') + r(77, 35, 11, 30, moss));
add('futon|sofa bed|sleeper sofa', () => legs() + p('M12 47L19 15H77L84 47Z', gold) + r(9, 45, 78, 17, peach) + p('M20 29H77M35 16V45M59 16V45M23 62L71 76M73 62L25 76'));
add('vanity stool|piano stool', () => pedestal() + r(16, 32, 64, 20, peach, 9) + p('M18 42H78M38 57H58M38 63H58'));
add('step stool|kitchen step stool', () => p('M20 79V24H60V52H79V79H68V63H32V79Z', wood) + r(15, 18, 52, 13, gold) + r(31, 48, 53, 14, peach) + p('M28 36V48M43 54H73'));
add('ladder back chair|ladderback chair', () => legs() + l('M24 46V10M72 46V10M24 16H72M24 28H72M24 40H72', 6) + seat());
add('bunk bed|bunk beds', () => l('M14 11V80M82 11V80', 6) + repeat([23, 58], y => r(14, y, 68, 16, sage) + r(16, y - 7, 22, 8, cream)) + l('M57 15V80M75 15V80M57 30H75M57 46H75M57 62H75', 4));
add('loft bed|raised bed frame', () => l('M14 11V80M82 11V80', 6) + r(14, 22, 68, 16, sage) + r(16, 14, 22, 8, cream) + l('M57 15V80M75 15V80M57 30H75M57 46H75M57 62H75', 4) + r(16, 55, 41, 10, wood) + r(17, 64, 15, 13, peach));
add('canopy bed|four poster bed', () => l('M13 15V81M83 15V81M13 15H83', 5) + p('M13 12H83V46L65 27H31L13 46Z', peach) + r(13, 50, 70, 21, wood) + r(13, 50, 70, 12, cream) + r(23, 42, 24, 10, sage));
add('daybed|day bed', () => feet() + r(14, 30, 68, 43, wood) + r(18, 37, 60, 21, sky) + r(16, 51, 64, 14, cream) + r(9, 27, 11, 47, wood) + r(76, 27, 11, 47, wood) + c(31, 43, 11, peach));
add('mattress|twin mattress|queen mattress', () => p('M9 44L60 19L87 41V58L37 80L9 63Z', cream) + p('M9 44L60 19L87 41L37 65Z', sky) + p('M37 65V80M20 39L47 60M36 31L63 52M18 52L69 26M28 59L79 35'));
add('headboard|upholstered headboard', () => l('M20 53V80M76 53V80', 7) + p('M12 58V25Q48 3 84 25V58Z', peach) + p('M20 52V30Q48 13 76 30V52Z', cream) + repeat([33, 48, 63], x => c(x, 39, 3, wood)));
add('box spring|mattress foundation', () => r(9, 27, 78, 47, wood) + r(14, 32, 68, 36, cream) + repeat([24, 40, 56, 72], x => p(`M${x - 6} 37l12 8l-12 8l12 9`)) + r(8, 21, 80, 11, sage));
add('bed slats|slatted bed base', () => tilt(9, r(22, 13, 52, 65, wood) + repeat([17, 29, 41, 53, 65], y => r(16, y, 64, 9, peach, 2))));
add('coffee table|low table', () => legs() + r(12, 60, 72, 10, wood) + p('M8 35L21 22H75L88 35V49H8Z', peach) + p('M9 36H87M31 29H61'));
add('round table|pedestal table', () => pedestal() + r(40, 25, 16, 33, wood) + e(48, 34, 39, 14, wood) + e(48, 27, 39, 14, gold));
add('console table|entryway table|sofa table', () => l('M17 35V80M79 35V80M17 70H79', 5) + r(11, 22, 74, 24, peach) + r(7, 16, 82, 11, wood) + p('M48 27V46') + c(28, 37, 3, gold) + c(68, 37, 3, gold));
add('nesting tables|stacking tables', () => repeat([15, 30, 45], (y, i) => p(`M${11 + i * 10} 78V${y}H${85 - i * 10}V78`, 'none', 5) + r(8 + i * 10, y, 80 - i * 20, 10, [gold, sage, peach][i])));
add('hall tree|entryway organizer', () => r(20, 10, 56, 66, wood) + r(26, 22, 44, 37, cream) + l('M35 22V35H30M58 22V35H53') + r(14, 56, 68, 24, sage) + r(10, 53, 76, 9, wood) + p('M38 69H58'));
add('shoe rack|shoe organizer', () => l('M16 17V80M80 17V80', 5) + repeat([27, 47, 67], y => r(11, y, 74, 8, wood)) + p('M24 46V34H36L46 39V46ZM49 66V53H59L71 59V66Z', sky));
add('corner shelf|corner shelving unit', () => l('M16 31V80M48 9V66M80 31V80', 4) + repeat([12, 34, 56], y => p(`M12 ${y + 18}L48 ${y}L84 ${y + 18}Z`, gold)));
add('floating shelves|wall shelves', () => repeat([20, 43, 66], y => r(10, y, 76, 9, wood) + p(`M15 ${y + 9}v10l11 -10M81 ${y + 9}v10l-11 -10`, sage)));
add('cube organizer|cube shelf|cubby shelf', () => r(14, 13, 68, 68, wood) + repeat([19, 50], (y, i) => r(19, y, 27, 26, i ? cream : sage) + r(50, y, 27, 26, i ? peach : cream)) + p('M27 26H38M58 57H69'));
add('filing cabinet|file cabinet', () => r(23, 10, 50, 71, moss) + repeat([15, 36, 57], y => r(28, y, 40, 18, sky) + r(38, y + 4, 20, 8, cream, 2)));
add('sideboard|buffet cabinet|credenza', () => feet() + r(10, 26, 76, 45, wood) + r(14, 30, 22, 37, peach) + r(60, 30, 22, 37, peach) + r(39, 30, 18, 37, cream) + p('M39 43H57M39 55H57M30 43V54M66 43V54'));
add('china cabinet|display cabinet|hutch', () => cabinet(r(23, 14, 50, 38, sky) + p('M48 14V52M23 33H73') + r(23, 56, 50, 15, peach) + p('M48 56V71M37 64H41M55 64H59'), wood));
add('tv stand|media console|entertainment center', () => feet() + r(8, 33, 80, 40, wood) + r(14, 39, 68, 13, cream) + r(14, 56, 30, 12, sage) + r(52, 56, 30, 12, sage) + p('M42 39V52M23 62H35M61 62H73'));
add('bar cart|serving cart|drinks trolley', () => wheels() + l('M16 69V16H30M80 69V24', 4) + r(14, 25, 68, 12, gold) + r(14, 59, 68, 12, wood) + p('M24 59V50L27 42H33L36 50V59ZM51 59V45H64V59Z', sage));


// Lighting
const lampBase = () => r(23, 72, 50, 9, wood);
const ceiling = () => r(33, 10, 30, 8, wood) + l('M48 18V41', 4);
const bulb = (x, y) => c(x, y, 9, gold) + p(`M${x - 4} ${y}l4 5l4 -5`);
const flame = (x, y) => p(`M${x} ${y}q-13 -2 0 -19q13 17 0 19Z`, gold);
add('desk lamp|task lamp', () => lampBase() + l('M39 73L18 44L50 18L62 30', 5) + c(18, 44, 7, wood) + c(50, 18, 6, clay) + bulb(66, 43) + p('M42 49Q39 26 65 24L83 44Z', sage));
add('bankers lamp|library lamp', () => lampBase() + l('M48 72V24M24 24V42H72V24', 5) + r(15, 13, 66, 23, moss, 9) + l('M66 41V58') + c(66, 61, 4, gold));
add('arc lamp|arched floor lamp', () => r(9, 73, 38, 8, wood) + l('M26 73Q17 12 48 12Q69 11 69 35', 5) + bulb(69, 55) + p('M50 53Q52 27 69 27T88 53Z', gold));
add('tripod lamp|tripod floor lamp', () => l('M48 35L24 80M48 35L72 80M48 35V77', 5) + p('M28 12H68L77 43H19Z', cream) + p('M22 35H74M37 12L34 35M59 12L62 35'));
add('pendant light|pendant lamp', () => ceiling() + bulb(48, 67) + p('M15 62Q17 35 48 35T81 62Z', sage) + r(12, 58, 72, 8, cream) + p('M30 49Q33 44 41 42'));
add('chandelier|hanging chandelier', () => ceiling() + l('M17 43Q17 64 48 64T79 43M48 34V73', 5) + c(48, 72, 5, gold) + repeat([17, 48, 79], (x, i) => bulb(x, i === 1 ? 49 : 32) + r(x - 8, i === 1 ? 55 : 39, 16, 8, peach)));
add('wall sconce|wall lamp', () => r(17, 15, 17, 63, wood) + l('M27 56H56V37', 6) + bulb(56, 42) + p('M42 12H71L82 39H33Z', cream) + p('M36 31H79'));
add('ceiling light|flush mount light', () => r(27, 16, 42, 15, wood) + p('M10 36Q12 71 48 71T86 36Z', cream) + r(8, 28, 80, 12, moss) + c(48, 72, 5, gold) + p('M24 48Q29 56 40 59'));
add('track lights|track lighting', () => r(7, 18, 82, 10, wood) + repeat([21, 49, 77], x => l(`M${x} 28V45`, 4) + g(`rotate(18 ${x} 48)`, bulb(x, 67) + r(x - 10, 36, 20, 25, sage))));
add('paper pendant lamp|paper lamp', () => ceiling() + r(36, 70, 24, 11, wood) + e(48, 47, 32, 29, peach) + e(48, 47, 17, 29, gold) + p('M20 33H76M16 47H80M19 61H77'));
add('lamp shade|lampshade', () => p('M27 23H69L85 66Q48 84 11 66Z', cream) + e(48, 23, 21, 7, peach) + p('M35 29L28 72M48 30V75M61 29L68 72M14 58Q48 74 82 58'));
add('light bulb|light bulbs|led bulb', () => p('M37 61C37 49 21 48 21 30A27 24 0 0 1 75 30C75 48 59 49 59 61Z', gold) + r(35, 59, 26, 20, sky) + p('M37 66H59M37 73H59M44 59L39 36L48 42L57 36L52 59'));
add('floodlight|outdoor flood light', () => lampBase() + l('M48 73V57M14 38V65H82V38', 5) + r(19, 13, 58, 45, moss) + r(24, 18, 48, 35, cream) + c(48, 36, 13, gold) + dots(48, 36));
add('night light|plug in night light', () => r(25, 37, 46, 43, sage, 10) + c(48, 32, 24, cream) + p('M48 14Q24 35 54 48Q67 42 66 31Q53 41 48 14Z', gold) + r(40, 63, 16, 8, wood));
add('lava lamp', () => lampBase() + p('M35 10H61L68 59L58 64L65 73H31L38 64L28 59Z', sky) + p('M34 22H62M29 58H67M38 64H58') + c(42, 35, 8, clay) + e(54, 48, 7, 9, peach));
add('candlestick|taper candle holder', () => lampBase() + p('M34 74Q48 56 35 40H61Q48 56 62 74Z', gold) + r(28, 33, 40, 9, wood) + r(40, 9, 16, 24, cream) + c(48, 56, 7, gold));
add('candle|pillar candle', () => flame(48, 26) + r(25, 32, 46, 47, cream, 8) + e(48, 32, 23, 6, peach) + p('M48 26V33M26 46Q36 56 39 43Q48 60 54 42Q62 52 70 44'));
add('tea lights|tealights|votive candles', () => repeat([27, 68, 48], (x, i) => g(`translate(${x} ${i === 2 ? 65 : 39})`, r(-18, 0, 36, 16, sky) + e(0, 0, 18, 7, cream) + flame(0, -2))));
add('reed diffuser|oil diffuser sticks', () => l('M48 47L21 13M48 47L40 9M48 47L65 9M48 47L78 24', 4) + r(24, 41, 48, 39, sky, 10) + r(34, 34, 28, 11, wood) + p('M24 56Q48 64 72 56V69Q72 80 61 80H35Q24 80 24 69Z', gold));
add('candle warmer|wax warmer', () => p('M19 26H77L65 48L77 78H19L31 48Z', sage) + e(48, 26, 29, 9, cream) + p('M33 78V65Q48 44 63 65V78Z', wood) + flame(48, 73) + dots(48, 42));

// Decor, window treatments and wall storage
const clock = (x, y, radius) => c(x, y, radius, cream) + l(`M${x} ${y - radius + 6}V${y}l9 5`) + c(x, y, 3, wood);
add('wall clock|clock', () => c(48, 46, 35, moss) + clock(48, 46, 29) + l('M22 46H27M69 46H74M48 66V72'));
add('alarm clock|bedside clock', () => legs() + tilt(-28, e(48, 13, 14, 7, gold)) + tilt(28, e(48, 13, 14, 7, gold)) + c(48, 48, 29, clay) + clock(48, 48, 23));
add('pendulum clock|grandfather clock', () => r(24, 14, 48, 65, wood) + p('M17 20L48 7L79 20Z', gold) + clock(48, 35, 15) + l('M48 51V63') + c(48, 66, 8, gold));
add('mantel clock|mantle clock', () => p('M12 73V45H23Q23 17 48 17T73 45H84V73Z', wood) + clock(48, 44, 19) + r(9, 70, 78, 10, gold));
add('hourglass|sand timer', () => r(20, 10, 56, 10, wood) + r(20, 70, 56, 10, wood) + p('M26 20H70Q70 36 52 45Q70 56 70 70H26Q26 56 44 45Q26 36 26 20Z', sky) + p('M31 32H65L48 45ZM28 69L48 53L68 69Z', gold));
add('picture frame|photo frame|picture frames', () => r(17, 10, 62, 70, wood) + r(23, 16, 50, 58, cream) + r(29, 22, 38, 46, sky) + p('M29 58L46 41L52 51L61 45L67 52V68H29Z', sage) + c(56, 33, 6, gold));
add('collage frame|multi photo frame', () => r(8, 17, 80, 59, wood) + r(14, 23, 33, 47, sky) + r(51, 23, 31, 21, cream) + r(51, 49, 31, 21, peach) + c(30, 39, 8, cream) + p('M14 67L29 50L47 65'));
add('full length mirror|standing mirror|floor mirror', () => l('M20 29V80M76 29V80M20 44H76', 5) + r(25, 9, 46, 66, wood, 18) + r(31, 15, 34, 54, sky, 14) + p('M38 39L54 23M38 53L59 32'));
add('makeup mirror|tabletop mirror|shaving mirror', () => pedestal() + c(48, 33, 26, sage) + c(48, 33, 20, sky) + p('M37 35L50 22M43 44L60 27'));
add('jewelry box|jewellery box', () => r(17, 12, 62, 40, wood) + r(24, 18, 48, 28, sky) + r(11, 47, 74, 31, clay) + p('M11 58H85M35 39L46 27M45 38L58 25') + r(41, 53, 14, 14, gold));
add('jewelry stand|necklace holder', () => lampBase() + l('M48 73V10M17 20H79M27 42H69', 5) + p('M21 21Q48 98 75 21M33 22Q48 67 63 22') + c(48, 60, 6, gold));
add('key holder|key rack', () => r(10, 18, 76, 26, wood) + repeat([24, 48, 72], x => p(`M${x} 31v18h-8v-7`, 'none', 4)) + c(44, 53, 8, gold) + l('M44 62V78H56M44 71H51', 5));
add('magazine rack|magazine holder', () => p('M20 55L11 21L37 13L46 37L56 12L83 23L70 60Z', cream) + p('M19 29L32 24M61 23L74 28M63 30L75 35') + p('M8 36L48 50L88 36L76 78H20Z', wood) + l('M22 42L29 66M74 42L67 66'));
add('bookends|book ends', () => p('M11 77V24Q32 44 32 65H64Q64 44 85 24V77Z', gold) + r(31, 13, 16, 53, moss) + r(47, 22, 16, 44, peach) + p('M31 23H47M31 55H47M47 31H63'));
add('curtains|drapes|curtain panels', () => l('M9 15H87', 5) + p('M13 16H43L30 50L39 79H12ZM83 16H53L66 50L57 79H84Z', sage) + p('M27 16L22 50L27 79M69 16L74 50L69 79M13 50H30M66 50H83'));
add('curtain rod|drapery rod', () => tilt(-35, r(7, 39, 82, 11, gold) + c(9, 44, 7, wood) + c(87, 44, 7, wood) + repeat([24, 38, 52, 66], x => e(x, 48, 5, 13, 'none'))));
add('window blinds|venetian blinds|blinds', () => r(10, 11, 76, 13, wood) + repeat([24, 34, 44, 54, 64], y => r(17, y, 58, 9, cream)) + p('M27 24V73M65 24V73M83 24V74') + c(83, 76, 4, gold));
add('roller shade|roller blind|blackout shade', () => r(17, 19, 62, 43, sage) + r(10, 12, 76, 13, wood) + r(14, 55, 68, 11, gold) + p('M48 66V74M24 31V47') + c(48, 77, 4, wood));
add('room divider|folding screen|privacy screen', () => p('M9 20L35 10L61 20L87 10V71L61 81L35 71L9 81Z', peach) + p('M35 10V71L61 81V20Z', cream) + p('M9 35L35 25L61 35L87 25M9 67L35 57L61 67L87 57M22 28V62M48 30V62M74 30V61'));
add('doormat|door mat|welcome mat', () => tilt(-14, r(11, 23, 74, 49, wood) + r(16, 28, 64, 39, gold) + repeat([26, 36, 46, 56, 66], x => l(`M${x} 36v22`, 4))));


// Cleaning, laundry and disposal
const pole = () => p('M43 64L58 9H65L51 64Z', wood) + p('M54 25H61');
add('mop|string mop|floor mop', () => pole() + p('M37 49H54L73 76Q59 84 46 76T18 77Z', cream) + r(34, 47, 24, 10, moss) + p('M39 57L28 74M44 57L40 74M49 57L53 77M55 58L63 76'));
add('flat mop|microfiber mop|dust mop', () => pole() + p('M18 57H81L87 77H9Z', sky) + r(14, 68, 69, 11, sage) + r(34, 53, 25, 11, moss));
add('push broom|garage broom', () => pole() + r(11, 53, 74, 13, wood) + p('M13 65H83L87 80H9Z', gold) + repeat([19, 31, 43, 55, 67, 79], x => l(`M${x} 66l-2 12`, 2)));
add('floor squeegee|long handled squeegee', () => pole() + r(9, 62, 78, 10, sky) + r(9, 72, 78, 7, moss) + p('M32 62L47 51L62 62Z', sage));
add('window squeegee|squeegee', () => insetTilt(-16, r(40, 25, 16, 53, wood, 7) + r(13, 16, 70, 13, sage) + r(11, 10, 74, 8, moss) + p('M23 29L48 47L73 29Z', sky) + c(48, 69, 3, cream)));
add('hand broom|dust brush|whisk broom', () => insetTilt(22, r(18, 23, 67, 14, wood, 7) + p('M20 37H56L64 77H13Z', gold) + p('M17 50H59M28 50L24 77M38 50V77M47 50L53 77')));
add('dish brush|dishwashing brush', () => insetTilt(25, r(41, 12, 14, 74, sage, 7) + r(23, 12, 27, 29, wood) + p('M22 14L8 15V42L22 39Z', gold) + p('M9 19H22M9 27H22M9 35H22') + c(48, 78, 2, cream)));
add('drain brush|sink drain brush', () => p('M17 71Q19 47 34 40Q53 31 56 23L64 14', 'none', 5) + p('M49 22L69 8Q81 9 79 18L58 34Z', wood) + repeat([20, 28, 36, 44], (x, i) => g(`translate(${x} ${[67, 57, 48, 40][i]}) rotate(${[8, 22, 35, 45][i]})`, r(-13, -3, 26, 6, sage))));
add('toilet brush|toilet brush holder', () => r(45, 13, 8, 56, wood) + r(40, 8, 18, 20, sage, 7) + e(49, 54, 17, 20, cream) + p('M28 49H70L65 79H33Z', sky) + p('M31 58H68M39 66V72'));
add('plunger|toilet plunger|sink plunger', () => r(43, 9, 10, 55, wood) + p('M21 74Q23 50 40 50V43H56V50Q73 50 75 74Z', clay) + r(15, 70, 66, 10, peach) + p('M31 64Q33 58 39 57'));
add('lint roller|lint brush', () => tilt(32, r(42, 41, 12, 44, wood, 6) + r(32, 9, 32, 47, cream, 8) + e(48, 12, 16, 6, sky) + p('M33 29L62 17M33 45L63 33') + c(48, 76, 2, cream)));
add('robot vacuum|robotic vacuum', () => e(48, 49, 39, 31, moss) + e(48, 42, 39, 30, sage) + p('M12 33Q48 54 84 33M16 58Q48 71 80 58') + e(48, 31, 13, 10, cream) + c(48, 31, 4, gold));
add('stick vacuum|cordless vacuum', () => l('M36 69L61 16H82', 6) + p('M49 12H70L59 42L37 35Z', sage) + p('M40 25L62 33L55 50L34 42Z', sky) + p('M17 65H55L68 79H8Z', moss) + c(64, 19, 8, gold));
add('handheld vacuum|hand vacuum|dustbuster', () => p('M12 74L30 38Q39 19 51 19H81Q91 19 83 38L70 62Z', sage) + p('M11 75L30 38L51 64Z', sky) + p('M51 29H76L70 39H44Z', cream) + p('M46 49H66M52 55H63'));
add('cleaning caddy|supply caddy', () => r(16, 30, 64, 46, sage) + r(9, 41, 78, 38, moss, 9) + r(41, 14, 14, 65, wood) + r(24, 13, 48, 13, gold) + p('M16 49H36M59 49H79'));
add('rubber gloves|cleaning gloves|dishwashing gloves', () => repeat([10, 51], x => g(`translate(${x} 0)`, p('M6 76V53L0 34Q2 26 9 33V18Q12 10 16 18V12Q20 6 23 12L25 17Q30 12 31 21L36 31L31 55V76Z', gold) + r(4, 60, 30, 17, sage) + p('M15 21V35M23 18V34'))));
add('microfiber cloth|cleaning cloths|dust cloth', () => tilt(-12, r(18, 24, 61, 49, sage) + p('M17 23H77L62 60L16 67Z', sky) + p('M72 23L63 34L61 60M24 28H54M24 33H47')));
add('scouring pads|scrub pads|steel wool', () => e(48, 54, 37, 22, moss) + e(48, 40, 34, 21, sage) + repeat([27, 42, 57], x => p(`M${x} 29q-15 16 1 18t6 -12q-13 -6 -4 15`, 'none', 2)));
add('trash bags|garbage bags|bin bags', () => p('M35 27L23 9L47 15L67 9L59 29Q93 65 74 77Q46 84 20 77Q4 55 35 27Z', moss) + r(30, 22, 34, 9, gold) + p('M36 36Q24 50 25 65M54 35L66 56M47 36V46'));
add('recycling bin|recycle bin', () => wheels() + p('M17 25H79L72 69H24Z', sky) + r(11, 18, 74, 13, sage) + r(35, 10, 26, 10, wood) + p('M43 39H50L57 49M58 43L57 50L50 48M58 55L52 62H39L44 57M34 56L37 46H43M37 46L32 48', 'none', 3));
add('kitchen compost pail|countertop compost bin', () => p('M18 41Q19 6 48 9T78 41', 'none', 4) + r(20, 35, 56, 44, moss, 10) + r(14, 28, 68, 12, cream) + dots(48, 50) + dots(48, 61) + r(39, 21, 18, 8, gold));
add('pedal bin|step trash can', () => r(22, 26, 52, 51, sky, 11) + r(19, 15, 58, 16, moss, 8) + r(33, 68, 30, 13, wood) + p('M30 39V60M36 39V52M21 23H75'));
const pump = () => l('M48 27V12H70V17', 5) + r(36, 18, 24, 12, wood);
const dispenser = (color, front) => r(24, 28, 48, 52, color, 13) + pump() + front;
add('soap dispenser|liquid soap dispenser', () => dispenser(sage, r(32, 42, 32, 25, cream) + p('M48 47Q34 62 48 62T48 47Z', sky)));
add('dish soap|washing up liquid', () => p('M25 76Q17 67 30 42L37 25H59L66 42Q79 67 71 76Z', gold) + r(37, 15, 22, 12, moss) + r(42, 8, 12, 8, wood) + c(48, 56, 12, cream) + c(60, 43, 5, sky));
add('laundry detergent|laundry soap', () => p('M16 69V30L24 20H56Q79 20 79 44V69Q79 79 66 79H29Q16 79 16 69Z', sky) + r(22, 10, 31, 13, moss) + r(56, 31, 14, 29, cream, 7) + c(36, 51, 14, gold) + p('M17 70H78'));
add('fabric softener|fabric conditioner', () => r(24, 26, 48, 54, peach, 15) + r(30, 14, 36, 15, moss) + r(37, 8, 22, 9, cream) + p('M24 48Q49 37 72 48V64Q48 74 24 64Z', cream));
add('bleach|chlorine bleach', () => p('M19 78V45L28 24H48L69 36L76 78Z', cream) + r(27, 12, 23, 13, clay) + p('M54 36L65 42V56H54Z', sky) + r(23, 48, 26, 21, gold));
add('clothes hanger|hangers|coat hangers', () => p('M35 22Q35 11 47 11Q62 11 58 24L48 32V39', 'none', 4) + p('M48 37L87 64V74H9V64Z', wood) + p('M48 47L73 65H23Z', cream));
add('clothespins|clothes pegs|clothespin', () => repeat([33, 62], x => g(`rotate(20 ${x} 47)`, r(x - 9, 12, 18, 67, peach) + p(`M${x} 12v67`) + c(x, 43, 6, sky) + c(x, 59, 4, cream))));
add('clothesline|washing line', () => repeat([32, 24, 16, 8], radius => c(43, 43, radius, radius === 8 ? cream : sage)) + p('M42 76Q74 89 82 61V34', 'none', 4) + r(77, 16, 10, 22, wood));
add('garment rack|clothing rack|clothes rail', () => wheels() + l('M17 68V14H79V68M12 68H84', 5) + p('M35 20Q42 8 48 18L43 30L63 44H22L43 30M52 20L61 30L75 44H65'));
add('laundry bag|mesh wash bag|delicates bag', () => p('M15 73L25 26L35 18H63L72 26L82 73Q46 84 15 73Z', sky) + r(30, 10, 36, 15, sage) + p('M22 45H76M19 61H79M34 28L28 76M48 27V79M62 28L68 76M23 25Q8 20 17 10T31 18'));
add('lint brush for clothes|garment brush', () => tilt(38, r(39, 22, 18, 64, wood) + r(27, 7, 42, 52, sage, 14) + r(33, 13, 30, 40, peach, 10) + p('M39 25H57M39 33H57M39 41H57')));
add('garment steamer|clothes steamer|fabric steamer', () => r(31, 23, 30, 52, sage, 14) + r(18, 55, 48, 26, sky) + p('M30 43L24 10H67Q82 10 78 39L59 44Z', cream) + r(20, 10, 13, 37, moss) + p('M40 23H62M41 31H52M11 15L7 10M12 26H7M12 36L7 42'));

// Bath and vanity
add('toilet paper|toilet roll|bath tissue', () => r(15, 30, 56, 49, cream, 11) + e(43, 30, 28, 13, peach) + e(43, 30, 13, 6, wood) + p('M52 45L82 38V70L52 78Z', cream) + p('M62 50V56M62 63V69M24 49V68'));
add('tissue box|facial tissues|tissues', () => r(10, 39, 76, 40, sage) + p('M10 51L27 36H68L86 51Z', cream) + r(24, 42, 48, 7, wood) + p('M34 45L21 14L40 22L54 10L68 19L61 45Z', sky) + p('M40 22L45 36M16 68H80'));
add('bath mat|bathroom rug', () => tilt(-11, r(12, 24, 72, 48, sky, 11) + r(19, 31, 58, 34, cream) + repeat([31, 42, 53, 64], x => l(`M${x} 38v20`, 4))));
add('shower curtain|shower liner', () => l('M11 13H85', 4) + r(17, 21, 62, 58, sky) + repeat([24, 40, 56, 72], x => e(x, 18, 3, 9, cream) + p(`M${x} 36v34`)) + p('M17 66H79'));
add('shower caddy|shower organizer', () => p('M38 17Q48 1 57 15L48 29V72M20 31V72H76V31', 'none', 4) + repeat([32, 59], y => r(14, y, 68, 19, sky) + p(`M21 ${y + 8}h54M30 ${y}v19M66 ${y}v19`)));
add('handheld shower|handheld shower head', () => tilt(38, r(40, 32, 16, 54, sky, 7) + c(48, 26, 21, sage) + c(48, 26, 15, cream) + holes() + r(43, 67, 10, 8, moss)));
add('bath towel|bath towels|towel', () => r(21, 19, 57, 60, peach) + r(17, 12, 54, 61, cream) + l('M17 57H71M17 64H71M24 19V47') + p('M21 72V79M31 72V79M41 72V79M51 72V79M61 72V79'));
add('towel rack|towel bar', () => r(9, 17, 78, 12, wood) + r(28, 14, 40, 65, sage) + r(27, 14, 40, 52, cream) + p('M27 50H67M27 57H67M36 25V39'));
add('soap dish|soap tray', () => e(48, 55, 38, 22, sage) + e(48, 49, 36, 20, sky) + repeat([32, 48, 64], x => e(x, 49, 4, 13, cream)));
add('bar soap|soap bar|bath soap', () => tilt(-16, r(14, 30, 68, 42, clay, 15) + r(14, 21, 68, 40, peach, 15) + e(48, 41, 21, 11, cream) + c(68, 15, 6, sky) + c(81, 23, 4, sky)));
add('shampoo|shampoo bottle', () => r(26, 22, 44, 59, sage, 13) + r(34, 9, 28, 15, gold) + r(34, 37, 28, 28, cream, 9) + p('M35 17H61M41 47H55M41 54H50'));
add('body wash|shower gel', () => dispenser(peach, e(48, 55, 17, 18, cream) + c(44, 58, 5, sky) + c(54, 49, 4, sky)));
add('bath sponge|loofah', () => e(48, 23, 16, 14, 'none') + repeat([0, 60, 120, 180, 240, 300], a => g(`rotate(${a} 48 50)`, e(48, 32, 18, 14, sage))) + c(48, 50, 15, sky) + c(48, 50, 7, cream));
add('toothbrush|toothbrushes', () => tilt(37, r(37, 6, 11, 80, sage) + r(34, 44, 17, 43, moss, 7) + r(47, 8, 19, 28, cream) + p('M48 15H64M48 22H64M48 29H64M42 53V76')));
add('toothpaste|tube of toothpaste', () => insetTilt(33, p('M27 9H69L61 64L55 75H41L35 64Z', cream) + r(27, 8, 42, 8, sky) + r(39, 73, 18, 13, moss) + p('M31 28Q44 40 66 29L62 53Q48 60 35 50Z', sage)));
add('toothbrush holder|toothbrush cup', () => r(24, 30, 48, 49, sage, 9) + e(48, 30, 24, 13, cream) + repeat([36, 48, 60], x => c(x, 30, 4, moss)) + p('M24 52H72M24 60H72'));
add('hair dryer|blow dryer|hairdryer', () => tilt(14, r(40, 32, 20, 48, wood) + p('M12 15L69 21V44L12 51Z', peach) + c(63, 33, 21, clay) + c(63, 33, 13, sky) + p('M57 26V40M63 24V42M69 26V40M41 61H59')));
add('hair brush|hairbrush|paddle brush', () => tilt(35, r(39, 34, 18, 51, gold, 7) + r(28, 6, 40, 52, wood, 14) + r(33, 12, 30, 40, peach, 10) + dots(48, 21) + dots(48, 32) + dots(48, 43)));
add('comb|hair comb', () => tilt(-30, r(13, 25, 70, 14, gold) + repeat([16, 23, 30, 37, 44, 51, 58, 65, 72, 79], x => l(`M${x} 39v26`, 4))));
add('bathroom scale|weighing scale', () => r(13, 17, 70, 63, sky, 13) + r(34, 23, 28, 15, cream) + p('M48 37L54 28') + e(30, 57, 8, 15, sage) + e(66, 57, 8, 15, sage));


// Pet supplies
const cageBars = () => repeat([28, 38, 48, 58, 68], x => p(`M${x} 26V69`));
add('dog collar|pet collar', () => e(48, 43, 38, 24, clay) + e(48, 36, 30, 13, cream) + p('M11 45Q48 70 85 45') + r(35, 49, 26, 18, gold) + c(48, 73, 8, wood));
add('cat collar|kitten collar', () => e(48, 41, 35, 24, sage) + e(48, 37, 26, 12, cream) + dots(65, 53) + p('M43 50H53V66H43Z', wood) + c(48, 69, 12, gold) + l('M48 80V73M43 73H53'));
add('dog harness|pet harness|puppy harness', () => p('M21 12H36Q48 42 60 12H75L62 48L75 75L59 80L48 62L37 80L21 75L34 48Z', sage) + p('M24 22L69 72M72 22L27 73') + r(35, 36, 26, 21, gold) + c(48, 45, 5, cream));
add('retractable leash|retractable dog leash', () => p('M19 21Q9 25 10 52Q11 69 51 63Q76 56 68 33Q61 11 19 21Z', sky) + r(18, 28, 18, 26, cream, 9) + c(51, 40, 11, peach) + p('M69 40Q90 44 80 68H54', 'none', 4) + r(36, 64, 20, 11, wood));
add('dog muzzle|basket muzzle', () => p('M15 31Q16 10 55 14L80 36L71 48L44 27L23 42Z', wood)
  + p('M14 41L67 34L79 68L28 79Q10 77 14 41Z', peach) + l('M19 52L70 45M21 66L75 58M27 40L34 77M43 38L52 72M56 36L65 70', 2));
add('dog tag|pet id tag|pet tag', () => c(48, 23, 15, sky) + c(48, 23, 9, cream) + p('M15 53Q4 29 30 35L39 43H57Q78 22 84 45L78 54Q94 78 70 79L59 69H37Q10 93 9 65Z', gold) + c(48, 48, 4, cream));
add('dog house|doghouse|dog kennel', () => p('M16 37L48 12L80 37V79H16Z', wood) + p('M8 35L48 7L88 35L82 43L48 19L14 43Z', clay) + p('M32 79V58Q32 42 48 42T64 58V79Z', moss) + p('M17 54H31M65 54H79M17 68H31M65 68H79'));
add('wire dog crate|wire crate|metal dog crate', () => r(10, 23, 76, 49, sky) + r(7, 68, 82, 12, wood) + cageBars() + p('M17 25V68M78 25V68M10 42H86M10 55H86M38 23V14H58V23') + r(45, 43, 14, 11, gold));
add('pet playpen|dog playpen|puppy pen', () => r(16, 17, 64, 43, sage) + p('M8 30L16 17H80L88 30V69L72 80H24L8 69Z', cream) + cageBars() + p('M8 30H88M8 69H88M17 23V72M79 23V72') + r(39, 38, 18, 31, wood));
add('dog ramp|pet ramp', () => p('M10 72L69 17H85V78H75V34L24 81Z', wood) + p('M10 72L60 14L85 23L32 81Z', sage) + l('M23 59L42 68M33 46L54 55M45 33L65 41M56 20L75 30'));
add('pet stairs|dog steps|pet steps', () => p('M12 78V56H33V35H55V15H84V78Z', peach) + p('M12 57H34V65H12ZM33 35H56V43H33ZM55 15H84V23H55Z', sage) + p('M34 65V78M56 43V78M74 31V68'));
add('pet cooling mat|dog cooling pad', () => tilt(-15, r(12, 22, 72, 49, sky, 12) + r(18, 28, 60, 37, sage, 10) + p('M24 37H72M24 46H72M24 55H72M35 29V64M48 29V64M61 29V64')));
add('pet fountain|cat water fountain', () => r(13, 51, 70, 27, sage, 11) + e(48, 49, 35, 12, sky) + r(42, 17, 12, 35, cream) + e(48, 20, 20, 9, sky)
  + p('M28 20Q13 25 22 47M68 20Q83 25 74 47M33 50Q48 57 63 50'));
add('automatic pet feeder|automatic cat feeder', () => r(26, 12, 44, 48, sky, 10) + r(23, 9, 50, 11, wood) + r(20, 39, 56, 32, sage) + r(35, 47, 26, 9, cream) + r(14, 67, 68, 13, wood) + e(48, 68, 25, 6, sky));
add('raised dog bowls|elevated pet feeder', () => legs() + r(8, 44, 80, 14, wood) + repeat([28, 68], x => r(x - 16, 28, 32, 19, sky, 8) + e(x, 28, 16, 7, cream)));
add('slow feeder bowl|slow feeder', () => e(48, 55, 37, 23, moss) + e(48, 43, 36, 25, sage) + e(48, 43, 29, 18, cream) + p('M20 44H36Q35 53 51 55M48 25V42H59V58M75 39H65M32 33H39', 'none', 4));
add('dog water bottle|pet water bottle', () => tilt(19, r(32, 8, 32, 52, sky, 13) + p('M28 51H68Q73 83 48 83T28 51Z', sage) + r(27, 37, 42, 16, wood) + c(48, 45, 4, gold) + p('M40 17V29M35 60Q48 75 61 60')));
add('treat pouch|dog treat bag', () => r(22, 21, 52, 58, sage, 11) + r(18, 16, 60, 15, moss) + r(30, 45, 36, 24, cream, 7) + p('M27 24H69M30 52H66M57 26L73 43M63 24L78 35') + c(72, 43, 4, gold));
add('dog waste bags|poop bags|pet waste bags', () => repeat([26, 52], (y, i) => r(16 + 7 * i, y, 56, 26, [sage, sky][i], 9) + e(23 + i * 7, y + 13, 9, 13, cream) + c(23 + i * 7, y + 13, 4, wood) + p(`M${44 + 7 * i} ${y}v26`)));
add('pooper scooper|pet waste scoop', () => tilt(24, r(44, 23, 8, 42, wood) + r(32, 9, 32, 19, moss) + r(39, 15, 18, 8, cream) + p('M24 74L36 53H60L72 74L66 80L56 75L48 81L40 75L30 80Z', sky) + p('M48 56V79')));
add('pet brush|dog brush|cat brush', () => tilt(31, r(39, 36, 18, 48, wood, 8) + r(19, 14, 58, 34, moss, 11) + r(24, 18, 48, 25, cream) + repeat([32, 42, 52, 62], x => p(`M${x} 22v16`)) + c(48, 75, 3, gold)));
add('flea comb|pet comb', () => tilt(24, r(11, 34, 74, 17, wood) + r(14, 32, 35, 22, sage) + repeat([18, 23, 28, 33, 38, 43], x => l(`M${x} 53v23`, 2))));
add('dog shampoo|pet shampoo', () => dispenser(sky, e(48, 59, 10, 7, wood) + repeat([37, 48, 59], x => c(x, 45, 4, cream))));
add('pet nail clippers|dog nail clippers', () => tilt(16, p('M25 15Q44 38 61 12Q45 11 31 33L20 75H31L48 43L63 78H74L60 33L52 13Z', sky) + c(46, 34, 8, wood) + l('M30 49L23 75M59 48L69 75', 9)));
add('pet cone|recovery collar|dog cone', () => p('M12 54L30 15H66L84 54Z', sage) + e(48, 54, 36, 24, sky) + e(48, 46, 15, 10, cream) + p('M48 56L60 76M32 44L16 46M65 47L80 55'));
add('cat cave|covered cat bed', () => p('M12 65L18 13L36 26H60L78 13L84 65Q82 80 48 80T12 65Z', peach) + e(48, 54, 23, 19, moss) + e(48, 66, 19, 7, cream) + p('M20 25L28 31M76 25L68 31'));
add('cat tunnel|pet tunnel', () => tilt(-13, r(12, 24, 74, 45, sage, 18) + e(30, 46, 20, 24, gold) + e(30, 46, 14, 18, moss) + p('M48 24Q70 46 48 69M63 24Q85 46 63 69')));
add('scratching pad|cat scratcher|cat scratch pad', () => p('M9 57Q24 67 44 44T84 19V49Q65 50 47 67T9 78Z', wood) + p('M10 59Q25 65 44 44T84 19V31Q63 31 46 54T10 69Z', gold) + p('M21 62V71M36 54L42 62M49 40L55 47M63 28L70 35'));
add('cat litter scoop|litter scoop', () => insetTilt(33, r(41, 7, 14, 46, sage) + p('M33 39H63L75 77H21Z', sky) + l('M38 49L34 68M48 49V68M58 49L62 68') + c(48, 15, 3, cream)));
add('covered litter box|hooded litter tray', () => r(13, 20, 70, 56, cream, 18) + r(23, 28, 50, 40, moss, 16) + r(11, 56, 74, 23, sage, 6) + r(35, 14, 26, 9, wood) + p('M16 64H80M33 36V49M42 32V46'));
add('litter mat|cat litter mat', () => tilt(-11, r(12, 21, 72, 52, moss) + r(18, 27, 60, 40, cream) + repeat([30, 48, 66], x => repeat([36, 47, 58], y => c(x, y, 4, wood)))));
add('bird cage|birdcage', () => c(48, 14, 7, wood) + p('M17 71V42Q17 19 48 19T79 42V71Z', cream) + cageBars() + r(13, 68, 70, 12, sage) + p('M17 42H79M28 58H69'));
add('bird bath|birdbath', () => pedestal() + p('M11 25H85Q78 50 48 50T11 25Z', sage) + e(48, 25, 37, 12, sky) + e(48, 25, 23, 6, cream) + p('M34 70L42 55M62 70L54 55'));
add('bird swing|bird perch swing', () => c(48, 17, 9, gold) + p('M19 69Q16 24 48 24T77 69', 'none', 4) + r(11, 65, 74, 13, wood) + c(19, 58, 6, sage) + c(77, 58, 6, sage));
add('fish bowl|fishbowl', () => p('M23 21H73Q96 52 70 78H26Q0 52 23 21Z', sky) + e(48, 21, 25, 9, cream) + p('M17 35Q32 30 48 35T79 35M24 47V56M26 71H70') + c(63, 53, 6, cream) + c(55, 42, 3, cream));
add('aquarium filter|fish tank filter', () => r(23, 18, 44, 61, sage) + r(18, 13, 54, 14, moss) + r(31, 35, 28, 32, sky) + p('M32 42H58M32 50H58M32 58H58M66 34H79V66', 'none', 4));
add('aquarium air pump|fish tank air pump', () => p('M54 47Q86 52 82 27Q79 13 65 13V30', 'none', 4) + r(12, 35, 49, 43, sky, 13) + knob(36, 50) + p('M23 64H51M29 70H45') + c(66, 43, 4, cream) + c(75, 60, 6, sky));
add('hamster wheel|exercise wheel for hamsters', () => lampBase() + c(48, 39, 32, sage) + c(48, 39, 26, cream) + l('M48 13V72M22 39H74M30 21L66 57M66 21L30 57') + c(48, 39, 7, gold));
add('hamster cage|small animal cage', () => r(12, 23, 72, 54, cream) + cageBars() + r(9, 60, 78, 19, sage) + c(37, 48, 16, sky) + c(37, 48, 5, wood) + p('M12 35H84M38 22V12H58V22') + r(68, 27, 10, 25, gold));
add('pet water dispenser|rabbit water bottle', () => tilt(15, r(23, 10, 37, 51, sky, 12) + r(26, 53, 31, 13, moss) + p('M38 66V74L72 81V74L48 69V66Z', wood) + p('M30 24H44M30 32H39M30 40H44')));


// Sets people commonly borrow together. Compose original parts at the size
// they occupy in the set, keeping enough clearance for their working ends.
const parts = new Map([...home, ...play, ...household].map(([labels, draw]) => [labels.split('|')[0], draw]));
const part = (name, x, y, scale) => place(x, y, scale, parts.get(name)());
const pair = (left, right) => part(left, 0, 11, 0.63) + part(right, 40, 35, 0.57);
const beside = (left, right) => part(left, 0, 26, 0.6) + part(right, 38, 26, 0.6);
const group = (main, left, right) => part(main, 12, -1, 0.73) + part(left, 0, 41, 0.52) + part(right, 43, 39, 0.54);
const sets = [
  // Baking, prep and serving
  ['knife and cutting board|chopping set', pair, 'cutting board', 'chefs knife'],
  ['carving set|carving knife and fork', beside, 'chefs knife', 'meat fork'],
  ['salad servers|salad serving set', beside, 'serving spoon', 'slotted spoon'],
  ['kitchen utensil set|cooking utensils', group, 'ladle', 'spatula', 'wooden spoon'],
  ['grilling utensils|grill tool set|bbq utensils', group, 'meat fork', 'kitchen tongs', 'spatula'],
  ['cheese board set|cheese board and knife', pair, 'pastry board', 'cheese knife'],
  ['cake decorating kit|frosting kit', group, 'piping bag', 'offset spatula', 'pastry brush'],
  ['cake cutting set|cake knife and server', beside, 'cake server', 'bread knife'],
  ['pizza baking set|pizza making kit', group, 'pizza stone', 'pizza peel', 'pizza cutter'],
  ['pastry making kit|pastry tools', group, 'rolling pin', 'pastry cutter', 'bench scraper'],
  ['cookie baking kit|cookie baking set', group, 'baking sheet', 'rolling pin', 'cooling rack'],
  ['bread baking kit|bread making kit', group, 'loaf pan', 'kitchen scale', 'bench scraper'],
  ['muffin baking set|cupcake baking set', pair, 'muffin tin', 'piping bag'],
  ['cake baking set', group, 'cake pan', 'mixing bowl', 'whisk'],
  ['measuring set|measuring cups and spoons', pair, 'measuring cup', 'measuring spoons'],
  ['mixing set|mixing bowl and whisk', pair, 'mixing bowl', 'whisk'],
  ['cookware set|pots and pans|pot and pan set', group, 'stock pot', 'saucepan', 'frying pan'],
  ['bakeware set|baking pans', group, 'square cake pan', 'loaf pan', 'pie plate'],
  ['stir fry set|wok set', pair, 'wok', 'wire skimmer'],
  ['pasta serving set|pasta utensils', pair, 'colander', 'spaghetti spoon'],
  ['soup serving set|tureen and ladle', pair, 'soup tureen', 'ladle'],
  ['salad bowl set|salad bowl and servers', group, 'mixing bowl', 'serving spoon', 'slotted spoon'],
  ['salt and pepper set|salt and pepper shakers', beside, 'salt shaker', 'pepper grinder'],
  ['sugar and creamer set|cream and sugar set', beside, 'sugar bowl', 'cream pitcher'],
  ['tea set|teapot and cups|tea service', group, 'teapot', 'mug', 'mug'],
  ['cup and saucer|teacup and saucer', () => g('translate(0 49) scale(1 0.4)', parts.get('plate')()) + part('mug', 14, 8, 0.75)],
  ['coffee brewing kit|coffee making set', group, 'french press', 'manual coffee grinder', 'mug'],
  ['espresso set|espresso machine and grinder', pair, 'espresso machine', 'coffee grinder'],
  ['wine accessories|wine opener set', pair, 'decanter', 'corkscrew'],
  ['water service set|pitcher and glasses', group, 'pitcher', 'drinking glass', 'drinking glass'],
  ['place setting|dinner set|dinnerware set', group, 'plate', 'cutlery', 'mixing bowl'],
  ['serving set|serving dishes', group, 'serving platter', 'gravy boat', 'mixing bowl'],
  ['canning supplies|canning kit', group, 'stock pot', 'mason jar', 'kitchen funnel'],
  ['meal prep containers|meal prep set', pair, 'bento box', 'food storage containers'],
  ['kitchen canister set|pantry canisters', group, 'flour bin', 'coffee tin', 'airtight canister'],
  ['lunch set|lunch box and thermos', beside, 'lunch box', 'thermos'],
  ['coffee station|coffee maker and mugs', group, 'coffee maker', 'mug', 'coffee tin'],
  ['breakfast appliance set|kettle and toaster', beside, 'kettle', 'toaster'],

  // Room furnishings
  ['dining set|dining table and chairs|table and chairs', group, 'dining table', 'chair', 'chair'],
  ['breakfast nook set|bistro set', group, 'round table', 'stool', 'stool'],
  ['desk and chair|office furniture set', pair, 'desk', 'office chair'],
  ['armchair and ottoman|chair and footstool', pair, 'armchair', 'ottoman'],
  ['living room set|sofa set', group, 'sofa', 'armchair', 'coffee table'],
  ['vanity set|dressing table set', () => part('mirror', 26, 3, 0.42) + part('console table', 9, 21, 0.78) + part('vanity stool', 27, 49, 0.43)],
  ['dresser with mirror|dresser and mirror', () => part('mirror', 24, 0, 0.5) + part('dresser', 14, 29, 0.7)],
  ['bedroom set|bedroom furniture', group, 'bed', 'dresser', 'nightstand'],
  ['bedding set|duvet and pillows', group, 'duvet', 'pillow', 'pillow'],
  ['mattress and box spring|mattress set', () => part('box spring', 5, 16, 0.89) + part('mattress', 5, -4, 0.89)],
  ['bed frame and mattress|complete bed', pair, 'bed', 'mattress'],
  ['reading nook set|reading chair and lamp', beside, 'floor lamp', 'armchair'],
  ['nightstand and lamp|bedside set', () => part('nightstand', 9, 19, 0.78) + part('table lamp', 28, 3, 0.37)],
  ['curtains and rod|curtain set', pair, 'curtains', 'curtain rod'],
  ['shower set|shower curtain and bath mat', pair, 'shower curtain', 'bath mat'],

  // Housekeeping and laundry
  ['broom and dustpan|dustpan and broom|sweeping set', beside, 'broom', 'dustpan'],
  ['mop and bucket|mop bucket set', beside, 'mop', 'bucket'],
  ['cleaning supplies|cleaning kit', group, 'cleaning caddy', 'spray bottle', 'scrub brush'],
  ['window cleaning kit|window washing set', pair, 'window squeegee', 'spray bottle'],
  ['dishwashing supplies|dish cleaning set', group, 'dish soap', 'sponge', 'dish brush'],
  ['bathroom cleaning kit', group, 'bucket', 'rubber gloves', 'bleach'],
  ['toilet brush and plunger|toilet cleaning set', beside, 'toilet brush', 'plunger'],
  ['laundry supplies|laundry kit', group, 'laundry basket', 'laundry detergent', 'fabric softener'],
  ['washer and dryer|laundry machines', beside, 'washing machine', 'clothes dryer'],
  ['stackable washer dryer|laundry tower', () => part('clothes dryer', 20, 1, 0.57) + part('washing machine', 20, 39, 0.57)],
  ['iron and ironing board|ironing set', () => part('ironing board', 4, 9, 0.92) + part('iron', 41, 3, 0.31)],
  ['clothesline and pins|outdoor laundry set', pair, 'clothesline', 'clothespins'],
  ['bath linen set|towel set', pair, 'bath towel', 'bath mat'],
  ['bathroom accessory set|bathroom accessories', group, 'soap dispenser', 'soap dish', 'toothbrush holder'],
  ['toiletries|bath products', group, 'shampoo', 'bar soap', 'toothbrush'],
  ['toothbrush and toothpaste|dental kit', beside, 'toothbrush', 'toothpaste'],
  ['hair styling set|blow dryer and brush', pair, 'hair dryer', 'hair brush'],

  // Pet care
  ['collar and leash|dog walking set', pair, 'dog leash', 'dog collar'],
  ['dog harness and leash|dog walking harness set', pair, 'dog harness', 'retractable leash'],
  ['dog training kit|dog training supplies', group, 'dog leash', 'treat pouch', 'dog waste bags'],
  ['pet grooming kit|dog grooming supplies|cat grooming kit', group, 'pet brush', 'pet nail clippers', 'flea comb'],
  ['dog bath kit|dog washing supplies', pair, 'dog shampoo', 'bath towel'],
  ['pet feeding station|dog feeding set', pair, 'automatic pet feeder', 'pet fountain'],
  ['puppy supplies|puppy starter kit', group, 'pet bed', 'dog collar', 'dog bowl'],
  ['kitten supplies|kitten starter kit', group, 'cat cave', 'cat collar', 'dog bowl'],
  ['cat litter supplies|litter box set', pair, 'covered litter box', 'cat litter scoop'],
  ['aquarium supplies|fish tank kit', group, 'aquarium', 'aquarium filter', 'aquarium air pump'],
  ['hamster starter kit|hamster supplies', group, 'hamster cage', 'hamster wheel', 'pet water dispenser'],
  ['pet mobility aids|dog mobility set', pair, 'pet stairs', 'dog ramp'],
];
for (const [names, layout, ...pieces] of sets) {
  add(names, () => layout(...pieces));
}

export default household;
