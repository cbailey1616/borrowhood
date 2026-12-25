import { p, c, l, g, r, e, cream, gold, clay, sage, sky, moss, wood, peach } from './shapes';

// Garment cuts, fasteners, hems and pockets remain legible at feed size.
const repeat = (arr, draw) => arr.map(draw).join('');
const tilt = (a, body) => g('rotate(' + a + ' 48 48)', body);
const inset = (x, y, scale, body) => g('translate('+x+' '+y+') scale('+scale+')',body);
const shirt = (fill, detail, sleeves = 'long') => {
  const cuts = {
    short:'M35 16L18 22L7 42L24 51L29 40V79H67V40L72 51L89 42L78 22L61 16',
    long:'M35 16L16 23L6 70L21 74L29 43V79H67V43L75 74L90 70L80 23L61 16',
    vest:'M35 16L24 20Q32 46 21 48V79H75V48Q64 46 72 20L61 16',
    tank:'M36 12H25Q30 38 22 42L19 80H77L74 42Q66 38 71 12H60',
  };
  return p(cuts[sleeves]+'Q48 39 35 16Z',fill)+detail;
};
const pocket = (x,y) => p('M'+x+' '+y+'h12v10l-6 4l-6 -4Z',cream);
const buttons = () => l('M48 27V78')+repeat([34,49,64], y=>c(53,y,1.6,gold));
const collar = () => p('M34 13L48 24L62 13L67 26L55 35L48 25L41 35L29 26Z',cream);
const hood = () => p('M30 22Q30 6 48 6Q66 6 66 22L48 34Z',sage)+l('M37 21L48 28L59 21M42 31V44M54 31V44');
const stripe = () => l('M30 43H66M30 52H66M30 61H66');
const cuffs = () => l('M9 62L22 66M74 66L87 62M30 71H66');
const tops = [
  ['t shirt|tshirt|tee shirt|t shirts|shirt',()=>shirt(sage,pocket(51,36),'short')],
  ['polo shirt|polo|golf shirt',()=>shirt(sky,collar()+l('M48 29V44'),'short')],
  ['striped shirt|striped tee',()=>shirt(cream,stripe()+l('M12 35L25 42M85 35L71 42'),'short')],
  ['hawaiian shirt|aloha shirt',()=>shirt(peach,collar()+buttons()+repeat([32,57],x=>p('M'+x+' 65q-5 -18 6 -22q9 14 -6 22Z',sage)),'short')],
  ['scrubs|scrub top',()=>shirt(moss,l('M32 17L48 35L64 17')+pocket(33,56)+pocket(51,56),'short')],
  ['tank top|tank tops',()=>shirt(gold,l('M22 70H74'),'tank')],
  ['undershirt|sleeveless shirt',()=>shirt(cream,l('M21 48Q42 58 75 48M34 19Q47 50 62 19'),'tank')],
  ['vest|waistcoat',()=>shirt(wood,buttons()+pocket(28,55)+pocket(56,55),'vest')],
  ['safety vest|reflective vest',()=>shirt(gold,l('M35 26V77M60 26V77M22 50H74M22 61H74',5),'vest')],
  ['puffer vest|down vest',()=>shirt(sage,l('M22 48H74M22 59H74M22 69H74M48 29V78')+r(34,10,28,12,moss),'vest')],
  ['long sleeve shirt|long sleeve tee',()=>shirt(cream,cuffs())],
  ['sweatshirt|crewneck',()=>shirt(sky,cuffs()+p('M40 26L48 37L56 26Z',cream))],
  ['hoodie|hooded sweatshirt',()=>shirt(sage,hood()+p('M31 67L37 52H59L65 67Z',moss)+cuffs())],
  ['zip up hoodie|zip hoodie',()=>shirt(peach,hood()+l('M48 34V79M30 66L40 56M55 56L66 66'))],
  ['cardigan|cardigan sweater',()=>shirt(cream,buttons()+l('M32 18L48 46L64 18M29 69H67'))],
  ['sweater|knit sweater',()=>shirt(clay,cuffs()+p('M29 37L39 47L48 37L57 47L67 37V49L57 59L48 49L39 59L29 49Z',cream))],
  ['turtleneck|turtleneck sweater',()=>shirt(wood,cuffs()+r(34,8,28,19,cream)+l('M42 10V23M53 10V23'))],
  ['dress shirt|button down shirt',()=>shirt(cream,collar()+buttons()+pocket(53,36))],
  ['flannel|flannel shirt|plaid shirt',()=>shirt(clay,stripe()+l('M35 27V78M60 27V78')+buttons()+collar())],
  ['denim jacket|jean jacket',()=>shirt(sky,collar()+buttons()+pocket(31,38)+pocket(54,38)+cuffs())],
  ['rain jacket|raincoat',()=>shirt(gold,hood()+l('M48 34V79')+pocket(31,56)+pocket(53,56))],
  ['puffer jacket|down jacket',()=>shirt(moss,stripe()+l('M48 28V79M15 39L26 42M11 53L22 56M70 41L81 38M74 55L85 52')+cuffs())],
  ['blazer|suit jacket',()=>shirt(moss,p('M31 17L41 12L47 25L57 12L66 16L59 25L64 29L44 57L32 29L38 25Z',cream)+l('M44 56V78M54 64H65')+c(50,62,2,gold))],
  ['poncho|rain poncho',()=>p('M48 13L90 61L48 82L6 61Z',sage)+hood()+l('M16 55L48 71L80 55')],
];

const legs = (end, fill, detail, cuff = 4) => p('M22 13H74L'+(77-cuff)+' '+end+'H54L48 37L42 '+end+'H'+(19+cuff)+'Z',fill)
  +l('M23 24H73')+detail;
const fly = () => l('M23 37Q35 37 35 24M61 24Q61 36 73 37M48 24V37')+c(48,18,2,gold);
const skirt = (length,fill,detail) => p('M29 15H67L83 '+length+'Q48 '+(length+8)+' 13 '+length+'Z',fill)+l('M27 24H69')+detail;
const dress = (color,detail) => p('M31 11H40Q48 23 56 11H65L69 31L60 43L81 79Q48 88 15 79L36 43L27 31Z',color)+r(33,40,30,6,wood)+detail;
const bottoms = [
  ['jeans|blue jeans|denim pants',()=>legs(82,sky,fly()+l('M23 74H42M54 74H73'))],
  ['pants|trousers|khakis',()=>legs(82,peach,fly()+l('M34 45V78M62 45V78'),1)],
  ['cargo pants|cargo trousers',()=>legs(82,sage,fly()+pocket(21,45)+pocket(63,45),1)],
  ['sweatpants|joggers',()=>legs(79,moss,l('M48 24L40 36M48 24L57 36')+r(25,74,18,9,cream)+r(53,74,18,9,cream),7)],
  ['leggings|tights',()=>legs(85,sky,l('M26 49L41 56M55 56L71 49M29 65L40 71M55 71L66 65'),11)],
  ['shorts|short pants',()=>legs(64,wood,fly(),0)],
  ['denim shorts|jean shorts',()=>legs(58,sky,fly()+l('M20 50H41M54 50H75'),0)],
  ['cargo shorts',()=>legs(66,sage,pocket(22,40)+pocket(62,40)+fly(),0)],
  ['skirt|long skirt',()=>skirt(78,peach,l('M18 67Q48 75 79 67'))],
  ['pleated skirt',()=>skirt(67,sky,l('M33 24L26 67M43 24L41 69M53 24L55 69M63 24L70 67'))],
  ['dress|sundress|summer dress',()=>dress(clay,l('M20 70Q48 80 76 70'))],
  ['gown|prom dress|formal dress',()=>dress(sky,p('M37 39L48 25L59 39Z',cream)+l('M40 46L29 81M56 46L67 81M48 46V83'))],
  ['wedding dress|bridal gown',()=>dress(cream,p('M8 79Q8 46 31 11L34 41ZM88 79Q88 46 65 11L62 41Z',peach)+l('M48 48V83'))],
  ['overalls|dungarees',()=>inset(0,19,.92,legs(71,sky,pocket(22,34)+pocket(61,34)))+p('M27 36V10H36V21H54V10H62V36Z',sky)+r(37,23,15,9,cream)],
  ['apron|kitchen apron',()=>l('M34 35V18Q48 0 62 18V35M26 54H9M70 54H87',4)+p('M30 26H66Q63 45 77 44L79 81H17L19 44Q33 45 30 26Z',sage)+r(33,54,30,17,cream)],
  ['robe|bathrobe',()=>shirt(peach,p('M29 19L40 10L56 43L49 52ZM66 19L56 10L40 42L48 49Z',cream)+r(27,48,42,9,cream)+l('M48 55L55 73M49 55L41 69'))],
];

const shoe = (fill,upper,detail) => p('M11 67V54'+upper+'L79 53Q88 55 86 67Z',fill)
  +r(10,65,77,10,cream,4)+detail;
const lace = () => l('M40 48L48 38M50 52L57 44M60 55L67 50');
const sock = (color) => p('M21 17H50V49H69Q91 64 69 76H34Q21 76 21 62Z',color)
  +l('M21 26H50M21 34H50M23 57Q39 55 38 75M65 50V76');
const shoes = [
  ['shoes|sneakers|trainers',()=>shoe(sky,'V36L32 43L37 32',lace()+l('M15 49L33 61L51 57'))],
  ['high tops|high top sneakers',()=>shoe(peach,'V20H42V34',lace()+c(25,40,8,cream)+l('M11 27H40'))],
  ['dress shoes|oxfords',()=>shoe(wood,'V34Q27 46 40 31L60 46',l('M32 39L36 65M64 47L56 64M40 41L49 35M46 45L54 40'))],
  ['loafers|slip on shoes',()=>shoe(moss,'V32Q25 51 46 40L56 35',p('M39 42L50 55L62 46L53 37Z',gold))],
  ['hiking boots|hiking shoes',()=>shoe(wood,'L16 15H43L47 38',lace()+r(11,14,34,11,sage)+l('M16 58H37M18 67V73M31 67V73M60 67V73M72 67V73'))],
  ['rain boots|wellies|rubber boots',()=>shoe(gold,'V10H49V45',r(9,12,43,10,moss)+l('M20 30V50'))],
  ['clogs|garden clogs',()=>shoe(sage,'L23 43L30 57Q38 26 66 42',l('M16 43L43 53',5)+c(42,54,4,cream)+l('M50 44V45M61 49V50M56 54V55',4))],
  ['high heels|heels',()=>p('M12 24Q28 29 42 46Q60 64 78 53L88 67Q50 80 38 62L21 46L18 76H11Z',clay)+l('M13 31Q24 31 37 51')],
  ['flip flops|thong sandals',()=>repeat([17,52],x=>tilt(9,r(x,13,28,69,peach,14)+p('M'+(x+3)+' 48l11 -21l11 21M'+(x+14)+' 27v-6','none',5)))],
  ['sandals|summer sandals',()=>repeat([16,53],x=>r(x,13,28,68,wood,13)+r(x-2,25,32,13,cream)+r(x-2,49,32,14,sky))],
  ['socks|pair of socks',()=>inset(16,2,.9,sock(sage))+inset(-3,15,.9,sock(cream))],
  ['slippers|house slippers',()=>repeat([14,50],x=>r(x,13,32,69,sage,16)+r(x,12,32,44,peach,14)+r(x,44,32,12,cream))],
];
const cap = color=>p('M18 55Q16 17 47 17Q77 17 76 55Z',color)+l('M47 17Q34 25 36 55M47 17Q60 28 60 55');
const trim = () => r(13,51,70,18,cream);
const brim = () => e(48,60,42,10,wood);
const glasses = (fill,shape) => l('M22 35L17 20M74 35L79 20M42 47Q48 41 54 47')+repeat([25,71],x=>shape?r(x-17,33,34,30,fill,8):c(x,47,18,fill))+l('M15 45L22 39M62 45L69 39');
const accessories = [
  ['hat|baseball cap|ball cap',()=>cap(sage)+p('M18 55H76L88 67L52 66Z',moss)+c(47,16,4,gold)],
  ['beanie|knit hat',()=>cap(sky)+trim()+l('M26 54V66M40 54V66M55 54V66M69 54V66')],
  ['winter hat|pom pom hat',()=>cap(peach)+c(48,15,10,cream)+trim()+l('M23 38L35 46L48 37L60 46L73 38')],
  ['sun hat|straw hat',()=>brim()+p('M19 58L25 28Q48 17 71 28L77 58Z',gold)+r(20,45,56,11,sage)],
  ['bucket hat',()=>p('M13 49L22 25H74L83 49L90 66L7 66Z',sage)+l('M14 49H82M11 59H86M24 30H71')+c(48,40,4,gold)],
  ['top hat',()=>brim()+p('M25 60L19 14H77L71 60Z',moss)+r(23,44,50,13,clay)+r(39,43,18,15,gold)],
  ['cowboy hat',()=>p('M19 54L27 18Q42 30 66 17L77 54Z',wood)+l('M25 42H73')+p('M6 40Q46 70 90 40Q89 77 48 72Q5 76 6 40Z',gold)],
  ['beret',()=>l('M47 32L51 13',6)+r(21,47,55,20,wood)+p('M9 49Q12 15 65 23Q94 30 83 46Q75 56 9 49Z',clay)],
  ['earmuffs|ear muffs',()=>l('M15 58Q8 10 48 10Q88 10 81 58',7)+repeat([20,76],x=>e(x,59,13,21,peach)+e(x,59,6,12,cream))],
  ['glasses|eyeglasses|reading glasses',()=>glasses(cream,false)],
  ['sunglasses|shades',()=>glasses(moss,true)],
  ['bow tie|bowtie',()=>p('M44 38L10 23V72L44 58H53L86 72V23L53 38Z',clay)+l('M26 43L42 47L27 54M72 43L55 47L72 54')+r(38,34,20,27,peach)],
  ['tie|necktie|neck tie',()=>p('M37 11H59L54 24L64 69L48 85L32 69L42 24Z',sky)+l('M42 24H54M39 39L55 30M36 57L59 43M37 72L61 58')],
  ['scarf|winter scarf',()=>p('M30 38H56L78 74L54 81ZM48 34H71L38 81L18 71Z',gold)+r(17,13,62,31,sage,12)+l('M19 28Q54 39 77 23M30 57L46 66M58 66L69 61')],
  ['mittens|winter mittens',()=>repeat([0,42],x=>inset(x,0,1,p('M13 64Q1 32 20 18Q40 9 37 39Q50 24 49 44L35 66Z',clay)+r(11,62,28,15,cream)))],
  ['belt|leather belt',()=>e(48,43,38,25,wood)+e(48,37,31,14,cream)+p('M10 41Q49 73 86 41V60Q48 88 10 60Z',wood)+r(35,50,26,24,gold)+r(41,56,14,12,cream)+l('M51 62H61')],
];
const strap = () => l('M31 39V28C31 6 65 6 65 28V39',5);
const bags = [
  ['tote bag|tote|canvas bag',()=>strap()+p('M15 31H81L76 80H20Z',cream)+l('M31 31V63M65 31V63M21 68H75')],
  ['handbag|purse',()=>strap()+p('M24 30H72L85 78H11Z',peach)+p('M24 30H72L61 52H35Z',wood)+r(42,46,12,12,gold)],
  ['briefcase',()=>r(33,17,30,29,wood)+r(9,29,78,48,wood)+r(10,30,76,24,peach)+repeat([21,62],x=>r(x,47,13,15,gold))],
  ['wallet|billfold',()=>p('M14 29L72 15V48H14Z',wood)+r(12,29,72,47,moss,8)+r(55,43,32,18,cream)+c(64,52,4,wood)],
  ['clutch bag|clutch purse',()=>r(10,31,76,42,clay)+p('M11 31L48 61L85 31Z',peach)+c(48,52,6,gold)],
  ['coin purse|change purse',()=>p('M29 25Q-3 42 17 74Q48 87 79 74Q98 44 67 25Z',sage)+r(25,22,46,11,wood)+c(40,16,6,gold)+c(56,16,6,gold)],
  ['messenger bag|shoulder bag',()=>tilt(-12,l('M17 49Q15 8 77 20L83 42',5)+r(13,34,70,40,wood)+r(14,33,68,23,cream)+r(40,48,16,18,gold))],
  ['drawstring bag',()=>l('M25 26Q-8 100 32 73M71 25Q100 97 59 73',4)+p('M25 16H71L64 27Q86 76 67 81H29Q10 76 32 27Z',sky)+l('M28 28H68M41 30L35 56M55 30L60 49')],
];
const pieces = [...tops,...bottoms,...shoes,...accessories,...bags];
const byItem = new Map(pieces.map(([names,draw])=>[names.split('|')[0],draw]));
const outfits = [
  ['suit|business suit','blazer','pants'],['tuxedo','blazer','bow tie'],
  ['winter accessories|hat and scarf','winter hat','scarf'],['rain gear|rain suit','rain jacket','rain boots'],
].map(([names,a,b])=>[names,()=>inset(0,3,.74,byItem.get(a)())+inset(38,34,.56,byItem.get(b)())]);
export default [...pieces,...outfits];
