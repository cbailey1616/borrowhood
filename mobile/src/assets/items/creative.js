import {p, r, e, c, l, g, sage, moss, cream, gold, peach, wood, sky, clay, ink} from './shapes';

const balloon = (x,y,color) => g(`translate(${x} ${y})`,
  p('M-3 17L0 11L4 17Z',color) + e(0,0,14,16,color) + l('M-8 -4L-6 -8', 2));
const candle = (x,y) => g(`translate(${x} ${y})`,
  r(-3,-9,6,14,sky,1) + p('M0 -19Q-8 -10 0 -10Q8 -10 0 -19Z',gold));
const pennant = (x,y,angle,color) => g(`translate(${x} ${y}) rotate(${angle})`,
  p('M-9 0H9L0 29Z',color));
const pencil = (x, angle, color) => g(`translate(${x} 46) rotate(${angle})`,
  r(-6,-25,12,56,color,1) + p('M-6 -25L0 -37L6 -25Z',cream) + l('M-5 20H5M0 -37V-33',3));
const key = x => r(x,33,6,19,ink,1);
const mallet = (x,y,a) => g(`translate(${x} ${y}) rotate(${a})`, l('M0 0V30',4)+c(0,0,5,wood));

export default [
  ['balloons|balloon|helium balloons|birthday balloons|party balloons', () =>
    l('M24 46L48 80L72 46M48 41V80',2)+balloon(24,33,clay)+balloon(72,33,gold)+balloon(48,24,sage)],
  ['birthday cake|cake|cakes|layer cake|celebration cake', () =>
    [29,48,67].map(x=>candle(x,30)).join('') + r(16,32,64,43,peach,6)+l('M16 61H80')
    + p('M16 45V34Q16 30 23 30H73Q80 30 80 34V45Q75 56 64 46Q57 56 48 46Q40 56 32 46Q21 56 16 45Z',cream)
    + r(9,73,78,7,sky,3)],
  ['party hat|party hats|birthday hat|birthday hats', () =>
    p('M16 73L48 15L80 73Q48 87 16 73Z', gold) + p('M23 60L33 42L57 31L65 45Z',clay)
    + p('M42 79L72 58L77 67L62 78Z',sky) + c(48,15,7,moss)],
  ['bunting|pennant banner|party banner|birthday banner|pennant flags|party flags', () =>
    l('M6 22Q48 52 90 22') + pennant(16,28,26,peach) + pennant(37,36,9,gold)
    + pennant(59,36,-9,sage) + pennant(80,28,-26,sky)],
  ['canopy|pop up canopy|pop up tent|party tent|canopy tent|event tent|gazebo', () =>
    l('M14 41V80M82 41V80M22 45V69M74 45V69',4)
    + p('M6 37L48 11L90 37Z',cream)+p('M31 37L48 11L65 37Z',sage)
    + [6,27,48,69].map((x,i)=>g(`translate(${x} 37)`,p('M0 0H21V6Q11 19 0 6Z',i%2?cream:sage))).join('')],
  ['disco ball|mirror ball|disco light|disco lights|party lights', () =>
    l('M48 7V19') + c(48,48,30,sky) + e(48,48,15,30,cream) + l('M48 18V78M18 48H78M22 33H74M22 63H74',2)
    + p('M77 10L80 18L88 21L80 24L77 32L74 24L66 21L74 18Z',gold)
    + l('M10 58V70M5 64H15',2)],
  ['gift wrap|wrapping paper|gift wrapping paper|wrapping paper roll', () =>
    g('rotate(28 45 48)',r(24,16,23,66,peach,3) + e(35.5,17,11.5,4,cream)
      + r(47,9,21,74,sage,3)+e(57.5,10,10.5,4,cream)
      + l('M25 41L45 25M25 60L45 44M25 79L45 63')+c(58,31,4,cream)+c(58,52,4,cream)+c(58,72,4,cream))],
  ['gift bag|gift bags|party bags|favor bags|goodie bags', () =>
    r(33,10,30,32,cream,13)+r(39,16,18,27,sage,8)
    + p('M23 29H73L80 80H16Z',peach)+p('M23 29L48 52L73 29Z',cream)
    + p('M48 54C31 36 24 54 48 68C72 54 65 36 48 54Z',clay)],
  ['school supplies|pencils|pencil|colored pencils|colouring pencils|coloring pencils|pencil case', () =>
    pencil(27,-15,sky)+pencil(48,0,clay)+pencil(69,15,gold)+p('M19 41H77L70 80H26Z',sage)
    +l('M22 50H74')+p('M47 71Q33 68 36 56Q48 59 47 71Q47 57 59 58Q60 69 47 71Z',cream)],
  ['notebook|notebooks|spiral notebook|notepad|journal|sketchbook|writing pad', () =>
    g('rotate(9 47 44)',r(20,11,56,69,moss)+r(20,11,51,64,cream)+r(32,23,29,16,gold,2)
      +l('M15 21H26M15 35H26M15 49H26M15 63H26M33 51H60M33 59H51'))],
  ['book|books|textbook|textbooks|reading books|picture books|novels', () =>
    r(11,56,70,19,clay)+r(19,59,62,13,cream)+r(17,37,70,19,sage)+r(25,40,62,13,cream)
    +r(10,18,67,19,gold)+r(18,21,59,13,cream)+p('M51 25H62V46L57 41L51 46Z',moss)],
  ['scissors|craft scissors|pair of scissors|fabric scissors|kitchen scissors', () =>
    p('M62 64L19 13Q18 27 24 34L54 68Z',sky)+p('M34 64L77 13Q78 27 72 34L42 68Z',cream)
    +c(48,46,4,wood)+c(29,68,14,peach)+c(29,68,8,cream)+c(67,68,14,peach)+c(67,68,8,cream)],
  ['art supplies|art kit|paint palette|watercolor paints|paint set|watercolors|painting palette', () =>
    p('M78 31C55 4 12 15 10 49S54 86 70 71Q76 63 64 58C47 51 58 41 71 44Q89 48 78 31Z',cream)
    +c(27,41,7,clay)+c(47,28,7,gold)+c(28,61,7,moss)+c(48,68,6,sky)
    +p('M48 77L76 32L81 37Z',wood)+p('M75 33Q69 19 88 12Q91 33 80 36Z',moss)],
  ['easel|easels|art easel|painting easel|display easel|sign stand', () =>
    l('M47 9L22 81M49 9L74 81M48 50V76',5)+r(13,19,70,43,cream,2)+c(62,31,6,gold)
    +p('M14 55L33 31L51 49L59 43L82 57V62H14Z',sage)+r(10,60,76,7,wood,2)],
  ['glue gun|hot glue gun|craft glue gun|hot melt glue gun', () =>
    l('M48 75C70 91 68 66 86 74')+p('M36 43L31 74Q33 80 51 77L55 44Z',moss)
    +r(10,22,21,10,cream)+r(26,17,47,32,peach,6)+p('M73 25L89 36L73 40Z',gold)
    +p('M55 49L62 60H53Z',wood)+l('M38 26H56M38 34H50')],
  ['yarn|knitting yarn|ball of yarn|wool yarn|crochet yarn|balls of yarn', () =>
    l('M41 45L21 11M57 49L75 12L53 18',4)+c(21,11,4,wood)+c(75,12,4,wood)
    +c(43,53,28,peach)+l('M23 34Q61 37 62 73M17 43Q47 42 53 79M15 53Q38 51 43 81M41 25Q62 33 69 46M65 69Q78 69 87 79',2)],
  ['acoustic guitar|guitar|guitars|classical guitar|ukulele', () =>
    g('rotate(35 49 48)',p('M49 35C27 27 36 51 29 55C5 81 75 94 68 63C67 54 55 51 61 43Q65 32 49 35Z',gold)
      +r(44,11,9,39,wood,2)+r(41,4,15,14,peach,2)+c(48,52,8,ink)+l('M38 68H58M40 9H57',3))],
  ['piano|piano keyboard|musical keyboard|electric piano|digital piano|synthesizer', () =>
    r(6,22,84,51,moss,5)+r(10,34,76,34,cream,2)+l('M21 34V68M32 34V68M43 34V68M54 34V68M65 34V68M76 34V68',1.7)
    +[18,29,51,62,73].map(key).join('')+l('M38 28H58')],
  ['drums|drum|snare drum|drum kit|drum set|bongo drums', () =>
    p('M14 40H82V70Q48 87 14 70Z',clay)+p('M14 43L31 74L48 48L65 74L82 43',gold)
    +e(48,40,34,11,cream)+mallet(16,16,-58)+mallet(80,16,58)],
  ['trumpet|trumpets|cornet|brass instrument', () =>
    r(19,42,52,26,gold,12)+r(25,47,40,15,cream,7)+p('M9 37H54Q74 37 82 20V62Q68 45 54 45H9Z',gold)
    +l('M10 32V50M31 28V54M43 28V54M55 28V54M26 28H36M38 28H48M50 28H60',3)],
  ['violin|violins|fiddle|viola|cello', () =>
    g('rotate(26 47 47)',p('M36 30Q19 30 25 46Q34 46 28 55C9 84 65 91 59 65Q54 54 50 53Q43 43 51 41Q55 27 36 30Z',peach)
      +r(34,10,8,39,wood,2)+c(38,11,6,wood)+r(35,54,10,22,moss,3)
      +l('M29 50L26 44M47 50L49 44M64 10V73',3)+r(59,66,9,10,gold,1))],
  ['sheet music|music stand|sheet music stand|orchestra stand', () =>
    l('M48 40V65L21 80M48 65L75 80M48 65V82',4)+r(13,14,70,44,cream,3)
    +r(9,53,78,7,moss)+l('M40 42V27L61 22V38',4)+e(34,43,6,4,ink)+e(55,39,6,4,ink)],
];
