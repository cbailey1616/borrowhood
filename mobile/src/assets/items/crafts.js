import { p, c, e, l, r, sage, moss, wood, cream, ink, peach, clay, sky, gold } from './shapes';
import { at, turn, row, pair, repeat, ring, withSets } from './layouts';
import studio from './studio';
import office from './office';
import creative from './creative';

const colors = [sky,clay,sage,gold,moss,peach];
const pad = (fill,art) => r(21,10,56,73,fill)+l('M30 11V82')+art;
const roll = color => p('M40 18H79V73H33Z',color)+e(34,46,23,28,color)+e(32,46,12,16,cream);
const grids = () => repeat(4,i=>at(0,14+i*16,l('M15 9H81M'+(25+i*15)+' 0v17',2)));
const art = [
  ['crayons|crayon box|wax crayons',()=>row(6,14,20,12,i=>p('M0 49V8L5 -6L10 8V49Z',colors[i]))+r(11,40,74,37,gold)+l('M12 45L47 67L85 45')],
  ['chalk|chalk sticks|sidewalk chalk',()=>turn(-23,row(5,14,23,14,i=>r(0,i%2?0:-5,12,53,colors[i],5)+e(6,i%2?2:-3,6,4,cream)))],
  ['pastels|oil pastels|chalk pastels',()=>r(10,18,76,60,wood)+row(6,14,29,12,i=>r(0,0,9,40,colors[i],2)+r(0,10,9,21,cream,1))],
  ['watercolor paper|watercolour paper',()=>pad(cream,p('M33 63L52 34L62 49L76 35V77H33Z',sage)+c(43,26,7,sky))],
  ['watercolor palette|paint pans',()=>r(10,12,76,72,sage)+r(16,17,64,23,cream)+l('M10 45H86')+row(5,22,60,13,i=>c(0,0,6,colors[i]))+l('M20 75H74',4)],
  ['paint pens|acrylic markers',()=>row(4,16,21,17,i=>r(0,0,13,58,cream)+p('M3 0L6 -10L10 0Z',colors[i])+r(0,33,13,25,colors[i]))],
  ['foam stamps|rubber stamps|craft stamps',()=>row(2,10,23,41,i=>r(0,26,35,16,wood)+r(5,18,25,9,peach)+c(17,8,14,i?moss:clay)+l('M2 47H33',4))],
  ['ink pad|stamp pad',()=>r(18,10,60,39,peach)+r(24,16,48,26,cream)+r(10,48,76,34,wood)+r(16,55,64,20,moss)],
  ['craft glue|school glue|white glue',()=>r(24,32,48,50,cream,9)+r(33,23,30,14,peach)+p('M40 23L45 6H51L56 23Z',clay)+p('M48 44Q24 71 48 74Q72 71 48 44Z',sky)],
  ['glue stick|glue sticks',()=>turn(22,r(33,27,30,46,gold)+r(36,10,24,17,cream)+r(33,67,30,15,clay)+l('M42 70V78M54 70V78M35 39H62'))],
  ['hot glue sticks|glue gun sticks',()=>turn(30,row(4,23,13,13,i=>r(0,i%2*5,10,67,cream))+r(20,31,56,22,sage))],
  ['craft paper|construction paper|colored paper',()=>repeat(3,i=>turn(-24+i*22,r(21,16,53,64,colors[i],2)))],
  ['origami paper|origami|paper folding kit',()=>p('M7 45L24 38L32 14L52 41L87 21L67 56L70 80L38 70L24 49Z',peach)+p('M32 14L42 66L67 56Z',gold)+l('M24 38L38 70M67 56L87 21')],
  ['felt|felt sheets|craft felt',()=>repeat(3,i=>at(11+i*5,30-i*9,r(0,0,63,48,colors[i])+l('M7 9H11M17 9H21M27 9H31M37 9H41M47 9H51',2)))],
  ['ribbon|ribbon spool|satin ribbon',()=>c(39,40,29,clay)+c(39,40,16,cream)+p('M68 38Q59 59 86 68L78 73L82 84Q44 75 42 68Z',peach)+c(39,40,7,wood)],
  ['washi tape|decorative tape',()=>repeat(3,i=>at(0,67-i*19,r(20,-10,56,18,colors[i])+e(48,-9,28,9,colors[i])+e(48,-9,15,5,cream)))],
  ['transfer tape|vinyl transfer tape',()=>turn(-20,roll(cream)+l('M56 23V70M68 23V70M55 35H79M55 52H79'))],
  ['vinyl roll|craft vinyl|heat transfer vinyl',()=>r(22,18,55,62,sage)+e(23,49,12,31,moss)+e(23,49,6,16,cream)+p('M57 80L77 55L76 80Z',cream)],
  ['cutting mat|self healing cutting mat',()=>r(11,12,74,72,sage)+grids()+l('M16 78L81 14')],
  ['craft cutter|vinyl cutter|cutting machine',()=>r(8,23,80,47,sage,9)+r(14,38,68,23,wood)+p('M26 54H70L79 82H17Z',cream)+l('M21 46H75',4)+r(35,39,15,19,sky)],
  ['heat press|shirt press',()=>l('M23 62V18H68',7)+r(9,65,78,14,wood)+r(15,38,64,16,sage)+r(38,18,20,21,sky)+r(58,11,26,12,gold)],
  ['button maker|badge press',()=>r(12,66,72,12,wood)+l('M29 65V23H63M41 23L76 9',7)+r(48,22,24,22,clay)+e(60,59,15,8,sky)],
  ['modeling clay|polymer clay|modelling clay',()=>repeat(3,i=>turn(i*10-10,r(15,22+i*18,66,17,colors[i],8)))+l('M27 27L32 34M45 44L50 50M52 65L58 71')],
  ['pottery wheel|clay wheel',()=>p('M16 45H80L72 82H24Z',moss)+e(48,45,38,13,sky)+p('M31 12Q42 22 32 32C22 57 74 57 64 32Q54 22 65 12Z',peach)+e(48,12,17,5,wood)+c(48,69,6,gold)],
  ['wood beads|wooden beads',()=>turn(26,repeat(2,j=>row(3,24,33+j*26,24,i=>c(0,0,12,j===i?gold:wood)+c(0,0,4,cream))))],
  ['embroidery floss|embroidery thread',()=>row(3,23,20,21,i=>r(-3,0,16,55,colors[i],8)+r(2,6,6,41,cream)+r(-5,17,20,21,gold))],
  ['safety pins|safety pin',()=>pair(turn(18,p('M22 25V69C22 86 8 79 12 67L36 21', 'none',4)+r(16,12,24,17,sky),25,48))],
  ['buttons|sewing buttons|spare buttons',()=>repeat(2,j=>row(2,29,28+j*37,38,i=>c(0,0,17,colors[i+j])+c(0,0,12,cream)+l('M-5 0H-4M4 0H5',4)))],
];
const drum = (fill,wide=27) => p('M'+(48-wide)+' 26h'+wide*2+'l-5 49H'+(53-wide)+'Z',fill)
  +e(48,26,wide,10,cream)+e(48,74,wide-5,7,wood);
const strings = body=>turn(33,l('M48 16V56',8)+r(40,7,16,18,wood)+body+c(48,56,7,moss)+l('M40 73H56M48 20V51'));
const music = [
  ['ukulele|uke',()=>strings(p('M48 40C24 34 38 59 29 64C14 95 82 95 67 64C58 59 72 34 48 40Z',gold))],
  ['cello|violoncello',()=>at(9,-1,strings(p('M31 44Q44 61 22 66C4 94 90 94 74 66Q52 61 65 44Q48 34 31 44Z',wood)),.84)+l('M28 64L16 81M82 24L51 80',4)],
  ['guitar picks|guitar pick|plectrum',()=>repeat(3,i=>turn(120*i,p('M48 48Q8 11 48 10Q88 11 48 48Z',colors[i])))],
  ['guitar capo|capo',()=>turn(22,l('M13 25H83M22 27L37 76M75 66L35 48L62 32',8)+r(15,18,65,15,sky)+c(32,46,8,gold))],
  ['guitar tuner|clip on tuner',()=>r(16,11,63,44,moss)+r(23,18,50,28,sky)+l('M47 41L57 24M41 54V64M17 78L69 59M74 78L27 58',5)+c(46,66,8,wood)],
  ['guitar strings|string set',()=>r(10,16,57,62,peach)+l('M18 25H50M20 32H43')+c(55,53,29,gold)+c(55,53,21,cream)+l('M69 39L84 19')],
  ['guitar strap',()=>turn(-22,r(33,15,30,65,wood)+r(31,35,34,17,cream)+l('M41 17V31M55 55V77')+pair(c(40,23,3,gold)))],
  ['music stand|sheet music stand|orchestra stand',()=>l('M48 48V69L18 81M48 69L77 81M48 69V82',4)+r(12,11,72,43,sage)+r(8,50,80,8,wood)+pair(p('M21 17L38 31L21 43Z',cream))],
  ['keyboard stand|piano stand',()=>l('M15 18L79 78M81 18L17 78M13 18H83M10 78H85',6)+c(48,48,9,gold)],
  ['digital piano|electric keyboard|midi keyboard',()=>r(8,21,80,54,moss)+row(10,12,42,7.3,()=>r(0,0,7,27,cream,1))+row(9,17,42,7.3,i=>i%4===1?'':r(0,0,4,13,ink,1))+r(34,26,27,9,sky)],
  ['piano bench|duet bench',()=>l('M24 45V80M72 45V80M25 60H71',6)+r(14,24,68,25,wood)+r(11,19,74,19,moss)+row(4,25,28,15,()=>c(0,0,2,cream))],
  ['sustain pedal|keyboard pedal',()=>turn(27,r(25,29,46,52,moss)+r(38,32,20,38,sky)+p('M30 15Q5 27 36 39M30 15L57 13','none',4)+r(55,8,18,10,wood))],
  ['drumsticks|drum sticks',()=>pair(turn(33,p('M44 26H48L52 84H39Z',wood)+e(46,20,4,9,gold),46,48))],
  ['bongo drums|bongos',()=>at(0,18,drum(peach),.66)+at(33,4,drum(wood),.76)],
  ['conga|conga drum',()=>drum(wood,21)+l('M30 44H66M31 61H64M40 45V58M56 45V58')],
  ['snare drum',()=>drum(sky,35)+l('M16 35L29 66L42 36L55 66L68 36L79 66')],
  ['practice pad|drum practice pad',()=>e(48,52,38,23,moss)+e(48,44,38,23,wood)+e(48,44,31,17,cream)+l('M14 69L71 16M37 81L84 28',4)],
  ['cajon|box drum',()=>p('M15 21L61 12L80 24V76L34 84L15 71Z',wood)+p('M34 32L80 24V76L34 84Z',peach)+c(57,49,13,moss)+l('M15 21L34 32V84')],
  ['triangle instrument|musical triangle',()=>l('M59 69H11L48 11L85 69H73M21 82L68 39',5)+r(17,70,23,10,wood)],
  ['cowbell|cow bell',()=>r(38,8,20,18,wood)+p('M27 21H69L81 77H15Z',gold)+e(48,74,33,8,wood)+c(48,78,7,moss)],
  ['rain stick|rainstick',()=>turn(32,r(34,9,28,76,wood)+r(32,13,32,10,clay)+r(32,66,32,10,sage)+l('M35 26L57 36L35 47L58 61L35 65'))],
  ['kalimba|thumb piano',()=>r(20,11,56,71,wood,9)+c(48,61,13,moss)+row(7,27,17,7,i=>r(0,0,3,35-Math.abs(3-i)*5,sky))+l('M23 23H73',5)],
  ['recorder|soprano recorder',()=>turn(34,r(41,10,14,70,cream)+r(37,69,22,14,wood)+r(39,18,18,11,gold)+repeat(5,i=>c(48,34+7*i,1.6,moss)))],
  ['ocarina',()=>turn(-24,e(43,51,34,23,sky)+p('M57 37L80 20L85 31L70 54Z',sky)+row(3,28,44,13,()=>c(0,0,4,wood))+row(2,36,57,13,()=>c(0,0,4,wood)))],
];

const note = () => l('M39 57V36L62 31V51',4)+e(34,58,7,5,moss)+e(57,53,7,5,moss);
const cover = (color,detail) => pad(color,detail+l('M38 72H66',3));
const school = [
  ['cookbook|recipe book|cookbooks',()=>cover(peach,turn(30,l('M51 43V61',5)+e(51,36,8,14,cream),51,46))],
  ['coloring book|colouring book|coloring books',()=>cover(cream,at(29,20,ring(6,()=>e(48,26,11,16,sky))+c(48,48,13,gold),.5))],
  ['music book|songbook|piano book',()=>cover(sky,note())],
  ['garden book|gardening book',()=>cover(sage,p('M38 55Q34 24 66 25Q71 50 38 55Z',cream)+l('M38 61L56 36'))],
  ['science textbook|science book',()=>cover(sky,at(28,16,ring(3,()=>e(48,48,14,37))+c(48,48,7,clay),.54))],
  ['math textbook|math book|math workbook',()=>cover(gold,l('M37 30H49M43 24V36M54 30H67M37 48L48 59M37 59L48 48M55 50H67M55 57H67'))],
  ['atlas|world atlas',()=>cover(sage,c(52,40,18,sky)+e(52,40,9,18)+l('M35 40H69'))],
  ['photo album|photo book',()=>cover(wood,r(35,21,36,39,cream)+p('M38 54L50 37L65 54Z',moss)+c(59,32,6,gold))],
  ['scrapbook|memory book',()=>turn(-12,pad(peach,r(37,20,29,23,sky)+r(39,48,32,22,gold)+repeat(4,i=>r(16,22+15*i,12,6,wood))))],
  ['planner|day planner|agenda',()=>pad(sage,r(39,24,26,26,cream)+l('M39 32H65M46 19V27M58 19V27M44 40L50 45L59 37M40 60H64'))],
  ['graph paper|graph notebook',()=>r(11,9,74,76,cream)+grids()+l('M23 60L38 42L52 50L70 28',4)],
  ['index cards|flash cards|flashcards',()=>turn(14,r(15,20,66,47,sky))+turn(-10,r(12,27,70,46,cream)+l('M18 37H75M21 49H63M21 58H53'))],
  ['chalkboard|blackboard',()=>r(9,12,78,66,wood)+r(15,18,66,53,moss)+p('M25 53L42 30L59 53ZM60 31H74')+r(54,67,17,7,cream)],
  ['pencil sharpener|sharpener',()=>turn(-20,p('M19 25L36 15H76V64L57 76H19Z',gold)+p('M57 25L76 15V64L57 76Z',wood)+r(29,31,17,38,sky)+c(37,49,5,cream)+l('M20 25H57'))],
  ['eraser|rubber eraser|pencil eraser',()=>turn(-32,r(13,29,70,36,peach,7)+r(41,28,24,38,sky,1)+l('M18 55H35M70 55H81'))],
  ['mechanical pencil|mechanical pencils',()=>turn(31,r(42,8,12,73,sky)+r(39,53,18,22,wood)+l('M48 77V87M41 17H35V36',4)+r(41,9,14,9,peach))],
  ['fountain pen|calligraphy pen',()=>turn(40,r(39,8,18,48,moss)+p('M39 56L33 65L48 89L63 65L57 56Z',gold)+c(48,66,4,cream)+l('M48 70V85M39 17H57'))],
  ['ink bottle|fountain pen ink',()=>r(19,31,58,48,sky,11)+r(30,13,36,20,wood)+p('M20 50Q34 40 48 50Q64 60 76 50V68Q76 78 65 78H30Q20 78 20 68Z',moss)+l('M38 17V27M48 17V27M58 17V27')],
  ['ruler|school ruler|wooden ruler',()=>turn(42,r(37,6,22,84,gold)+repeat(11,i=>at(37,12+i*7,l(i%2?'M0 0H6':'M0 0H12',2))))],
  ['protractor|angle ruler',()=>p('M8 66A40 40 0 0 1 88 66V74H8Z',sky)+p('M22 60A27 27 0 0 1 74 60Z',cream)
    +repeat(9,i=>turn(-80+20*i,l('M48 25V34'),48,65))+l('M46 59V71')],
  ['drawing compass|geometry compass|drafting compass',()=>l('M48 23L16 80M48 23L81 80M27 50H66',5)+r(41,8,14,16,wood)+c(48,27,10,sky)+turn(-30,r(59,50,13,27,gold),65,52)],
  ['magnifier|magnifying glass|hand lens',()=>turn(-34,l('M47 52V84',12)+c(47,32,25,wood)+c(47,32,19,sky)+l('M33 32L41 22'))],
  ['microscope|student microscope',()=>p('M49 24C94 14 99 76 53 76L47 65C74 59 69 32 42 43Z',sky)+r(15,72,66,11,wood)+turn(29,r(26,14,18,35,moss)+l('M23 12H48M33 48V55',5),35,32)+c(62,36,8,gold)+l('M12 60H53',5)],
  ['globe|world globe|desk globe',()=>l('M48 67V79M27 80H69',5)+p('M18 18Q-2 70 48 71Q71 69 80 49')+turn(21,c(48,37,29,sky)+e(48,37,14,29)+l('M19 37H77M24 22H73M24 52H73'),48,37)],
  ['correction tape|white out tape',()=>p('M8 57L28 30C47 4 90 20 87 52Q83 75 61 74L14 68Z',sky)+c(58,43,18,cream)+c(58,43,7,wood)+c(31,55,7,gold)+p('M9 56L19 68L7 76Z',cream)],
  ['binder clips|binder clip|bulldog clips',()=>r(30,10,36,46,cream,17)+p('M17 38H79L70 73H26Z',ink)+r(14,34,68,8,wood)+r(31,39,34,43,sky,13)],
  ['hole punch|paper punch|two hole punch',()=>r(12,60,72,15,wood)+r(20,38,56,18,sky)+p('M17 50V20H76V36H35V50Z',moss)+pair(l('M30 43V60',6))],
  ['laminator|laminating machine',()=>r(9,27,78,41,sage,7)+l('M16 48H80',6)+r(24,46,48,37,sky)+r(29,51,38,27,cream)+l('M35 59H61M35 67H49')+c(23,37,4,gold)],
  ['paper cutter|paper trimmer',()=>r(13,21,66,60,sage)+r(21,32,39,40,cream)+l('M20 26H60M68 20V78M63 76L79 17',5)+r(73,7,13,19,wood)],
  ['label maker|label printer',()=>r(21,20,54,62,sky,12)+r(29,28,38,18,cream)+r(38,6,20,19,gold)+repeat(3,j=>row(4,33,52+9*j,10,()=>c(0,0,3,cream)))],
  ['push pins|thumbtacks|map pins',()=>turn(25,r(27,14,42,16,clay)+p('M35 30L22 57H74L61 30Z',peach)+l('M48 58V84',5))],
  ['desk calendar|calendar|wall calendar',()=>r(12,17,72,63,cream)+r(12,15,72,19,clay)+row(3,26,9,22,()=>r(0,0,6,15,wood))+repeat(3,j=>row(5,24,43+j*12,12,i=>r(0,0,6,6,i===2&&j===1?clay:sky,1)))],
];

export default withSets([...art,...music,...school],[
  ['stamping kit|stamps and ink pad','foam stamps','ink pad'],
  ['watercolor kit|watercolor paper and paints','watercolor paper','watercolor palette'],
  ['coloring kit|coloring book and crayons','coloring book','crayons'],
  ['chalkboard and chalk','chalkboard','chalk'],
  ['scrapbooking kit|scrapbook kit','scrapbook','washi tape'],
  ['origami kit|paper folding supplies','origami paper','craft paper'],
  ['craft cutting kit|cutting mat and rotary cutter','cutting mat','rotary cutter'],
  ['vinyl cutting kit|vinyl cutter and vinyl','craft cutter','vinyl roll'],
  ['embroidery kit|cross stitch kit','embroidery hoop','embroidery floss'],
  ['calligraphy set|calligraphy kit','ink bottle','fountain pen'],
  ['geometry set|geometry kit','protractor','drawing compass'],
  ['pencil and sharpener','pencil','pencil sharpener'],
  ['music stand and sheet music','music stand','sheet music'],
  ['drum pad and sticks|drum practice kit','practice pad','drumsticks'],
  ['keyboard and stand','digital piano','keyboard stand'],
  ['electric guitar and strap','electric guitar','guitar strap'],
],[studio,office,creative]);

