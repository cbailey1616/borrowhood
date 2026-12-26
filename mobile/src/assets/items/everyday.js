import { p, c, e, l, r, sage, moss, wood, cream, peach, clay, sky, gold } from './shapes';
import { at, turn, row, pair, repeat, ring, withSets } from './layouts';
import closet from './closet';

const tire = (x,y,n) => c(x,y,n,moss)+c(x,y,n*.63,cream)+c(x,y,n*.22,wood);
const chair = () => l('M10 14H22L30 53H71L79 71H88',5)+p('M20 19H34L41 44H70V54H28Z',sky)+l('M38 32H64V45',5);
const walker = () => l('M12 78L20 21H67L83 78M22 30L37 79M66 22L56 78M15 50H71',5)
  +r(11,14,26,11,moss)+r(55,14,24,11,moss);
const cane = base=>l('M52 72V23Q52 6 38 12L28 25',6)+r(22,14,21,12,wood)+base;
const support = (frame,body) => frame+l('M24 45H72M24 58H72')+body;
const cross = () => p('M42 36H54V47H66V59H54V70H42V59H30V47H42Z',clay);
const aid = [
  ['wheelchair|manual wheelchair|wheelchairs',()=>chair()+tire(33,60,23)+tire(73,75,8)],
  ['transport chair|transport wheelchair',()=>chair()+l('M20 66H76',6)+tire(24,71,12)+tire(67,71,12)],
  ['power wheelchair|electric wheelchair',()=>chair()+r(17,51,55,22,sage)+l('M62 31V17H73',4)+tire(30,70,15)+tire(66,76,9)],
  ['mobility scooter|electric mobility scooter',()=>p('M15 16H25V37H50V49H15Z',sky)+l('M34 48V62H67L78 27H64',6)+r(12,57,70,11,moss)+tire(26,71,12)+tire(71,72,11)],
  ['walker|walking frame|medical walker',()=>walker()+l('M9 80H15M34 80H42M53 80H61M79 80H87',6)],
  ['rollator|rolling walker|walker with wheels',()=>walker()+r(21,36,48,11,sky)+r(31,48,35,16,wood)+tire(16,76,8)+tire(78,76,8)],
  ['knee scooter|knee walker',()=>l('M18 67H72L79 18H55M32 63V43',6)+r(12,33,43,12,sky)+r(62,31,25,23,sage)+tire(20,73,10)+tire(73,73,10)],
  ['cane|walking cane|walking stick',()=>turn(18,cane(r(45,69,14,13,moss)))],
  ['quad cane|four foot cane',()=>cane(l('M27 80V70L52 61L76 70V80M52 67V81',5))],
  ['crutches|crutch|underarm crutches',()=>pair(turn(-12,r(12,9,35,11,wood)+l('M16 20L23 52L30 58V81M43 20L36 52L30 58M20 35H40',4)+r(24,76,12,9,moss),30,50))],
  ['forearm crutches|elbow crutches',()=>pair(l('M20 17L32 42V81M32 42L44 40',6)+r(11,11,23,18,sage)+r(27,75,11,9,wood))],
  ['wheelchair ramp|access ramp|portable ramp',()=>p('M7 68L59 19H88V52L38 79H7Z',sky)+p('M38 76L88 19V53Z',sage)+l('M8 68H38M20 58H53M33 45H65M47 32H76')],
  ['transfer bench|tub transfer bench',()=>l('M17 79V43M48 79V43M80 79V30M10 43V31H22',5)+r(37,12,46,23,sage)+r(9,43,78,13,cream)+l('M29 45V55M52 45V55')],
  ['shower chair|bath chair|shower seat',()=>r(22,13,52,23,sky)+l('M28 35L18 80M69 35L79 80M14 60H82',5)+r(13,44,70,14,cream)+l('M34 25H62M28 50H68')],
  ['bed assist rail|medical bed rail|bedside assist rail',()=>l('M16 78V22Q16 14 24 14H65Q73 14 73 22V75H88M16 39H73M16 57H73M16 77H42',6)+r(26,10,36,11,sage)],
  ['grab bar|safety rail|grab bars',()=>turn(-36,c(17,48,11,sky)+c(79,48,11,sky)+l('M17 48V30H79V48',8)+r(25,23,45,14,sage))],
  ['reacher|grabber tool|reaching tool|grabber',()=>turn(38,l('M48 69V30M47 31L32 20L39 8M49 31L64 20L57 8',5)+r(41,60,14,13,gold)+p('M31 83V71H55V78H40V83Z',moss))],
  ['transfer board|slide board',()=>turn(-32,r(7,28,82,40,wood,14)+r(16,37,9,22,cream)+r(71,37,9,22,cream)+l('M35 38H61M35 55H52'))],
  ['leg wedge|wedge pillow|foam wedge',()=>p('M9 72V48Q15 18 47 38L89 69V79H10Z',cream)+p('M14 42L32 29L84 61L76 72Z',sky)+l('M13 48L72 79')],
  ['donut cushion|seat ring',()=>e(48,53,38,26,wood)+e(48,46,38,25,sky)+e(48,46,16,10,cream)+l('M23 35L28 31')],
  ['neck brace|cervical collar',()=>p('M10 21Q48 36 86 21V65Q48 85 10 65Z',cream)+p('M10 32Q48 54 86 32V49Q48 68 10 49Z',sky)+r(37,38,22,25,sage)+l('M44 46H53M44 54H53')],
  ['sling|arm sling|shoulder sling',()=>l('M18 56L57 13L76 48',7)+p('M9 49Q40 55 81 39L85 66Q50 87 14 73Z',sky)+l('M25 56L28 70M62 52L67 68')],
  ['knee brace|knee support',()=>support(r(23,10,50,72,moss,11),c(48,48,14,cream)+l('M27 23H68M27 71H68',6))],
  ['wrist brace|wrist splint',()=>turn(20,p('M29 82L26 45L18 29L26 22L36 30V11H68L62 82Z',sky)+r(23,41,47,15,sage)+r(27,63,39,12,sage))],
  ['walking boot|medical boot|orthopedic boot',()=>p('M19 12H56V49L79 58Q91 61 86 76H14Z',moss)+r(12,71,74,11,wood)+r(15,18,44,12,sky)+r(15,37,44,12,sky)+l('M44 61H61')],
  ['first aid kit|first aid box|first aid supplies',()=>r(32,11,32,21,wood)+r(10,25,76,54,cream,9)+cross()],
  ['bandages|band aids|adhesive bandages',()=>[-45,45].map(a=>turn(a,r(34,8,28,80,peach,14)+r(36,36,24,24,cream)+l('M42 21V22M54 73V74',4))).join('')],
  ['ice pack|cold pack|gel ice pack',()=>r(15,15,66,65,sky,8)+l('M16 25H80M16 70H80')+ring(6,()=>l('M48 48V30M42 34L48 40L54 34'))],
  ['heating pad|heat pad',()=>r(14,15,65,53,peach,11)+row(3,27,28,16,()=>l('M0 27C-11 17 11 11 0 0'))+l('M78 48Q93 82 58 79')+r(29,73,32,12,sage)],
  ['hot water bottle|hot water bag',()=>r(37,10,22,18,cream)+r(20,22,56,61,clay,14)+r(27,31,42,43,peach,13)+l('M38 41V64M48 41V64M58 41V64')],
  ['digital thermometer|thermometer',()=>turn(40,r(34,8,28,56,sky,12)+r(40,22,16,26,cream)+r(43,64,10,22,wood)+c(48,56,4,sage))],
  ['blood pressure monitor|blood pressure cuff',()=>l('M40 64Q67 99 77 66',4)+r(56,23,30,43,moss)+r(61,31,24,26,sage)+r(9,17,51,56,cream,9)+r(16,25,37,24,sky)+l('M20 38H28L31 30L37 45L42 36H49')+c(36,60,6,clay)],
];


const jewel=()=>p('M26 29L39 16H57L70 29L48 51Z',sky)+l('M26 29H70M48 16L39 29L48 51L57 29Z');
const pearls=(n,radius,rad)=>ring(n,()=>c(48,48-radius,rad,cream));
const band = fill=>e(48,53,30,26,fill)+e(48,49,22,18,cream);
const bow = () => p('M47 46Q13 18 9 30Q15 50 9 66Q12 80 47 51Q82 76 87 66Q81 50 87 30Q80 17 47 46Z',clay)
  +l('M23 39L48 48L22 56M71 39L48 48L74 56')+r(38,36,20,23,peach);
const accessories = [
  ['watch|wristwatch|wrist watch',()=>r(35,8,26,80,wood)+c(48,47,25,gold)+c(48,47,19,cream)+l('M48 32V47L59 51M73 45H78')],
  ['watch band|watch strap',()=>turn(25,r(34,9,28,76,wood)+r(31,8,34,20,gold)+r(37,12,22,10,cream)+r(31,32,34,11,peach)+repeat(4,i=>c(48,50+i*9,2,cream)))],
  ['pocket watch',()=>c(48,18,11,wood)+c(48,18,6,cream)+c(48,55,30,gold)+c(48,55,24,cream)+l('M48 38V55L35 64M22 55H28M68 55H73M48 75V79')],
  ['ring|finger ring|gold ring',()=>turn(-27,band(gold))],
  ['diamond ring|engagement ring',()=>band(gold)+at(8,-5,jewel(),.84)],
  ['wedding bands|wedding rings',()=>at(-3,11,band(wood),.79)+at(22,0,band(gold),.85)],
  ['necklace|pendant necklace',()=>l('M11 18Q48 94 85 18',4)+c(48,56,7,gold)+c(48,72,12,sky)],
  ['pearl necklace|string of pearls',()=>pearls(18,32,5.5)+c(48,77,9,gold)],
  ['locket|heart necklace',()=>l('M17 12L48 47L79 12')+p('M48 82C-13 40 34 26 48 47C62 26 109 40 48 82Z',clay)+c(48,56,4,gold)],
  ['bangle|bangles',()=>turn(-21,e(48,48,40,21,gold)+e(48,46,34,14,cream)+l('M18 36L24 39M76 33L71 37'))],
  ['bracelet|beaded bracelet',()=>pearls(11,29,8)+c(48,77,11,moss)+c(48,77,5,gold)],
  ['earrings|drop earrings',()=>pair(p('M18 22Q27 1 39 24Q39 37 28 39')+p('M28 36Q-3 77 28 81Q58 77 28 36Z',gold)+c(28,66,7,sky))],
  ['hoop earrings|gold hoops',()=>pair(e(25,50,18,28,gold)+e(25,50,12,22,cream)+r(20,15,10,13,wood))],
  ['stud earrings|pearl studs',()=>r(12,19,72,58,peach,8)+pair(c(31,49,13,gold)+c(31,49,9,cream))],
  ['brooch|flower pin',()=>l('M18 21L78 75',5)+ring(6,()=>e(48,27,10,16,clay))+c(48,48,13,gold)],
  ['cufflinks|cuff links',()=>at(9,8,pair(turn(-19,r(21,25,10,44,gold)+r(10,60,33,10,wood)+r(12,18,30,28,gold)+r(18,24,18,16,sky),25,48)),.82)],
  ['tie clip|tie bar',()=>turn(-34,r(10,37,76,20,gold,8)+l('M14 47H64')+r(65,34,11,26,wood))],
  ['headband|hair band',()=>p('M20 76C-30 -16 126 -16 76 76L69 72C101 7 -5 7 27 72Z',peach)+l('M19 59L13 61M76 59L83 61')],
  ['hair bow|hair bows',()=>p('M34 44L15 78L29 74L35 84L48 49L60 83L67 73L82 80L60 42Z',peach)+at(5,-7,bow(),.9)],
  ['scrunchie|scrunchies',()=>ring(11,()=>e(48,22,12,13,clay))+c(48,48,19,peach)+c(48,48,13,cream)],
  ['hair clip|barrette|hair clips',()=>turn(-22,r(8,33,80,29,peach,14)+p('M20 40H58Q68 40 63 53H20Z',cream)+c(74,47,6,gold))],
  ['claw clip|hair claw',()=>r(15,22,66,29,peach,9)+row(6,17,47,11,()=>r(0,0,7,26,clay))+c(48,36,9,gold)],
  ['badge holder|id holder|id badge',()=>r(19,27,58,55,sky)+r(40,8,16,26,wood)+c(35,48,8,cream)+l('M26 68Q35 52 45 68M51 50H68M51 60H65')],
  ['lanyard|lanyards',()=>e(48,32,26,24,sky)+e(48,32,18,18,cream)+r(39,49,18,16,moss)+p('M48 65C27 92 69 92 48 65Z',gold)],
  ['keychain|key ring|keyring',()=>c(32,32,22,wood)+c(32,32,15,cream)+turn(-38,r(33,39,25,44,peach,12)+c(45,50,5,cream))],
  ['badge reel|retractable badge clip',()=>r(36,11,24,25,wood)+c(48,40,23,sage)+c(48,40,13,cream)+l('M48 64V75')+r(35,73,26,10,gold)],
  ['suspenders|braces for pants',()=>l('M22 80L68 14M74 80L28 14',9)+pair(r(14,71,18,12,gold)+r(18,9,17,10,wood))],
  ['bandana|kerchief',()=>p('M8 21L21 28L48 19L74 28L89 20L80 41L48 80L14 42Z',clay)+l('M17 32L48 66L80 32M37 35H59L48 50Z')],
  ['shawl|wrap shawl',()=>p('M10 18L48 40L86 18L77 69L48 80L19 69Z',sky)+l('M14 43L48 70L82 43M21 73L23 81M30 77L32 84M71 73L69 81M62 77L60 84')],
  ['sash|pageant sash',()=>turn(38,r(33,8,30,80,clay)+l('M40 10V84M56 10V84')+c(48,51,15,gold)+c(48,51,9,cream))],
  ['umbrella|umbrellas|rain umbrella',()=>l('M48 9V73Q48 90 32 78',5)+p('M7 48Q48 -18 89 48Q73 38 60 49Q48 40 36 49Q21 38 7 48Z',sky)+l('M35 47Q37 25 48 16Q60 26 61 47')],
  ['compact umbrella|folding umbrella',()=>turn(26,r(34,18,28,51,sage)+r(32,49,32,10,wood)+l('M48 18V7M48 69V80Q61 94 65 76',5)+l('M41 25V44M53 25V44'))],
];

const coat = (color,detail)=>p('M35 12L17 22L6 62L20 66L27 42L21 80H75L69 42L76 66L90 62L79 22L61 12Q48 26 35 12Z',color)+detail;
const layers = [
  ['crossbody bag|cross body bag',()=>l('M19 56Q26 5 71 14L78 62',5)+r(20,37,55,43,peach,13)+r(24,39,47,21,wood)+c(48,59,5,gold)],
  ['satchel|leather satchel',()=>r(32,9,32,20,wood)+r(12,20,72,58,wood,12)+r(13,26,70,22,peach)+pair(r(23,36,10,30,gold))],
  ['shoe bag|shoe storage bag',()=>r(17,14,62,67,sky,10)+r(34,7,28,12,wood)+l('M48 20V79')+pair(e(33,41,9,17,cream)+e(33,65,7,9,cream))],
  ['glasses case|eyeglass case',()=>turn(-22,r(8,26,80,44,moss,18)+l('M12 47H84')+r(37,42,22,10,gold))],
  ['makeup bag|cosmetic bag',()=>p('M22 25H74L85 73Q48 82 11 73Z',peach)+l('M20 38H76M68 38V49',4)+e(48,57,13,9,cream)],
  ['necklace stand|jewelry bust|necklace display',()=>p('M35 10H61L66 27L84 36L68 73H28L12 36L30 27Z',sage)+r(23,72,50,9,wood)+l('M28 29Q48 78 68 29',4)+c(48,56,7,gold)],
  ['ring box|engagement ring box',()=>r(21,14,54,45,clay,13)+r(28,20,40,36,peach)+at(21,13,band(gold),.57)+at(26,14,jewel(),.46)+r(16,55,64,24,clay,9)+r(42,54,12,10,gold)],
  ['card holder|business card case',()=>turn(18,r(19,13,63,49,sky)+l('M26 24H72M26 34H47'))+r(10,37,74,40,wood)+p('M10 39L84 52V77H10Z',peach)],
  ['trench coat|overcoat|long coat',()=>coat(wood,r(23,45,50,10,peach)+l('M26 22L55 43L67 18M48 56V79')+r(40,44,16,12,gold))],
  ['leather jacket|biker jacket',()=>coat(moss,p('M31 17L55 39L68 17L56 27L48 18Z',peach)+l('M55 39V79M30 64L43 54M58 54L69 64'))],
  ['winter coat|parka',()=>coat(sage,e(48,21,21,15,cream)+e(48,22,14,10,moss)+l('M48 37V78M22 63H74M14 47L24 50M73 49L84 47'))],
  ['lab coat|white coat',()=>coat(cream,p('M35 11L48 33L60 11L65 19L48 40L28 20Z',sky)+l('M48 39V80')+pair(r(28,52,13,14,sky)))],
  ['bath towel wrap|spa wrap',()=>p('M24 16H72L80 79H16Z',peach)+l('M21 27H73M18 68H78M64 29L56 78')+c(61,22,4,cream)],
  ['blouse|dress blouse',()=>coat(sky,at(26,3,bow(),.45)+l('M48 34V78M26 69H70M10 54L22 59M74 59L87 54'))],
  ['pajamas|pyjamas|pajama set',()=>at(1,10,coat(sage,l('M48 24V78M25 69H70')),.72)+p('M55 20H83L88 81H73L68 47L64 81H49Z',sky)+l('M55 29H83M52 72H64M72 72H87')],
  ['ballet flats|flat shoes',()=>pair(turn(13,r(12,15,27,66,peach,14)+e(26,53,10,20,cream)+at(14,21,bow(),.26),26,48))],
  ['work boots|steel toe boots',()=>p('M15 17H54V49Q88 52 86 68H12Z',wood)+r(10,68,77,11,moss)+l('M36 26H57M36 36H57M37 46H58M64 54V66M14 24H30V62')],
  ['shoe horn|shoehorn',()=>turn(34,p('M43 11Q48 4 53 11L55 44Q80 86 48 85Q18 86 41 44Z',wood)+l('M48 18V21M43 60L46 73'))],
  ['shoe brush|boot brush',()=>turn(-22,r(12,22,72,24,wood,9)+p('M16 46H79L87 70H9Z',cream)+row(8,23,48,7,()=>l('M0 0V20')))],
  ['shoe polish|boot polish',()=>e(48,62,35,16,wood)+r(13,41,70,22,moss)+e(48,41,35,17,cream)+e(48,41,21,10,wood)],
];
export default withSets([...aid,...accessories,...layers],[
  ['mobility kit|wheelchair and walker','wheelchair','walker'],
  ['crutches and walking boot|walking boot and crutches','crutches','walking boot'],
  ['bathroom safety kit|shower chair and grab bar','shower chair','grab bar'],
  ['wheelchair and ramp','wheelchair','wheelchair ramp'],
  ['hot and cold packs|heat and ice packs','heating pad','ice pack'],
  ['first aid kit and ice pack','first aid kit','ice pack'],
  ['bracelet and necklace|necklace and bracelet','necklace','bracelet'],
  ['earrings and necklace|necklace and earrings','necklace','earrings'],
  ['tie and cufflinks|cufflinks and tie','tie','cufflinks'],
  ['suspenders and bow tie|bow tie and suspenders','suspenders','bow tie'],
  ['raincoat and umbrella|umbrella and raincoat','rain jacket','umbrella'],
  ['shoe shine kit|shoe care kit','shoe brush','shoe polish'],
  ['coat and scarf|winter coat and scarf','winter coat','scarf'],
  ['glasses and case|glasses with case','glasses case','glasses'],
  ['watch and bracelet','watch','bracelet'],
  ['matching bag and wallet|purse and wallet','handbag','wallet'],
],[closet]);
