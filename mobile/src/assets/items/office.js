import { p, c, r, l, e, g, sky, sage, moss, gold, cream, wood, clay, peach, ink } from './shapes';

const each = (n, draw) => Array.from({length:n}, (_,i)=>draw(i)).join('');
const place = (x,y,scale,body) => g('translate('+x+' '+y+') scale('+scale+')',body);
const row = (n, draw, step, x, y) => each(n,i=>place(x+step*i,y,1,draw(i)));
const turn = (angle,body) => g('rotate('+angle+' 48 48)',body);
const power = (x,y) => c(x,y,5,cream)+l('M'+x+' '+y+'v-6',2);
const keys = (n,fill) => row(n,()=>r(0,0,6,5,fill,1),9,0,0);
const keyboard = (frame, special=cream) => r(9,28,78,40,frame,6)
  + place(14,34,1,keys(8,cream)+place(0,9,1,keys(8,cream))+place(0,18,1,keys(2,special)+r(18,0,33,5,special,1)+place(54,0,1,keys(2,special))));
const signal = () => p('M17 27Q48 -1 79 27M27 37Q48 19 69 37M37 47Q48 38 59 47','none',5)+c(48,55,3,moss);
const display = () => r(10,12,76,51,wood,6)+r(16,18,64,34,sky)+l('M25 34L35 25M32 42L47 27');
const tower = () => r(10,8,41,72,sage)+r(16,15,29,12,cream)+l('M18 35H37M18 41H37')+power(37,67);
const computers = [
  ['computer keyboard|keyboard|usb keyboard|wired keyboard',()=>l('M45 28Q39 11 60 15Q73 19 71 9')+keyboard(sage)],
  ['wireless keyboard|bluetooth keyboard',()=>place(0,16,1,keyboard(sky))+place(24,1,.5,signal())],
  ['mechanical keyboard|gaming keyboard',()=>keyboard(wood,gold)+r(11,65,74,12,sage)],
  ['numeric keypad|number pad|numpad',()=>r(21,10,54,72,sky)+each(4,i=>row(3,()=>r(0,0,10,10,cream,2),14,29,18+15*i))],
  ['trackpad|touchpad|magic trackpad',()=>r(10,19,76,58,sage,9)+r(16,24,64,47,cream,6)+l('M16 58H80M48 58V71')],
  ['mouse pad|mousepad',()=>r(11,12,74,67,sky,12)+r(16,18,64,55,sage,8)+l('M24 33L33 25M25 43L44 25')],
  ['computer|desktop|desktop computer|desktop pc',()=>tower()+place(27,23,.74,display())+l('M62 71V80M48 80H76',5)],
  ['computer tower|pc tower|computer case',()=>place(10,0,1,tower())+p('M61 9L77 19V72L61 80Z',moss)+l('M65 50L72 47M65 58L72 55')],
  ['mini pc|mini computer',()=>p('M12 36L28 18H80L86 36Z',sky)+r(11,36,75,34,sage,7)+r(20,50,26,7,cream,2)+power(72,54)],
  ['laptop stand|computer stand',()=>p('M12 45L76 14L84 22L20 55L9 50Z',sky)+p('M41 45L65 73H82V80H21V73H49L31 50Z',wood)+c(53,64,4,cream)],
  ['monitor arm|monitor mount',()=>l('M20 78V26H44L58 41',8)+r(9,73,26,9,wood)+c(20,26,8,gold)+r(42,19,43,38,sky)+r(50,26,27,24,sage)],
  ['docking station|laptop dock|usb c dock',()=>r(9,28,78,39,sky,8)+r(15,41,15,11,cream,2)+r(36,41,15,11,moss,2)+c(62,47,4,wood)+c(77,47,4,wood)+l('M22 57H49')],
  ['usb hub|usb splitter|usb c hub',()=>l('M16 37Q10 15 30 15H50',5)+r(47,9,19,13,sage)+r(66,11,12,9,cream,1)+r(9,35,78,33,sage,8)+row(4,()=>r(0,0,11,16,cream,2),18,15,43)],
  ['wifi extender|wifi booster|range extender',()=>place(9,1,.8,signal())+r(28,54,40,28,sage)+power(48,67)+l('M35 82V88M60 82V88')],
  ['network switch|ethernet switch',()=>p('M8 39L22 22H75L88 39Z',sage)+r(8,37,80,32,moss)+row(5,()=>r(0,0,10,10,cream,1)+c(5,18,1.5,gold),15,13,43)],
  ['modem|cable modem|wifi modem',()=>r(23,9,51,68,cream,10)+r(17,71,62,11,moss)+each(4,i=>c(39,23+i*12,3,i===1?gold:sage)+l('M51 '+(23+i*12)+'h10'))],
  ['graphics card|video card|gpu',()=>r(12,22,75,46,moss)+r(26,68,40,7,gold,1)+l('M7 15H13V81')+row(2,()=>c(0,0,15,sage)+c(0,0,6,wood)+l('M0 -6L8 -12M6 0L12 7M0 6L-9 11M-6 0L-11 -9'),33,33,45)],
  ['ram|computer memory|ram stick',()=>turn(-26,r(9,28,78,33,sage)+r(13,61,70,7,gold)+row(4,()=>r(0,0,13,18,moss,1)+l('M4 27V31'),18,14,35))],
  ['cpu|processor|computer processor',()=>each(4,i=>turn(90*i,row(6,()=>l('M0 0V11'),9,25,8)))+r(18,18,60,60,sage)+r(29,29,38,38,cream)+c(25,25,2,wood)+l('M36 46L45 37M41 55L58 38')],
  ['solid state drive|ssd|internal ssd',()=>turn(17,r(21,11,54,68,sky)+r(28,18,40,38,cream)+l('M35 30H57M35 39H51')+r(30,71,17,9,wood,2)+r(51,71,15,9,gold,2))],
  ['e reader|ereader|kindle',()=>r(20,8,56,76,sage,7)+r(26,15,44,57,cream)+l('M34 25H50M34 36H62M34 45H62M34 54H56M42 78H54')],
  ['drawing tablet|pen tablet|graphics tablet',()=>r(9,19,74,57,moss)+r(24,25,52,45,sky)+l('M16 30V34M16 43V47M16 56V60')+p('M42 57L73 13L82 20L51 61L39 67Z',gold)],
  ['document scanner|flatbed scanner|scanner',()=>p('M12 46L21 14H75L84 46Z',sky)+r(28,21,40,21,cream)+p('M12 44H84L88 68H8Z',sage)+r(8,64,80,13,moss)+l('M18 55H78M20 70H39')],
  ['shredder|paper shredder',()=>r(21,32,54,48,sage,7)+r(14,26,68,20,wood)+r(30,9,36,26,cream)+l('M21 35H75M37 18H58M30 51V70M42 51V70M54 51V70M66 51V70')],
];

const lens = (x,y,rad) => c(x,y,rad,wood)+c(x,y,rad*.7,sky)+c(x-3,y-3,rad*.28,cream);
const speaker = x => r(x,14,35,65,wood)+c(x+17,29,8,cream)+c(x+17,56,14,sage)+c(x+17,56,6,moss);
const disc = () => c(48,48,35,sky)+c(48,48,13,cream)+c(48,48,6,wood)+l('M22 41L39 22M56 74L74 54M24 51L31 42');
const camera = fill=>r(10,26,76,46,fill,7)+lens(48,49,19)+r(62,30,16,8,cream);
const media = [
  ['instant camera|polaroid camera',()=>r(18,10,60,47,cream)+r(25,17,18,10,moss)+lens(57,32,13)+r(12,46,72,21,peach)+r(25,56,46,30,cream,1)+r(31,61,34,15,sky,1)],
  ['film camera|analog camera',()=>r(19,17,20,16,moss)+camera(peach)+l('M22 36V62M71 50V62')],
  ['action camera|gopro|go pro',()=>r(18,17,60,47,sage)+r(24,28,16,18,sky)+lens(59,39,15)+r(37,64,22,13,wood)+r(24,76,48,7,moss)],
  ['security camera|outdoor camera|cctv camera',()=>p('M56 45H69V71H38V61H56Z',wood)+place(12,5,.85,turn(-24,r(14,18,68,35,sage)+e(17,36,9,17,moss)+e(17,36,5,10,sky)+r(7,14,78,9,cream)))+r(28,70,55,10,sage)],
  ['doorbell camera|video doorbell|smart doorbell',()=>r(27,7,42,78,cream,15)+r(27,7,42,42,moss,14)+lens(48,28,13)+c(48,66,10,sky)],
  ['dash cam|dashcam',()=>r(32,9,32,9,wood)+l('M48 18V34',8)+r(11,31,74,42,sage)+lens(50,52,17)+c(23,43,4,clay)],
  ['camera flash|speedlight',()=>r(35,35,26,39,moss)+r(40,74,16,9,wood)+turn(-15,r(16,15,64,32,wood)+r(23,20,50,21,cream)+l('M28 31H67M32 36H64'))+c(48,59,6,gold)],
  ['ring light|selfie light',()=>l('M48 49V73L23 84M48 73L74 84',4)+c(48,35,29,gold)+c(48,35,21,cream)+r(41,25,14,24,sage)],
  ['softbox|photography light',()=>l('M48 52V73L18 84M48 73L78 84',5)+p('M27 8H69L84 24V46L68 62H28L12 46V24Z',wood)+r(24,17,48,35,cream)],
  ['photo film|film roll|35mm film',()=>r(12,16,33,58,gold)+r(9,12,39,10,wood)+r(9,70,39,10,wood)+r(34,30,52,38,moss)+row(2,()=>r(0,0,17,22,cream,1),23,41,38)],
  ['drone|quadcopter',()=>l('M19 24L77 67M19 67L77 24',7)+repeatRotors()+r(32,27,32,37,sage,12)+lens(48,57,10)],
  ['record player|turntable|vinyl player',()=>r(8,16,80,62,wood)+c(38,46,25,moss)+c(38,46,10,clay)+c(38,46,3,cream)+l('M73 29V54L59 65',4)+c(73,29,6,gold)],
  ['vinyl record|vinyl records|record',()=>c(48,48,38,moss)+c(48,48,30,moss)+c(48,48,23,moss)+c(48,48,15,peach)+c(48,48,4,cream)],
  ['cd|cds|compact disc',disc],
  ['cassette|cassette tape|audio tape',()=>r(8,20,80,55,peach)+r(14,27,68,31,cream)+c(31,42,8,moss)+c(65,42,8,moss)+p('M27 75L33 63H63L69 75Z',wood)],
  ['stereo speakers|bookshelf speakers|speaker pair',()=>speaker(9)+speaker(52)],
  ['audio mixer|mixing board|sound board',()=>r(9,12,78,68,sage)+row(5,i=>l('M0 0V31')+r(-5,[1,14,21,4,13][i],10,10,cream,2)+c(0,43,4,i%2?gold:peach),14,20,26)],
  ['soundbar|sound bar',()=>r(6,32,84,27,moss,10)+c(19,45,8,sage)+c(77,45,8,sage)+l('M34 40H62M34 49H62')],
];
function repeatRotors() {
  return [20,67].map(y=>row(2,()=>e(0,0,16,8,sky)+c(0,0,4,gold),55,20,y)).join('');
}


// Draw the actual plug ends of each cable.
const plug = (tip,fill) => r(6,15,22,23,fill)+l('M12 32H22')+tip;
const usb = () => plug(r(9,2,16,13,cream,1)+l('M14 7V8M20 7V8'),moss);
const typeC = () => plug(r(11,5,12,10,sky,4),cream);
const audio = () => plug(r(14,-3,6,18,gold,2)+l('M14 4H20M14 10H20',1.5),moss);
const cord = (start,end) => l('M20 42Q17 81 47 81Q80 81 76 42',6)
  +place(3,7,1,start)+place(59,7,1,end);
const twoPin = () => l('M37 30V10M59 30V10',6);
const powerGear = [
  ['usb c cable|usb c cord|type c cable',()=>cord(typeC(),typeC())],
  ['usb a to usb c cable|usb to usb c',()=>cord(usb(),typeC())],
  ['lightning cable|iphone charging cable',()=>cord(usb(),plug(r(12,1,10,15,cream)+l('M15 4V11M19 4V11',1.4),sky))],
  ['micro usb cable|micro usb',()=>cord(usb(),plug(p('M10 15L8 5L25 5L24 15Z',wood),sage))],
  ['ethernet cable|network cable|lan cable',()=>{const jack=()=>plug(r(6,1,23,15,cream)+l('M12 3V10M17 3V10M22 3V10'),sky);return cord(jack(),jack())}],
  ['aux cord|aux cable|audio cable|3 5mm cable',()=>cord(audio(),audio())],
  ['headphone adapter|usb c audio adapter',()=>cord(typeC(),r(6,12,22,27,cream)+e(17,14,11,6,wood)+e(17,14,5,3,ink))],
  ['usb wall adapter|usb plug|wall charger',()=>twoPin()+r(24,26,48,53,cream,12)+r(33,52,30,16,sage)+r(39,57,18,6,ink,1)],
  ['travel adapter|universal adapter|international adapter',()=>twoPin()+r(19,26,58,55,sky)+c(48,53,21,cream)+l('M48 39V46M37 56L42 63M59 56L54 63',5)],
  ['car charger|car phone charger|usb car charger',()=>turn(34,r(35,30,26,45,wood)+r(29,11,38,37,sage)+r(44,75,8,9,sky)+r(36,22,24,13,cream)+l('M36 55V64M60 55V64',6))],
  ['laptop charger|laptop power supply|power brick',()=>p('M21 49C-11 56 20 87 54 77Q85 78 81 38H69','none',5)+r(17,25,49,39,sage)+l('M30 25V12M45 25V12M25 53H54',4)+r(65,21,17,19,cream)+r(70,10,7,12,wood)],
  ['battery charger|aa battery charger',()=>r(19,11,58,70,sage,7)+row(2,()=>r(0,0,17,42,cream)+r(0,0,17,13,gold)+r(5,-5,7,5,wood)+l('M8 21V31M3 26H13'),24,28,23)+c(48,73,3,gold)],
  ['wireless charger|charging pad',()=>l('M45 30Q40 6 84 14',5)+e(48,55,39,26,moss)+e(48,49,39,25,cream)+p('M52 32L32 52H45L42 66L64 44H51Z',gold)],
  ['solar panel|portable solar panel',()=>p('M21 15H81L87 72H64Z',wood)+p('M21 15H81L67 77H7Z',sky)+l('M15 35H76M11 56H70M41 15L27 77M61 15L47 77')],
];
const pencil = () => p('M40 65V18H56V65L48 84Z',gold)+r(39,10,18,16,clay)+p('M40 65H56L48 84Z',cream)+l('M48 28V65');
const paper = () => r(19,10,58,73,cream,2)+l('M28 29H66M28 42H66M28 55H51');
const folders = detail => p('M11 73V18H39L47 27H82V73Z',gold)+p('M11 73L17 32H89L82 73Z',cream)+detail;
const stationery = [
  ['pencil|pencils|number 2 pencil',()=>turn(35,pencil())],
  ['pen|pens|ballpoint pen',()=>turn(30,r(40,13,16,58,sky)+p('M40 71H56L48 85Z',cream)+r(40,8,16,31,moss)+l('M41 13H33V36M48 77V85'))],
  ['highlighter|highlighters',()=>turn(36,r(34,24,28,60,gold)+r(34,61,28,23,cream)+p('M40 24V17L54 9V24Z',clay)+l('M42 35V54'))],
  ['markers|marker set|felt tip pens',()=>row(3,i=>r(0,0,17,63,cream)+r(0,-3,17,25,[sky,clay,sage][i])+r(0,55,17,9,[sky,clay,sage][i]),22,18,17)],
  ['colored pencils|colouring pencils|coloring pencils',()=>row(4,i=>p('M0 70V16L6 0L12 16V70Z',[sage,sky,peach,gold][i])+l('M0 17H12'),16,18,12)],
  ['paper|printer paper|copy paper',()=>turn(-9,paper())+turn(10,place(10,8,.9,r(14,9,60,70,cream,2)))],
  ['sticky notes|post it notes|post its',()=>r(15,27,65,52,wood)+p('M15 18H80V52L60 71H15Z',gold)+p('M59 72V52H80Z',cream)],
  ['envelope|envelopes',()=>r(9,22,78,52,cream)+l('M9 73L48 39L86 73')+p('M10 24L48 56L86 24Z',peach)],
  ['file folder|folders|folder',()=>folders(r(24,40,33,12,sky))],
  ['binder|ring binder|three ring binder',()=>r(17,9,62,74,sage)+r(25,17,46,57,cream)+each(3,i=>r(11,25+i*17,21,8,wood))+l('M42 31H61M42 45H61')],
  ['paper clips|paperclip|paperclips',()=>turn(32,p('M70 35V61C70 96 26 92 26 61V29C26 4 57 4 57 29V62C57 75 38 75 38 62V33','none',6))],
  ['stapler|desk stapler',()=>r(10,60,76,13,wood)+p('M11 60V39L81 19L87 36L27 51V60Z',clay)+c(23,44,4,gold)+l('M31 52L78 39',5)],
  ['tape dispenser|scotch tape',()=>c(36,39,24,cream)+c(36,39,12,sky)+l('M38 16L85 37',4)+p('M9 45H55Q71 67 75 38H87V76H9Z',sage)+l('M17 67H76')],
  ['clipboard|clip board',()=>r(16,11,64,74,wood)+place(6,8,.87,paper())+r(32,8,32,14,moss)],
  ['calculator|calculators',()=>r(21,8,54,76,moss,6)+r(28,16,40,15,cream)+each(4,i=>row(4,j=>r(0,0,7,7,j===3?gold:cream,1),11,28,38+i*10))],
  ['whiteboard|dry erase board',()=>r(7,12,82,59,wood)+r(12,17,72,49,cream)+r(17,70,62,8,sky)+r(27,59,24,8,sage)+l('M22 33Q29 21 34 40L46 31L52 43L74 25')],
];

const items = [...computers,...media,...powerGear,...stationery];
const parts = new Map(items.map(([names,draw])=>[names.split('|')[0],draw]));
const kits = [
  ['keyboard and number pad','computer keyboard','numeric keypad'],
  ['desktop setup|computer and keyboard','computer','computer keyboard'],
  ['gaming pc parts|processor and graphics card','graphics card','cpu'],
  ['home audio system|turntable and speakers','stereo speakers','record player'],
  ['camera lighting kit|ring light and softbox','softbox','ring light'],
  ['solar charging kit|solar panel and battery charger','solar panel','battery charger'],
  ['pens and pencils|pen and pencil','pencil','pen'],
  ['paper and envelopes|letter writing kit','paper','envelope'],
].map(([names,base,front])=>[names,()=>place(0,3,.72,parts.get(base)())+place(35,34,.6,parts.get(front)())]);
export default [...items,...kits];
