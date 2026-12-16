import { COLORS } from '../utils/config';

const paint = COLORS.artwork;
const fir = (x, y, scale, color) => `<g transform="translate(${x} ${y}) scale(${scale})">
  <path d="M0 0v-15" stroke="${color}" stroke-width="2.4"/>
  <path d="M0-46L-8-28L-5-29L-11-17L-7-18L-14-5Q0-1 14-5L7-18L11-17L5-29L8-28Z" fill="${color}"/>
</g>`;

// Anchored to the bottom right so the rank and standing can grow independently.
export const rankLandscape = `<svg xmlns="http://www.w3.org/2000/svg" width="540" height="324" viewBox="0 0 180 108">
  <circle cx="114" cy="43" r="32" fill="${paint.honey19}" opacity=".26"/>
  <circle cx="114" cy="43" r="22" fill="${paint.honey19}"/>
  <g fill="none" stroke="${paint.stone02}" stroke-linecap="round" stroke-width="1.6">
    <path d="M70 30q4 0 6 4q1-5 6-6M55 41q3 0 5 3q1-4 5-5"/>
  </g>
  <path d="M24 108Q70 56 113 55Q146 52 180 33V108Z" fill="${paint.sage66}"/>
  ${fir(83, 81, .62, paint.sage23)}${fir(136, 66, .77, paint.sage23)}${fir(171, 64, .9, paint.sage23)}
  <path d="M0 108Q45 100 89 80T180 64V108Z" fill="${paint.sage40}"/>
  ${fir(150, 80, 1.14, paint.sage03)}${fir(167, 83, 1.54, paint.sage01)}
  <g stroke-linejoin="round">
    <path d="M123 57V47H128V58" fill="${paint.wood01}"/>
    <path d="M94 63L104 52H123L132 63V79H94Z" fill="${paint.parchment19}"/>
    <path d="M114 63H132V79H114Z" fill="${paint.honey27}"/>
    <path d="M91 64L104 50H124L135 64H114L104 54L95 64Z" fill="${paint.clay01}"/>
    <path d="M100 79V69a3.5 3.5 0 0 1 7 0V79M118 68h4v5h-4zM126 68h4v5h-4z" fill="${paint.ink02}"/>
    <path d="M125 42c6-7-10-6-6-13" fill="none" stroke="${paint.parchment19}" stroke-width="2.6" stroke-linecap="round"/>
  </g>
  <path d="M14 108Q82 65 131 79T180 78V108Z" fill="${paint.sage11}"/>
  <path d="M103 77C81 84 120 87 69 108H103C137 84 90 86 106 77Z" fill="${paint.parchment06}"/>
  ${fir(67, 98, .79, paint.sage01)}${fir(48, 104, .6, paint.sage03)}
  <path d="M0 108Q33 90 76 108M100 108Q150 94 180 74V108Z" fill="${paint.sage01}"/>
  ${fir(180, 100, 1.15, COLORS.primaryLight)}
  <path d="M127 108Q147 87 163 95Q174 84 180 86V108Z" fill="${COLORS.primaryLight}"/>
  <path d="M145 102l-1-6m8 6 2-10m6 8 3-5" stroke="${paint.sage52}" stroke-width="1.4"/>
  <g fill="${paint.honey21}"><circle cx="144" cy="96" r="2.5"/><circle cx="154" cy="92" r="3"/><circle cx="163" cy="95" r="2"/></g>
</svg>`;
