import { p, c, e, l, r, sage, moss, wood, cream, ink, peach, clay, sky, gold } from './shapes';
import { at, turn, row, pair, repeat, withSets } from './layouts';
import tech from './tech';
import office from './office';

const lens = (x,y,n) => c(x,y,n,moss)+c(x,y,n*.65,sky)+c(x-n*.16,y-n*.16,n*.26,cream);
const screen = (x,y,w,h) => r(x,y,w,h,sky)+at(x,y,l('M5 11L11 5M7 17L17 7',2));
const phone = () => r(25,7,46,78,moss,7)+screen(29,14,38,57)+c(48,78,3,cream);
const base = () => l('M48 41V75',6)+r(19,72,58,10,wood);
const legs = () => l('M48 29V81M48 46L16 80M48 46L80 80',5);
const cam = (x,y)=>r(x,y,20,20,sage,5)+lens(x+6,y+6,4)+lens(x+14,y+14,4);
const mobile = [
  ['phone case|iphone case|phone cover',()=>turn(12,r(23,9,50,76,peach,11)+cam(28,14)+c(48,52,13,cream)+l('M48 70V75'))],
  ['screen protector|tempered glass',()=>turn(18,r(24,10,48,75,sky,8)+l('M39 17H57M35 44L55 24M37 55L53 39')+p('M56 84L71 64V79Z',cream))],
  ['phone stand|cell phone holder',()=>turn(13,phone())+p('M17 60H78L71 81H25Z',wood)+r(14,57,67,10,cream)],
  ['phone grip|pop socket|popsocket',()=>at(4,4,phone(),.86)+r(37,42,40,19,wood)+e(71,52,14,22,sage)+e(73,52,7,13,cream)],
  ['car phone mount|car phone holder',()=>l('M14 74V45H47',8)+r(6,37,16,41,wood)+at(21,5,phone(),.86)+r(34,29,14,27,sage)+r(76,29,14,27,sage)],
  ['selfie stick|selfie pole',()=>turn(20,l('M48 28V68',6)+r(41,57,14,31,wood)+r(22,9,52,25,moss)+r(27,14,41,15,sky))],
  ['phone tripod|smartphone tripod|mini phone tripod',()=>legs()+r(18,9,60,29,moss)+screen(23,13,46,21)+c(72,24,3,cream)],
  ['sim card|nano sim',()=>p('M25 12H58L73 26V82H25Z',cream)+r(33,33,32,38,gold,9)+l('M40 34V71M58 34V71M33 46H65M33 58H65')],
  ['sim eject tool|sim pin',()=>turn(34,e(48,31,19,22,sky)+e(48,31,12,16,cream)+l('M48 51V85',4))],
  ['tablet case|ipad case|tablet cover',()=>r(11,12,75,70,sage,8)+r(18,17,15,60,cream)+l('M41 13V82M62 13V82')+c(75,24,5,sky)],
  ['tablet stand|ipad stand',()=>base()+r(9,13,78,48,moss)+screen(16,18,64,37)+pair(r(20,49,12,15,wood))],
  ['stylus|tablet pen|digital pencil',()=>turn(42,r(41,8,14,63,cream)+p('M41 71H55L48 89Z',wood)+r(41,16,14,10,sky)+l('M48 35V49',4))],
  ['laptop sleeve|computer sleeve',()=>turn(-11,r(11,20,74,57,sage,8)+p('M14 24L39 48H59L82 24Z',cream)+c(48,47,6,wood))],
  ['laptop bag|computer bag',()=>r(30,9,36,24,wood)+r(9,23,78,55,moss,8)+r(17,35,62,36,sage)+l('M18 44H79M30 44V53M42 60H55')],
  ['cable organizer|cord organizer|cable bag',()=>r(9,14,78,69,wood,9)+r(14,20,68,57,cream)+l('M48 20V76')+pair(e(30,46,11,22,sky)+e(30,46,5,14,cream)+r(17,40,26,11,peach))],
  ['charging station|charging dock',()=>row(3,25,11,18,i=>turn(12,r(0,i*4,19,56,sky)+l('M6 12H12'),10,30))+r(10,57,76,20,moss)+row(3,24,64,20,()=>r(0,0,12,5,cream))],
  ['watch charger|smartwatch charger',()=>l('M39 53Q8 80 47 82Q79 86 82 43',5)+c(37,35,27,sage)+c(37,35,19,cream)+r(73,29,16,20,moss)+r(77,18,8,11,sky)],
  ['wireless charging stand|magsafe stand',()=>base()+c(48,33,25,cream)+c(48,33,18,sky)+l('M48 22V44M37 33H59')],
  ['bluetooth tracker|airtag|key finder',()=>turn(22,r(23,10,50,73,wood,23)+c(48,21,6,cream)+c(48,55,20,cream)+c(48,55,10,sky))],
  ['portable wifi|mobile hotspot|wifi hotspot',()=>r(16,13,64,68,moss,16)+r(22,22,52,38,cream)+l('M29 39Q48 23 67 39M36 45Q48 34 60 45',4)+c(48,51,3,sky)+c(48,70,4,gold)],
];

const cylinder = color=>r(23,21,50,54,color)+e(48,74,25,8,wood)+e(48,20,25,10,sky);
const stand = top=>legs()+top;
const flash = () => p('M30 19H68L61 45H36Z',cream)+r(23,10,52,13,gold);
const photo = [
  ['camera bag|camera case',()=>r(29,13,38,21,wood)+r(9,26,78,53,sage,9)+r(17,39,62,34,moss)+lens(48,55,14)+l('M9 34H86')],
  ['camera strap|neck strap for camera',()=>p('M25 84Q-11 9 48 9Q107 9 71 84L61 81Q93 19 48 19Q5 19 36 81Z',wood)+pair(r(16,45,19,13,gold))],
  ['lens cap|camera lens cap',()=>c(48,48,36,wood)+c(48,48,31,moss)+pair(r(17,35,17,26,cream))+l('M41 48H55')],
  ['lens hood|camera lens hood',()=>p('M26 40L11 21Q25 9 48 20Q77 11 85 21L70 44V74H26Z',moss)+e(48,72,22,8,wood)+l('M26 45H70M26 54H70')],
  ['lens filter|polarizing filter|nd filter',()=>turn(-18,e(48,52,37,26,wood)+e(48,45,37,26,cream)+e(48,45,32,21,sky)+l('M23 43L38 30M32 53L51 34'))],
  ['zoom extender|teleconverter',()=>cylinder(moss)+r(20,31,56,19,sage)+e(48,20,16,6,moss)+l('M32 58H63')],
  ['camera battery|camera batteries',()=>turn(16,r(24,13,49,66,sage,7)+r(31,8,35,11,wood)+p('M52 28L37 51H48L45 64L61 42H50Z',gold))],
  ['camera battery charger',()=>r(20,10,56,73,moss,7)+r(28,18,40,43,sky)+r(36,48,24,16,wood)+l('M40 51V58M47 51V58M54 51V58')+c(48,73,4,gold)],
  ['memory card reader|sd card reader|card reader',()=>r(24,11,30,32,wood)+row(4,29,15,7,()=>l('M0 0V11'))+r(12,35,72,41,sage)+r(23,45,48,9,cream)+l('M24 65H52')],
  ['monopod|camera monopod',()=>turn(37,r(28,9,40,11,moss)+r(41,20,14,32,wood)+l('M48 53V83',6)+r(40,77,16,9,moss))],
  ['tripod head|ball head',()=>r(24,11,48,10,moss)+c(48,36,15,sky)+r(23,40,50,30,sage)+r(17,70,61,10,wood)+l('M73 56H82',7)+r(79,46,9,20,wood)],
  ['quick release plate|tripod plate',()=>turn(22,r(10,26,76,45,moss)+r(17,33,62,31,sage)+r(23,42,48,11,cream)+c(45,47,9,wood)+l('M41 48H49'))],
  ['gimbal|camera stabilizer|phone gimbal',()=>r(39,52,18,33,moss)+l('M48 54H17V22H36',7)+c(18,41,9,wood)+r(30,10,55,28,sky)+lens(62,24,10)+c(48,64,4,gold)],
  ['light stand|photography stand',()=>stand(l('M48 46V9',6)+r(39,26,18,10,wood)+l('M35 18H60',5))],
  ['photo umbrella|studio umbrella',()=>stand(p('M11 22Q47 74 85 22Q48 -7 11 22Z',cream)+l('M48 45L30 18M48 45L64 17M48 44V10'))],
  ['flash diffuser|speedlight diffuser',()=>flash()+r(37,45,23,28,sky)+r(33,72,32,9,wood)],
  ['photography reflector|light reflector',()=>turn(24,e(48,46,29,39,wood)+e(48,46,24,34,cream)+l('M36 31V46M45 26V55M54 24V40'))],
  ['film scanner|negative scanner',()=>r(19,10,58,59,moss,7)+screen(26,17,44,28)+r(7,51,82,23,wood)+row(4,13,56,19,()=>r(0,0,13,12,peach,1))],
  ['photo printer|instant photo printer|instant printer',()=>r(12,13,72,49,sky,8)+l('M19 42H77',5)+r(26,42,44,40,cream,1)+r(31,46,34,26,sage)+c(42,56,5,gold)],
  ['light box|photo light box|photo tent',()=>r(13,12,70,70,cream)+p('M13 12L27 29H69L83 12M13 82L27 66H69L83 82')+r(27,29,42,37,sky)+r(35,16,26,7,gold)],
];


const dpad = (x,y) => at(x,y,p('M-3 -10H3V-3H10V3H3V10H-3V3H-10V-3H-3Z',moss));
const buttons = (x,y) => at(x,y,c(0,0,4,clay)+c(10,-8,4,gold));
const box = fill=>r(10,28,76,42,fill,9);
const glasses = tint=>r(9,27,78,40,tint,10)+pair(lens(27,47,13));
const sound = () => l('M63 36Q75 48 63 61M75 25Q94 48 75 72',4);
const gadget = [
  ['game console|video game console|gaming console',()=>box(sage)+r(16,39,46,7,ink)+l('M11 56H86')+c(73,45,6,gold)],
  ['handheld console|handheld game|portable console',()=>r(7,21,82,54,peach,12)+screen(25,28,43,38)+dpad(16,47)+c(76,39,4,gold)+c(79,56,4,cream)],
  ['retro console|retro gaming console',()=>r(17,13,62,65,cream)+r(24,22,48,24,wood)+l('M12 53H84')+dpad(34,63)+buttons(56,68)],
  ['arcade cabinet|arcade machine',()=>p('M21 11H75V23L68 32V44L80 53L75 83H21L16 53L28 44V32L21 23Z',wood)+screen(31,24,34,20)+r(16,50,64,10,peach)+r(39,64,18,13,moss)],
  ['joystick|arcade joystick',()=>r(14,50,68,25,wood)+r(9,62,78,17,sky)+l('M33 53L27 28',8)+c(25,22,13,clay)+c(65,49,7,gold)],
  ['racing wheel|gaming steering wheel',()=>r(17,62,62,18,wood)+c(48,41,32,moss)+c(48,41,24,cream)+l('M19 36L48 49L77 36M48 43V69',7)+c(48,44,10,sky)],
  ['gaming pedals|racing pedals',()=>r(12,60,72,19,moss)+pair(turn(-8,r(19,14,22,54,wood)+r(15,13,29,36,sky)+l('M21 23H38M21 31H38M21 38H38'),30,44))],
  ['vr headset|virtual reality goggles|virtual reality headset',()=>p('M12 34L26 12H70L84 34Z',moss)+glasses(cream)+l('M36 67L48 58L60 67',4)],
  ['vr controller|vr controllers',()=>pair(turn(-14,r(20,33,14,49,sage)+c(27,30,19,cream)+c(27,30,12,moss)+c(27,53,4,gold),27,47))],
  ['3d glasses|3d movie glasses',()=>r(9,26,78,42,cream,10)+r(15,32,28,27,clay)+r(53,32,28,27,sky)+l('M39 67L48 56L57 67')],
  ['game cartridge|video game cartridge',()=>r(19,12,58,68,wood)+r(25,20,46,32,sky)+p('M43 26L58 36L43 46Z',cream)+row(6,28,62,8,()=>l('M0 0V11',4))],
  ['game disc|video game disc|video game',()=>turn(-10,r(15,11,52,70,sky)+l('M24 15V79'))+c(60,55,27,cream)+c(60,55,9,wood)+l('M51 41L58 35M71 71L79 63')],
  ['controller charger|controller charging stand',()=>r(19,52,58,25,wood)+pair(r(15,20,22,44,moss,10)+c(26,33,6,cream)+c(26,50,3,clay))+l('M39 70H55')],
  ['smart speaker|voice assistant',()=>cylinder(sage)+row(4,30,45,12,i=>l('M0 0v'+(i===1?15:8),4))],
  ['smart plug|wifi outlet',()=>l('M33 32V11M63 32V11',6)+r(19,27,58,54,cream,12)+c(48,53,20,sky)+l('M41 42V53M55 42V53M48 62V65',4)],
  ['smart display|smart home display',()=>p('M27 51H69L77 75H19Z',wood)+r(10,17,76,48,cream)+screen(16,23,64,36)+c(58,40,10,gold)],
  ['document camera|document projector|visual presenter',()=>r(13,67,70,15,sky)+l('M24 66V23Q28 12 46 17L66 24',6)+r(52,20,26,18,moss)+e(65,37,9,5,cream)+p('M41 48H68L76 65H30Z',cream)+l('M46 54H63M40 60H66')],
  ['smart lock|electronic door lock|keypad lock',()=>r(27,8,42,78,sage,13)+repeat(3,j=>row(3,37,21+j*10,11,()=>c(0,0,3,cream)))+c(48,65,13,wood)+l('M48 58V72',5)],
  ['motion sensor|motion detector',()=>r(27,9,42,59,cream,9)+e(48,42,19,14,sky)+c(48,19,4,clay)+l('M21 63Q48 89 75 63M13 68Q48 102 83 68')],
  ['digital photo frame|digital picture frame',()=>r(9,16,78,63,wood,7)+screen(16,22,64,47)+p('M17 66L41 39L53 50L63 43L79 67Z',sage)+c(63,33,7,gold)+c(48,74,2,cream)],
  ['barcode scanner|barcode reader|qr code scanner',()=>turn(-24,p('M25 30H53L60 78H36Z',wood)+r(14,13,68,28,sky,9)+r(47,17,32,19,cream)+row(5,51,20,6,i=>l('M0 0V12',i%2?2:4))+r(53,44,9,12,clay))],
  ['presentation remote|presentation clicker|slide clicker',()=>turn(20,r(31,9,34,75,moss,14)+c(48,30,12,cream)+p('M45 25L53 30L45 35Z',sage)+pair(r(38,49,7,12,sky))+c(48,72,4,clay))],
  ['digital alarm clock|digital clock',()=>box(moss)+r(17,35,62,27,sky)+r(34,21,28,7,wood)+l('M25 43H31V54M53 43V54M65 43V54')+c(43,44,2,cream)+c(43,53,2,cream)],
  ['smart home hub|home automation hub',()=>box(cream)+l('M24 46Q48 22 72 46M33 54Q48 39 63 54')+c(48,59,4,sky)+l('M28 72V77M68 72V77',5)],
];
const disc = () => c(48,42,27,sky)+c(48,42,9,wood)+l('M27 44L44 21M65 43L52 58');
const speaker = (x,y,size) => c(x,y,size,wood)+c(x,y,size*.72,sage)+c(x,y,size*.33,cream);
const audio = [
  ['megaphone|bullhorn',()=>p('M20 48L35 49L42 80L29 83Z',wood)+p('M10 31L32 30L72 12V67L32 51H10Z',sage)+e(73,40,12,28,cream)+e(71,40,6,14,wood)+l('M31 31V48')],
  ['speaker stand|pa speaker stand',()=>stand(r(29,9,38,45,wood)+speaker(48,37,13)+l('M39 17H57'))],
  ['subwoofer|bass speaker',()=>r(15,9,66,76,wood)+speaker(48,41,26)+l('M32 76H65',5)],
  ['pa speaker|powered speaker',()=>r(24,9,48,74,moss,9)+speaker(48,55,19)+speaker(48,23,9)],
  ['guitar amp|guitar amplifier',()=>r(28,12,40,16,wood)+r(10,23,76,57,wood)+r(17,40,62,32,sage)+row(5,26,32,11,()=>c(0,0,3,gold))+l('M26 48L38 62M42 48L54 62M55 48L67 62')],
  ['portable cd player|disc player',()=>r(16,10,64,71,sage,23)+disc()+l('M37 74H60')],
  ['dvd player|blu ray player|video player',()=>box(moss)+r(16,34,47,11,sky)+l('M69 40H79M18 58H40')+c(74,55,6,cream)],
  ['vhs tape|video cassette',()=>r(9,20,78,56,moss)+r(16,28,64,14,cream)+pair(c(30,58,11,wood)+c(30,58,5,cream))],
  ['tv antenna|indoor antenna',()=>l('M13 13L48 63L83 13',5)+e(48,44,19,27,sky)+r(17,66,62,15,wood)+c(48,68,7,cream)],
  ['streaming stick|tv streaming device',()=>turn(33,r(34,23,28,61,moss)+r(38,11,20,12,wood)+p('M42 42L57 52L42 61Z',cream))],
  ['tv wall mount|tv bracket',()=>r(9,23,78,48,sky)+r(16,31,64,31,cream)+pair(r(24,9,11,76,wood)+l('M29 16V26M29 65V76'))],
  ['microphone stand|mic stand',()=>stand(l('M48 59V30L77 16',5)+turn(-19,r(56,14,28,12,wood)+c(80,20,8,moss),68,20))],
  ['lapel mic|lavaliere microphone|lavalier mic',()=>l('M28 42Q19 85 55 80Q81 80 76 43',4)+r(20,18,16,35,sage)+e(28,17,13,11,wood)+l('M35 32H47V48',5)+r(67,31,18,18,moss)+r(73,12,6,19,gold)],
  ['pop filter|microphone pop filter',()=>c(41,36,28,moss)+c(41,36,22,sage)+l('M60 57Q86 44 79 73',5)+r(65,70,23,11,wood)],
  ['headphone stand',()=>base()+l('M14 43Q12 9 48 10Q83 9 82 43',6)+pair(r(9,37,20,28,sage,9))+r(34,18,28,25,wood)],
  ['hearing amplifier|personal sound amplifier',()=>r(14,13,40,68,cream,11)+r(21,24,26,16,sky)+speaker(34,60,13)+sound()],
  ['karaoke machine|karaoke speaker',()=>r(10,20,50,61,wood)+speaker(35,58,19)+r(18,27,34,9,sky)+turn(10,r(66,27,10,49,moss)+c(71,19,11,sage),71,48)],
  ['dj controller|dj mixer',()=>r(7,20,82,56,wood)+pair(speaker(27,47,15)+l('M19 26H33M19 68H33'))+l('M48 29V68')+r(42,42,12,8,sky)],
  ['audio recorder|voice recorder',()=>r(29,22,38,60,sky)+pair(turn(24,r(30,9,13,22,moss),37,20))+r(35,33,26,16,cream)+c(48,65,10,clay)],
  ['mp3 player|music player',()=>r(24,9,48,76,cream,8)+screen(30,15,36,26)+c(48,61,16,sage)+c(48,61,7,cream)],
];

export default withSets([...mobile,...photo,...gadget,...audio],[
  ['phone case and screen protector','phone case','screen protector'],
  ['tablet and stylus|tablet with pen','tablet','stylus'],
  ['laptop and charger|laptop with charger','laptop','laptop charger'],
  ['camera and tripod|photography kit','tripod','camera'],
  ['camera and bag|camera with case','camera bag','camera'],
  ['camera lens kit|lens and hood','camera lens','lens hood'],
  ['camera and flash','camera','camera flash'],
  ['smart home starter kit|smart plug and speaker','smart speaker','smart plug'],
  ['game console and controller|gaming bundle','game console','game controller'],
  ['racing simulator|steering wheel and pedals','racing wheel','gaming pedals'],
  ['vr kit|vr headset and controllers','vr headset','vr controller'],
  ['karaoke set|karaoke machine and microphone','karaoke machine','microphone'],
  ['pa system|pa speaker and microphone','pa speaker','microphone'],
  ['home theater system|soundbar and subwoofer','subwoofer','soundbar'],
  ['recording setup|microphone and pop filter','microphone','pop filter'],
  ['streaming tv kit|tv and streaming stick','tv','streaming stick'],
],[tech,office]);

