import { p, r, e, c, g, l, sage, moss, cream, gold, peach, sky, clay, wood } from './shapes';

const can = (tint, fruit) => p('M7 4H23L26 10V49L23 55H7L4 49V10Z', tint)
  + r(6, 1, 18, 4, cream, 2) + l('M5 48H25', 2)
  + c(15, 31, 7, fruit) + p('M15 24Q7 24 8 17Q14 16 15 24Z', moss) + l('M15 24L19 19', 2);
const leaf = (x, y) => g(`translate(${x} ${y})`, p('M0 0Q1 -13 16 -11Q15 2 0 0Z', sage));
const bottle = color => r(38, 9, 20, 8, wood, 2)
  + p('M40 17H56V30Q70 38 70 46V73Q70 81 62 81H34Q26 81 26 73V46Q26 38 40 30Z', color)
  + r(27, 45, 42, 23, cream, 2);
const drop = (x, y, color) => g(`translate(${x} ${y})`, p('M0 -8Q-12 7 0 8Q12 7 0 -8Z', color));
const loaf = () => p('M12 62C6 37 27 21 49 22S91 40 83 64Q81 74 71 74H24Q14 74 12 62Z', gold)
  + p('M22 50Q19 36 32 28M42 45Q38 31 50 23M61 47Q60 37 69 31', 'none', 4);

export default [
  ['seltzer|seltzers|sparkling water|seltzer water|club soda|soda water|sparkling waters|cans of seltzer|flavored seltzer|sparkling mineral water', () =>
    g('translate(9 24) rotate(-6 15 28)', can(cream, clay))
    + g('translate(47 24) rotate(8 15 28)', can(sky, sage))
    + c(38, 19, 3, sky) + c(50, 10, 3, cream) + c(57, 18, 1.7, sage)],
  ['water bottle|water bottles|bottled water|bottle of water|bottles of water|drinking water', () =>
    r(39, 8, 18, 9, moss, 2) + p('M40 17H56V22Q69 29 67 40L66 71Q66 82 57 80H39Q29 82 30 71L29 40Q27 29 40 22Z', sky)
    + r(28, 36, 40, 27, cream) + drop(48, 49, sky) + l('M38 71H58')],
  ['milk|whole milk|carton of milk|milk carton|oat milk|almond milk|skim milk', () =>
    p('M22 30L33 17V10H65V17L75 31V79H22Z', cream) + p('M22 30H55V79H22Z', sky)
    + p('M55 30L65 17L75 30Z', sage) + l('M33 17H65M55 30L65 17', 2) + drop(38, 54, cream)],
  ['juice|orange juice|apple juice|fruit juice|juice box|juice boxes', () =>
    p('M21 28L37 20H73V72L58 80H21Z', gold) + p('M58 29L73 20V72L58 80Z', peach)
    + l('M21 29H58M44 25V12H29', 4) + c(39, 56, 12, clay) + leaf(39, 44)],
  ['coffee|coffee beans|ground coffee|bag of coffee|coffee grounds', () =>
    p('M27 12H69V25L77 74Q76 81 67 81H28Q18 81 19 74L27 25Z', wood)
    + l('M27 23H69') + r(26, 33, 44, 36, cream) + g('rotate(31 48 51)', e(48, 51, 8, 13, wood) + l('M48 39C39 51 57 51 48 63', 2))],
  ['tea|tea bags|teabags|tea bag|herbal tea|green tea|black tea', () =>
    p('M16 41V29L32 13H49L64 29V76H16Z', cream) + l('M26 32H53M41 21C55 4 76 10 76 40', 2)
    + p('M41 65Q41 43 24 43Q25 56 41 65Q55 60 56 43Q42 43 41 65Z', sage)
    + p('M67 47L76 39L85 47V64H67Z', gold)],
  ['oil|olive oil|cooking oil|vegetable oil|canola oil', () => bottle(gold) + leaf(46, 57)
    + e(42, 58, 5, 7, moss)],
  ['honey|jar of honey|local honey|raw honey', () =>
    r(21, 24, 54, 55, gold, 12) + r(21, 15, 54, 11, wood) + p('M27 43L48 32L69 43V63L48 73L27 63Z', cream) + drop(48, 53, gold)],
  ['jam|jelly|fruit preserves|strawberry jam|raspberry jam', () =>
    r(23, 26, 50, 53, clay, 9) + p('M22 16H74L80 33Q72 40 64 33Q56 40 48 33Q40 40 32 33Q24 40 16 33Z', cream)
    + l('M21 25H75') + c(48, 56, 15, cream) + c(44, 57, 6, clay) + c(53, 59, 5, peach) + l('M44 51L48 46L53 54', 2)],
  ['bread|loaf of bread|bread loaf|sourdough|sourdough bread|white bread|wheat bread', loaf],
  ['bagel|bagels|plain bagel|everything bagels', () => e(48, 54, 35, 23, wood) + e(48, 44, 35, 24, gold)
    + e(48, 44, 12, 8, cream) + l('M25 36L28 38M39 26L42 28M61 30L63 28M69 49L73 47M31 54L34 57M48 59H51', 2)],
  ['eggs|egg|dozen eggs|carton of eggs|chicken eggs|fresh eggs|egg carton|dozen of eggs', () =>
    r(10, 17, 76, 36, sage, 8) + r(19, 24, 58, 14, cream, 6)
    + [25,48,71].map((x,i)=>e(x, 51, 11, 17, i === 1 ? peach : cream)).join('')
    + p('M9 52H87L81 75H60L56 69H40L36 75H15Z', moss) + r(37, 53, 22, 11, gold)],
  ['butter|stick of butter|salted butter|unsalted butter|sticks of butter', () =>
    p('M7 57L32 42H89L70 71H21Z', sky) + p('M19 38L37 26H76V49L59 60H19Z', gold) + p('M19 38L37 26H76L59 38Z', cream) + l('M59 38V60M36 38L54 26')],
  ['cheese|cheddar|cheddar cheese|block of cheese|swiss cheese', () =>
    p('M11 48L63 18Q78 24 84 40V69H11Z', gold) + p('M11 48L63 18Q78 24 84 40Z', cream)
    + e(57, 34, 6, 3, gold) + c(29, 58, 4, peach) + c(51, 55, 6, peach) + c(72, 59, 3, peach)],
  ['pizza|cheese pizza|slice of pizza|pepperoni pizza|pizzas', () =>
    p('M12 23Q48 7 84 23L46 81Z', gold) + p('M11 20Q47 4 85 20Q89 28 80 31Q48 17 16 31Q7 31 11 20Z', wood)
    + c(35, 37, 7, clay) + c(60, 35, 6, clay) + c(47, 56, 6, clay)],
  ['flour|all purpose flour|bread flour|bag of flour|baking flour', () =>
    p('M26 11H70V22L77 35V71Q77 80 69 80H27Q19 80 19 71V35L26 22Z', cream) + l('M26 21H70M20 67H76')
    + l('M48 60V32M48 47L37 37M48 56L37 46M48 47L59 37M48 56L59 46', 4)],
  ['ice|ice cubes|bag of ice|bags of ice|cubed ice', () =>
    [ [12,48], [48,45], [30,14] ].map(([x,y])=>g(`translate(${x} ${y})`, p('M1 9L11 1H35V24L25 33H1Z', sky)
      + p('M1 9L11 1H35L25 9Z', cream) + l('M25 9V32M7 23V15H13', 2))).join('')],
  ['watermelon|watermelons|watermelon slice|watermelon slices', () =>
    g('rotate(-16 48 52)', p('M10 53L48 14L86 53Q48 99 10 53Z', moss)
      + p('M15 48L48 14L81 48Q48 87 15 48Z', cream)
      + p('M19 44L48 14L77 44Q48 77 19 44Z', clay)
      + l('M35 42L34 45M47 32V35M60 41L62 44M48 49V52', 4))],
  ['apple|apples|green apples|red apples|fresh apples', () =>
    p('M48 31C11 8 4 65 33 79Q39 82 48 77Q59 82 66 78C94 54 78 13 48 31Z', clay)
    + leaf(48, 22) + l('M48 35L43 12M28 42Q26 46 26 51', 4)],
  ['banana|bananas|bunch of bananas|ripe bananas', () =>
    p('M12 61Q51 66 65 23L64 12H73L75 23Q89 69 38 76Q20 77 12 66Z', gold) + l('M23 68Q63 70 70 32M65 22H74')],
  ['carrot|carrots|baby carrots|fresh carrots', () =>
    p('M57 34Q41 9 55 10Q63 9 60 29Q69 5 78 13Q86 20 66 31Q88 20 87 35Q84 42 59 38Z', sage)
    + p('M13 81L43 29Q49 22 61 34Q72 44 65 50Z', peach) + l('M40 36L51 45M31 51L39 58M49 60L44 54')],
  ['tomato|tomatoes|cherry tomatoes|fresh tomatoes', () =>
    e(48, 52, 34, 27, clay) + p('M48 29L38 15L51 23L66 17L58 29L70 35L52 34L42 43L42 33L28 30Z', moss) + l('M25 46Q22 51 24 57')],
  ['cookies|cookie|chocolate chip cookies|biscuits', () =>
    c(57, 40, 29, gold) + c(34, 54, 26, peach)
    + [[20,48],[43,43],[37,66],[64,22],[72,46],[31,54],[55,27]].map(([x,y])=>c(x,y,3,wood)).join('')],
  ['cupcake|cupcakes|muffin|muffins', () =>
    p('M16 42H80L69 79H27Z', peach) + l('M36 73L32 50M48 73V51M60 73L64 50')
    + p('M19 51Q4 41 24 31Q22 21 40 18L49 9Q65 11 64 25Q81 26 76 36Q89 54 62 51Q51 59 41 51Z', cream)
    + l('M25 31H49M43 36H72', 2) + c(48, 15, 6, clay)],
];
