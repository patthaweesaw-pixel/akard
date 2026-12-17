// Akard push card: builds a 1080x1080 SVG and renders it to PNG with resvg.
import { Resvg } from '@resvg/resvg-js';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function pmLevel(v) {
  if (v <= 15) return { name: 'ดีมาก', c: '#3FD8E0', ink: '#06363A' };
  if (v <= 25) return { name: 'ดี', c: '#46DE95', ink: '#05371F' };
  if (v <= 37.5) return { name: 'ปานกลาง', c: '#F7D45E', ink: '#3E3000' };
  if (v <= 75) return { name: 'เริ่มมีผลต่อสุขภาพ', c: '#FF9C48', ink: '#3F1E00' };
  return { name: 'มีผลต่อสุขภาพ', c: '#FF5D7D', ink: '#430415' };
}

const THEMES = {
  clear:    ['#2A1F6E', '#140F3A', '#B49BFF'],
  hot:      ['#5A2A6E', '#1D1240', '#FFB36B'],
  cold:     ['#1F3A78', '#0E1636', '#9FD3FF'],
  rain:     ['#1D3C78', '#0B1430', '#7FC4FF'],
  storm:    ['#2A1E58', '#07081C', '#C9A6FF'],
  dust:     ['#5B3D63', '#1C1433', '#FFB070'],
  raindust: ['#3A3870', '#121233', '#FFB070'],
};

// small vector icons drawn in a 100x100 box
const ICON = {
  drop: c => `<path d="M50 8 C50 8 18 46 18 64 A32 32 0 0 0 82 64 C82 46 50 8 50 8Z" fill="${c}"/><path d="M34 66 A16 16 0 0 0 48 82" stroke="#fff" stroke-opacity=".55" stroke-width="7" fill="none" stroke-linecap="round"/>`,
  mask: c => `<path d="M14 34 Q50 22 86 34 L82 64 Q50 86 18 64 Z" fill="${c}"/><path d="M14 38 L2 30 M86 38 L98 30 M18 60 L4 66 M82 60 L96 66" stroke="${c}" stroke-width="5" stroke-linecap="round"/><path d="M30 44 H70 M30 56 H70" stroke="#000" stroke-opacity=".18" stroke-width="5" stroke-linecap="round"/>`,
  sun: c => `<circle cx="50" cy="50" r="22" fill="${c}"/>` + [0,45,90,135,180,225,270,315].map(a => `<path d="M50 14 V4" transform="rotate(${a} 50 50)" stroke="${c}" stroke-width="8" stroke-linecap="round"/>`).join(''),
  cloud: c => `<path d="M26 76 A18 18 0 0 1 24 40 A24 24 0 0 1 70 34 A20 20 0 0 1 76 76 Z" fill="${c}"/>`,
  rain: c => `<path d="M26 60 A16 16 0 0 1 24 28 A22 22 0 0 1 66 22 A18 18 0 0 1 72 60 Z" fill="${c}"/><path d="M34 70 l-6 16 M52 70 l-6 16 M70 70 l-6 16" stroke="#8FD0FF" stroke-width="7" stroke-linecap="round"/>`,
  storm: c => `<path d="M26 58 A16 16 0 0 1 24 26 A22 22 0 0 1 66 20 A18 18 0 0 1 72 58 Z" fill="${c}"/><path d="M52 56 L38 78 H52 L44 98 L68 70 H54 L62 56Z" fill="#FFD84D"/>`,
  moon: c => `<path d="M64 14 A38 38 0 1 0 86 66 A30 30 0 1 1 64 14Z" fill="${c}"/>`,
  thermo: c => `<rect x="40" y="8" width="20" height="60" rx="10" fill="none" stroke="${c}" stroke-width="7"/><circle cx="50" cy="78" r="16" fill="${c}"/><rect x="46" y="34" width="8" height="40" fill="${c}"/>`,
};
const icon = (name, x, y, size, color) =>
  `<g transform="translate(${x} ${y}) scale(${size / 100})">${ICON[name](color)}</g>`;

export function skyIcon(code) {
  if (code >= 95) return 'storm';
  if (code >= 51) return 'rain';
  if (code >= 2) return 'cloud';
  return 'sun';
}

function titan(mood, x, y, size) {
  const f = join(HERE, `titan-${mood}.svg`);
  if (!existsSync(f)) return '';
  let s = readFileSync(f, 'utf8');
  s = s.replace(/<svg[^>]*>/, '').replace('</svg>', '');
  s = s.replace(/id="([^"]+)"/g, 'id="t_$1"').replace(/url\(#([^)]+)\)/g, 'url(#t_$1)');
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 512 512">${s}</svg>`;
}

function sparkles(seed, color) {
  let r = seed * 9301 + 49297, out = '';
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 38; i++) {
    const x = rnd() * 1080, y = rnd() * 1080, s = 1 + rnd() * 2.6;
    out += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${s.toFixed(1)}" fill="#fff" opacity="${(0.15 + rnd() * 0.45).toFixed(2)}"/>`;
  }
  for (const [x, y, s] of [[1040, 140, 14], [960, 150, 9], [60, 980, 12]]) {
    out += `<path d="M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s}Z" fill="${color}" opacity=".8"/>`;
  }
  return out;
}

const T = (x, y, txt, size, opts = {}) =>
  `<text x="${x}" y="${y}" font-family="Prompt" font-size="${size}" font-weight="${opts.w || 400}" fill="${opts.c || '#fff'}"${opts.a ? ` text-anchor="${opts.a}"` : ''}${opts.o ? ` opacity="${opts.o}"` : ''}>${esc(txt)}</text>`;

/*
 data = {
   greeting, dateLabel, route, mood,
   headline, sub,                 // big statement + one line under it
   code, hi, lo, feels, uv,
   pm: { now, max, maxAt, advice },
   rain: { max, startLabel, hours: [{h, p}] },   // h = 0..23
   slots: [{ label, time, code, t, p, pm }],     // 3 moments
   footer
 }
*/
export function buildSVG(d) {
  const [g1, g2, acc] = THEMES[d.mood] || THEMES.clear;
  const pmL = pmLevel(d.pm.max);
  const rainHot = d.rain.max >= 50;
  const rainC = rainHot ? '#6FC3FF' : '#A9C8EE';

  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080" viewBox="0 0 1080 1080">
<defs>
 <linearGradient id="bg" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="${g1}"/><stop offset="1" stop-color="${g2}"/></linearGradient>
 <radialGradient id="halo" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${acc}" stop-opacity=".55"/><stop offset="1" stop-color="${acc}" stop-opacity="0"/></radialGradient>
 <clipPath id="tclip"><circle cx="200" cy="300" r="150"/></clipPath>
 <linearGradient id="rainbar" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#3E7BD6"/><stop offset="1" stop-color="#8FD6FF"/></linearGradient>
</defs>
<rect width="1080" height="1080" fill="url(#bg)"/>
${sparkles(d.hi * 7 + d.pm.max, acc)}
`;

  // top line
  s += T(60, 92, d.greeting, 34, { w: 500, c: acc });
  { const x = 60 + d.greeting.length * 19 + 22, y = 80, k = 13; s += `<path d="M${x} ${y-k} Q${x} ${y} ${x+k} ${y} Q${x} ${y} ${x} ${y+k} Q${x} ${y} ${x-k} ${y} Q${x} ${y} ${x} ${y-k}Z" fill="${acc}"/>`; }
  s += T(1020, 92, d.dateLabel, 30, { a: 'end', o: 0.75 });

  // hero: Titan + headline
  s += `<circle cx="200" cy="300" r="205" fill="url(#halo)"/>`;
  s += `<g clip-path="url(#tclip)">${titan(d.mood, 50, 150, 300)}</g>`;
  s += `<circle cx="200" cy="300" r="150" fill="none" stroke="${acc}" stroke-opacity=".7" stroke-width="5"/>`;

  s += T(400, 228, d.headline, 64, { w: 600 });
  if (d.sub) s += T(400, 290, d.sub, 34, { o: 0.85 });
  s += icon(skyIcon(d.code), 398, 330, 92, '#fff');
  s += T(510, 412, `${d.hi}°`, 96, { w: 600 });
  s += T(700, 372, `ต่ำสุด ${d.lo}°`, 30, { o: 0.8 });
  s += T(700, 414, `รู้สึกเหมือน ${d.feels}°${d.uv >= 8 ? ' · UV สูง' : ''}`, 30, { o: 0.8 });

  // two hero tiles: dust + rain
  const ty = 500, th = 300;
  // dust tile
  s += `<rect x="40" y="${ty}" width="490" height="${th}" rx="36" fill="${pmL.c}"/>`;
  s += icon('mask', 70, ty + 34, 70, pmL.ink);
  s += T(158, ty + 84, 'ฝุ่น PM2.5', 36, { w: 500, c: pmL.ink });
  s += T(70, ty + 196, String(Math.round(d.pm.max)), 120, { w: 600, c: pmL.ink });
  s += T(70, ty + 244, pmL.name + (d.pm.maxAt ? ` · สูงสุด ${d.pm.maxAt}` : ''), 30, { w: 500, c: pmL.ink });
  s += T(70, ty + 280, d.pm.advice, 28, { c: pmL.ink, o: 0.85 });

  // rain tile
  s += `<rect x="550" y="${ty}" width="490" height="${th}" rx="36" fill="#ffffff" fill-opacity=".1" stroke="${rainC}" stroke-opacity=".6" stroke-width="3"/>`;
  s += icon('drop', 580, ty + 34, 66, rainC);
  s += T(664, ty + 84, 'โอกาสฝน', 36, { w: 500 });
  s += T(580, ty + 186, `${d.rain.max}%`, 110, { w: 600, c: rainHot ? '#8FD6FF' : '#fff' });
  if (d.rain.startLabel) {
    { const pw = d.rain.startLabel.length * 11 + 28; s += `<rect x="${1010 - pw}" y="${ty + 52}" width="${pw}" height="46" rx="23" fill="#fff" fill-opacity=".14"/>`; }
    s += T(1010 - 14, ty + 84, d.rain.startLabel, 26, { a: 'end', w: 500 });
  }
  // mini hourly chart 06..21
  const hrs = d.rain.hours.filter(h => h.h >= 6 && h.h <= 21);
  const bx = 580, by = ty + 270, bw = 24, gap = 2, bh = 64;
  hrs.forEach((h, i) => {
    const hh = Math.max(4, (h.p / 100) * bh);
    s += `<rect x="${bx + i * (bw + gap)}" y="${by - hh}" width="${bw}" height="${hh}" rx="5" fill="url(#rainbar)" opacity="${h.p >= 40 ? 1 : 0.45}"/>`;
  });
  [6, 12, 17, 21].forEach(H => {
    const i = hrs.findIndex(h => h.h === H);
    if (i >= 0) s += T(bx + i * (bw + gap) + bw / 2, by + 26, String(H).padStart(2, '0'), 20, { a: 'middle', o: 0.6 });
  });

  // timeline strip
  const sy = 830;
  s += `<rect x="40" y="${sy}" width="1000" height="170" rx="36" fill="#000" fill-opacity=".22"/>`;
  const cw = 1000 / d.slots.length;
  d.slots.forEach((sl, i) => {
    const cx = 40 + cw * i + cw / 2;
    if (i) s += `<path d="M${40 + cw * i} ${sy + 30} V${sy + 140}" stroke="#fff" stroke-opacity=".15" stroke-width="2"/>`;
    s += T(cx, sy + 46, `${sl.time} ${sl.label}`, 26, { a: 'middle', o: 0.8 });
    s += icon(skyIcon(sl.code), cx - 92, sy + 62, 64, '#fff');
    s += T(cx - 18, sy + 112, `${sl.t}°`, 50, { w: 600 });
    const L = pmLevel(sl.pm);
    s += `<circle cx="${cx - 76}" cy="${sy + 148}" r="9" fill="${L.c}"/>`;
    s += T(cx - 60, sy + 156, `ฝุ่น ${Math.round(sl.pm)}`, 22, { o: 0.85 });
    s += icon('drop', cx + 18, sy + 134, 24, sl.p >= 50 ? '#8FD6FF' : '#A9C8EE');
    s += T(cx + 46, sy + 156, `ฝน ${sl.p}%`, 22, { o: 0.85 });
  });

  s += T(540, 1052, d.footer || 'Akard · น้อง Titan', 22, { a: 'middle', o: 0.45 });
  s += '</svg>';
  return s;
}

export function renderPNG(d) {
  const svg = buildSVG(d);
  const r = new Resvg(svg, {
    font: {
      fontFiles: ['Regular', 'Medium', 'SemiBold'].map(w => join(HERE, `Prompt-${w}.ttf`)),
      loadSystemFonts: false,
      defaultFontFamily: 'Prompt',
    },
    fitTo: { mode: 'width', value: 1080 },
  });
  return r.render().asPng();
}
