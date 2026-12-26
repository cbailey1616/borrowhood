import { p, r, e, c, l, g, sage, moss, cream, gold, peach, wood, sky, clay, ink } from './shapes';

const tilt = (angle, body) => g(`rotate(${angle} 48 46)`, body);
const socket = x => r(x, 28, 12, 21, sky, 3) + e(x + 6, 29, 6, 3, cream)
  + p(`M${x} 42h12`) + e(x + 6, 29, 2, 1, ink);

export default [
  // Hand tools
  ['hammer|hammers|claw hammer|framing hammer|carpenters hammer', () =>
    tilt(27, r(38, 23, 13, 61, wood, 5) + r(36, 51, 17, 34, gold, 6)
      + p('M36 59H53M42 66V77')
      + p('M18 18H28L32 23H37V18H52Q72 19 81 37Q64 28 52 38H37V33H32L28 38H18Z', sky)
      + p('M26 19V37M44 24H49M69 31L77 35'))],
  ['mallet|rubber mallet|rubber hammer|dead blow hammer|mallets', () =>
    tilt(-23, r(41, 11, 14, 74, wood, 6) + p('M47 51V74')
      + r(17, 19, 62, 25, moss, 5) + r(16, 17, 12, 29, sage, 4) + r(68, 17, 12, 29, sage, 4)
      + p('M35 26H60M42 74H54') + c(48, 78, 2, cream))],
  ['screwdriver|screwdrivers|screw driver|flathead screwdriver|flat head screwdriver|slotted screwdriver', () =>
    p('M36 54L65 25L70 15L80 9L87 16L81 26L71 31L42 60Z', sky)
    + p('M68 24L73 29M76 13L83 20')
    + p('M9 69Q8 63 15 56L32 39L40 40L54 54L55 62L39 78Q29 88 20 80Z', gold)
    + p('M14 66L32 48M23 72L39 56M32 76L46 63', 'none', 3)
    + p('M31 39L37 33L62 58L56 64Z', moss)],
  ['pliers|combination pliers|pair of pliers|slip joint pliers|linesman pliers', () =>
    p('M32 10H42L44 25L51 32L66 54L56 59L43 42L32 32Z', sky)
    + p('M64 10H54L52 25L45 32L30 54L40 59L53 42L64 32Z', sky)
    + p('M33 18H42M54 18H63M33 24H43M53 24H63')
    + c(48, 36, 11, sage) + c(48, 36, 4, cream)
    + p('M32 43L43 49Q33 58 31 76Q30 84 20 81Q14 80 17 70Q20 55 32 43Z', clay)
    + p('M64 43L53 49Q63 58 65 76Q66 84 76 81Q82 80 79 70Q76 55 64 43Z', clay)
    + p('M27 49L37 55M59 55L69 49')],
  ['wrench|wrenches|spanner|combination wrench|open end wrench|spanners', () =>
    p('M49 31Q46 10 70 9L59 21L63 31L74 35L86 23Q86 48 64 46L36 73Q32 85 19 81Q6 77 11 64Q14 57 22 57Z', sky)
    + p('M15 68L19 63L26 64L30 70L26 76L19 75Z', cream)
    + p('M30 60L52 38L57 43L35 65Z', moss) + p('M54 22Q54 32 61 36')],
  ['socket set|socket wrench set|ratchet set|socket kit|sockets|socket wrench kit', () =>
    p('M35 21V13H61V21', 'none', 6) + r(10, 19, 76, 62, sage, 8)
    + r(15, 23, 66, 30, moss, 5) + [18, 34, 50, 66].map(socket).join('')
    + r(15, 56, 66, 21, cream, 6) + r(21, 63, 50, 7, sky, 3)
    + r(47, 61, 30, 11, clay, 5) + c(26, 66, 9, sky) + r(23, 63, 6, 6, gold, 1)
    + p('M54 63V70M60 63V70')],
  ['allen keys|allen key set|hex keys|hex key set|allen wrenches|allen wrench set|hex wrench set', () =>
    tilt(-12, p('M21 76V18Q21 12 27 12H73V20H29V76Z', sky)
      + p('M34 76V31Q34 26 40 26H70V34H42V76Z', cream)
      + p('M47 76V44Q47 39 53 39H68V47H55V76Z', sky)
      + p('M60 76V56Q60 51 65 51H74V59H68V76Z', cream)
      + p('M16 43L72 61V73H16Z', gold) + p('M16 53L72 68') + c(25, 63, 3, moss))],
  ['tape measure|measuring tape|tape measures|measuring tapes|retractable tape measure', () =>
    p('M13 63H63V77H13Z', cream) + p('M18 63V70M25 63V67M32 63V70M39 63V67')
    + r(9, 60, 7, 21, wood, 2) + r(39, 17, 24, 10, moss, 3)
    + p('M37 73V38Q38 22 54 22H66Q86 22 86 42V66Q86 78 75 78H42Z', gold)
    + p('M37 62H48L54 69H86L81 78H41L37 74Z', moss)
    + c(62, 45, 16, cream) + c(62, 45, 9, sage) + p('M58 45H66')],
  ['clamp|clamps|c clamp|c clamps|g clamp|wood clamp|woodworking clamps', () =>
    p('M70 13V29H41Q34 29 34 36V53Q34 60 41 60H69V73H33Q18 73 18 58V29Q18 13 34 13Z', moss)
    + p('M25 54V31Q25 21 36 21H51') + r(55, 23, 20, 8, wood, 2)
    + r(60, 43, 9, 37, sky, 2) + r(53, 39, 23, 8, cream, 2)
    + p('M60 53L69 50M60 59L69 56') + r(54, 60, 21, 12, sage, 3)
    + r(44, 76, 41, 6, gold, 3)],
  ['utility knife|box cutter|box cutters|stanley knife|retractable knife|utility knives', () =>
    p('M50 36L77 9L86 12L84 31L64 51Z', sky) + p('M69 17L78 36M60 26L69 44')
    + p('M12 59L44 27Q47 24 51 26L70 45L36 79Q29 86 21 80L12 71Q6 65 12 59Z', gold)
    + p('M23 55L47 31L56 40L32 64Z', cream) + p('M33 45L42 36L52 46L43 55Z', moss)
    + c(25, 70, 4, wood) + p('M41 64L48 64M49 56H56M57 48H64')],
  ['chisel|wood chisel|woodworking chisel|carving chisel|chisels', () =>
    p('M12 66L40 38L57 55L29 83Z', sky) + p('M17 61L34 78L29 83L12 66Z', cream)
    + p('M23 59L39 43M39 68L51 56') + p('M36 40L44 32L64 52L56 60Z', gold)
    + p('M42 35Q51 29 54 19L64 9Q69 6 75 11L85 21Q89 26 84 31L76 39Q67 42 61 54Z', wood)
    + p('M57 32L70 19M64 39L77 26M61 12L82 33')],
  ['speed square|rafter square|triangle square|carpenters square|framing triangle', () =>
    p('M16 11L87 75H16Z', gold) + p('M31 39L59 63H31Z', cream)
    + p('M25 20L22 24M34 28L28 35M43 36L40 40M52 44L46 51M61 52L58 56M70 60L64 67')
    + c(23, 67, 3, cream) + r(11, 74, 76, 8, wood, 2)],
  ['hacksaw|hack saw|hacksaws|metal hacksaw|metal cutting saw', () =>
    tilt(-4, p('M15 57V40Q15 26 29 26H75V36H30Q25 36 25 42V57Z', sky)
      + r(14, 54, 65, 8, cream, 2) + p('M25 62L28 59M34 62L37 59M43 62L46 59M52 62L55 59')
      + p('M64 26H79Q86 26 86 37V60L82 81H69L70 64H61Z', clay)
      + p('M71 36H79V55H69Z', cream) + c(19, 58, 2, wood) + c(65, 58, 2, wood))],
  ['bench vise|vise|bench vice|woodworking vise|table vise|vice', () =>
    r(26, 68, 55, 12, wood, 3) + r(33, 59, 41, 10, sky, 3)
    + p('M50 20H67V30H85V41H74V62H43V46H50Z', moss)
    + r(26, 40, 35, 13, sky, 2) + p('M21 21H37V55H21L17 48Z', sage)
    + r(19, 17, 20, 11, cream, 2) + r(48, 17, 21, 11, cream, 2)
    + l('M14 34V69', 5) + r(9, 43, 15, 11, gold, 3)
    + c(14, 34, 4, gold) + c(14, 69, 4, gold) + p('M44 41V53M51 41V53M33 74H38M69 74H74')],
  ['bolt cutters|bolt cutter|bolt croppers|heavy duty bolt cutters', () =>
    p('M44 33L16 78M52 33L80 78', 'none', 8)
    + p('M32 44L42 51L24 80Q21 84 16 81L12 78Q9 76 13 69Z', clay)
    + p('M64 44L54 51L72 80Q75 84 80 81L84 78Q87 76 83 69Z', clay)
    + p('M37 39V23L43 9H46L48 27L50 9H53L59 23V39Z', sky)
    + r(30, 28, 36, 14, moss, 6) + c(38, 35, 3, gold) + c(58, 35, 3, gold)
    + p('M41 23H46M50 23H55M18 62L28 69M68 69L78 62')],
  ['crowbar|pry bar|wrecking bar|crow bar|prybar', () =>
    p('M19 82Q8 72 22 59L65 24Q69 19 63 18Q57 18 52 25L43 20C55 1 79 10 78 24Q78 30 69 37L32 68L28 82Z', sky)
    + p('M32 51L61 27L69 37L40 61Z', clay)
    + p('M43 20L52 25L46 34L44 27L37 28Z', cream) + p('M20 68H32M23 82L25 76M58 32L64 41')],
  ['drill bits|drill bit set|twist drill bits|set of drill bits|wood drill bits|masonry drill bits', () =>
    r(14, 15, 68, 66, moss, 7) + r(20, 21, 56, 47, cream, 3)
    + [24, 37, 50, 63].map((x, i) => g('translate(' + x + ' ' + (39 - i * 4) + ')',
      p('M0 25V5L4 0L9 5V36H0Z', i < 2 ? sky : gold)
      + p('M0 12L9 6M0 20L9 14M0 28L9 22'))).join('')
    + r(18, 56, 60, 20, sage, 4) + p('M26 65H31M39 65H44M52 65H57M65 65H70')
    + r(38, 73, 20, 9, wood, 2)],
  ['screws|wood screws|screw|drywall screws|deck screws', () =>
    [0, 1].map(i => g('translate(' + (i * 33 - 21) + ' ' + (i * 5) + ')',
      tilt(22, p('M42 23H54V68L48 79L42 68Z', i ? sky : gold)
      + p('M32 18H64L54 32H42Z', i ? sky : gold)
      + e(48, 18, 16, 7, i ? cream : peach)
      + p('M39 18H57M48 14V22M40 43L56 37M40 51L56 45M40 59L56 53M40 67L56 61')))).join('')],
  ['nuts and bolts|bolts|hex bolts|bolt|hex bolt', () =>
    tilt(33, r(34, 28, 19, 56, sky, 3)
      + p('M25 19L34 14H53L62 19V33L53 38H34L25 33Z', sage)
      + p('M25 19L34 24H53L62 19M34 24V38M53 24V38M34 54L53 49M34 63L53 58M34 72L53 67M34 80L53 75'))
    + p('M53 58L69 51L85 58V75L69 82L53 75Z', gold) + c(69, 67, 8, cream)
    + p('M62 68Q69 62 76 68')],
  ['nails|finishing nails|wood nails|framing nails|box of nails', () =>
    r(20, 25, 56, 37, wood, 3) + p('M20 39L9 25L14 19L34 40M76 39L87 25L82 19L62 40', gold)
    + [-23, 4, 27].map((a, i) => g('translate(' + (i * 11 - 11) + ' ' + (i === 1 ? 0 : 9) + ')',
      tilt(a, r(44, 14, 8, 45, sky, 2) + e(48, 14, 11, 4, cream)))).join('')
    + r(15, 42, 66, 38, gold, 3) + p('M15 50H81') + r(29, 55, 38, 20, cream, 4)
    + p('M37 60H59L54 65L37 65ZM37 59V67M44 70H58', moss)],
  ['wood glue|carpenters glue|woodworking glue|pva glue', () =>
    r(42, 8, 12, 24, clay, 4) + r(35, 23, 26, 12, wood, 3)
    + p('M35 33H61Q62 39 70 46Q74 49 74 56V75Q74 81 67 81H29Q22 81 22 75V55Q22 49 26 46Q34 39 35 33Z', cream)
    + p('M22 51H74V73H22Z', gold) + p('M42 24V29M48 24V29M54 24V29')
    + p('M48 45Q64 61 57 68Q48 77 39 68Q32 61 48 45Z', clay) + p('M43 60Q42 64 45 66')],
  ['duct tape|duck tape|gaffer tape|gaffers tape|roll of duct tape', () =>
    p('M12 35V61Q12 79 46 79H79L85 50L71 48V35Z', moss)
    + e(42, 35, 30, 17, sky) + e(42, 35, 17, 9, cream)
    + p('M26 38Q42 28 58 38M22 51V69')
    + p('M42 52L83 46L79 55L84 60L79 67L82 74L42 79Z', sky) + p('M49 59L70 56')],
  ['work gloves|garden gloves|gardening gloves|leather gloves|pair of work gloves', () =>
    tilt(-15, p('M16 57L13 39Q12 33 19 33V17Q20 9 28 16Q35 9 39 19Q46 12 49 21V46L43 62Z', sage)
      + r(16, 56, 32, 14, moss, 3) + p('M19 33L23 42M28 16V32M39 19V32'))
    + p('M45 68L32 49C28 41 37 37 42 42L48 48V23Q50 15 57 22V17Q61 8 67 17V22Q77 15 77 26V33Q86 28 86 38L83 56L76 68Z', gold)
    + p('M57 22V37M67 22V37M77 32V41M47 49Q56 50 55 59')
    + r(43, 65, 36, 16, clay, 4) + p('M52 70V76M61 70V76M70 70V76')],
  ['hard hat|hard hats|hardhat|construction helmet|safety helmet', () =>
    p('M16 59Q16 21 48 21Q80 21 80 59Z', gold) + p('M38 49L41 18Q48 14 55 18L58 49Z', peach)
    + p('M30 34L28 49M66 34L68 49') + r(15, 53, 66, 11, wood, 4)
    + p('M14 62H82Q94 70 83 74Q48 85 13 74Q2 70 14 62Z', gold)
    + p('M24 69Q48 75 72 69') + r(40, 51, 16, 12, cream, 3)],

  // Power tools and workshop equipment
  ['circular saw|circular saws|skill saw|skilsaw|cordless circular saw', () =>
    p('M26 40V25Q26 16 35 16H60Q66 16 73 34H63L58 25H36V40Z', wood)
    + r(11, 36, 38, 33, moss, 6) + c(53, 56, 25, sky)
    + p('M34 73L37 66M45 80L46 72M57 81L56 73M69 75L66 69M77 65L71 62')
    + p('M22 56Q24 28 53 28Q82 28 84 56Z', gold) + p('M34 46Q48 26 71 42')
    + c(53, 56, 10, sage) + c(53, 56, 4, cream) + r(10, 64, 76, 6, wood, 2)],
  ['chainsaw|chain saw|chainsaws|electric chainsaw|cordless chainsaw|gas chainsaw', () =>
    p('M38 46L70 16Q77 10 84 17Q91 24 84 32L51 61Z', sky)
    + p('M47 48L75 22Q80 19 81 25L53 54Z', cream)
    + p('M54 30L57 33M62 23L65 26M68 47L71 50M76 39L79 42M76 11V14M85 22H88')
    + p('M18 53H10V74H29M27 51V34Q27 27 34 27H44L53 42', 'none', 6)
    + p('M18 50L27 40H48L64 57V75L56 81H18Z', clay)
    + r(27, 48, 29, 25, gold, 7) + c(43, 61, 7, sky) + p('M21 59H28M21 66H28M49 43L58 34')],
  ['jigsaw|jig saw|jigsaws|electric jigsaw|cordless jigsaw', () =>
    p('M17 47V30Q17 15 34 15H64Q76 15 76 28V63H50L42 53H25Q17 53 17 47Z', sage)
    + r(28, 25, 37, 12, cream, 6) + r(15, 38, 20, 14, moss, 4)
    + p('M50 42H76V62H50Z', gold) + p('M56 48H69M56 54H65')
    + r(53, 62, 18, 6, sky, 1) + p('M62 68V82M43 54V70H27', 'none', 4)
    + r(20, 70, 64, 7, wood, 2) + p('M18 45Q10 45 9 56')],
  ['miter saw|mitre saw|chop saw|compound miter saw|sliding miter saw', () =>
    p('M15 70L28 25H41L30 70Z', moss) + p('M26 28L44 13H73V22H50L41 38Z', wood)
    + c(54, 44, 24, sky) + c(54, 44, 17, cream)
    + p('M30 54Q19 22 51 17Q78 14 82 40Z', clay) + p('M36 31Q53 14 70 31')
    + c(54, 44, 7, gold) + p('M35 55L40 54M43 65L46 60M56 68V63M70 61L66 57M77 50L71 49')
    + r(11, 62, 76, 9, sage, 2) + r(8, 71, 80, 10, wood, 3) + p('M42 71L35 81M56 71L63 81')],
  ['nail gun|nailer|brad nailer|finish nailer|framing nailer|cordless nail gun', () =>
    p('M27 41L36 74H54L46 39Z', moss) + r(31, 70, 28, 9, wood, 3)
    + p('M70 43V51L37 75H68L81 54V43Z', sky) + p('M54 70L74 55M67 68L74 60')
    + r(14, 18, 22, 32, gold, 5) + r(10, 13, 30, 9, wood, 4)
    + p('M30 21H55L67 28H79V46H30Z', clay) + p('M38 28H54M38 35H63M52 46V51H48')
    + r(73, 36, 11, 19, moss, 2) + l('M81 55V62')],
  ['staple gun|staple guns|stapler gun|heavy duty staple gun|manual staple gun|tacker', () =>
    tilt(-4, p('M18 44L76 21Q84 18 86 29L27 54Z', moss)
      + p('M13 37H36L48 52H74L80 73H13Z', gold)
      + r(12, 68, 72, 10, sky, 2) + r(9, 39, 10, 41, wood, 2)
      + c(30, 49, 5, cream) + p('M32 61H70M64 34L73 31M52 39L58 36'))],
  ['impact driver|cordless impact driver|impact gun|impact wrench|electric impact wrench', () =>
    r(13, 18, 10, 26, moss, 4) + p('M28 39H48L44 60L54 73H25L31 58Z', sage)
    + p('M26 39L32 60H44L47 39Z', moss) + r(46, 39, 10, 12, clay, 3)
    + r(19, 14, 39, 33, gold, 7) + p('M56 17H66L75 25V37L66 44H56Z', sky)
    + r(73, 24, 13, 14, wood, 3) + r(19, 66, 43, 15, moss, 4)
    + r(49, 70, 13, 7, gold, 2) + p('M27 24H42M27 30H39M27 36H34M26 74H39')],
  ['angle grinder|angle grinders|cordless angle grinder|disc grinder|cutoff tool', () =>
    p('M29 46L66 15L83 33L44 64Z', sage) + p('M57 22L67 13Q73 7 80 14L85 21Q90 28 82 35L76 40Z', moss)
    + p('M49 36L57 45M43 41L51 50M67 23L79 26') + r(23, 17, 12, 33, wood, 4)
    + r(19, 32, 20, 6, gold, 2) + c(33, 59, 22, sky) + c(33, 59, 15, cream)
    + p('M11 64Q7 38 30 34Q54 31 58 54L50 56Q44 37 28 43Q17 46 18 63Z', clay)
    + c(33, 59, 7, moss)],
  ['air compressor|air compressors|portable air compressor|compressor|pancake compressor', () =>
    p('M20 56V25Q20 15 31 15H59Q70 15 70 26V56', 'none', 5)
    + r(31, 11, 28, 9, wood) + r(19, 29, 37, 26, moss, 6)
    + p('M26 36H46M26 42H43M72 35Q86 35 85 54V66', 'none', 3)
    + c(64, 36, 12, cream) + p('M64 36L70 30M60 42H68') + r(60, 66, 13, 15, wood)
    + r(10, 48, 70, 26, clay, 12) + p('M37 57H64M27 63H46') + c(22, 72, 10, moss) + c(22, 72, 4, cream)],
  ['heat gun|hot air gun|heatgun|electric heat gun|heat guns', () =>
    p('M32 46L27 72Q26 78 33 78H45L53 48Z', moss) + r(42, 48, 12, 14, gold, 3)
    + p('M18 26H53L68 34V47L53 55H18Q8 51 8 40Q8 29 18 26Z', gold)
    + r(61, 31, 21, 19, sky, 3) + r(78, 29, 8, 23, wood, 2)
    + c(30, 41, 10, sage) + p('M26 36V46M33 36V46M47 34H54M47 41H54M39 62L36 71')
    + p('M68 22Q63 19 68 15M78 22Q73 17 78 10')],
  ['multimeter|multi meter|digital multimeter|voltmeter|volt meter|electrical tester', () =>
    p('M32 66Q25 87 16 76Q12 71 12 54M52 67Q58 88 75 77Q83 72 83 53', 'none', 3)
    + r(21, 10, 52, 67, gold, 8) + r(28, 17, 38, 18, cream)
    + p('M35 23V29M42 22H49V26H42V30H49M56 22L59 30L62 22')
    + c(47, 51, 12, moss) + p('M42 57L52 45', 'none', 5) + c(34, 68, 4, clay) + c(59, 68, 4, sky)
    + l('M12 21V39M83 21V39') + r(8, 34, 8, 24, clay) + r(79, 34, 8, 24, sage)],
  ['soldering iron|solder iron|soldering kit|soldering gun|soldering iron kit', () =>
    p('M12 81L22 61L42 40L53 51L32 72Z', sky) + p('M22 61L32 72M31 58L36 63M36 53L41 58')
    + p('M63 21Q70 7 81 16Q91 23 83 33', 'none', 4)
    + p('M39 39L61 17Q67 11 73 17L79 23Q84 29 78 35L56 57Z', gold)
    + p('M35 40L42 33L63 54L56 61Z', moss) + p('M54 38L70 22M60 44L76 28')
    + r(54, 62, 28, 17, sky, 2) + e(68, 60, 16, 5, cream) + e(68, 60, 5, 2, wood)
    + p('M54 69H82M54 74H82M51 79H85M20 50Q10 46 18 37Q26 30 18 23')],
  ['shop vac|shopvac|shop vacuum|wet dry vacuum|wet dry vac|wet and dry vacuum', () =>
    p('M20 47Q9 43 10 61Q10 78 37 78H71Q85 78 85 62V39', 'none', 6)
    + p('M34 26V16H54V26', 'none', 5) + r(18, 30, 51, 44, gold, 10)
    + r(22, 23, 43, 20, moss, 8) + r(16, 37, 55, 9, wood, 4)
    + r(78, 17, 10, 35, sky, 4) + c(29, 75, 7, sage) + c(59, 75, 7, sage)
    + c(43, 55, 10, cream) + c(43, 55, 5, sky) + p('M32 30H55')],
  ['workbench|work bench|workbenches|woodworking bench|garage workbench', () =>
    r(16, 15, 64, 39, sage, 3) + p('M26 23V36M50 23V38M69 23V38', 'none', 5)
    + r(19, 20, 16, 8, gold, 2) + p('M44 17V23H54V17Q62 31 49 31Q38 30 44 17Z', sky)
    + r(65, 29, 8, 11, clay) + r(16, 47, 10, 34, wood, 1) + r(70, 47, 10, 34, wood, 1)
    + r(24, 47, 48, 15, peach, 2) + p('M40 55H56') + r(11, 41, 74, 9, gold, 2)
    + r(24, 69, 48, 7, wood, 1)],
  ['sawhorse|sawhorses|saw horse|saw horses|folding sawhorse|trestle', () =>
    p('M23 33H35L47 73H36ZM60 33H72L87 73H74Z', wood)
    + p('M34 35L21 81H10L23 35ZM72 35L58 81H47L61 35Z', gold)
    + p('M15 63H62L60 70H13ZM59 62L76 47L80 55L56 70Z', sage)
    + r(13, 23, 68, 16, peach, 3) + r(21, 23, 14, 21, wood, 2) + r(58, 23, 14, 21, wood, 2)
    + c(28, 32, 3, cream) + c(65, 32, 3, cream)],
  ['laser level|laser levels|cross line laser|self leveling laser level|laser line level', () =>
    r(23, 16, 49, 50, gold, 7) + r(32, 11, 31, 10, wood, 4)
    + r(20, 59, 55, 12, moss, 3) + p('M33 71L27 81H69L63 71Z', sky)
    + r(31, 26, 33, 28, sage, 4) + c(48, 40, 10, cream) + c(48, 40, 5, clay)
    + l('M8 40H39M57 40H87M48 9V31M48 49V57') + p('M38 65H57')],

  // Plumbing, repairs and painting
  ['pipe wrench|plumbers wrench|stillson wrench|pipe wrenches', () =>
    tilt(29, p('M26 22V14H52Q59 14 59 19V50H46V23Z', sky)
      + p('M27 20L31 24L35 20L39 24L43 20M47 30H58M47 36H58')
      + p('M26 33H46V40H62V56H51V82Q42 86 36 81V56H30Z', clay)
      + r(44, 39, 19, 13, wood, 3) + p('M49 41V50M56 41V50M38 44V52M43 59V70') + c(43, 78, 3, cream))],
  ['drain snake|plumbing snake|plumbers snake|sink snake|drain auger|toilet auger', () =>
    p('M52 28V21Q52 10 68 11Q82 12 82 25V57', 'none', 4)
    + p('M75 54H88L75 60H88L75 66H88L81 73')
    + p('M43 26L60 15L71 27L58 44Z', moss) + p('M30 61H48L42 79Q41 83 35 82H24Z', wood)
    + c(37, 46, 26, clay) + c(37, 46, 18, gold) + c(37, 46, 10, cream)
    + p('M37 46L23 57', 'none', 5) + c(23, 57, 5, sky)],
  ['pipe cutter|tubing cutter|tube cutter|copper pipe cutter|pipe cutters', () =>
    tilt(24, p('M69 12H37Q22 12 22 27V47Q22 59 36 59H64V45H41Q36 45 36 40V33Q36 27 42 27H69Z', clay)
      + c(46, 27, 7, sky) + c(62, 27, 7, sky) + c(54, 46, 9, cream) + c(54, 46, 3, moss)
      + p('M29 27V42') + r(48, 56, 12, 14, sky, 2) + p('M48 64L60 60')
      + r(36, 65, 36, 12, gold) + p('M45 68V74M54 68V74M63 68V74'))],
  ['caulk gun|caulking gun|sealant gun|silicone gun|caulk applicator', () =>
    tilt(-19, p('M20 41H17Q13 41 13 32V26', 'none', 4)
      + p('M22 47H36L29 72H16ZM38 48H45L43 65H37Z', wood)
      + r(17, 24, 10, 33, moss, 3) + r(28, 30, 41, 19, cream, 4) + r(38, 30, 22, 19, gold, 2)
      + p('M67 25H73V52H25V47H67Z', moss) + p('M73 34L88 38V41L73 44Z', sky)
      + p('M43 35H55M43 41H51'))],
  ['paintbrush|paint brush|paint brushes|paintbrushes|wall paint brush|angled paint brush', () =>
    tilt(31, p('M26 14H70V42H26Z', gold)
      + p('M26 14H70V26Q63 32 58 25Q54 21 51 27Q46 36 39 27Q36 24 31 29L26 30Z', clay)
      + p('M34 31V39M43 33V39M58 30V39M64 32V39')
      + p('M26 46H70Q69 53 57 57Q53 59 57 72Q60 84 48 85Q36 84 39 72Q43 59 39 57Q27 53 26 46Z', wood)
      + r(24, 38, 48, 12, sky, 2) + p('M31 44H65') + c(48, 76, 3, cream))],
  ['paint|paint can|paint cans|bucket of paint|can of paint|wall paint|house paint', () =>
    p('M19 29V70Q19 81 48 81Q77 81 77 70V29Z', cream) + e(48, 29, 29, 11, sky)
    + e(48, 29, 23, 7, clay) + p('M20 34Q27 39 40 40V51Q35 59 32 50V46Q25 54 24 45V41L20 39Z', clay)
    + p('M19 47Q8 81 48 71Q82 62 77 42', 'none', 3) + c(20, 47, 4, gold) + c(77, 42, 4, gold)
    + p('M55 45Q74 66 55 67Q36 66 55 45Z', sage)],
  ['putty knife|paint scraper|scraper|spackle knife|drywall knife|filling knife', () =>
    tilt(27, p('M18 22L77 14L69 38L56 51H40L27 41Z', sky)
      + p('M21 28L74 21M34 32L40 43M47 30L51 38')
      + p('M34 48H62L57 59V77Q57 85 48 85Q39 85 39 77V59Z', moss)
      + r(32, 45, 32, 10, gold, 3) + c(48, 75, 4, cream))],
  ['paint sprayer|paint spray gun|spray gun|electric paint sprayer|handheld paint sprayer|hvlp sprayer', () =>
    p('M35 41L27 69Q25 75 17 74H12L20 37Z', wood)
    + p('M40 40Q39 52 35 56M61 43V56', 'none', 5)
    + r(44, 54, 33, 27, cream, 7) + p('M44 66Q54 71 60 66Q70 61 77 66V74Q77 81 69 81H52Q44 81 44 74Z', sage)
    + r(40, 50, 40, 9, moss) + r(10, 19, 41, 26, gold, 7)
    + p('M48 23H65L72 28V38L65 43H48Z', clay) + r(66, 26, 9, 14, sky, 2)
    + p('M18 28H36M18 35H30M80 26L86 21M81 33H88M80 40L86 45')],

  // Automotive
  ['spare tire|spare tyre|spare wheel|tire|tyre|tires|tyres|car tire|car tires', () =>
    c(48, 47, 35, moss) + c(48, 47, 23, sky) + c(48, 47, 15, cream)
    + [0, 45, 90, 135, 180, 225, 270, 315].map(a => g('rotate(' + a + ' 48 47)',
      p('M42 13L48 18L54 13') + (a % 90 ? '' : p('M48 33V40', 'none', 5)))).join('')
    + c(48, 47, 7, wood) + c(48, 47, 3, gold)],
  ['tire pressure gauge|tyre pressure gauge|tire gauge|tyre gauge|air pressure gauge|tire pressure tester', () =>
    p('M51 57Q46 78 65 78Q83 78 83 59V32', 'none', 6)
    + r(78, 21, 10, 24, wood, 3) + p('M70 17H84V29H70Z', gold) + l('M68 15V31')
    + c(38, 42, 30, moss) + c(38, 42, 23, cream)
    + l('M20 42H25M25 29L29 33M38 24V29M51 29L47 33M56 42H51')
    + p('M30 50L47 34', 'none', 4) + c(38, 42, 4, clay) + r(30, 53, 16, 6, sky, 2)],
  ['lug wrench|tire iron|tyre iron|wheel wrench|four way wrench|cross wrench', () =>
    p('M21 20L75 74M21 74L75 20', 'none', 11)
    + [0, 90, 180, 270].map(a => g('rotate(' + a + ' 48 47)',
      p('M28 33L58 63L63 58L33 28Z', sky)
      + p('M12 24L24 12L34 22L35 26L27 34L21 33Z', a % 180 ? gold : sage)
      + p('M15 27L27 15'))).join('') + c(48, 47, 8, sky) + c(48, 47, 3, wood)],
  ['jump starter|portable jump starter|jump box|booster pack|battery booster|car jump starter|jump pack', () =>
    p('M34 22V13H62V22M22 71Q9 69 10 57V36M74 71Q87 69 86 57V36', 'none', 4)
    + r(20, 20, 56, 59, moss, 8) + r(28, 29, 40, 38, cream, 5)
    + p('M50 33L36 50H46L43 62L60 43H50Z', gold)
    + r(8, 24, 15, 29, clay, 4) + r(73, 24, 15, 29, sky, 4)
    + p('M15 24V34M81 24V34M11 43H19M15 39V47M77 43H85M37 73H59')],
  ['gas can|gas cans|fuel can|gasoline can|jerry can|petrol can', () =>
    p('M56 40L36 18H14V28H29L40 45Z', gold) + r(9, 15, 10, 16, wood, 2)
    + p('M55 43V19Q55 15 60 15H76Q81 15 81 23V41', 'none', 6)
    + p('M18 49L39 30H73Q82 30 82 40V75Q82 81 74 81H25Q18 81 18 74Z', clay)
    + p('M27 53L43 67M73 43L57 57M74 71L58 60M41 54L33 45', 'none', 4)
    + r(41, 51, 18, 15, peach, 5) + p('M42 39H72')],
  ['code reader|obd scanner|obd2 scanner|obd ii scanner|car code reader|diagnostic scanner|obd reader', () =>
    p('M36 28V18Q36 10 47 10H69Q82 10 82 25V42', 'none', 4)
    + r(74, 41, 14, 12, wood, 3) + p('M72 53H88L86 66H75Z', sky)
    + p('M78 57V62M83 57V62') + r(13, 21, 51, 60, clay, 7) + r(19, 28, 39, 23, cream, 3)
    + p('M25 42H30L34 33L39 45L44 37L47 41H52') + c(39, 66, 10, moss) + c(39, 66, 4, sage)
    + p('M22 61H25M52 61H55M22 70H25M52 70H55')],
  ['jack stands|jack stand|axle stands|axle stand|car jack stands|pair of jack stands', () =>
    [0, 1].map(i => g('translate(' + i * 41 + ' ' + i * 4 + ')',
      p('M15 14L26 19L38 14V26L32 29V50H21V29L15 26Z', sky)
      + p('M22 32H30M22 38H30') + p('M20 42H33L45 77H33L29 65H23L20 77H8Z', clay)
      + r(15, 41, 23, 11, wood, 3) + p('M26 46L39 41L43 34', 'none', 4) + c(26, 46, 3, cream))).join('')],
  ['torque wrench|torque wrenches|click torque wrench|socket wrench|ratchet wrench|ratchet', () =>
    p('M20 65L65 20L76 31L31 76Z', sky) + p('M51 35L61 45M48 43L54 49M44 47L48 51')
    + c(71, 25, 16, moss) + c(71, 25, 11, cream) + r(65, 19, 12, 12, sky, 2)
    + p('M11 65L33 43L53 63L31 83Z', gold) + p('M31 45L51 65L46 70L26 50Z', wood)
    + p('M21 58L37 74M16 63L32 79')],

  // Yard and garden
  ['garden trowel|hand trowel|gardening trowel|hand shovel|small garden shovel|planting trowel', () =>
    p('M42 41L65 18L77 30L54 53Z', wood)
    + p('M13 82Q8 53 24 37Q33 28 43 34L61 52Q68 62 57 72Q43 86 13 82Z', sky)
    + p('M20 75L48 46M22 60Q22 47 32 43M35 73Q45 73 52 65')
    + p('M48 32L67 13Q73 7 81 15Q89 23 83 29L64 48Z', gold)
    + p('M45 32L51 26L70 45L64 51Z', moss) + c(74, 22, 4, cream)],
  ['garden fork|digging fork|spading fork|gardening fork|pitchfork|pitch fork', () =>
    p('M38 44L57 25L69 37L50 56Z', wood)
    + p('M52 29Q50 24 55 19L64 10Q67 7 71 11L84 24Q88 28 84 32L75 40Q70 45 65 43Z', sage)
    + p('M59 25L67 17L77 27L69 35Z', cream)
    + p('M24 44L32 36L59 63L51 71Z', moss) + p('M27 45L11 61M35 53L17 71M42 60L24 78M50 68L38 80', 'none', 6)
    + p('M45 43L54 34', 'none', 3)],
  ['hoe|garden hoe|gardening hoe|draw hoe|weeding hoe', () =>
    p('M29 58L72 12Q77 7 83 13Q87 17 82 22L37 67Z', wood)
    + p('M60 25L72 12Q77 7 83 13Q87 17 82 22L70 34Z', gold)
    + p('M21 55H39L49 68L42 74L34 64H21Z', moss)
    + p('M12 49L29 55L38 76L11 82Z', sky) + p('M16 56L22 72M10 75L35 69')
    + p('M38 48L48 57M44 42L54 51')],
  ['pruning shears|pruners|hand pruners|secateurs|garden shears|garden clippers|bypass pruners', () =>
    p('M34 41Q43 21 67 14Q53 24 48 38Q45 49 34 41Z', sky)
    + p('M56 43Q72 28 78 9Q81 38 63 49L51 53Z', sage)
    + p('M36 36L50 48L27 77Q18 86 12 79Q8 74 15 68Z', clay)
    + p('M58 38Q70 55 74 74Q75 81 68 82Q60 83 59 75L46 47Z', clay)
    + p('M37 61L41 56L45 63L49 56L53 62', 'none', 3)
    + c(49, 43, 11, moss) + c(49, 43, 4, gold) + p('M23 64L31 70M60 63L70 59')],
  ['string trimmer|weed eater|weedeater|weed whacker|weed wacker|grass trimmer|strimmer|line trimmer', () =>
    p('M26 72L70 21', 'none', 7) + p('M42 44L32 32L44 19Q48 16 51 20L58 26', 'none', 5)
    + p('M51 27L65 11H83L86 20L67 41L56 40Z', moss) + r(67, 10, 20, 15, gold, 4)
    + p('M18 60L30 50L44 61L40 72H18Z', clay) + r(13, 69, 39, 7, moss, 3)
    + r(23, 76, 19, 6, wood, 2) + p('M23 79H8M42 79L61 77M59 32L65 26')],
  ['garden sprayer|pump sprayer|pressure sprayer|lawn sprayer|weed sprayer|hand pump sprayer', () =>
    p('M30 34Q9 32 9 57Q9 81 33 75M53 34Q70 28 69 57Q69 80 77 76Q83 74 82 57', 'none', 4)
    + r(35, 13, 11, 22, sky, 3) + r(26, 10, 29, 8, wood) + r(27, 27, 27, 12, moss, 4)
    + p('M18 54Q18 36 41 36Q63 36 63 54V73Q63 81 56 81H25Q18 81 18 73Z', cream)
    + p('M18 56Q28 51 39 55Q52 59 63 55V73Q63 81 56 81H25Q18 81 18 73Z', sage)
    + p('M27 51H34M27 58H39M27 65H34M27 72H39M82 47V20L71 14')
    + r(77, 41, 10, 22, gold, 3) + p('M77 45L71 51') + l('M68 18L73 10', 5)],
  ['post hole digger|posthole digger|post hole diggers|manual post hole digger|fence post digger', () =>
    p('M23 15Q20 9 27 8Q32 7 35 13L54 61L44 65Z', wood)
    + p('M73 15Q76 9 69 8Q64 7 61 13L42 61L52 65Z', gold)
    + p('M43 49Q20 55 30 83L42 78Q38 66 49 61Z', sky)
    + p('M53 49Q76 55 66 83L54 78Q58 66 47 61Z', sage)
    + p('M31 63L36 59M65 63L60 59M27 26L38 22M58 22L69 26')
    + c(48, 52, 9, moss) + c(48, 52, 3, cream)],
  ['seed spreader|fertilizer spreader|lawn spreader|broadcast spreader|salt spreader|grass seed spreader', () =>
    p('M14 13H30L43 65H68', 'none', 5) + r(9, 9, 19, 9, wood, 3)
    + p('M25 29H85L74 54H41Z', sage) + p('M32 30Q44 10 61 22Q73 18 82 30Z', gold)
    + r(23, 28, 64, 8, moss, 3) + p('M44 43H70M57 54V62M66 63L79 79', 'none', 3)
    + e(57, 62, 18, 4, sky) + c(37, 70, 12, moss) + c(37, 70, 6, cream)
    + p('M65 71L68 74M57 72V77M80 66L85 68')],
  ['snow blower|snowblower|snow thrower|snowthrower|snow blowers|electric snow blower', () =>
    l('M13 22H21L35 62', 5) + r(8, 17, 17, 9, wood, 4)
    + p('M49 52V27L66 13L78 23L65 32V54Z', clay) + p('M59 20L72 30M52 37H66')
    + r(24, 40, 29, 22, moss, 5) + p('M31 48H45M31 54H40')
    + r(21, 59, 48, 15, gold, 3) + c(30, 70, 12, moss) + c(30, 70, 5, cream)
    + p('M48 80V60Q48 51 59 51H81L88 80Z', clay)
    + p('M60 78V64Q60 58 67 58H79L85 78Z', sky) + p('M63 68H81M66 60L73 77M74 60L81 77')],
];
