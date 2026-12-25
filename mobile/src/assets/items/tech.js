import { p, r, e, c, l, g, sage, moss, cream, gold, peach, sky, clay, ink, wood } from './shapes';

const glass = (x,y,radius) => c(x,y,radius,cream) + c(x,y,radius * .71,sky)
  + c(x,y,radius * .42,moss) + c(x - radius * .21,y - radius * .22,radius * .16,cream);
const landscape = () => r(15,22,66,36,sky,2) + c(62,33,6,gold)
  + p('M15 51L32 32L49 50L60 40L81 57H15Z', sage,2);
const bars = (n, x, y, step, width, height, color) =>
  Array.from({length:n}, (_,i)=>r(x + step*i,y,width,height,color,2)).join('');
const bolt = (x,y) => g(`translate(${x} ${y})`, p('M2 -13L-10 2H-2L-4 13L10 -3H2Z', gold));
const lead = () => l('M24 45V59C24 88 74 88 74 59V42',5);
const plug = (x,y) => g(`translate(${x} ${y})`, r(-7,-21,14,15,cream,1)
  + l('M-3 -17V-14M3 -17V-14',2) + r(-10,-7,20,18,sage,3) + r(-5,11,10,7,moss,1));
const port = (x,y) => g(`translate(${x} ${y})`, r(-7,-16,14,9,cream,3) + r(-9,-7,18,15,peach,3) + r(-4,8,8,7,moss,1));
const battery = (x,y,color) => g(`translate(${x} ${y})`, r(6,-5,10,7,wood,1) + r(0,0,22,54,color)
  + r(0,0,22,16,gold) + l('M7 8H15M11 4V12M7 46H15',2));

export default [
  ['camera|cameras|digital camera|dslr|mirrorless camera|photo camera|film camera|dslr camera', () =>
    r(14,23,14,10,wood) + p('M29 31L37 17H60L67 31Z', cream) + r(9,29,78,45,sage,7)
    + r(9,42,78,21,moss,1) + glass(48,51,20) + r(69,34,11,6,gold,1)],
  ['tripod|tripods|camera tripod|phone tripod|video tripod', () =>
    l('M45 38L17 79M48 38V80M51 38L79 79',5) + r(41,28,14,18,sage)
    + r(32,15,32,16,moss) + l('M31 21L16 13M61 24L79 31',4)
    + r(37,9,22,8,cream,2) + c(48,23,4,gold)],
  ['webcam|web camera|usb webcam|computer camera|web cam', () =>
    r(40,48,16,21,moss) + r(24,65,48,10,cream) + r(10,19,76,38,sky,19)
    + glass(48,38,16) + c(73,39,3,clay) + l('M18 34V41M24 34V41',2)],
  ['video camera|camcorder|video recorder|handheld camcorder', () =>
    p('M61 39L85 25V71L61 57Z', moss) + r(24,19,30,17,cream,6)
    + r(9,29,56,42,sky,7) + c(22,41,5,clay) + l('M19 60H42M36 40H54')],
  ['camera lens|zoom lens|telephoto lens|portrait lens|macro lens', () =>
    g('rotate(26 48 46)',r(30,27,36,53,moss,6) + r(25,20,46,35,sage) + r(22,12,52,20,sky)
      + l('M34 41V48M43 41V48M52 41V48M61 41V48M37 65H59',3) + e(48,15,25,6,ink))],
  ['laptop|laptops|notebook computer|laptop computer|chromebook|macbook', () =>
    r(10,16,76,49,moss,5) + landscape() + p('M10 64H86L91 72Q87 78 80 78H16Q9 78 5 72Z',cream)
    + p('M38 64L40 70H56L58 64Z', wood)],
  ['monitor|monitors|computer monitor|external monitor|desktop monitor|pc monitor', () =>
    r(41,56,14,18,wood) + r(27,73,42,7,sage) + r(9,16,78,48,cream) + landscape()],
  ['tv|television|televisions|flat screen tv|smart tv|tv set', () =>
    l('M27 63L17 79M69 63L79 79',5) + r(7,17,82,51,moss,6) + r(13,23,70,39,sky,3)
    + p('M42 31L59 42L42 53Z',cream)],
  ['phone|smartphone|cell phone|mobile phone|iphone|android phone|cellphone', () =>
    g('rotate(10 48 47)',r(27,8,42,76,moss,8) + r(31,14,34,61,sky,5)
      + r(41,13,14,5,ink) + c(48,41,11,gold) + l('M43 79H53',2))],
  ['tablet|ipad|android tablet|drawing tablet|tablet computer|tablets', () =>
    g('rotate(-8 45 46)',r(15,12,54,67,cream,6) + r(20,17,44,53,sky,3) + c(42,74,2,ink)
      + l('M29 39L41 26M29 47L49 26',2))
    + p('M52 78L55 64L80 32L87 37L63 69Z',gold)+l('M55 64L63 69')],
  ['printer|printers|inkjet printer|laser printer|photo printer|color printer', () =>
    r(24,10,48,29,cream,2) + r(9,29,78,38,sage,7) + r(19,45,58,13,moss)
    + p('M25 51H71L76 80H20Z',cream) + l('M33 60H64M32 68H55') + c(75,38,3,clay)],
  ['router|wifi router|wireless router|internet router|modem|wifi modem', () =>
    l('M15 56L9 23M81 56L87 23',5) + r(10,54,76,22,sky,6)
    + p('M26 24Q48 3 70 24M33 32Q48 18 63 32M41 40Q48 34 55 40','none',4)
    + c(48,46,2,ink) + bars(3,19,63,9,4,4,gold) + l('M60 65H76')],
  ['mouse|computer mouse|wireless mouse|usb mouse|gaming mouse', () =>
    g('rotate(22 48 48)',r(24,12,48,71,sage,23) + p('M24 39Q48 45 72 39M48 12V40')
      + r(44,21,8,14,cream,4) + l('M48 66V73'))],
  ['headphones|over ear headphones|wireless headphones|headset|bluetooth headphones', () =>
    p('M11 55V46C11 0 85 0 85 46V55H76V46C76 12 20 12 20 46V55Z',sage)
    + r(9,46,21,29,wood,9) + r(66,46,21,29,wood,9) + r(21,42,13,36,peach,6) + r(62,42,13,36,peach,6)],
  ['earbuds|wireless earbuds|earphones|airpods|bluetooth earbuds|ear buds', () =>
    r(17,13,62,32,sky,15) + r(23,21,50,23,moss,10) + [34,62].map(x=>r(x-4,34,8,24,cream)
      + c(x,34,10,cream) + c(x,34,4,ink)).join('') + p('M16 47H80V64Q80 80 64 80H32Q16 80 16 64Z',cream) + c(48,58,2,moss)],
  ['microphone|microphones|mic|karaoke microphone|wireless mic|vocal mic', () =>
    g('rotate(37 48 46)',p('M37 38H59L54 78H42Z',sage) + c(48,28,19,sky)
      + l('M31 28H65M48 54V61M42 75H54M41 18L55 37M55 18L41 37',2))],
  ['usb cable|usb cord|usb charging cable|usb c cable|usb c cord|phone cable|charging cable|charging cord', () =>
    lead()+plug(24,28)+port(74,28)],
  ['hdmi cable|hdmi cord|hdmi cables|hdmi', () =>
    lead()+[24,74].map(x=>g(`translate(${x} 10)`,p('M-11 12V4L-7 0H7L11 4V12Z',gold)
      + r(-13,12,26,19,sky,3) + r(-6,31,12,6,moss,2)+l('M-6 20H6',2))).join('')],
  ['phone charger|wall charger|usb charger|charging block|power adapter|iphone charger|usb c charger', () =>
    g('rotate(-18 45 48)',l('M34 30V12M54 30V12',5)+r(19,29,50,42,cream,7)
      +bolt(44,50) + r(34,70,20,7,sky,2))],
  ['power bank|portable charger|battery pack|external battery|powerbank|portable battery', () =>
    r(13,18,53,61,sage,9)+l('M66 64Q84 64 84 53V39',4)+port(78,27)+bolt(39,50)
    +bars(4,23,27,9,4,4,cream)],
  ['batteries|battery|aa batteries|aaa batteries|aa battery|aaa battery|rechargeable batteries', () =>
    g('rotate(-9 30 52)', battery(19,24,moss))+g('rotate(12 65 46)',battery(53,17,sky))],
  ['power strip|surge protector|power bar|outlet strip|extension strip', () =>
    g('rotate(34 48 47)',l('M48 15V5',4)+r(33,10,30,74,cream,8)+r(40,15,16,9,clay)
      + [35,53,71].map(y=>c(48,y,8,sky)+l(`M45 ${y-2}v3M51 ${y-2}v3`,2)).join(''))],
  ['flash drive|usb drive|usb flash drive|thumb drive|memory stick|pen drive', () =>
    g('rotate(40 48 48)',r(34,11,28,27,sky,2)+l('M42 17V23M54 17V23',4)+r(29,31,38,50,gold,7)
      +r(39,67,18,7,cream)+l('M39 42H57'))],
  ['sd card|memory card|micro sd card|camera memory card|sd cards', () =>
    p('M22 13H61L75 27V79H22Z',moss)+bars(4,30,16,9,6,15,gold)
    +r(28,40,41,31,cream,3)+l('M37 51H60M37 60H50')],
  ['external hard drive|external drive|hard drive|portable hard drive|ssd|portable ssd', () =>
    r(16,15,56,65,sky,7)+circleDrive()+l('M72 64H82V35',4)+r(76,22,12,16,wood,3)+c(29,71,3,clay)],
  ['remote control|tv remote|television remote|universal remote|remote', () =>
    g('rotate(20 48 48)', r(31,9,34,74,moss,9) + c(41,20,4,clay) + c(48,39,10,cream) + c(48,39,4,gold)
      + bars(3,36,56,9,6,4,sky) + bars(3,36,66,9,6,4,sky))],
  ['game controller|controller|gamepad|gaming controller|video game controller|wireless controller', () =>
    p('M31 24Q38 24 42 30H54Q59 24 65 24Q78 24 83 49L87 65Q88 82 74 75L59 60H37L22 75Q6 82 9 64L13 46Q18 24 31 24Z',sage)
    +l('M21 43H39M30 34V52',5)+c(64,37,4,gold)+c(72,46,4,clay)+c(48,51,4,cream)],
  ['walkie talkie|walkie talkies|two way radio|two way radios|handheld radio', () =>
    l('M30 28L26 8',6)+r(54,17,11,13,wood)+r(21,25,51,56,sage,8)+r(29,34,35,16,cream)
    +l('M34 59H60M34 67H60M34 74H60') +r(15,39,6,13,clay)],
  ['radio|portable radio|fm radio|boombox|boom box', () =>
    r(22,17,50,19,moss)+r(28,22,38,13,cream)+l('M70 34L85 10',3)+r(9,29,78,48,peach,8)
    +c(32,53,17,cream)+c(32,53,10,sky)+r(55,39,23,10,cream,2)+c(65,61,7,gold)],
  ['smartwatch|smart watch|fitness watch|fitness tracker|running watch', () =>
    r(32,8,32,77,sky,8)+r(21,21,54,52,cream,12)+r(26,26,44,42,moss,9)
    +l('M31 49H40L45 37L51 56L56 46H65',3)+r(75,33,5,12,wood,2)],
];

function circleDrive() {
  return c(43,43,19,cream)+c(43,43,7,moss)+p('M64 65L42 54L63 56Z',wood);
}
