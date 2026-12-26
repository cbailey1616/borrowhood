import { COLORS } from '../utils/config';
// Borrowhood's own rounded drawings. A 32-unit grid and one stroke weight keep
// the small controls related to the larger, gently colored illustrations.
const p = (d, extra = '') => `<path d="${d}" ${extra}/>`;
const circle = (x, y, r, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" ${extra}/>`;
const rect = (x, y, w, h, r = 3, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ${extra}/>`;
const panel = (c) => `fill="${c.fill}" fill-opacity="${c.opacity}"`;
const accent = (c) => `fill="${c.accent}" fill-opacity="${c.opacity}"`;
const dot = (x, y, c, r = 1) => circle(x, y, r, `fill="${c.stroke}" stroke="none"`);
const arrow = (direction) => `<g transform="rotate(${direction} 16 16)">${p('M6 16H26M20 10L26 16L20 22')}</g>`;
const chevron = (direction) => `<g transform="rotate(${direction} 16 16)">${p('M12 8L20 16L12 24')}</g>`;
const person = (c) => circle(16, 10, 4.5, panel(c)) + p('M7 27V25C7 19 11 17 16 17S25 19 25 25V27Z', panel(c));
const heart = (c) => p('M16 27C13 25 4 19 4 12C4 6 11 3 16 9C21 3 28 6 28 12C28 19 19 25 16 27Z', panel(c));
const bell = (c) => p('M7 21C9 18 8 15 9 11C10 4 22 4 23 11C24 15 23 18 25 21C26 23 24 24 22 24H10C8 24 6 23 7 21Z', panel(c)) + p('M13 28C14 30 18 30 19 28M16 3V5');
const chatPanel = (c) => p('M7 5H25C28 5 29 7 29 10V19C29 22 27 24 24 24H14L7 28V24C4 24 3 22 3 19V10C3 7 4 5 7 5Z', panel(c));
const chat = (c) => chatPanel(c) + dot(10, 14, c) + dot(16, 14, c) + dot(22, 14, c);
const shield = (c) => p('M16 3C20 6 24 7 27 7V15C27 22 22 27 16 29C10 27 5 22 5 15V7C8 7 12 6 16 3Z', panel(c));
const camera = (c) => p('M5 9H10L12 5H20L22 9H27C29 9 30 11 30 13V24C30 26 28 27 26 27H6C3 27 2 25 2 23V13C2 11 3 9 5 9Z', panel(c)) + circle(16, 18, 5) + dot(25, 13, c);
const picture = (c) => rect(4, 5, 24, 22, 4, panel(c)) + circle(11, 12, 2.3, accent(c)) + p('M5 24L12 17L17 22L22 16L28 23');
const basket = (c) => p('M4 13H28L25 26C25 28 7 28 7 26Z', panel(c)) + p('M10 13L14 5M22 13L18 5M3 13H29M12 18L13 24M20 18L19 24');
const clock = (c) => circle(16, 17, 11, panel(c)) + p('M16 10V17L21 20');
const tag = (c) => p('M5 5H16L28 17C29 18 29 19 28 20L20 28C19 29 18 29 17 28L5 16Z', panel(c)) + circle(11, 11, 1.7);
const book = (c) => rect(7, 3, 19, 26, 3, panel(c)) + p('M7 24H26M11 3V24M15 10H21M15 15H21');
const thumbUp = (c) => p('M11 14L15 8V4C15 1 20 2 20 6L19 12H26C28 12 29 14 28 17L25 26C25 28 23 29 21 29H15L11 27Z', accent(c))
  + rect(3, 14, 8, 15, 2, panel(c)) + dot(7, 25, c);
const tree = c => p('M13 19H19L20 29H12Z', accent(c)) + p('M9 24C1 24 1 15 7 13C4 7 10 3 14 6C18 0 25 4 24 10C32 12 31 20 26 22C22 27 18 24 16 22C14 25 11 25 9 24Z', panel(c)) + p('M16 28V13M16 21L10 16M16 18L22 13');
const laurelSprig = c => p('M7 29C3 26 2 22 3 18')
  + p('M6 28C2 29 1 26 1 25C4 25 6 26 6 28Z', panel(c))
  + p('M4 25C1 25 1 22 1 21C4 21 5 23 4 25Z', panel(c))
  + p('M3 21C1 19 2 17 3 16C5 18 5 20 3 21Z', panel(c));

const DRAWINGS = {
  'project-beach': c => p('M3 15C3 1 29 1 29 15C25 11 20 11 16 15C12 11 7 11 3 15Z',panel(c)) + p('M16 15V26C16 31 24 31 24 26M16 4C11 7 10 10 10 13M16 4C21 7 22 10 22 13'),
  'project-diy': c => p('M4 7H22V17H4Z',panel(c)) + p('M22 10H29M22 14H29') + p('M9 17L8 27H17L15 17Z',accent(c)) + p('M6 5H15'),
  'project-snow': c => p('M8 2C4 3 4 7 6 11L19 29L23 26L10 7C8 5 9 3 8 2Z',panel(c)) + p('M24 2C28 3 28 7 26 11L13 29L9 26L22 7C24 5 23 3 24 2Z',accent(c)),
  'project-guests': c => rect(3,14,26,11,3,panel(c)) + rect(5,8,9,6,2,accent(c)) + p('M3 8V29M29 19V29M3 23H29'),
  'project-paddle': c => p('M16 2C30 13 26 28 16 30C6 28 2 13 16 2Z',panel(c)) + p('M16 8C23 15 22 21 16 24C10 21 9 15 16 8Z',accent(c)) + p('M4 28L28 4M3 26L6 29M26 3L29 6'),
  'folding-table': c => rect(3,7,26,6,2,panel(c)) + p('M7 13L24 29M25 13L8 29'),
  'folding-chair': c => rect(8,3,16,11,3,panel(c)) + p('M8 14L6 21H26L24 14M8 21L24 29M24 21L8 29'),
  cooler: c => rect(4,9,24,20,4,panel(c)) + rect(3,5,26,6,2,accent(c)) + p('M4 14H1V22H4M28 14H31V22H28M12 13H20'),
  car: c => p('M5 13L8 5H24L27 13V26H23V23H9V26H5Z',panel(c)) + p('M5 13H27M10 8H22') + circle(10,18,2,accent(c)) + circle(22,18,2,accent(c)),
  'musical-notes': c => rect(6,3,20,26,4,panel(c)) + circle(16,20,6,accent(c)) + circle(16,8,2),
  'project-party': c => p('M3 14H29V19H3Z', panel(c)) + p('M6 19V29M26 19V29M3 3Q16 10 29 3') + circle(9,7,2,accent(c)) + circle(23,7,2,accent(c)) + p('M14 14V11H18V14'),
  'project-movie': c => rect(3,4,26,18,3,panel(c)) + p('M16 22V29M9 29H23') + p('M13 9L21 13L13 18Z',accent(c)),
  'project-paint': c => rect(3,3,21,8,3,panel(c)) + p('M24 7H28V16H16V20') + rect(13,20,6,10,2,accent(c)),
  'project-garden': c => p('M3 10H25L21 21H9Z',panel(c)) + p('M25 10L28 5H31M9 21L6 27M21 21L26 28') + circle(16,26,4,accent(c)) + p('M10 10L8 3M15 10V2M20 10L23 3'),
  'project-camp': c => p('M2 27L16 5L30 27Z',panel(c)) + p('M16 5V27M10 27L16 16L22 27',accent(c)) + p('M13 2L19 8M19 2L13 8'),
  // A woodland progression drawn for Borrowhood, rather than generic medals.
  'neighbor-sprout': c => p('M16 18C9 19 5 15 5 9C12 8 17 12 16 18Z', panel(c))
    + p('M16 14C15 7 20 3 27 4C28 11 23 15 16 14Z', accent(c))
    + p('M16 26V17C16 13 19 10 23 8M16 20L10 14M9 28C12 25 20 25 23 28'),
  'rank-jester': c => p('M7 23C7 17 6 13 3 13C7 9 11 11 13 16C13 11 14 7 16 5C18 7 19 11 19 16C21 11 25 9 29 13C26 13 25 17 25 23Z', panel(c))
    + p('M16 5C18 7 19 11 19 16C21 11 25 9 29 13C26 13 25 17 25 23H16Z', accent(c))
    + rect(7, 23, 18, 5, 2, panel(c))
    + circle(3, 13, 1.8, accent(c)) + circle(16, 4, 1.8, accent(c)) + circle(29, 13, 1.8, accent(c)),
  acorn: c => p('M9 15H24V18C24 24 20 28 16.5 29C13 28 9 24 9 18Z', panel(c)) + p('M6 15C6 8 26 8 27 15L26 17H7Z', accent(c)) + p('M16 9V5C19 3 23 4 24 6C21 8 18 8 16 6M12 21C12 23 13 24 14 25'),
  // Drawn arrow and recurve bow; the slight tilt reads clearly beside a name.
  'rank-archer': c => '<g transform="rotate(-18 16 16)">'
    + p('M9 5L6 16L9 27', 'stroke-width="1.4"')
    + p('M10 3C7 2 6 5 9 6C21 9 21 23 9 26C6 27 7 30 10 29C27 23 27 9 10 3Z', panel(c))
    + p('M20 13.5L23 13L23 19L20 18.5Z', `${accent(c)} stroke-width="1.1"`)
    + p('M3 12.5L8 16L3 19.5L4.5 16Z', panel(c))
    + p('M5 16H28') + p('M26 12.5L31 16L26 19.5Z', accent(c)) + '</g>',
  // Bold cloth folds and a side knot keep Outlaw friendly and recognizable.
  'rank-outlaw': c => p('M25 7C25 3 28 2 31 2C30 6 29 8 26 9Z', panel(c))
    + p('M27 10C30 11 31 15 30 18C26 17 24 15 25 11Z', panel(c))
    + p('M3 10C8 6 18 6 24 9C21 18 17 24 13 29C8 23 5 17 3 10Z', panel(c))
    + p('M3 10C8 13 16 13 24 9C18 7 8 7 3 10Z', accent(c))
    + p('M6 15L10 17M16 15L20 13M26 6L28 4M27 13L29 16', 'stroke-width="1.5"')
    + circle(24.5, 9, 2.1, panel(c)),
  // The old tree remains available for environmental stats and neighborhood art.
  tree,
  'rank-ranger': c => p('M4 4L28 28M28 4L4 28', 'stroke-width="1.7"')
    + p('M2 2L7 3L3 7ZM30 2L25 3L29 7Z', accent(c))
    + p('M3 25L2 28L5 27L4 30L7 28M25 28L28 30L27 27L30 28L29 25', 'stroke-width="1.7"')
    + p('M7 7C10 8 13 7 16 5C19 7 22 8 25 7V17C25 23 21 27 16 29C11 27 7 23 7 17Z', panel(c))
    + p('M16 10L12.7 14.8H14.1L11.3 18.5H13.2L10.5 22H14.3V25H17.7V22H21.5L18.8 18.5H20.7L17.9 14.8H19.3Z', `fill="${c.stroke}" stroke="none"`),
  // Gold belongs to Robin's hat and laurels, not to the rating bar.
  'rank-robin': c => '<g stroke-width="1.2">' + laurelSprig(c)
    + `<g transform="translate(32 0) scale(-1 1)">${laurelSprig(c)}</g></g>`
    + p('M8 22C10 16 12 12 19 12L20 19L25 22Z', panel(c))
    + p('M17 15C19 8 23 4 30 3C27 10 24 15 17 17Z', accent(c))
    + p('M17 18L26 7', 'stroke-width="1.4"')
    + p('M6.5 23C11 19 17 20 23 22L25.5 23.5C20 26.5 12 26.5 6.5 23Z', panel(c)),
  home: c => p('M7 14V26C7 28 9 29 11 29H23C25 29 26 28 26 26V14', panel(c)) + p('M3 15L14 5C15 4 17 4 18 5L29 15', accent(c)) + p('M13 29V21C13 18 20 18 20 21V29M22 8V4H26V11'),
  grid: c => rect(4, 4, 10, 10, 3, panel(c)) + rect(18, 4, 10, 10, 3, accent(c))
    + rect(4, 18, 10, 10, 3, accent(c)) + rect(18, 18, 10, 10, 3, panel(c)),
  heart,
  basket,
  cube: c => p('M5 11L16 5L27 11V23L16 29L5 23Z', panel(c)) + p('M5 11L16 17L27 11M16 17V29M10 8L21 14'),
  notifications: bell,
  'notifications-off': c => bell(c) + p('M4 4L28 28'),
  person,
  'neighbor-invite': c => p('M3 13L16 5L29 13V26C29 28 27 29 25 29H7C5 29 3 28 3 26Z', accent(c))
    + rect(7, 3, 18, 20, 2, panel(c)) + p('M16 7V13M13 10H19')
    + p('M3 13L16 22L29 13V26C29 28 27 29 25 29H7C5 29 3 28 3 26Z', accent(c))
    + p('M3 27L11 20M29 27L21 20')
    + p('M15 25C12 21 15 19 19 19C20 23 18 26 15 25Z', `${panel(c)} stroke-width="1.3"`)
    + p('M14 26L18 21', 'stroke-width="1.3"'),
  'neighbors-manage': c => p('M5 14V26C5 28 7 29 9 29H23C25 29 27 28 27 26V14Z', panel(c))
    + p('M2 14L14 4C15 3 17 3 18 4L30 14L27 17L16 7L5 17Z', accent(c))
    + circle(11, 17, 2.5, accent(c)) + circle(21, 17, 2.5, accent(c))
    + p('M7 28V26C7 20 15 20 15 26V28M17 28V26C17 20 25 20 25 26V28'),
  'person-remove': c => `<g transform="translate(-3 0) scale(.85 1)">${person(c)}</g>` + p('M20 17H29'),
  people: c => circle(12, 10, 4, panel(c)) + circle(23, 11, 3, accent(c)) + p('M3 27V24C3 15 21 15 21 24V27Z', panel(c)) + p('M23 18C27 18 30 21 30 25V27H25'),
  chatbubble: chat,
  'chat-question': c => chatPanel(c) + p('M12 11C12 6 21 7 20 12C19 15 16 14 16 17') + dot(16, 20, c, 1.1),
  'chat-reply': c => chatPanel(c) + p('M13 10L8 14L13 18M9 14H19C23 14 25 17 25 20'),
  'reaction-add': c => p('M18.5 6.8A10.5 10.5 0 1 0 24.7 14.5', 'stroke-width="2.1"')
    + circle(10.5, 15.5, 1.2, `fill="${c.stroke}" stroke="none"`)
    + circle(18.5, 15.5, 1.2, `fill="${c.stroke}" stroke="none"`)
    + p('M9.5 20Q14.5 25 19.5 20', 'stroke-width="2.1"')
    + p('M25 3.5V11.5M21 7.5H29', 'stroke-width="2.1"'),
  mail: c => rect(3, 7, 26, 20, 4, panel(c)) + p('M4 9L14 17C15 18 17 18 18 17L28 9M4 25L11 19M28 25L21 19'),
  'mail-unread': c => rect(3, 9, 26, 18, 4, panel(c))
    + p('M4 11L14 18C15 19 17 19 18 18L28 11')
    + circle(25, 8, 4.5, accent(c)),
  'messages-read': c => p('M9 4H25C28 4 29 6 29 9V19')
    + p('M7 9H21C24 9 25 11 25 14V21C25 24 23 25 20 25H12L7 29V25C4 25 3 23 3 20V14C3 11 4 9 7 9Z', panel(c))
    + p('M9 17L13 21L20 14'),
  search: c => circle(14, 14, 9, panel(c)) + p('M21 21L29 29'),
  filter: c => p('M4 8H8M16 8H28M4 16H18M26 16H28M4 24H6M14 24H28') + circle(12, 8, 4, panel(c)) + circle(22, 16, 4, panel(c)) + circle(10, 24, 4, panel(c)),
  bookmark: c => p('M8 4H24V28L16 23L8 28Z', panel(c)),
  gift: c => rect(5, 13, 22, 16, 2, panel(c)) + rect(3, 9, 26, 6, 2, accent(c)) + p('M16 9V29M16 9C3 11 6 0 12 4ZM16 9C29 11 26 0 20 4Z'),
  // A honey parcel with a leaf-shaped bow, reserved for items you can keep.
  'giveaway-gift': c => p('M16 10Q6 11 6 3Q14 2 16 10ZM16 10Q26 11 26 3Q18 2 16 10Z', accent(c))
    + rect(5, 14, 22, 15, 2, panel(c)) + rect(3, 10, 26, 6, 2, panel(c))
    + p('M13.5 10H18.5V29H13.5Z', accent(c)),
  leaf: c => p('M26 4C10 2 2 12 7 22C12 31 29 24 26 4Z', panel(c)) + p('M5 29L22 10M12 21V15M17 16H23'),
  location: c => p('M16 29C12 24 6 18 6 12C6-1 26-1 26 12C26 18 20 24 16 29Z', panel(c)) + circle(16, 12, 3.5),
  time: clock,
  alarm: c => clock(c) + p('M5 4L2 8M27 4L30 8M8 26L6 30M24 26L26 30'),
  calendar: c => rect(4, 6, 24, 23, 4, panel(c)) + p('M4 13H28M10 3V9M22 3V9') + dot(10, 19, c) + dot(16, 19, c) + dot(22, 19, c) + dot(10, 24, c) + dot(16, 24, c),
  image: picture,
  images: c => p('M3 22V5C3 3 5 2 7 2H23') + `<g transform="translate(2 2) scale(.9)">${picture(c)}</g>`,
  camera,
  shield,
  'shield-checkmark': c => shield(c) + p('M11 16L15 20L22 12'),
  'lock-closed': c => rect(5, 14, 22, 15, 4, panel(c)) + p('M10 14V9C10 1 22 1 22 9V14') + circle(16, 21, 1.5) + p('M16 22V25'),
  star: c => p('M16 3L20 11L29 13L22 20L24 29L16 25L8 29L10 20L3 13L12 11Z', panel(c)),
  bulb: c => p('M10 21C10 17 6 17 6 11C6-1 26-1 26 11C26 17 22 17 22 21Z', panel(c)) + p('M11 25H21M13 29H19M16 21V15M12 12L16 15L20 12'),
  'ideas-bulb': c => p('M10 21C10 17 6 16 6 11C6 0 26 0 26 11C26 16 22 17 22 21Z', panel(c)) + p('M11 24H21M12 27H20M14 30H18M16 21V15M12 12L16 15L20 12M2 11H0M30 11H32M5 3L3 1M27 3L29 1','stroke-width="1.6"'),
  'happy': c => circle(16, 16, 13, panel(c)) + dot(11, 13, c, 1.3) + dot(21, 13, c, 1.3) + p('M10 20C13 25 19 25 22 20'),
  sad: c => circle(16, 16, 13, panel(c)) + dot(11, 13, c, 1.3) + dot(21, 13, c, 1.3) + p('M11 23C13 19 19 19 21 23'),
  laugh: c => circle(16, 16, 13, panel(c)) + p('M8 12C10 9 12 9 14 12M18 12C20 9 22 9 24 12')
    + p('M9 18H23C23 28 9 28 9 18Z', accent(c)),
  surprised: c => circle(16, 16, 13, panel(c)) + dot(11, 12, c, 1.3) + dot(21, 12, c, 1.3) + circle(16, 22, 3.5, accent(c)),
  hammer: c => p('M6 4H16L22 10L17 15L11 10H6Z', panel(c)) + p('M17 14L25 23C28 26 24 30 21 27L13 17Z', accent(c)),
  // Open palm, turned cuff and a floating heart stay distinct at 18–36 pt.
  'helping-hand': c => p('M17 14C15 12.4 10.5 9.6 10.5 6.2C10.5 2 15 1.1 17 4.4C19 1.1 23.5 2 23.5 6.2C23.5 9.6 19 12.4 17 14Z', accent(c))
    + p('M7 19Q10 15.8 14.1 17.3L19.6 19.2Q21.4 19.9 20.7 22L26.7 18.3C29.8 16.6 31.8 20.1 29 22.2L20.6 28Q18.5 29.4 15.2 28.4L7 26Z',
      `fill="${COLORS.artwork.honey33}" fill-opacity="${c.opacity}"`)
    + p('M14 22L18.2 22.9Q20.2 23.3 20.7 22')
    + rect(2, 17, 5.8, 12, 1.5, panel(c))
    + p('M5.2 10.2L7.4 11.3M26.6 11.3L28.8 10.2', 'stroke-width="1.6"'),
  // Open arcs leave a clear gap around the parcel at shortcut size.
  exchange: c => p('M2 15C3 2.6 18 -2.4 27.6 7.6M27.6 2V7.6H22M30 17C29 29.4 14 34.4 4.4 24.4M4.4 30V24.4H10', 'stroke-width="2.4"')
    + p('M8.8 12.2L16 8.4L23.2 12.2V19.8L16 23.6L8.8 19.8Z', panel(c))
    + p('M16 16L23.2 12.2V19.8L16 23.6Z', accent(c))
    + p('M8.8 12.2L16 16L23.2 12.2L16 8.4Z', `fill="${COLORS.artwork.honey33}" fill-opacity="${c.opacity}"`),
  handshake: c => p('M7 10L11 8L15 9L21 8L26 12L24 19L19 25C18 26 16 26 15 25L8 19L6 15Z', panel(c))
    + p('M15 9L12 12C10 14 12 17 14 15L17 13L25 19L22 23L18 26L10 20', accent(c))
    + p('M17 18L22 22M14 21L18 25')
    + p('M2 12L6 5L10 7L6 16Z', panel(c))
    + p('M23 7L27 5L31 12L27 15Z', panel(c))
    + p('M9 18C7 16 5 19 7 21L10 24C12 26 14 23 12 21Z', panel(c)),
  construct: c => p('M20 3L19 9L23 13L29 12C30 19 23 23 18 19L8 29C4 31 1 27 4 24L14 14C10 8 13 3 20 3Z', panel(c)),
  restaurant: c => p('M7 3V11M3 3V10C3 16 11 16 11 10V3M7 15V29M25 3C19 6 18 15 19 18H25M25 3V29'),
  football: c => p('M27 4C29 14 25 27 7 28C2 11 14 2 27 4Z', panel(c)) + p('M10 23L23 10M13 14L18 19M17 10L22 15'),
  laptop: c => rect(5, 5, 22, 17, 3, panel(c)) + p('M5 22L2 27C1 29 31 29 30 27L27 22M12 25H20'),
  bonfire: c => p('M16 3C17 11 24 9 25 17C27 30 5 32 6 19C6 14 10 11 11 7L14 14C17 12 17 8 16 3Z', panel(c)) + p('M5 30L27 26M5 26L27 30'),
  brush: c => p('M9 26C5 21 5 12 9 7L16 3L19 11L28 14L23 20C18 24 15 26 9 26Z', panel(c)) + p('M9 26L6 29M12 10L17 16M18 8L23 14'),
  sparkles: c => p('M16 11C8-1 23-1 16 11C28 3 33 16 21 17C32 27 18 33 16 22C9 34-1 24 11 17C-2 13 6 2 16 11Z', panel(c)) + circle(16, 16, 4, accent(c)),
  pricetag: tag,
  'money-bag': c => p('M12 10L9 4Q16 7 23 4L20 10Z', accent(c))
    + p('M12 10C10 14 5 17 5 23C5 28 9 29 16 29S27 28 27 23C27 17 22 14 20 10Z', panel(c))
    + p('M11 11H21M18.5 17.5C17 16 13 16 13 19C13 22 19 20 19 23C19 26 15 26 13 24.5M16 15V27'),
  ribbon: c => circle(16, 12, 9, panel(c)) + p('M10 20L7 30L14 27L16 22M22 20L25 30L18 27L16 22') + circle(16, 12, 4),
  trophy: c => p('M9 4H23V12C23 24 9 24 9 12Z', panel(c)) + p('M9 7H3V11C3 16 6 18 11 18M23 7H29V11C29 16 26 18 21 18M16 21V28M10 29H22'),
  flag: c => p('M6 29V4M6 5C14 0 20 12 28 7V21C20 26 14 14 6 19', panel(c)),
  megaphone: c => p('M5 12H11L26 5V25L11 18H5Z', panel(c)) + p('M9 18L12 28H17L14 20M11 12V18'),
  'hand-right': c => p('M9 17V8C9 5 13 5 13 8V15V4C13 1 17 1 17 4V15V6C17 3 21 3 21 6V16V10C21 7 25 7 25 10V21C25 32 12 33 8 25L3 18C1 14 5 12 8 16L11 19', panel(c)),
  'hand-left': c => `<g transform="translate(32 0) scale(-1 1)">${DRAWINGS['hand-right'](c)}</g>`,
  'thumbs-up': thumbUp,
  'balance-scale': c => p('M16 4V26M7 9H25M11 28H21')
    + circle(16, 6, 2, accent(c))
    + p('M7 10L3 19H11ZM25 10L21 19H29Z', panel(c))
    + p('M3 19C3 25 11 25 11 19M21 19C21 25 29 25 29 19', accent(c)),
  'thumbs-down': c => `<g transform="rotate(180 16 16)">${thumbUp(c)}</g>`,
  'swap-horizontal': () => p('M4 10H27L21 4M28 22H5L11 28'),
  send: c => p('M3 5L29 16L3 27L7 16Z', panel(c)) + p('M7 16H29'),
  navigate: c => p('M28 4L19 29L14 18L3 13Z', panel(c)),
  'cloud-offline': c => p('M9 24H7C-1 24 0 13 7 13C6 1 25 1 25 13C33 14 31 24 24 24H20', panel(c)) + p('M3 3L29 29'),
  settings: c => p('M13 3H19L20 7L24 9L28 8L31 13L27 17V21L24 26L19 25L16 29L11 26L8 27L3 23L5 18L2 14L5 9L10 9Z', panel(c)) + circle(16, 16, 5),
  'stats-chart': c => rect(4, 17, 5, 12, 2, panel(c)) + rect(14, 10, 5, 19, 2, accent(c)) + rect(24, 3, 5, 26, 2, panel(c)),
  'trending-up': () => p('M3 25L12 16L18 20L29 7M21 7H29V15'),
  'document-text': book,
  'history-ledger': c => p('M7 6H25V26H7Z', panel(c))
    + rect(4, 3, 24, 6, 3, panel(c))
    + rect(4, 23, 24, 6, 3, panel(c))
    + p('M10 14H22M10 18H19M8 3V9M24 23V29'),
  'selection-check': c => rect(4, 4, 24, 24, 7, panel(c))
    + p('M10 16L14 20L22 11'),
  'selection-check-empty': c => rect(4, 4, 24, 24, 7),
  card: c => rect(3, 6, 26, 22, 4, panel(c)) + p('M3 13H29M8 22H14'),
  cash: c => rect(3, 7, 26, 19, 3, panel(c)) + circle(16, 16.5, 4.5) + p('M3 12C7 12 8 10 8 7M24 7C24 10 26 12 29 12M3 21C7 21 8 23 8 26M24 26C24 23 26 21 29 21'),
  wallet: c => p('M27 9H7C3 9 3 4 7 4H24V9M5 8V25C5 28 8 29 11 29H27V9', panel(c)) + rect(20, 16, 10, 7, 2, accent(c)) + dot(24, 19.5, c),
  trash: c => p('M7 9L9 27C9 30 23 30 23 27L25 9', panel(c)) + p('M4 9H28M11 9V4H21V9M13 14V24M19 14V24'),
  copy: c => p('M8 24H5C3 24 3 22 3 20V5C3 3 5 3 7 3H21V7') + rect(9, 9, 20, 21, 3, panel(c)),
  pencil: c => p('M5 22L22 5C26 1 31 6 27 10L10 27L3 29Z', panel(c)) + p('M19 8L24 13M5 22L10 27'),
  pause: () => p('M10 6V26M22 6V26', 'stroke-width="4"'),
  play: c => p('M8 6Q8 3 11 5L27 15Q29 16 27 17L11 27Q8 29 8 26Z', panel(c)),
  'request-note': c => p('M7 3H22C24 3 25 5 25 7V26C25 28 23 29 21 29H7C5 29 4 27 4 25V7C4 5 5 3 7 3Z', panel(c)) + p('M9 10H19M9 15H16M9 20H13') + p('M18 24C17 18 22 14 29 14C29 21 25 25 18 24Z', accent(c)) + p('M16 28L25 19'),
  share: c => p('M9 13H5V27H27V13H23M16 22V3M10 9L16 3L22 9', panel(c)),
  'qr-code': c => rect(4, 4, 9, 9, 2, panel(c)) + rect(19, 4, 9, 9, 2, panel(c))
    + rect(4, 19, 9, 9, 2, panel(c)) + p('M19 19H23V23H28V28H23M19 27V28M28 19V20'),
  open: () => p('M13 5H5V27H27V19M18 3H29V14M29 3L14 18'),
  'log-out': () => p('M14 4H5V28H14M12 16H29M23 10L29 16L23 22'),
  call: c => p('M8 3L14 10L10 14C12 18 14 20 18 22L22 18L29 24C23 38-6 11 8 3Z', panel(c)),
  link: () => p('M13 21L10 24C7 27 3 25 3 22C3 20 4 19 5 18L11 12C14 9 17 9 20 12M19 11L22 8C25 5 29 7 29 10C29 12 28 13 27 14L21 20C18 23 15 23 12 20M12 20L20 12'),
  eye: c => p('M2 16C9 3 23 3 30 16C23 29 9 29 2 16Z', panel(c)) + circle(16, 16, 4),
  'finger-print': () => p('M6 18V14C6 0 26 0 26 14V19M10 22V14C10 6 22 6 22 14V22M14 26V14C14 12 18 12 18 14V24L16 29M5 23L7 27M25 24L23 29'),
  faceid: c => p('M3 10V5C3 3 5 3 10 3M22 3H27C29 3 29 5 29 10M29 22V27C29 29 27 29 22 29M10 29H5C3 29 3 27 3 22')
    + p('M10 11V14M22 11V14M16 12V18L14 19M10 22C13 26 19 26 22 22'),
  scan: () => p('M3 11V4H10M22 4H29V11M29 22V29H22M10 29H3V22M3 16H29'),
  expand: () => p('M12 4H4V12M4 4L13 13M20 4H28V12M28 4L19 13M4 20V28H12M4 28L13 19M28 20V28H20M28 28L19 19'),
  ban: c => shield(c) + p('M9 10L23 24'),
  // A crossed-out profile silhouette makes the account block action explicit.
  'block-person': c => p('M20 25V22C23 20 25 17 24 12C23 6 16 5 12 8C10 10 10 12 9 14L7 18L10 19L11 22H14V25L11 27H23Z', panel(c))
    + p('M16 2A14 14 0 1 1 16 30A14 14 0 1 1 16 2ZM16 6A10 10 0 1 0 16 26A10 10 0 1 0 16 6Z', `${accent(c)} fill-rule="evenodd"`)
    + p('M8 8L24 24', 'stroke-width="6"')
    + p('M8 8L24 24', `stroke="${c.accent}" stroke-width="3"`),
  'return-down-back': c => rect(13, 3, 15, 13, 3, panel(c)) + p('M18 3V8H23V3M24 20V24C24 27 21 28 18 28H5M10 23L5 28L10 31'),
  hourglass: c => p('M7 3H25V7C25 12 21 13 18 16C21 19 25 20 25 25V29H7V25C7 20 11 19 14 16C11 13 7 12 7 7Z', panel(c)) + p('M7 3H25M7 29H25M11 7H21'),
  flash: c => p('M18 2L5 19H15L13 30L28 12H18Z', panel(c)),
  bug: c => rect(10, 8, 12, 21, 6, panel(c)) + p('M12 8L9 3M20 8L23 3M10 14H4M22 14H28M10 21H3M22 21H29M10 26L5 30M22 26L27 30M16 14V29'),
  wifi: c => p('M3 10C11 3 21 3 29 10M7 16C12 11 20 11 25 16M12 22C14 20 18 20 20 22') + dot(16, 27, c, 1.5),
  code: () => p('M10 8L3 16L10 24M22 8L29 16L22 24M19 4L13 28'),
  refresh: () => p('M27 12C23 1 7 1 4 13C0 26 19 34 27 23M27 4V12H19'),
  'arrow-forward': () => arrow(0),
  'arrow-back': () => arrow(180),
  'arrow-up': () => arrow(-90),
  'arrow-down': () => arrow(90),
  'arrow-redo': () => p('M5 26V20C5 12 13 11 27 11M21 5L27 11L21 17'),
  'arrow-undo': () => `<g transform="translate(32 0) scale(-1 1)">${DRAWINGS['arrow-redo']()}</g>`,
  'chevron-forward': () => chevron(0),
  'chevron-back': () => chevron(180),
  'chevron-up': () => chevron(-90),
  'chevron-down': () => chevron(90),
  add: () => p('M16 5V27M5 16H27'),
  remove: () => p('M5 16H27'),
  close: () => p('M7 7L25 25M7 25L25 7'),
  checkmark: () => p('M5 16L12 23L27 8'),
  'checkmark-done': () => p('M2 16L8 22L22 8M14 20L18 24L30 12'),
  'checkmark-circle': c => circle(16, 16, 13, panel(c)) + p('M9 16L14 21L23 11'),
  'identity-seal': c => p('M16 2L20 4L25 4L28 8L28 13L30 16L28 20L27 25L22 27L18 29L13 28L8 28L5 24L3 20L4 15L3 10L7 7L10 3Z', `fill="${c.stroke}" stroke="none"`) + p('M9 16L14 21L23 11', `fill="none" stroke="${COLORS.artwork.parchment20}" stroke-width="3"`),
  checkbox: c => rect(3, 3, 26, 26, 6, panel(c)) + p('M9 16L14 21L23 11'),
  square: c => rect(3, 3, 26, 26, 6, panel(c)),
  'close-circle': c => circle(16, 16, 13, panel(c)) + p('M11 11L21 21M11 21L21 11'),
  'add-circle': c => circle(16, 16, 13, panel(c)) + p('M16 9V23M9 16H23'),
  'arrow-up-circle': c => circle(16, 16, 13, panel(c)) + p('M16 24V8M10 14L16 8L22 14'),
  'arrow-down-circle': c => `<g transform="rotate(180 16 16)">${DRAWINGS['arrow-up-circle'](c)}</g>`,
  'alert-circle': c => circle(16, 16, 13, panel(c)) + p('M16 8V17') + dot(16, 23, c, 1.2),
  warning: c => p('M13 5C14 2 18 2 19 5L30 25C31 28 29 29 27 29H5C3 29 1 28 2 25Z', panel(c)) + p('M16 11V19') + dot(16, 24, c, 1.1),
  'information-circle': c => circle(16, 16, 13, panel(c)) + dot(16, 9, c, 1.1) + p('M13 15H16V24M13 24H20'),
  'help-circle': c => circle(16, 16, 13, panel(c)) + p('M11 11C11 4 24 6 21 13C20 16 16 16 16 20') + dot(16, 25, c, 1),
  ellipse: c => circle(16, 16, 11, panel(c)),
  'ellipsis-horizontal': c => dot(6, 16, c, 1.8) + dot(16, 16, c, 1.8) + dot(26, 16, c, 1.8),
};

const ALIASES = {
  create: 'pencil', 'paper-plane': 'send', 'chatbubble-ellipses': 'chatbubble',
  chatbubbles: 'chatbubble', alert: 'alert-circle', help: 'help-circle',
  repeat: 'swap-horizontal', flame: 'bonfire', rocket: 'rank-archer', library: 'document-text',
  'checkmark-shield': 'shield-checkmark',
  receipt: 'history-ledger', 'person-add': 'neighbor-invite',
  options: 'filter',
};
const PALETTES = {
  'request-note': [COLORS.artwork.wood33, COLORS.artwork.sage20],
  'history-ledger': [COLORS.artwork.wood33, COLORS.artwork.sage35],
  'selection-check': [COLORS.artwork.sage40, COLORS.artwork.sage35],
  'neighbor-invite': [COLORS.artwork.wood33, COLORS.artwork.sage35],
  'neighbors-manage': [COLORS.artwork.sage35, COLORS.artwork.wood33],
  pencil: [COLORS.artwork.wood18, COLORS.artwork.clay06],
  'neighbor-sprout': [COLORS.artwork.sage40, COLORS.artwork.sage11],
  'rank-jester': [COLORS.artwork.sage40, COLORS.artwork.wood33],
  acorn: [COLORS.artwork.wood30, COLORS.artwork.sage20],
  'rank-archer': [COLORS.artwork.sage14, COLORS.artwork.honey01],
  'rank-outlaw': [COLORS.artwork.clay01, COLORS.artwork.clay02],
  'rank-ranger': [COLORS.artwork.sage13, COLORS.artwork.honey04],
  'rank-robin': [COLORS.artwork.honey02, COLORS.artwork.honey17],
  tree: [COLORS.artwork.sage13, COLORS.artwork.wood15],
  heart: [COLORS.artwork.clay08, COLORS.artwork.clay03], home: [COLORS.artwork.sage49, COLORS.artwork.clay04],
  grid: [COLORS.artwork.sage49, COLORS.artwork.wood33],
  'helping-hand': [COLORS.artwork.sage13, COLORS.artwork.clay03],
  exchange: [COLORS.artwork.wood33, COLORS.artwork.wood16],
  handshake: [COLORS.artwork.sage35, COLORS.artwork.wood33],
  'thumbs-up': [COLORS.artwork.sage35, COLORS.artwork.wood33],
  'balance-scale': [COLORS.artwork.sage40, COLORS.artwork.honey04],
  'thumbs-down': [COLORS.artwork.clay06, COLORS.artwork.wood33],
  laugh: [COLORS.artwork.wood38, COLORS.artwork.clay06], surprised: [COLORS.artwork.sky02, COLORS.artwork.wood38], sad: [COLORS.artwork.sky02, COLORS.artwork.sage74],
  basket: [COLORS.artwork.wood33, COLORS.artwork.wood16], cube: [COLORS.artwork.wood33, COLORS.artwork.wood16],
  chatbubble: [COLORS.artwork.sage47, COLORS.artwork.sage74], people: [COLORS.artwork.sage35, COLORS.artwork.clay07],
  'mail-unread': [COLORS.artwork.wood33, COLORS.artwork.clay06],
  'messages-read': [COLORS.artwork.sage47, COLORS.artwork.sage74],
  'chat-question': [COLORS.artwork.sky02, COLORS.artwork.sage74],
  'chat-reply': [COLORS.artwork.sage47, COLORS.artwork.sage74],
  trophy: [COLORS.artwork.wood18, COLORS.artwork.honey17],
  ribbon: [COLORS.artwork.honey17, COLORS.artwork.sage20],
  star: [COLORS.artwork.honey17, COLORS.artwork.wood18],
  alarm: [COLORS.artwork.clay06, COLORS.artwork.wood38],
  time: [COLORS.artwork.wood38, COLORS.artwork.clay06],
  calendar: [COLORS.artwork.sky04, COLORS.artwork.sky05],
  'block-person': [COLORS.illustration.clay, COLORS.danger],
  person: [COLORS.artwork.sage35, COLORS.artwork.clay07], leaf: [COLORS.artwork.sage18, COLORS.artwork.sage65],
  'money-bag': [COLORS.artwork.wood38, COLORS.artwork.sage20],
  gift: [COLORS.artwork.wood42, COLORS.artwork.sage34], camera: [COLORS.artwork.sky04, COLORS.artwork.sky05],
  'giveaway-gift': [COLORS.artwork.honey21, COLORS.artwork.sage01],
  notifications: [COLORS.artwork.wood38, COLORS.artwork.wood17], bulb: [COLORS.artwork.wood38, COLORS.artwork.wood17], 'ideas-bulb': [COLORS.artwork.wood38, COLORS.artwork.wood17],
  bonfire: [COLORS.artwork.clay05, COLORS.artwork.wood38], football: [COLORS.artwork.wood19, COLORS.artwork.wood39],
  hammer: [COLORS.artwork.stone08, COLORS.artwork.wood28], construct: [COLORS.artwork.stone08, COLORS.artwork.wood28],
};

export function resolveIconName(name = 'pricetag') {
  const base = String(name).replace(/-(outline|sharp)$/, '');
  const resolved = ALIASES[base] || base;
  return DRAWINGS[resolved] ? resolved : 'pricetag';
}

export function hasBorrowhoodIcon(name) {
  const base = String(name).replace(/-(outline|sharp)$/, '');
  return Boolean(DRAWINGS[ALIASES[base] || base]);
}

export function iconSvg(name, { color = COLORS.artwork.ink01, fillColor, illustrated = false, selected = false } = {}) {
  const base = resolveIconName(name);
  // Only color values belong in attributes; never interpolate names or markup.
  const safeColor = String(color).replace(/[<>"'&]/g, '') || COLORS.artwork.ink01;
  const safeFill = fillColor == null ? null : String(fillColor).replace(/[<>"'&]/g, '');
  const palette = PALETTES[base] || [COLORS.artwork.sage53, COLORS.artwork.wood34];
  const c = {
    stroke: illustrated ? COLORS.artwork.ink01 : safeColor,
    fill: safeFill || (illustrated ? palette[0] : safeColor),
    accent: illustrated ? palette[1] : safeColor,
    opacity: base === 'heart' && !selected ? 0 : illustrated ? 1 : selected ? (['heart', 'bookmark', 'star', 'ellipse'].includes(base) ? 1 : 0.2) : 0,
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 32 32"><g fill="none" stroke="${c.stroke}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${DRAWINGS[base](c)}</g></svg>`;
}

export const BORROWHOOD_ICON_NAMES = Object.keys(DRAWINGS);
