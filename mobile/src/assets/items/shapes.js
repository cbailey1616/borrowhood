import { COLORS } from '../../utils/config';

// Item illustrations share a 96-unit frame. Geometry is authored here or in
// the catalog modules. User-entered titles are never interpolated into SVG.
const palette = COLORS.artwork;
export const sage = palette.sage33, moss = palette.sage02, cream = palette.parchment02;
export const gold = palette.honey11, peach = palette.wood36, wood = palette.wood06;
export const sky = palette.sky02, clay = palette.clay02, ink = palette.ink02;
export const p = (d, fill = 'none', width = 2.4) =>
  `<path d="${d}" fill="${fill}" stroke-width="${width}"/>`;
export const l = (d, width = 3) => p(d, 'none', width);
export const r = (x, y, w, h, fill = 'none', rx = 4) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
export const e = (cx, cy, rx, ry, fill = 'none') =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
export const c = (cx, cy, radius, fill) => e(cx, cy, radius, radius, fill);
export const g = (transform, body) => `<g transform="${transform}">${body}</g>`;
