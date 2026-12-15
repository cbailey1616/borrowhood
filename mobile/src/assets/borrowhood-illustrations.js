import { COLORS } from '../utils/config';
import { iconSvg } from './borrowhood-icons';

// Small, quiet woodland scenes use the same original drawings as the controls.
// The paper stays flat; color and a little open space do the work.
const object = (name, x, y, size) => `<g transform="translate(${x} ${y}) scale(${size / 32})">${iconSvg(name, { illustrated: true }).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</g>`;
const ground = `<path d="M34 105H166M39 102L36 97M43 102L46 96M157 103L160 98" fill="none" stroke="${COLORS.artwork.sage29}" stroke-width="1.5" stroke-linecap="round"/>`;
// A robin on the village signpost. The lettering stays in native text below the drawing.
const signpost = () => {
  const { ink01: ink, wood33: honey, sage20: green, clay03: rust } = COLORS.artwork;
  return `<circle cx="138" cy="46" r="32" fill="${COLORS.warningMuted}"/>
    <path d="M23 100Q40 74 79 90Q131 69 178 101Q115 113 23 100" fill="${COLORS.primaryMuted}"/>
    <g stroke="${ink}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">
      <path d="M95 101L96 25L105 23L106 102" fill="${COLORS.artwork.wood15}"/>
      <path d="M72 36L131 31L145 40L133 51L73 56Z" fill="${honey}"/>
      <path d="M66 58L125 63L123 82L64 77L53 66Z" fill="${green}"/>
      <path d="M81 43L91 42M109 46L127 44M68 66L82 67M111 75L117 75" fill="none" stroke-width="1.7" opacity=".6"/>
      <circle cx="100" cy="44" r="2.2" fill="${ink}" stroke="none"/>
      <circle cx="100" cy="71" r="2.2" fill="${ink}" stroke="none"/>
      <g stroke-width="2">
        <path d="M115 32L116 27M122 32L121 27M108 17L102 19L108 21" fill="${honey}"/>
        <path d="M108 19C107 8 119 7 124 15L130 21L140 19L134 25L137 28L124 27C116 32 108 29 108 19Z" fill="${rust}"/>
        <path d="M118 17Q123 15 131 24Q119 26 118 17Z" fill="${COLORS.artwork.wood33}"/>
        <circle cx="113.5" cy="16.5" r="1.5" fill="${ink}" stroke="none"/>
        <path d="M45 100H153M84 99L77 92M86 98L87 89M142 100L148 94M59 100Q58 89 52 86" fill="none"/>
        <path d="M105 100Q108 82 123 84Q122 98 105 100ZM96 100Q85 96 89 85Q97 88 96 100ZM59 97Q58 90 68 88Q68 97 59 97Z" fill="${green}"/>
        <circle cx="51" cy="84" r="4" fill="${rust}"/>
      </g>
    </g>`;
};

const scenes = {
  signpost,
  borrowing: () => object('project-diy', 52, 22, 88) + object('leaf', 138, 65, 32) + ground,
  giveaway: () => object('gift', 57, 14, 92) + object('leaf', 140, 68, 28) + ground,
  sale: () => object('basket', 47, 22, 92) + object('pricetag', 112, 54, 49) + ground,
  neighborhood: () => object('tree', 24, 26, 60) + object('home', 71, 25, 76) + object('leaf', 148, 68, 29) + ground,
  saved: () => object('heart', 59, 19, 81) + object('leaf', 142, 64, 30) + ground,
  sharing: () => object('basket', 55, 29, 84) + object('leaf', 139, 64, 31) + ground,
  messages: () => object('chatbubble', 47, 28, 83) + object('mail', 123, 68, 43) + ground,
  caughtUp: () => object('notifications', 62, 19, 76) + object('leaf', 139, 68, 28) + ground,
  onboardingShare: () => object('home', 22, 26, 66) + object('basket', 99, 44, 67) + object('leaf', 161, 69, 25) + ground,
  onboardingAudience: () => object('people', 20, 32, 68) + object('home', 112, 28, 66) +
    `<path d="M91 63h14m-7-5v10" fill="none" stroke="${COLORS.artwork.wood18}" stroke-width="2.5" stroke-linecap="round"/>` + ground,
  onboardingTown: () => object('home', 29, 30, 64) + object('location', 109, 22, 71) + ground,
  onboardingVerify: () => object('identity-seal', 58, 13, 86) +
    `<path d="M40 48l-7-8m8 23l-10-2m127-13l7-8m-6 23l10-2" fill="none" stroke="${COLORS.artwork.sage17}" stroke-width="2.5" stroke-linecap="round"/>` + ground,
};

export function illustrationSvg(scene = 'neighborhood') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="360" viewBox="0 0 200 120">${(scenes[scene] || scenes.neighborhood)()}</svg>`;
}

export const BORROWHOOD_SCENES = Object.keys(scenes);
