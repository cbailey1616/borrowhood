import { p, c, e, l, r, sage, moss, wood, cream, peach, clay, sky, gold } from './shapes';
import { at, turn, row, pair, repeat, ring, withSets } from './layouts';
import pantry from './pantry';
import harvest from './harvest';

const pot = () => p('M24 53H72L65 84H31Z',peach)+r(20,48,56,11,wood);
const leaf = (x,y,angle,wide,height,fill=sage) => at(x,y,turn(angle,e(0,-height,wide,height,fill)+l('M0 0V-'+height,2),0,0));
const fan = (n,shape,step) => repeat(n,i=>turn((i-(n-1)/2)*step,shape,48,54));
const stem = () => l('M48 54V15',4);
const blade = (x,y,a,h,w=9) => at(x,y,turn(a,p('M0 0Q-'+w+' -8 0 -'+h+'Q'+w+' -19 0 0Z',moss),0,0));
const indoor = [
  ['houseplant|house plant|indoor plant|potted plant|houseplants',()=>stem()+leaf(48,44,-54,12,19)+leaf(48,50,58,11,18,moss)+leaf(48,31,20,11,13)],
  ['cactus|cacti',()=>p('M40 53V44Q13 48 18 22Q23 15 30 22V32H40V13Q47 1 56 13V27H67V18Q75 9 80 20Q84 42 56 40V55Z',moss)+l('M47 20V25M49 37V42M22 27H26')],
  ['aloe vera|aloe plant|aloe',()=>fan(5,p('M43 54L33 10Q54 22 53 54Z',moss),23)+blade(48,54,28,29,19)],
  ['snake plant|sansevieria',()=>fan(3,p('M40 55Q35 32 48 7Q61 30 55 55Z',sage)+l('M44 30H51M41 39H54'),23)],
  ['succulent|succulents|echeveria',()=>fan(5,leaf(48,51,0,9,18),31)+fan(3,leaf(48,54,0,8,11,moss),47)],
  ['jade plant|jade tree',()=>stem()+pair(l('M48 44L27 27')+leaf(32,32,-41,9,13,moss)+leaf(32,34,-107,7,11))+e(48,19,9,12,sage)],
  ['pothos|golden pothos',()=>l('M24 50Q33 -8 60 25Q83 14 83 60')+leaf(33,33,-61,11,14)+leaf(51,27,57,10,14,moss)+leaf(77,32,-9,7,10)+leaf(83,49,-21,10,14)],
  ['fiddle leaf fig|fiddle leaf',()=>stem()+p('M40 47Q9 56 14 32Q21 25 34 31Q43 20 48 35Z',moss)+leaf(49,42,47,15,23)+leaf(48,28,-27,12,12)],
  ['monstera|swiss cheese plant',()=>p('M48 56C-8 30 17 -4 48 16C80 -4 100 32 48 56Z',moss)+l('M48 17V54M22 19L35 26M20 32L37 38M74 19L59 31M76 33L61 40')],
  ['rubber plant|rubber tree',()=>stem()+leaf(48,34,-48,12,20,moss)+leaf(48,45,40,14,22)+leaf(48,52,-81,11,16)],
  ['spider plant',()=>pair(p('M43 52Q9 11 10 50Q-1 8 40 29Q24 5 15 24Q29 -7 47 26L52 49Z',sage))],
  ['peace lily',()=>fan(4,leaf(48,58,0,8,19,moss),41)+stem()+p('M48 30Q29 16 57 6Q67 27 48 30Z',cream)+l('M48 27L53 16',4)],
  ['bamboo|lucky bamboo|bamboo plant',()=>row(3,33,16,15,i=>r(0,i%2?-8:3,10,43,moss)+l('M0 15H10M0 27H10'))+leaf(34,30,-58,7,14)+leaf(69,37,37,7,13)],
  ['fern|boston fern',()=>fan(3,l('M48 54V9')+repeat(4,i=>at(48,18+i*9,p('M0 0L-11 -6Q-9 3 0 4Q10 2 11 -6Z',sage))),45)],
  ['moth orchid|phalaenopsis orchid',()=>l('M48 51Q28 2 62 23')+leaf(47,51,69,8,16,moss)+leaf(46,54,-62,7,19)+at(39,0,ring(5,()=>e(48,24,16,19,cream))+c(48,48,12,peach),.5)],
  ['prayer plant|calathea',()=>fan(3,e(48,33,12,22,sage)+l('M48 19V52M39 25L48 31L57 25M38 36L48 44L58 36'),41)],
];
const trunk = () => p('M41 82L44 50H52L55 82Z',wood)+l('M21 82H75');
const pine = () => p('M48 8L25 35H36L15 54H29L9 69H87L66 54H81L60 35H71Z',sage);
const crown = fill => c(30,41,20,fill)+c(65,41,21,fill)+e(48,30,23,22,fill)+l('M48 70V38M48 58L27 39M48 52L67 34',4);
const orchardTree = (color,n,fruit) => trunk()+e(48,36,33,28,color)+l('M48 72V49L31 33M48 57L66 37',4)
  +repeat(n,i=>at([26,51,68,43,61][i],[32,19,41,42,30][i],fruit));
const trees = [
  ['tree|sapling|young tree|saplings',()=>trunk()+crown(sage)],
  ['pine tree|pine sapling|evergreen',()=>trunk()+pine()+l('M48 21V66M25 61L48 54L71 61')],
  ['spruce tree|blue spruce',()=>trunk()+p('M48 6L18 75H78Z',sky)+l('M36 36L48 28L60 36M29 54L48 43L67 54M25 69L48 58L71 69')],
  ['maple tree|maple sapling',()=>trunk()+p('M11 32L23 36L25 16L38 24L48 5L57 25L72 15L74 37L89 31L78 56L82 63L48 69L15 62L19 53Z',peach)+l('M48 68V31M48 60L27 43M48 57L67 40')],
  ['birch tree|birch sapling',()=>pair(e(33,31,21,24,sage)+r(28,34,10,46,cream)+l('M28 46H35M31 57H38M28 69H34'))+l('M12 81H81')],
  ['palm tree|palm',()=>p('M25 83Q47 40 43 27H55Q59 53 41 83Z',wood)+fanPalm()+l('M38 54H52M35 67H47')],
  ['willow tree|weeping willow',()=>trunk()+e(48,33,34,25,sage)+row(7,18,31,10,i=>r(-4,-3,9,33-i%3*6,moss,5))],
  ['apple tree|apple sapling',()=>orchardTree(sage,4,c(0,0,7,clay)+l('M0 -7L2 -11'))],
  ['lemon tree|citrus tree',()=>orchardTree(moss,5,turn(26,e(0,0,6,9,gold),0,0))],
  ['pear tree',()=>orchardTree(sage,3,p('M-4 -6Q0 -14 4 -6L7 4Q0 15 -7 4Z',gold))],
  ['cherry tree|cherry blossom tree',()=>trunk()+crown(peach)+pair(c(29,26,5,cream)+c(32,51,5,clay))+c(49,18,5,cream)],
  ['peach tree',()=>orchardTree(sage,3,c(1,0,8,peach)+l('M1 -6Q-4 -1 1 7'))],
];
function fanPalm() {
  return pair(p('M48 28Q25 23 11 48Q1 19 34 23Q17 3 10 18Q23 -4 48 18Z',moss));
}

// A nursery start has a plant label showing its crop. A cutting sits in water.
const crops = ['tomato','bell pepper','jalapeno','cucumber','zucchini','pumpkin','eggplant','strawberry','watermelon','broccoli','lettuce','squash'];
const produce = new Map([...pantry,...harvest].map(([names,draw])=>[names.split('|')[0],draw]));
const starts = crops.map(name=>[name+' seedlings|'+name+' seedling|'+name+' starts|'+name+' plant|'+name+' plants',()=>
  l('M31 61V24M67 55V39',4)+leaf(31,36,-45,10,16,moss)+leaf(31,44,32,9,15)
  +r(45,7,44,40,cream,6)+at(45,6,produce.get(name)(),.46)+pot()]);
const cuttings = ['pothos','jade plant','monstera','rubber plant','snake plant','bamboo','prayer plant','spider plant'].map(name=>{
  const draw=indoor.find(([labels])=>labels.startsWith(name+'|')||labels===name)[1];
  return [name+' cutting|'+name+' cuttings',()=>at(5,1,draw(),.9)
    +p('M34 46H62V56L70 63V81H26V63L34 56Z',cream)+r(26,62,44,20,sky)+l('M48 46V67L40 74M48 63L56 73')];
});
const plants = indoor.map(([names,draw])=>[names,()=>draw()+pot()]);

const pack = (color,art) => p('M20 10H76L71 25L77 65L73 82H23L18 65L25 25Z',color)
  +l('M23 18H71M25 72H72')+art;
const jar = (color,art) => r(24,18,48,64,color,10)+r(21,10,54,14,wood)+r(24,32,48,39,cream)+art;
const slices = (n,shape) => repeat(n,i=>at(16+(i%3)*20,30+Math.floor(i/3)*17,shape));
const bottle = (color,top,art) => top+p('M37 25H59Q69 32 69 46V80H27V46Q27 32 37 25Z',color)+r(27,41,42,29,cream)+art;
const cap = () => r(34,11,28,15,wood);
const drop = (x,y,fill) => at(x,y,p('M0 -11Q-16 9 0 11Q16 9 0 -11Z',fill));
const bowl = fill => p('M10 43H86Q76 83 48 81Q18 83 10 43Z',fill)+l('M15 53H81');
const canned = art => r(20,16,56,60,sage)+r(17,10,62,9,sky)+r(17,73,62,8,sky)+r(20,26,56,39,cream)+art;
const dry = [
  ['sugar|granulated sugar|white sugar|bag of sugar',()=>pack(cream,slices(6,r(6,2,14,14,sky,1)))],
  ['brown sugar',()=>pack(wood,r(27,35,42,22,cream)+l('M35 43H62M39 50H58'))],
  ['salt|table salt|kosher salt',()=>r(26,19,44,62,sky,9)+r(26,13,44,14,cream)+l('M29 41H66M29 63H66')+p('M32 58L42 46L49 55L55 44L65 58Z',cream)],
  ['black pepper|ground pepper|peppercorns',()=>jar(wood,ring(6,()=>c(48,37,5,wood))+c(48,49,5,moss))],
  ['rice|white rice|bag of rice|jasmine rice',()=>pack(sage,turn(32,row(3,35,45,13,i=>e(0,i%2?8:-3,5,12,cream))))],
  ['oats|oatmeal|rolled oats',()=>r(23,16,50,65,gold,7)+r(21,11,54,12,peach)+l('M24 66H73M48 60V29')+pair(leaf(48,50,-54,5,11)+leaf(48,59,-60,5,10))],
  ['spaghetti|spaghetti noodles',()=>row(9,24,11,6,i=>r(-2,i%3*3,5,66,gold,1))+r(19,37,58,27,clay)+l('M29 46H67M33 54H62')],
  ['pasta|penne|dried pasta',()=>pack(peach,slices(6,turn(32,r(6,0,9,17,gold,2),10,9)))],
  ['noodles|ramen|instant noodles',()=>bowl(sky)+repeat(4,i=>at(0,-6*i,p('M20 40Q30 33 43 39T76 39')))+l('M53 34L84 8M58 38L87 20')],
  ['cereal|breakfast cereal',()=>r(21,9,54,74,peach)+l('M22 23H73M31 17H55')+at(18,23,bowl(sky),.62)+row(4,32,44,11,i=>c(0,-i%2*7,6,gold))],
  ['granola|granola cereal',()=>pack(sky,e(48,45,21,20,cream)+row(3,35,46,12,i=>c(0,i%2?8:0,5,wood))+c(49,36,6,clay))],
  ['baking powder',()=>canned(p('M33 54Q31 34 47 39Q62 30 64 54Z',gold)+l('M41 33V30M55 33L58 30'))],
  ['baking soda|bicarbonate of soda',()=>r(22,9,52,74,gold)+r(23,20,50,47,cream)+l('M28 56Q48 34 68 56')+c(39,38,5,sky)+c(54,32,4,sky)+c(59,45,3,sky)],
  ['yeast|dry yeast|instant yeast',()=>turn(14,r(20,12,56,68,peach)+l('M21 23H75M21 69H75')+at(24,24,produce.get('bread')(),.5))],
  ['maple syrup|syrup',()=>r(55,28,26,28,cream,10)+r(63,35,10,13,wood)+bottle(wood,cap(),p('M48 66V61L34 53L41 52L40 44L47 49L54 43V52L62 53L48 61Z',clay))],
  ['vanilla extract|vanilla',()=>bottle(wood,cap(),l('M41 65L49 44M47 63L56 47',4))],
  ['vinegar|white vinegar',()=>bottle(sky,cap(),drop(48,55,sky))],
  ['ketchup|tomato ketchup',()=>bottle(clay,p('M34 25L39 14H44V7H52V14H57L62 25Z',cream),at(32,40,produce.get('tomato')(),.33))],
  ['mustard|yellow mustard',()=>bottle(gold,p('M35 25L43 18L48 5L53 18L61 25Z',peach),l('M33 60Q38 47 43 55T53 55T63 51',4))],
  ['peanut butter|smooth peanut butter',()=>jar(peach,turn(37,p('M36 38Q47 27 55 40L54 50Q65 70 46 68L40 55Z',gold)+l('M41 51H53')))],
  ['pickles|dill pickles',()=>jar(moss,row(3,36,39,12,i=>r(-3,i%2?2:0,9,27,sage,4)))],
  ['salsa|tomato salsa',()=>jar(clay,at(26,30,produce.get('chili pepper')(),.45))],
  ['tomato sauce|pasta sauce|marinara',()=>canned(at(26,24,produce.get('tomato')(),.45))],
  ['canned beans|kidney beans|beans',()=>canned(row(3,33,47,15,i=>turn(i%2?28:-32,e(0,0,6,11,clay),0,0)))],
];
const twist = 'M48 38C21 -23 -16 54 43 71C101 85 101 1 65 18L29 70M36 22L68 70';
const pastry = [
  ['avocado|avocados',()=>turn(20,p('M31 24Q48 -4 65 24L79 58C87 93 9 93 17 58Z',moss)+e(48,50,24,29,sage)+c(48,59,15,wood))],
  ['potato|potatoes|russet potatoes',()=>turn(-24,r(10,21,76,54,wood,25)+l('M25 45H28M52 59H54M65 40H68M38 33H40',5))],
  ['sweet potato|sweet potatoes|yams',()=>p('M9 75Q26 63 31 40Q45 12 85 16L74 37Q71 79 9 75Z',peach)+l('M27 66L43 59M57 27L69 25M60 46L65 44')],
  ['onion|onions|yellow onion',()=>p('M48 11C50 27 82 23 82 53C82 93 14 93 14 53Q13 36 48 11Z',gold)+pair(l('M48 14Q13 46 40 77M48 78L42 85'))],
  ['garlic|garlic bulb|fresh garlic',()=>p('M42 8H55V25Q86 29 84 56Q80 82 48 75Q9 84 11 50Q12 32 40 26Z',cream)+e(48,53,15,25,peach)+pair(l('M37 29Q15 50 30 72'))],
  ['ginger|ginger root',()=>turn(21,p('M8 47L28 43L21 24Q32 10 39 21L46 38L57 36L61 14Q75 8 79 22L73 42Q95 56 77 66H52L41 84L21 81L29 62L12 63Z',gold)+l('M29 44L36 58M58 37L68 42M39 75L45 66'))],
  ['mushroom|mushrooms|button mushrooms',()=>p('M39 43H57L68 76Q48 88 28 76Z',cream)+p('M9 49Q14 12 48 12Q83 12 87 49Q47 64 9 49Z',wood)+l('M23 38Q27 26 39 24')],
  ['baguette|french bread',()=>turn(43,r(33,4,30,87,gold,15)+repeat(4,i=>at(0,18+i*17,l('M34 5L53 -2',4))))],
  ['croissant|croissants',()=>p('M7 72Q6 20 48 21Q90 20 89 72L63 59L48 51L31 59Z',gold)+p('M29 20Q48 13 67 20L59 55H37Z',peach)+l('M16 38L31 58M80 38L65 58')],
  ['pretzel|pretzels',()=>at(5,7,l(twist,13)+'<path d="'+twist+'" fill="none" stroke="'+gold+'" stroke-width="8"/>',.88)],
  ['donut|doughnut|donuts|doughnuts',()=>e(48,51,37,30,gold)+e(48,44,36,28,peach)+e(48,43,13,10,cream)+l('M22 34L26 39M35 58L29 58M46 23L50 27M65 31L71 30M62 58L67 51')],
  ['pie|apple pie|fruit pie',()=>p('M10 40H86L73 72H23Z',wood)+e(48,39,38,19,gold)+l('M17 36L51 56M32 26L72 51M54 22L82 39M21 47L58 23M34 56L74 29M59 56L84 39')],
  ['pancakes|pancake',()=>repeat(3,i=>e(48,64-i*13,37,15,i%2?peach:gold))+p('M30 35L49 24L69 37L49 47Z',cream)],
  ['waffle|waffles',()=>turn(14,r(17,15,62,66,gold,10)+repeat(3,j=>row(3,25,24+j*18,17,()=>r(0,0,12,12,peach,2))))],
  ['chocolate|chocolate bar',()=>turn(22,r(24,9,48,73,wood)+repeat(3,j=>row(2,30,14+j*14,20,()=>r(0,0,16,11,peach,2)))+p('M22 46L75 62V85H22Z',sky))],
  ['popcorn|popcorn kernels',()=>row(4,24,31,16,i=>c(0,i%2?0:-7,12,cream))+p('M14 36H82L72 81H24Z',cream)+row(3,30,37,18,()=>r(-4,0,8,42,clay,1))],
  ['chips|potato chips|bag of chips',()=>pack(clay,e(45,48,17,12,gold)+turn(31,e(53,38,12,14,gold)))],
  ['crackers|saltines',()=>[-10,19].map((a,i)=>turn(a,r(14+i*12,18+i*9,54,52,gold)+repeat(3,j=>row(3,26+i*12,30+i*9+13*j,15,()=>c(0,0,2,wood))))).join('')],
  ['ice cream|ice cream cone',()=>p('M25 40H72L48 87Z',gold)+l('M33 49L55 69M64 52L40 68')+c(48,31,23,peach)+c(48,11,6,clay)],
  ['popsicle|ice pops|popsicles',()=>turn(21,r(41,54,14,35,wood)+r(26,8,44,57,clay,17)+l('M40 27V51M55 27V51',5))],
];
export default withSets([...plants,...trees,...starts,...cuttings,...dry,...pastry],[
  ['salt and pepper','salt','black pepper'],['sugar and flour|flour and sugar','flour','sugar'],
  ['rice and beans','rice','canned beans'],['ketchup and mustard','ketchup','mustard'],
  ['chips and salsa','chips','salsa'],['cheese and crackers','cheese','crackers'],
  ['peanut butter and jelly','peanut butter','jam'],['bread and butter','bread','butter'],
],[pantry]);
