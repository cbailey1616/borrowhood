import { p, r, e, c, l, g, sage, moss, cream, gold, peach, wood, sky, clay, ink } from './shapes';

// Small details shared by the enamelware and countertop appliances.
const dial = (x, y, size = 6) => c(x, y, size, cream) + p(`M${x} ${y}l3 -3`);
const sprig = (x, y) => g(`translate(${x} ${y})`,
  p('M0 10V0Q-10 0 -10 -9Q0 -9 0 0Q1 -6 10 -5Q9 4 0 4', moss, 2));

export default [
  // Countertop appliances and kettles
  ['kettle|electric kettle|tea kettle|water kettle|hot water kettle|electric tea kettle', () =>
    p('M60 24H71Q91 24 82 48L73 68H64L74 45Q79 32 69 32H60Z', moss)
    + p('M30 27L9 25L26 49Z', sky)
    + p('M28 27H63L70 65Q71 75 62 75H27Q16 75 19 64Z', sage)
    + r(23, 73, 45, 8, moss) + r(37, 13, 15, 9, wood)
    + p('M25 27Q26 19 36 19H54Q63 19 66 27Z', cream)
    + r(42, 35, 12, 30, sky, 6) + p('M43 44H48M43 51H50M43 58H48', 'none', 2)
    + c(31, 64, 3, gold)],
  ['teapot|tea pot|ceramic teapot|porcelain teapot', () =>
    p('M62 35Q89 19 88 43Q88 60 63 67V59Q80 53 80 42Q80 35 65 43Z', wood)
    + p('M32 48Q21 47 18 31H7Q15 59 30 68Z', cream)
    + r(33, 73, 32, 8, moss)
    + p('M33 31Q18 40 22 58Q26 77 49 77Q75 77 76 55Q77 40 64 31Z', cream)
    + c(48, 16, 6, gold) + p('M29 31Q32 21 48 21T68 31Z', sage)
    + p('M27 38Q48 42 69 38M33 73Q49 68 65 73') + sprig(48, 55)],
  ['toaster|bread toaster|pop up toaster|two slice toaster|2 slice toaster|toasters', () =>
    r(23, 70, 12, 11, wood) + r(59, 70, 12, 11, wood)
    + p('M14 65V40Q14 23 30 23H60Q78 23 78 42V65Z', peach)
    + p('M25 29H66M22 36H62', 'none', 4)
    + p('M14 64V52Q14 42 24 42H55Q65 42 65 53V65Z', clay)
    + r(12, 64, 68, 10, cream) + dial(30, 54, 7)
    + p('M44 52H55M44 57H51M71 42V58') + r(69, 45, 19, 7, gold)],
  ['blender|blenders|countertop blender|smoothie blender|kitchen blender|jug blender', () =>
    p('M63 23H73Q81 23 79 33L77 45Q76 51 62 51V44H70L72 30H63Z', moss)
    + p('M14 20H67L61 56H30L25 28Z', sky)
    + p('M31 30H38M32 37H36M33 44H40M39 49L46 53L56 46M46 53V45', 'none', 2)
    + r(37, 9, 17, 7, gold) + r(22, 14, 46, 7, sage)
    + r(28, 53, 35, 8, moss)
    + p('M28 60H63L70 76Q71 81 66 81H25Q20 81 21 76Z', sage)
    + dial(46, 70) + c(32, 70, 2, cream) + c(59, 70, 2, gold)],
  ['coffee maker|coffeemaker|coffee machine|drip coffee maker|drip coffee machine|filter coffee maker', () =>
    r(19, 17, 20, 59, moss) + r(23, 37, 9, 24, sky)
    + p('M37 28L44 41H60L68 28Z', wood) + r(47, 39, 10, 6, ink)
    + r(16, 12, 58, 19, sage, 7) + r(25, 18, 20, 7, cream, 2) + c(63, 21, 4, gold)
    + p('M62 48H75Q86 48 81 60L75 68H66L75 55H62Z', peach)
    + p('M34 47H67Q68 56 72 63Q75 74 62 74H43Q30 74 35 61L40 53Z', sky)
    + p('M39 53H67M45 59H50M43 65H50') + r(15, 73, 62, 8, wood)],
  ['french press|cafetiere|coffee press|french press coffee maker|coffee plunger', () =>
    p('M60 30H72Q86 30 82 46L77 57Q74 64 63 65V57Q69 57 70 53L75 40Q75 37 70 37H60Z', wood)
    + p('M12 27H65V72H23V36Z', sky)
    + p('M44 15V58M28 36V49', 'none', 3)
    + r(36, 9, 16, 8, wood)
    + p('M20 27Q22 18 44 18T67 27Z', gold)
    + r(20, 29, 47, 7, peach, 2) + r(24, 55, 40, 6, cream, 2)
    + r(19, 69, 50, 11, peach) + p('M29 74H44')],
  ['air fryer|airfryer|air fryers|basket air fryer|digital air fryer', () =>
    r(25, 72, 46, 9, wood)
    + p('M18 41Q15 11 40 11H56Q81 11 78 41L74 69Q73 77 61 77H35Q23 77 22 69Z', sage)
    + r(28, 20, 40, 19, moss, 9) + dial(39, 29) + p('M52 27H60M52 32H57', 'none', 2)
    + p('M19 45H77M27 51L29 63Q30 70 37 70H59Q66 70 67 63L69 51Z', cream)
    + r(40, 49, 16, 9, moss) + r(43, 54, 10, 21, gold)],
  ['rice cooker|rice steamer|electric rice cooker|rice cookers', () =>
    r(26, 70, 11, 11, wood) + r(59, 70, 11, 11, wood)
    + p('M38 24V16H58V24M26 17V13M70 17V13', 'none', 5)
    + p('M14 39Q16 21 35 21H61Q80 21 82 39Z', sage)
    + p('M15 39H81L78 61Q75 76 61 76H35Q21 76 18 61Z', cream)
    + r(11, 36, 74, 8, moss) + r(32, 49, 32, 22, gold, 7)
    + r(40, 58, 16, 8, cream, 2) + p('M39 54H42M54 54H57', 'none', 3)],
  ['slow cooker|crock pot|crockpot|slow cookers|electric slow cooker', () =>
    r(24, 72, 48, 9, moss) + r(6, 39, 84, 10, wood)
    + p('M15 38H81L76 65Q74 77 59 77H37Q22 77 20 65Z', clay)
    + p('M17 35Q22 23 48 23Q75 23 79 35Z', sky)
    + r(38, 15, 20, 10, wood, 5) + r(12, 34, 72, 8, cream)
    + e(48, 59, 17, 13, peach) + dial(48, 59, 8) + p('M26 50L28 60M70 50L68 60')],
  ['microwave|microwave oven|microwaves|countertop microwave|small microwave', () =>
    r(16, 72, 12, 9, wood) + r(68, 72, 12, 9, wood)
    + r(7, 21, 82, 54, sage, 7) + r(13, 27, 50, 42, moss, 5) + r(18, 32, 34, 32, sky)
    + p('M24 46L32 38M27 54L41 40M24 58H46', 'none', 2)
    + r(56, 35, 6, 26, cream) + r(68, 28, 15, 9, cream, 2)
    + dial(75, 49) + c(75, 64, 4, gold)],
  ['food processor|food processors|food chopper|mini food processor|electric chopper', () =>
    r(30, 9, 19, 23, sage, 2) + r(33, 9, 13, 10, cream, 1)
    + p('M62 34H80V52L64 59V52L73 47V41H62Z', moss)
    + p('M19 31H67L64 58H22Z', sky)
    + p('M44 51Q35 52 28 43Q41 49 44 44Q54 45 59 50Q50 48 44 51Z', cream, 2)
    + r(40, 36, 8, 21, wood) + r(16, 25, 55, 8, sage)
    + r(17, 57, 53, 23, gold, 7) + dial(55, 68, 7) + p('M26 66H36M26 71H32')],
  ['waffle maker|waffle iron|belgian waffle maker|electric waffle iron', () =>
    r(21, 12, 54, 46, wood, 10) + r(26, 17, 44, 36, gold, 6)
    + p('M37 18V51M48 18V51M59 18V51M27 29H69M27 41H69')
    + r(30, 50, 36, 10, moss) + r(12, 66, 72, 13, sage, 6)
    + p('M21 55H75L85 70H11Z', wood) + p('M29 55L26 70M42 55L41 70M54 55L55 70M67 55L70 70M16 62H80')
    + r(31, 74, 34, 8, cream)],

  // Stovetop and oven
  ['dutch oven|cast iron dutch oven|enameled dutch oven|dutch ovens|cocotte', () =>
    r(7, 42, 82, 9, wood) + p('M17 39H79L76 64Q74 79 59 79H37Q22 79 20 64Z', clay)
    + c(48, 22, 7, gold) + p('M16 37Q19 26 48 26T80 37Z', peach)
    + r(13, 36, 70, 7, clay) + p('M26 33Q48 26 70 33M26 51L28 64Q29 71 37 72M70 51L68 64')],
  ['stock pot|stockpot|soup pot|large pot|cooking pot|pot|pots|large stockpot', () =>
    r(6, 31, 84, 11, moss) + p('M20 22H76V71Q76 80 66 80H30Q20 80 20 71Z', sky)
    + r(39, 11, 18, 10, gold) + p('M17 23Q27 17 48 17T79 23Z', cream)
    + r(16, 23, 64, 6, sage) + p('M28 39V67M34 40V52M20 72H76') + c(69, 37, 2, cream)],
  ['saucepan|sauce pan|saucepans|small pot|small saucepan|milk pan', () =>
    p('M50 47L81 22Q85 19 88 24Q91 29 86 32L52 54Z', wood)
    + c(82, 28, 2, cream) + p('M10 44H62V68Q62 79 51 79H21Q10 79 10 68Z', sage)
    + e(36, 44, 26, 9, cream) + e(36, 44, 21, 5, sky)
    + p('M17 55V67Q17 72 23 72M53 56V68') + c(46, 59, 2, gold)],
  ['frying pan|fry pan|frying pans|skillet|cast iron skillet|cast iron pan|nonstick pan|pan', () =>
    p('M48 39L74 12Q80 6 85 11Q90 16 84 22L56 47Z', wood)
    + c(80, 16, 2, cream) + p('M65 22L75 31')
    + c(37, 53, 28, moss) + c(37, 53, 22, sky) + p('M21 53Q21 39 37 37M52 60Q49 68 41 69')
    + c(49, 44, 2, cream) + c(45, 40, 2, cream)],
  ['wok|woks|stir fry pan|carbon steel wok|wok pan', () =>
    p('M56 42L82 16L89 24L65 49Z', wood) + p('M69 29L77 36M26 49L9 37V45L25 56', sage)
    + r(31, 72, 28, 8, moss) + p('M14 42H76Q72 75 45 75T14 42Z', moss)
    + e(45, 42, 31, 11, sage) + e(45, 42, 21, 6, sky)
    + p('M25 54Q29 64 39 67M65 54L61 60')],
  ['casserole dish|baking dish|lasagna pan|roasting dish|roasting pan|oven dish|casserole pan', () =>
    p('M9 50L62 28L87 44L84 63L34 80L12 65Z', clay)
    + p('M33 64L34 80L12 65L9 50Z', peach)
    + p('M7 47L61 25L89 42L34 65Z', cream)
    + p('M18 47L61 31L78 42L34 59Z', sage) + p('M27 52L60 39L70 45M60 31V39')
    + p('M17 54L7 57L18 65L27 61ZM69 30L77 27L88 33L79 36Z', clay)],
  ['baking sheet|baking sheets|sheet pan|cookie sheet|cookie sheets|baking tray|baking trays', () =>
    g('translate(5 4) scale(0.9) rotate(-18 48 47)', r(20, 13, 56, 69, moss, 7)
      + r(20, 10, 56, 69, sky, 7) + r(26, 16, 44, 57, cream, 5)
      + p('M27 65H63V17M63 65L69 71M33 32L41 24M33 42L51 24'))],
  ['muffin tin|muffin pan|cupcake pan|cupcake tin|muffin tray|muffin tins', () =>
    g('translate(4 3) scale(0.92) rotate(14 48 46)', r(22, 10, 52, 72, sage, 6)
      + [25, 46, 67].map(y => [37, 59].map(x => c(x, y, 9, sky)
        + p(`M${x - 5} ${y}q0 -5 5 -5`, 'none', 2)).join('')).join(''))],

  // Food preparation and tableware
  ['rolling pin|rolling pins|wooden rolling pin|pastry roller', () =>
    g('rotate(45 48 46)', r(42, 1, 12, 90, wood, 6)
      + r(38, 16, 20, 60, gold, 5) + r(33, 20, 30, 52, peach, 4)
      + p('M40 27V60M46 27V44M57 38V64M43 11H53M43 81H53'))],
  ['cutting board|cutting boards|chopping board|bread board|wooden cutting board|carving board', () =>
    g('rotate(8 48 45)', p('M25 79Q18 79 18 71V34Q18 25 27 25H36Q40 25 40 19V15Q40 7 48 7T56 15V19Q56 25 61 25H69Q78 25 78 34V71Q78 79 71 79Z', wood)
      + c(48, 16, 3, cream) + r(25, 32, 46, 40, peach, 6)
      + p('M35 38V56M59 52V66M51 36V47M40 65V60', 'none', 2))],
  ['colander|strainer|pasta strainer|kitchen strainer|colanders|pasta colander', () =>
    r(6, 40, 84, 8, wood) + r(31, 71, 34, 9, moss)
    + p('M16 36H80Q79 74 48 74T16 36Z', sage) + e(48, 36, 32, 10, cream) + e(48, 36, 26, 6, sky)
    + [28, 38, 48, 58, 68].map(x => c(x, 53, 2, cream)).join('')
    + [36, 48, 60].map(x => c(x, 63, 2, cream)).join('')],
  ['grater|cheese grater|box grater|vegetable grater|graters', () =>
    p('M34 28V18Q34 12 40 12H54Q60 12 60 18V28', 'none', 7)
    + p('M29 23H57L61 78H18Z', sky) + p('M57 23L70 30L80 73L61 78Z', sage)
    + p('M64 38L69 60M16 78H62L81 73', 'none', 5)
    + [34, 49, 64].map(y => p(`M31 ${y}q4 -8 8 0v3h-8ZM44 ${y}q4 -8 8 0v3h-8Z`, cream, 2)).join('')],
  ['mixing bowl|mixing bowls|bowl|bowls|salad bowl|serving bowl|large bowl', () =>
    r(31, 71, 34, 9, wood)
    + p('M11 34H85Q81 76 48 76T11 34Z', cream) + e(48, 34, 37, 12, sage) + e(48, 34, 30, 7, sky)
    + p('M14 47Q48 59 82 47L79 56Q48 68 17 56Z', gold) + p('M25 65Q48 72 71 65')],
  ['measuring cup|measuring cups|measuring jug|liquid measuring cup|glass measuring cup', () =>
    p('M60 35H77Q87 35 83 51L79 63Q77 71 59 71V63Q71 63 72 59L76 43H60Z', peach)
    + p('M9 25H66L62 72Q61 80 42 80T22 72L18 34Z', sky)
    + p('M9 25Q20 19 42 19Q65 19 66 25T42 31L18 30Z', cream)
    + p('M30 39H47M30 46H39M31 53H47M31 60H39M32 67H47M54 39H57M54 53H56M53 67H55')],
  ['plate|plates|dinner plate|dinner plates|salad plate|side plates|dinnerware|plate set', () =>
    c(48, 47, 34, cream) + c(48, 47, 28, sage) + c(48, 47, 22, cream)
    + p('M31 49Q32 64 48 64M48 30Q62 30 65 43')
    + p('M39 18Q48 15 57 18M39 76Q48 79 57 76', 'none', 2)],
  ['mug|mugs|coffee mug|coffee mugs|cup|cups|tea cup|teacup|coffee cup', () =>
    p('M61 35Q87 26 87 46T61 69V60Q78 58 78 47Q78 38 61 44Z', sage)
    + p('M14 26H66L64 64Q63 80 40 80T16 64Z', peach)
    + e(40, 26, 26, 8, cream) + e(40, 26, 20, 4, sage)
    + p('M17 66Q40 74 63 66M15 34Q40 42 65 34') + sprig(40, 53)],
  ['drinking glass|drinking glasses|water glass|water glasses|tumbler|glass tumbler|glassware', () =>
    p('M23 22H73L68 74Q67 80 48 80T28 74Z', sky)
    + e(48, 22, 25, 8, cream) + e(48, 22, 20, 4, sky)
    + p('M28 70Q48 76 68 70M32 36L35 59M39 38L40 49M63 36L61 62')],
  ['pitcher|water pitcher|water jug|glass pitcher|jug|serving pitcher', () =>
    p('M57 25Q87 17 85 41Q83 59 63 60V51Q78 47 77 36Q76 30 58 34Z', sage)
    + p('M11 18H62L59 40Q80 77 58 79Q43 82 26 79Q10 75 25 41L23 30Z', sky)
    + p('M11 18Q43 6 62 18Q57 27 24 23Z', cream)
    + p('M24 41Q41 46 59 41M32 50Q26 61 28 68M24 73Q42 77 61 73')],
  ['cutlery|flatware|silverware|cutlery set|forks and spoons|fork and spoon|silverware set', () =>
    p('M19 13V31Q19 37 27 41L24 73Q23 80 31 80T38 73L35 41Q43 37 43 31V13L37 12V29H34V12H28V29H25V12Z', sky, 2)
    + p('M52 28Q52 11 65 11Q78 11 78 28Q78 37 69 42L72 73Q73 80 65 80T58 73L61 42Q52 38 52 28Z', cream)
    + p('M60 25Q60 20 64 18M31 54V71M65 54V71')],
  ['spatula|spatulas|slotted spatula|turner|pancake turner|fish spatula', () =>
    g('translate(3 0) scale(0.93) rotate(38 48 46)', r(44, 20, 8, 45, sky) + r(41, 3, 14, 33, wood, 6)
      + c(48, 11, 2, cream)
      + p('M40 51H56L68 63L65 86H31L28 63Z', sage)
      + l('M38 64V78M48 58V78M58 64V78'))],
  ['whisk|wire whisk|whisks|balloon whisk|egg whisk|kitchen whisk', () =>
    g('rotate(39 48 46)', p('M44 37Q29 55 29 69Q29 85 48 85T67 69Q67 55 52 37Z', sky)
      + p('M48 36Q27 77 48 85Q69 77 48 36V85')
      + r(41, 4, 14, 36, wood, 6) + r(39, 31, 18, 10, gold, 3) + c(48, 12, 2, cream))],

  // Cleaning and laundry
  ['broom|brooms|straw broom|sweeping brush|kitchen broom|floor broom', () =>
    p('M38 48L69 10Q73 6 76 10Q79 13 75 17L45 53Z', wood)
    + p('M11 68Q22 59 29 46Q33 39 41 43L51 51Q58 56 52 64Q46 72 45 82Q26 82 11 68Z', gold)
    + p('M23 55Q35 66 48 69L52 62Q40 59 28 49Z', clay)
    + p('M29 64L21 74M36 67L30 78M42 71L38 81M65 17L71 22')],
  ['dustpan|dust pan|dustpans|handheld dustpan', () =>
    p('M42 44V15Q42 9 49 9T56 15V44Z', gold) + c(49, 17, 3, cream)
    + p('M10 75L21 42Q23 36 31 36H66Q73 36 75 42L86 75Z', moss)
    + p('M10 75L32 46H65L86 75Z', sage) + p('M27 68L37 54M70 68L60 54M43 54H55')
    + r(9, 73, 78, 8, wood, 3)],
  ['bucket|buckets|pail|cleaning bucket|mop bucket|water bucket|plastic bucket', () =>
    p('M18 42C17 0 79 0 78 42', 'none', 4) + r(36, 9, 24, 8, wood)
    + p('M14 33H82L74 72Q73 80 48 80T22 72Z', sage)
    + e(48, 33, 34, 10, cream) + e(48, 33, 28, 6, sky)
    + p('M24 48L28 66M23 70Q48 77 73 70') + c(74, 45, 4, gold)],
  ['duster|feather duster|dusting wand|microfiber duster|dusters', () =>
    p('M14 72L48 38L56 46L22 80Q17 84 13 80T14 72Z', wood)
    + c(20, 74, 2, cream)
    + p('M36 45Q25 34 39 30Q36 18 50 21Q52 9 63 13Q70 5 78 13T81 26Q88 38 75 42Q78 53 65 52Q62 65 51 59Z', peach)
    + p('M43 52L72 22M56 39L55 30M62 34H72M50 45H62')
    + p('M31 53L40 44L52 56L43 65Z', sage)],
  ['spray bottle|spray bottles|empty spray bottle|cleaning spray bottle|mist bottle', () =>
    p('M43 21L28 20V11H59Q69 11 70 25H57V34H43Z', clay)
    + p('M38 21Q37 32 29 35Q36 36 44 26V21Z', wood) + r(22, 10, 9, 12, gold, 2)
    + p('M16 14L10 12M16 20L9 23M20 26L16 31')
    + p('M43 34H58Q70 39 63 48Q75 57 72 73Q72 81 64 81H36Q28 81 28 72Q28 56 40 47Z', sage)
    + r(39, 30, 23, 8, moss) + r(37, 55, 26, 19, cream) + p('M46 64H57M51 59V69', 'none', 3)],
  ['scrub brush|scrubbing brush|cleaning brush|floor scrubber|hand scrubber|scrub brushes', () =>
    p('M20 47V38Q20 21 37 21H58Q76 21 76 38V47H65V39Q65 32 58 32H37Q31 32 31 39V47Z', wood)
    + p('M15 54H81L86 78L73 76L65 81L52 77L43 81L33 76L21 81L10 77Z', gold)
    + l('M23 61L20 76M35 63L33 72M47 60V74M59 64L61 73M73 61L75 72', 2)
    + r(10, 42, 76, 16, sage, 8) + p('M20 49H49')],
  ['sponge|sponges|dish sponge|cleaning sponge|kitchen sponge|scrub sponge', () =>
    c(30, 24, 10, sky) + c(48, 14, 5, cream) + c(59, 28, 8, sky) + p('M25 24Q25 20 29 19M59 24H60')
    + p('M11 46Q15 36 25 38Q46 44 68 36Q82 30 83 43L85 61L12 67Z', moss)
    + p('M11 50Q13 44 21 46Q42 52 71 44Q84 40 84 49V70Q82 78 73 77Q45 73 26 80Q11 84 11 72Z', gold)
    + c(26, 62, 5, cream) + c(43, 68, 3, peach) + c(65, 59, 6, peach) + c(76, 68, 2, cream)],
  ['trash can|garbage can|rubbish bin|trash bin|waste bin|dustbin|trash cans|garbage bin', () =>
    p('M20 29H76L71 74Q70 81 62 81H34Q26 81 25 74Z', sage)
    + p('M32 41L35 70M48 41V70M64 41L61 70M39 23V13H57V23', 'none', 4)
    + p('M16 27Q17 21 26 21H70Q79 21 80 27Z', cream)
    + r(13, 27, 70, 8, moss)],
  ['laundry basket|clothes basket|laundry hamper|hamper|laundry baskets|washing basket', () =>
    p('M14 40Q14 28 26 28Q24 16 41 19Q50 9 65 20L77 40Z', peach)
    + p('M39 41Q50 17 70 24Q81 25 79 41Z', cream) + p('M29 28Q44 28 44 34M53 34Q66 26 70 34')
    + p('M11 41H85L78 73Q77 80 69 80H27Q19 80 18 73Z', sage)
    + r(8, 36, 80, 10, moss) + r(34, 38, 28, 6, cream, 3)
    + [23, 34, 45, 56, 67].map(x => r(x, 52, 6, 19, cream, 3)).join('')],
  ['iron|clothes iron|steam iron|irons|clothing iron|electric iron', () =>
    p('M71 41Q88 40 85 24Q84 17 81 12', 'none', 4)
    + p('M26 51Q36 22 49 22H67Q74 22 74 34V57H64V37Q64 33 60 33H50Q44 33 40 50Z', peach)
    + r(43, 41, 15, 9, gold) + p('M10 73Q25 44 70 48L77 68L78 73Z', sage)
    + p('M27 65Q37 52 61 55L64 65Z', sky)
    + r(8, 71, 73, 9, wood) + p('M16 56L10 52M23 48L19 41M31 40L30 34')],
  ['ironing board|ironing boards|folding ironing board|full size ironing board', () =>
    l('M25 36L70 79M70 36L25 79', 6) + c(48, 58, 5, gold)
    + r(14, 76, 19, 6, wood) + r(62, 76, 19, 6, wood)
    + p('M7 31Q20 21 38 21H72Q81 21 81 31V37H9Z', sage)
    + p('M79 27H89V36H79Z', sky) + p('M11 31H79M35 21L23 30M51 21L39 30M67 21L55 30')],
  ['drying rack|clothes drying rack|clothes airer|laundry rack|laundry drying rack|clothes horse', () =>
    l('M19 80L62 37M76 80L33 37M31 80L74 37M84 80L43 37', 4)
    + p('M8 19L30 34H67L86 19V27L69 41H27L8 27Z', wood)
    + p('M24 30Q25 25 39 29L38 54L21 51Z', sky)
    + p('M50 34Q50 30 56 30H73L71 58H51Z', gold)
    + p('M51 48H71M51 53H71M22 46L38 49') + c(47, 56, 4, cream)],

  // Furniture and storage
  ['sofa|sofas|couch|couches|loveseat|love seat|two seater sofa', () =>
    r(17, 67, 10, 14, wood, 2) + r(69, 67, 10, 14, wood, 2)
    + r(14, 24, 68, 45, moss, 11) + r(19, 28, 29, 28, sage, 8) + r(48, 28, 29, 28, sage, 8)
    + c(34, 40, 2, moss) + c(62, 40, 2, moss)
    + p('M10 54Q5 51 7 45Q9 39 16 40Q24 40 24 50V60H72V50Q72 40 80 40Q87 39 89 45Q91 51 86 54V67Q86 74 79 74H17Q10 74 10 67Z', sage)
    + r(23, 52, 25, 12, cream, 5) + r(48, 52, 25, 12, cream, 5)],
  ['armchair|armchairs|arm chair|easy chair|accent chair|reading chair|lounge chair', () =>
    p('M23 66H34L30 81H23ZM62 66H73V81H66Z', wood)
    + p('M22 60L15 30Q10 13 29 14H67Q86 13 81 30L74 60Z', clay)
    + r(24, 19, 48, 39, peach, 12) + c(39, 32, 2, clay) + c(56, 32, 2, clay)
    + r(20, 53, 56, 19, clay, 6)
    + p('M17 69L12 50Q11 41 21 41Q29 41 30 49L32 69ZM79 69L84 50Q85 41 75 41Q67 41 66 49L64 69Z', peach)
    + r(30, 50, 36, 15, cream, 6)],
  ['chair|chairs|dining chair|dining chairs|kitchen chair|kitchen chairs|wooden chair', () =>
    p('M20 78L23 12H30L28 78ZM68 78L66 12H73L76 78Z', wood)
    + r(20, 13, 56, 15, gold, 5) + l('M39 28V50M48 28V50M57 28V50', 4)
    + p('M18 56H27L24 81H17ZM69 56H78L79 81H72Z', wood)
    + r(14, 49, 68, 11, wood) + p('M16 49Q16 43 24 43H72Q80 43 80 49Z', sage)],
  ['dining table|dining room table|kitchen table|table|tables|wooden table', () =>
    p('M19 37H27V68H19ZM68 37H76V68H68ZM12 42H23L21 81H13ZM73 42H84L83 81H75Z', wood)
    + r(13, 39, 70, 12, peach, 2)
    + p('M7 36L21 24H75L89 36V44H7Z', wood) + p('M7 36L21 24H75L89 36Z', gold)
    + p('M26 30H45M57 33H76', 'none', 2)],
  ['desk|desks|writing desk|office desk|study desk|computer desk', () =>
    p('M15 33H23V81H15ZM74 33H82V81H74Z', wood)
    + r(13, 31, 70, 15, peach, 1) + r(52, 33, 30, 42, wood, 2)
    + r(55, 37, 24, 15, cream, 2) + r(55, 55, 24, 16, cream, 2)
    + l('M29 39H37M63 43H71M63 61H71')
    + r(9, 24, 78, 10, gold, 3) + p('M18 24L16 12H31L29 24Z', moss)
    + p('M20 17L16 8M26 17L29 7')],
  ['stool|stools|bar stool|bar stools|barstool|barstools|counter stool|kitchen stool', () =>
    p('M30 27H39L26 80H17ZM57 27H66L79 80H70ZM44 27H52V71H44Z', wood)
    + e(48, 59, 24, 6, 'none') + r(24, 54, 48, 7, gold)
    + p('M18 25H78V34Q78 43 48 43T18 34Z', moss) + e(48, 25, 30, 10, sage)
    + p('M30 24Q42 19 57 22')],
  ['bed|beds|bed frame|bed frames|twin bed|double bed|queen bed|single bed|wooden bed frame', () =>
    r(15, 18, 66, 47, wood, 8) + r(20, 24, 56, 27, peach, 6)
    + p('M16 42H80L87 64H9Z', cream) + r(24, 34, 23, 14, cream, 6) + r(49, 34, 23, 14, cream, 6)
    + p('M15 47H81L87 63V70H9V63Z', sage) + p('M13 54H83M25 54L23 63M71 54L73 63')
    + r(9, 62, 78, 12, wood, 3) + r(9, 59, 9, 22, gold) + r(78, 59, 9, 22, gold)],
  ['dresser|dressers|chest of drawers|bureau|drawer chest|drawers|bedroom dresser', () =>
    r(19, 66, 10, 15, wood, 2) + r(67, 66, 10, 15, wood, 2)
    + r(16, 18, 64, 56, wood) + r(12, 12, 72, 10, gold)
    + [25, 41, 57].map(y => r(21, y, 54, 14, peach, 2)
      + c(34, y + 7, 2, cream) + c(62, y + 7, 2, cream)).join('')],
  ['nightstand|night stand|nightstands|bedside table|bedside tables|bedside cabinet|end table|side table', () =>
    p('M22 60H31L27 81H20ZM65 60H74L76 81H69Z', wood)
    + r(18, 24, 60, 43, sage) + r(14, 18, 68, 9, wood)
    + r(23, 31, 50, 16, cream) + c(48, 39, 3, gold) + r(23, 51, 50, 11, moss, 1)
    + r(31, 56, 25, 6, peach, 1)],
  ['bookcase|bookcases|bookshelf|bookshelves|book shelf|book shelves|shelving unit|shelves', () =>
    r(18, 9, 60, 72, wood, 2) + r(24, 15, 48, 60, cream, 1)
    + r(25, 21, 8, 21, sky, 1) + r(33, 17, 10, 25, clay, 1) + r(43, 23, 8, 19, gold, 1)
    + p('M52 38L62 18L70 22L60 42Z', sage) + p('M34 24H42M34 31H42M56 30L64 34')
    + r(21, 42, 54, 6, wood, 1) + r(26, 67, 25, 8, moss, 1) + r(26, 59, 21, 8, peach, 1)
    + r(54, 51, 13, 24, gold, 2) + p('M55 57H66M55 68H66')],
  ['wardrobe|armoire|wardrobes|wardrobe closet|clothes cabinet|freestanding closet', () =>
    r(23, 70, 10, 11, wood, 1) + r(63, 70, 10, 11, wood, 1)
    + r(20, 13, 56, 62, wood) + r(16, 9, 64, 8, gold)
    + r(24, 20, 24, 50, peach, 2) + r(48, 20, 24, 50, sage, 2)
    + r(53, 24, 14, 40, sky, 7) + p('M56 37L62 31M58 45L64 39M31 28V43')
    + l('M42 42V50M53 42V50')],
  ['storage bin|storage bins|storage tote|storage totes|plastic bin|plastic bins|storage container|storage box|storage boxes', () =>
    p('M13 37H83L78 73Q77 80 68 80H28Q19 80 18 73Z', sage)
    + p('M9 33L20 23H76L87 33V41H9Z', cream)
    + p('M9 33H87M23 50L25 69M73 50L71 69')
    + r(31, 48, 34, 20, cream, 3) + p('M38 55H58M38 61H50')
    + r(19, 31, 14, 13, moss, 2) + r(63, 31, 14, 13, moss, 2)],
  ['coat rack|coat stand|coat tree|standing coat rack|hat stand|coat hanger stand', () =>
    p('M44 13H52V64Q72 65 74 81H65Q63 71 51 71V81H45V71Q33 71 31 81H22Q24 65 44 64Z', wood)
    + l('M47 34Q25 32 25 16M47 44Q69 42 69 26M47 25Q60 25 60 13', 5)
    + c(48, 13, 5, gold) + c(25, 16, 4, gold) + c(69, 26, 4, gold) + c(60, 13, 4, gold)
    + p('M18 22Q23 16 31 22L36 55L27 57L26 38L24 62H14Z', sage)
    + p('M16 49H24M16 54H24')],

  // Lighting, decor and bedding
  ['floor lamp|floor lamps|standing lamp|reading lamp|standing light|tall lamp', () =>
    r(45, 73, 38, 8, wood) + l('M64 74V30C64 7 33 4 33 20', 5)
    + p('M53 74L58 64H70L75 74Z', gold) + c(33, 43, 8, gold)
    + p('M11 41Q13 28 27 23V15H39V23Q53 28 55 41Z', moss)
    + l('M20 33L30 27M46 41V52', 2) + c(46, 54, 2, gold)],
  ['table lamp|lamp|lamps|bedside lamp|nightstand lamp|table lamps', () =>
    r(29, 74, 38, 7, wood) + p('M42 41H54Q53 49 62 58Q70 68 57 75H39Q26 68 34 58Q43 49 42 41Z', sage)
    + l('M66 38V54', 2) + c(66, 54, 3, gold) + c(48, 13, 5, gold)
    + p('M31 15H65L76 44H20Z', cream)
    + p('M31 15H65V21H31ZM22 37H74L76 44H20Z', gold)
    + sprig(48, 61)],
  ['mirror|mirrors|wall mirror|hanging mirror|vanity mirror|oval mirror', () =>
    p('M28 27L48 9L68 27', 'none', 3) + c(48, 10, 3, wood)
    + e(48, 49, 31, 32, gold) + e(48, 49, 25, 26, sky)
    + p('M32 45L44 33M35 57L57 35M47 62L62 47', 'none', 3)],
  ['vase|vases|flower vase|glass vase|ceramic vase|flower vases', () =>
    p('M33 13H63Q50 32 67 43Q87 58 64 80H32Q9 58 29 43Q46 32 33 13Z', peach)
    + e(48, 13, 15, 5, cream) + p('M38 27Q48 30 58 27M36 34Q48 37 60 34')
    + p('M23 51Q48 56 73 51Q79 60 70 72Q48 76 26 72Q17 60 23 51Z', cream)
    + p('M25 62L33 56L42 68L51 56L60 68L70 58', 'none', 3)],
  ['rug|rugs|area rug|area rugs|throw rug|floor rug|runner rug|woven rug', () =>
    g('translate(5 3) scale(0.9) rotate(-12 48 46)', r(20, 16, 56, 61, clay, 1)
      + p('M23 16V10M33 16V10M43 16V10M53 16V10M63 16V10M73 16V10M23 77V83M33 77V83M43 77V83M53 77V83M63 77V83M73 77V83')
      + r(26, 22, 44, 49, cream, 1) + p('M48 25L67 46L48 68L29 46Z', moss)
      + p('M48 35L57 46L48 57L39 46Z', gold))],
  ['pillow|pillows|throw pillow|cushion|cushions|bed pillow|bed pillows|throw pillows', () =>
    g('rotate(9 48 48)', p('M14 21Q17 15 28 22Q48 15 68 22Q83 14 82 25Q76 46 82 68Q86 82 68 74Q48 81 28 74Q10 82 14 68Q19 48 14 21Z', sage)
      + p('M23 29Q48 21 73 29Q68 49 73 67Q48 75 23 67Q28 49 23 29Z', cream)
      + p('M16 23L30 35M79 23L66 35M16 73L29 62M80 73L67 62')
      + sprig(48, 48))],
  ['duvet|duvets|comforter|quilt|quilts|comforters|bedspread|quilted blanket|blanket|blankets', () =>
    p('M15 44Q11 28 30 26H78Q86 53 74 73H33Q10 77 15 44Z', peach)
    + p('M16 45Q21 53 34 52H70Q57 65 66 76H27Q11 74 16 45Z', cream)
    + p('M73 63H30Q23 63 23 58Q23 53 30 53H70')
    + p('M13 36Q7 17 31 17H73Q86 17 82 39Q77 58 85 77L43 81Q32 60 37 42Q14 46 13 36Z', sage)
    + p('M36 41Q35 26 27 25H17Q9 29 13 36Q16 43 36 41Z', cream)
    + p('M23 31H27M26 17Q44 16 37 42M40 34H82M37 51H80M39 66H81M47 17C60 27 44 53 56 79M64 17C76 27 59 55 72 78')],
];
