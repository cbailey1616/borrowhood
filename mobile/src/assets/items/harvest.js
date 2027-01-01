import { p, e, c, g, r, l, gold, moss, cream, wood, sage, peach, sky, clay } from './shapes';

const turn = (angle, body, x = 48, y = 48) => g('rotate(' + [angle, x, y].join(' ') + ')', body);
const fan = (n, draw) => Array.from({ length: n }, (_, i) => turn(360 * i / n, draw(i))).join('');
const dots = (points, radius, fill) => points.map(([x, y]) => c(x, y, radius, fill)).join('');
const small = (body, x, y, scale) => g('translate(' + x + ' ' + y + ') scale(' + scale + ')', body);
const sprig = () => p('M44 31Q43 10 69 11Q66 29 44 28Z', sage) + l('M44 32L36 13M44 27L56 19');
const citrus = (n, color) => c(48,48,36,color) + c(48,48,30,cream)
  + fan(n, () => p(n === 6 ? 'M48 42L37 26Q48 19 59 26Z' : 'M48 41L40 24Q48 21 56 24Z', color));
const fruit = [
  ['strawberry|strawberries', () => p('M48 81Q4 49 24 29Q48 15 72 29Q92 49 48 81Z',clay)
    + p('M48 26L35 11L38 23L21 19L33 32L30 40L47 32L60 40L57 30L74 18L54 23L58 10Z',moss)
    + l('M41 45V48M57 47V49M31 52V54M48 60V64M66 40V42')],
  ['raspberry|raspberries', () => sprig() + dots([[48,71],[34,61],[62,61],[27,44],[48,34],[69,44],[48,55]],12,clay)],
  ['blackberry|blackberries', () => turn(28,sprig()+dots([[48,73],[37,62],[59,62],[48,51],[31,43],[65,43],[42,32],[55,33]],10,sky))],
  ['blueberry|blueberries', () => sprig()+[[32,44],[65,48],[45,65]].map(([x,y]) => e(x,y,19,18,sky)
    + small(p('M0 -8L3 -3L9 -2L4 2L5 8L0 4L-6 7L-4 1L-8 -4L-2 -3Z',moss),x,y-5,0.8)).join('')],
  ['cherry|cherries', () => l('M27 62Q49 46 49 14Q51 44 67 57',4) + p('M49 14Q71 8 80 30Q58 34 49 14Z',sage)
    + c(27,63,18,clay)+c(66,58,17,clay)+l('M16 61Q17 55 22 54M56 56L60 52')],
  ['grape|grapes|green grapes', () => sprig()+dots([[48,74],[38,56],[58,56],[27,38],[48,38],[69,38]],11,moss)],
  ['pear|pears', () => p('M48 21C26 21 39 34 22 51C-2 91 98 92 75 51C59 36 66 21 48 21Z',sage)
    + sprig()+l('M28 62Q28 56 34 51')],
  ['peach|peaches', () => p('M48 27C6 8 1 69 48 82C99 65 87 7 48 27Z',peach)+sprig()+l('M48 27Q31 47 49 77')],
  ['plum|plums', () => turn(25,e(48,53,28,32,sky)+l('M49 22Q18 47 48 84')+sprig())],
  ['apricot|apricots', () => c(38,44,28,peach)+sprig()+e(59,60,26,22,gold)+e(59,60,12,14,wood)],
  ['fig|figs', () => p('M48 10C59 37 80 36 80 58C80 91 16 91 16 58C16 39 37 32 48 10Z',moss)
    + p('M48 30C49 43 71 43 70 59C70 80 26 80 26 59C26 46 47 42 48 30Z',peach)+l('M48 47V52M39 54L43 57M59 54L54 57M48 66V61')],
  ['cranberry|cranberries', () => p('M41 46Q12 42 12 21Q39 19 41 46Q39 17 73 12Q77 35 41 46Z',moss)
    + c(28,59,17,clay)+c(62,48,20,clay)+c(52,69,15,peach)+l('M24 50L20 53M56 38L61 36M46 67L50 64')],
  ['orange|oranges', () => c(48,51,32,gold)+sprig()+l('M26 44L30 37M63 61V62M67 54V55M58 55V56')],
  ['lime|limes', () => citrus(8,sage)],
  ['lemon|lemons', () => turn(-32,p('M9 42L17 40C27 15 65 14 79 39L87 42V53L80 55C69 82 29 82 16 55L9 52Z',gold)+l('M28 41Q36 31 48 32'))],
  ['grapefruit|grapefruits', () => citrus(6,clay)],
  ['pineapple|pineapples', () => p('M36 37L22 15L43 24L47 6L55 22L75 12L60 38Z',moss)
    + r(24,30,48,54,gold,22)+l('M31 38L70 65M25 52L62 79M47 31L71 48M25 59L62 33M29 73L70 43M44 82L71 62')],
  ['mango|mangoes|mangos', () => p('M19 66C26 40 14 25 53 20C94 20 77 75 46 79Q11 84 19 66Z',gold)
    + sprig()+l('M65 36Q75 57 46 68')],
  ['coconut|coconuts', () => turn(-22,p('M10 42C10 91 86 91 86 42Z',wood)+e(48,41,38,21,cream)+e(48,41,25,12,sky)
    + l('M25 59L30 66M38 68L42 72'))],
  ['kiwi|kiwis|kiwifruit', () => e(34,40,24,32,wood)+small(c(48,48,37,sage)+fan(10,()=>l('M48 24V30',4))+e(48,48,11,14,cream),18,17,.82)],
  ['pomegranate|pomegranates', () => c(48,52,32,clay)+p('M40 23L32 9L47 15L62 9L55 23Z',clay)
    + p('M18 48Q48 37 78 48C75 87 21 87 18 48Z',cream)+dots([[33,54],[48,53],[62,54],[41,65],[55,65]],5,clay)],
  ['passion fruit|passionfruit', () => e(36,38,28,27,sky)+e(58,56,27,25,cream)+e(58,56,21,18,gold)
    + dots([[46,52],[56,47],[58,57],[68,53],[51,64],[66,65]],2,wood)],
  ['guava|guavas', () => e(45,51,29,32,sage)+sprig()+e(55,56,21,25,peach)+dots([[51,51],[61,53],[55,62]],2,cream)],
  ['dragon fruit|dragonfruit', () => p('M21 28L9 10L32 20L41 10L51 20L72 11L68 25Q92 39 75 62L80 76L62 72Q22 91 13 55L8 39L20 43Z',clay)
    + e(53,50,24,25,cream)+dots([[44,43],[65,41],[56,61],[52,33],[40,56],[56,48],[65,56]],1.5,wood)],
];

// Illustrate home preserves and bottled fruit drinks with the corresponding fruit.
const preserves = ['strawberry jelly','raspberry preserves','blackberry jam','blueberry jam','cherry jam','grape jelly','pear butter',
  'peach preserves|peach jam','plum jam','apricot jam','fig jam','cranberry sauce'];
const drinks = ['orange soda','limeade','lemonade','grapefruit juice','pineapple juice','mango juice','coconut water','kiwi juice',
  'pomegranate juice','passion fruit juice','guava juice','dragon fruit juice'];
const orchard = fruit.map(([, draw], index) => {
  if (index < preserves.length) return [preserves[index], () =>
    r(19,22,58,60, index % 3 ? peach : clay,12)+r(21,12,54,13,wood,3)
    + l('M31 12V20M42 12V20M54 12V20M65 12V20')+r(19,30,58,46,cream,9)+small(draw(),22,27,.54)];
  return [drinks[index - preserves.length], () =>
    p('M38 14H58V28Q71 37 71 45V76Q71 83 64 83H32Q25 83 25 76V45Q25 37 38 28Z', gold)
    +r(36,9,24,10,moss)+r(25,36,46,41,cream,6)+small(draw(),25,34,.48)];
});

const greens = (color = moss) => p('M45 37Q9 28 24 13Q34 6 43 28Q34 3 49 7Q60 9 53 27Q67 6 76 20Q79 30 49 38Z',color);
const pumpkin = (n, size, color) => l('M47 32L50 14L60 12',6) + Array.from({length:n}, (_,i) =>
  e(48 + ((i%2 ? -1 : 1)*Math.floor((n-i)/2))*size,52,size+6,28-Math.floor((n-i)/2)*2,color)).join('');
const florets = (color) => dots([[25,42],[34,28],[64,29],[72,43],[48,22],[47,42]],14,color);
const pod = draw => turn(39,p('M47 7Q83 45 46 89Q16 39 47 7Z',sage)+draw);
const leaves = (d, color, n = 3, angle = 22) => Array.from({length:n}, (_,i) =>
  turn((i-(n-1)/2)*angle,p(d,color),48,74)).join('');
const vegetables = [
  ['radish|radishes', () => greens()+p('M48 86C43 73 20 72 20 51C21 21 76 21 76 51Q76 65 57 74Z',clay)+l('M31 49Q33 42 40 43')],
  ['beet|beets|beetroot', () => turn(23,greens()+p('M20 39Q48 25 76 39Q84 69 53 75L48 87L44 75Q19 68 20 39Z',clay)+l('M23 50H40M31 60H39M63 56H73'))],
  ['turnip|turnips', () => greens()+e(48,55,34,23,cream)+p('M14 54Q16 17 82 46L81 52Q48 63 14 54Z',sky)+l('M48 79L45 87')],
  ['kohlrabi', () => c(47,56,27,sage)+greens(sage)+l('M29 58L11 40V26M67 58L84 42V29M40 82L35 87M51 83V88')],
  ['lettuce|butter lettuce', () => c(46,45,32,sage)+p('M47 79Q3 78 12 31Q29 28 47 51Q73 18 86 38Q87 74 47 79Z',moss)+l('M47 79Q48 54 68 46M48 75L29 51')],
  ['cabbage|green cabbage', () => c(48,47,35,sage)+l('M20 27Q56 32 58 80M16 49Q33 47 43 40M46 16Q34 26 40 36M52 54Q65 29 80 45M64 18L57 30')],
  ['spinach|baby spinach', () => leaves('M48 76Q15 51 48 17Q81 51 48 76Z',sage,3,30)+l('M48 83V38M48 74L20 41M48 72L78 48')],
  ['kale', () => leaves('M48 77Q18 62 32 49Q19 36 34 31Q35 10 47 19Q69 14 61 38Q79 55 48 77Z',moss,3,28)+l('M48 84V31M47 55L37 45M48 63L61 52')],
  ['broccoli', () => p('M33 81L38 62L17 39L40 47L46 32L56 47L79 41L57 64L65 81Z',sage)+florets(moss)],
  ['cauliflower', () => florets(cream)+p('M44 82Q12 69 10 42Q36 44 48 70Q55 44 85 40Q78 74 44 82Z',sage)+l('M23 54L42 74M71 54L55 70')],
  ['brussels sprout|brussels sprouts', () => [[12,9],[45,11],[26,43]].map(([x,y])=>small(c(22,21,20,sage)+l('M4 12Q26 9 23 41M22 25Q33 8 41 18'),x,y,1)).join('')],
  ['celery', () => greens()+leaves('M41 79L39 32H57L54 79Z',sage,3,16)+l('M48 36V71')],
  ['cucumber|cucumbers', () => turn(42,r(29,9,38,77,moss,19)+l('M39 22V49M50 54V57M56 32V36M43 65V68'))
    +c(67,66,18,sage)+c(67,66,13,cream)+l('M67 60V62M61 71L64 69M72 71L70 69')],
  ['zucchini|zucchinis|courgette', () => turn(40,p('M39 8H56L55 23C56 35 84 84 48 86C11 84 38 45 40 20Z',moss)+l('M39 20H55M43 34Q34 67 44 76M55 49L58 67'))],
  ['eggplant|eggplants|aubergine', () => turn(35,p('M48 18C68 17 55 34 71 52C91 95 8 103 26 54Q35 43 33 35Q32 21 48 18Z',sky)
    +p('M48 7L50 19Q68 16 69 35L53 30L48 40L41 30L28 36Q26 19 42 18L39 10Z',moss)+l('M34 57Q28 67 38 72'))],
  ['bell pepper|bell peppers|sweet pepper', () => l('M48 35Q46 14 60 12',7)+p('M48 28C-4 10 17 74 27 77Q39 83 48 75Q68 91 76 59Q90 13 48 28Z',clay)+l('M36 42Q27 57 40 76M56 33Q69 45 56 76')],
  ['jalapeno|jalapenos', () => p('M19 81Q34 59 36 34Q45 10 69 30C88 53 45 86 19 81Z',moss)+l('M47 26Q64 30 70 50M59 31L71 11M49 39L44 56')],
  ['chili pepper|chili peppers|hot peppers', () => p('M9 74C43 57 44 32 60 23Q75 21 78 40Q68 80 9 74Z',clay)+p('M53 28L70 18L74 8L81 11L77 25L81 43L67 34L58 39Z',sage)],
  ['pumpkin|pumpkins', () => pumpkin(5,12,peach)],
  ['squash|summer squash|yellow squash', () => p('M22 79C-4 55 41 49 43 26Q56 3 81 20L76 31Q58 28 60 55Q59 90 22 79Z',gold)+l('M66 14L64 31M25 62Q24 68 32 71')],
  ['butternut squash', () => turn(26,p('M35 33V20Q48 15 61 20V33C61 45 75 44 75 63C75 93 21 93 21 63C21 44 35 45 35 33Z',peach)+e(48,63,13,15,gold)+r(42,10,12,9,wood))],
  ['acorn squash', () => p('M48 84C-5 41 18 12 48 23C79 12 99 45 48 84Z',moss)+l('M48 23Q45 13 56 10M48 84Q19 42 41 24M48 84Q75 40 56 24')],
  ['corn|sweet corn|corn on the cob', () => turn(24,r(28,9,40,70,gold,20)+l('M40 15V61M53 12V57M31 26H64M30 40H66M33 54H61')
    +p('M48 84Q14 73 15 31Q35 46 48 61Q64 40 80 36Q77 70 48 84Z',moss))],
  ['pea|peas|garden peas', () => pod(dots([[46,29],[46,49],[46,69]],9,moss))],
  ['green bean|green beans|string beans', () => [0,12,24].map(x=>small(p('M10 79Q43 53 45 15L51 11Q65 49 10 79Z',sage),x,0,1)).join('')],
  ['snow pea|snow peas', () => pod(l('M41 21Q28 38 46 86')+dots([[51,32],[56,49],[52,66]],5,moss))],
  ['okra', () => turn(25,p('M30 21H66L48 87Z',sage)+r(32,13,32,13,moss)+l('M43 27L48 87L55 27M48 13V8'))],
  ['leek|leeks', () => turn(30,p('M37 80L39 44L20 19L29 13L45 32V10H56V33L66 18L76 27L56 46L58 80Z',sage)+r(37,48,21,32,cream)+l('M42 80V87M51 80V87'))],
  ['scallion|scallions|green onions', () => [24,44,64].map(x=>turn(17, r(x,12,10,57,moss)+e(x+5,68,8,13,cream)+l('M'+(x+5)+' 80v6'))).join('')],
  ['artichoke|artichokes', () => r(41,57,14,28,moss)+leaves('M48 73Q6 49 48 10Q90 49 48 73Z',sage)
    +leaves('M48 75Q27 63 48 40Q69 63 48 75Z',moss,3,44)],
  ['swiss chard|chard', () => turn(-28,p('M49 76Q11 67 21 47C9 12 33 9 48 17C71 5 85 25 74 45Q86 62 49 76Z',sage)+l('M48 83V24M48 64L31 44M48 44L37 34M48 55L66 37',4))],
  ['bok choy|pak choi', () => leaves('M48 71C2 35 44 -8 64 27Q72 46 48 71Z',moss,3,30)+p('M40 83L19 41L38 55L48 32L55 51L79 40L57 83Z',cream)],
  ['fennel', () => e(48,65,28,17,cream)+leaves('M48 79Q30 73 40 55L44 29H51L54 54Q65 71 48 79Z',sage,3,19)+l('M48 32V8M24 32L13 18M70 33L80 18M48 24L39 16M48 20L59 14')],
  ['parsnip|parsnips', () => turn(34, greens()+p('M24 31H72Q60 61 50 88Q35 67 24 31Z',cream)+l('M32 42H47M54 51H62M40 60H49'))],
  ['cantaloupe|muskmelon', () => p('M9 34H87C81 97 16 97 9 34Z',sage)+p('M14 34H82C76 87 21 87 14 34Z',peach)+p('M31 34H65Q49 68 31 34Z',cream)+l('M39 34L37 26M49 30V19M61 32L65 23')],
  ['honeydew|honeydew melon', () => c(40,41,31,sage)+p('M15 51L83 28Q91 81 15 81Z',cream)+p('M15 51L83 28Q87 69 15 73Z',sage)+l('M30 25L34 21')],
];

// Culinary herbs share a stem, with different leaf margins and growth patterns.
const branch = (pairs, space, blade, color = moss) => l('M48 85V20') + Array.from({length:pairs},(_,i) => {
  const y = 23+space*i;
  return small(p(blade,color)+g('scale(-1 1)',p(blade,sage)),48,y,i===0?.7:1);
}).join('');
const herbs = [
  ['basil|fresh basil', () => branch(3,23,'M0 0Q-32 6 -35 -17Q-8 -27 0 0Z')+l('M48 69L26 58M48 46L70 34')],
  ['rosemary|fresh rosemary', () => turn(23,branch(6,10,'M0 0Q-20 -5 -17 -22Q-5 -18 0 0Z'))],
  ['thyme|fresh thyme', () => turn(-16,branch(5,13,'M0 0C-34 -3 -23 -20 -13 -15Z'))+l('M48 75L65 36')+dots([[67,36],[69,49],[60,57]],6,sage)],
  ['mint|mint leaves|fresh mint', () => branch(3,24,'M0 0L-20 2L-18 -2L-30 -4L-27 -8L-37 -18L-22 -17L-21 -21L-11 -15L-8 -17Z')+l('M48 71L27 60M48 47L68 35')],
  ['parsley|fresh parsley', () => turn(-14,branch(2,31,'M0 0Q-18 8 -21 -1Q-42 -1 -31 -13Q-27 -27 -16 -18Q-8 -30 -5 -12Z'))],
  ['cilantro|coriander|fresh cilantro', () => l('M42 84L26 44M56 84L65 49M49 80V28')+dots([[18,38],[34,42],[25,27],[59,40],[75,35],[68,51],[48,18]],10,sage)],
  ['dill|fresh dill', () => leaves('M48 80L48 25M48 50L35 31M48 42L58 24M48 62L62 35M48 33L43 17','none',3,24)
    + dots([[26,22],[47,15],[73,25]],4,gold)],
  ['chives|fresh chives', () => leaves('M45 79L48 15L52 79Z',moss,7,9)+dots([[22,24],[79,31],[48,15]],7,sky)+r(32,66,32,8,gold)],
  ['oregano|fresh oregano', () => turn(-23,branch(4,17,'M0 0C-35 10 -29 -23 -13 -11Z'))],
  ['sage|sage leaves', () => leaves('M48 78Q27 15 47 11Q69 20 48 78Z',sage,4,19)+l('M48 79L58 29M42 73L18 33M52 69L77 37')],
  ['tarragon|fresh tarragon', () => branch(4,17,'M0 0Q-23 -4 -34 -18Q-19 -20 0 0Z')],
  ['chamomile|chamomile flowers', () => l('M48 80L23 32M48 80L67 28M48 80V35')+[[26,36],[61,25],[56,55]].map(([x,y])=>
    small(fan(7,()=>e(48,27,8,16,cream))+c(48,48,14,gold),x-23,y-23,.48)).join('')],
];

const seedPacket = draw => r(17,8,62,76,cream,5) + p('M18 14H78V26H18Z',sage)
  + r(38,16,20,6,cream,3) + small(draw(),20,21,.58) + l('M21 76H75');
const starts = [...vegetables,...herbs].map(([names, draw]) => {
  const item = names.split('|')[0];
  return [item+' seeds|'+item+' seed packet', () => seedPacket(draw)];
});

// Blooms shown as cut flowers and as live nursery plants.
const bloom = (count, petal, tint, disk = 10, center = gold) =>
  fan(count,()=>p(petal,tint)) + c(48,48,disk,center);
const asters = (n, color, radius, core) => bloom(n,'M48 48Q27 24 48 9Q69 24 48 48Z',color,radius,core);
const daisy = (n, width, color, radius, core) => fan(n,()=>e(48,26,width,16,color))+c(48,48,radius,core);
const flowers = [
  ['sunflower|sunflowers', () => asters(12,gold,18,wood)+dots([[40,45],[52,41],[55,54],[43,56]],2,cream)],
  ['daisy|daisies', () => daisy(9,7,cream,13,gold)],
  ['rose|roses', () => p('M15 21Q45 33 68 16L80 22Q84 78 47 82Q11 78 15 21Z',clay)
    + p('M19 19Q54 -1 78 21Q46 40 19 19Z',peach)+l('M16 24Q58 33 62 76M41 26Q49 14 63 23M77 38L57 55')],
  ['tulip|tulips', () => p('M13 12L33 29L48 8L64 30L82 10V50Q80 84 48 84Q13 80 13 50Z',peach)+l('M33 29L58 59M64 30Q34 63 41 83')],
  ['daffodil|daffodils', () => asters(6,cream,20,gold)+c(48,48,11,peach)],
  ['lily|lilies', () => bloom(6,'M48 48Q18 30 48 5Q42 24 48 48Z',cream,7)+fan(3,()=>l('M48 44V26')+c(48,24,4,wood))],
  ['poppy|poppies', () => bloom(4,'M48 48C-2 31 12 0 48 13C82 -1 99 31 48 48Z',clay,14,wood)+c(48,48,6,cream)],
  ['zinnia|zinnias', () => daisy(10,10,clay,20,peach)+daisyRing(6,18,6,gold)],
  ['cosmos|cosmos flowers', () => bloom(8,'M48 48L33 17L38 10L48 16L55 9L63 17Z',peach,11)],
  ['marigold|marigolds', () => daisy(7,14,gold,21,clay)+c(48,48,12,gold)],
  ['coneflower|echinacea', () => fan(11,()=>p('M48 38Q28 30 42 8L51 19Z',peach))+c(48,48,16,wood)+l('M39 51L45 41M50 53L55 43')],
  ['dahlia|dahlias', () => asters(9,clay,17,cream)+small(asters(7,peach,10),19,19,.6)],
  ['pansy|pansies', () => fan(5,i=>e(48,29,21,19,i<2?sky:cream))+fan(5,()=>p('M48 50L39 32H57Z',wood))+c(48,48,7,gold)],
  ['black eyed susan|black eyed susans', () => daisy(12,6,gold,16,wood)+c(48,48,9,moss)],
  ['petunia|petunias', () => bloom(5,'M48 48C1 33 35 -11 56 16Q71 23 48 48Z',sky,12,cream)+fan(5,()=>l('M48 34V24'))],
  ['hydrangea|hydrangeas', () => daisyRing(7,24,14,sky)+daisyRing(4,11,11,cream)+c(48,48,6,gold)],
  ['iris|irises', () => asters(3,sky,6)+turn(60,small(asters(3,cream,12),11,11,.77))],
  ['carnation|carnations', () => bloom(6,'M48 49L21 23L35 22L31 10L47 16L52 7L60 19L72 19Z',clay,17,peach)+l('M41 47Q49 32 56 48Q50 60 46 50')],
  ['orchid|orchids', () => e(48,34,14,26,peach)+turn(-29,e(25,33,17,22,cream))+turn(29,e(71,33,17,22,cream))
    +p('M48 50Q27 68 32 77Q50 90 63 77Q66 63 48 50Z',clay)+c(48,50,10,gold)],
  ['lavender|fresh lavender', () => l('M48 85V21')+[19,34,49,64].map(y=>turn(35,e(57,y,10,14,sky),57,y)+turn(-35,e(38,y,10,13,sky),38,y)).join('')],
  ['hibiscus|hibiscus flowers', () => bloom(5,'M48 48C0 30 20 -4 65 16Q70 38 48 48Z',clay,12,gold)+l('M48 48L69 21',5)+c(70,19,6,gold)],
  ['peony|peonies', () => daisyRing(6,21,19,peach)+daisyRing(5,13,13,clay)+c(48,48,10,gold)],
  ['chrysanthemum|mums|chrysanthemums', () => daisy(15,5,cream,19,gold)+small(daisy(10,8,gold,12,wood),21,21,.56)],
  ['aster|asters', () => bloom(8,'M48 48L37 16L46 9L55 13Z',sky,13)+fan(6,()=>l('M48 38V42'))],
];

function daisyRing(n, radius, size, color) {
  return fan(n,()=>c(48,48-radius,size,color));
}

const stem = () => l('M48 82V44',4)+p('M48 73Q21 72 15 50Q41 49 48 73Z',sage)
  +p('M48 64Q55 42 81 47Q72 67 48 64Z',moss);
const cut = flowers.map(([names, draw]) => [names, () => stem()+small(draw(),19,3,.6)]);
const potted = flowers.map(([names, draw]) => {
  const name = names.split('|')[0];
  return [name+' plant|potted '+name+'|'+name+' plants', () =>
    small(stem(),7,-2,.84)+small(draw(),22,1,.54)
    +p('M23 60H73L67 84H29Z',peach)+r(19,54,58,10,clay)+l('M35 70L36 77')];
});

export default [...fruit, ...orchard, ...vegetables, ...herbs, ...starts, ...cut, ...potted];

