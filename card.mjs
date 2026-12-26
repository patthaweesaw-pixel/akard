// Akard push card: 1080x1080 SVG with the 3D Titan scene, rendered to PNG with resvg.
import { Resvg } from '@resvg/resvg-js';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
// resvg misplaces sara am after a tone mark: split it and put the ring first
const esc = s => String(s).replace(/([\u0E48-\u0E4B]?)\u0E33/g, '\u0E4D$1\u0E32').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const data = f => { const p = join(HERE, f); return existsSync(p) ? `data:image/${f.endsWith('.jpg') ? 'jpeg' : 'png'};base64,${readFileSync(p).toString('base64')}` : null; };
const img = (f, x, y, w, h) => { const d = data(f); return d ? `<image x="${x}" y="${y}" width="${w}" height="${h}" href="${d}"/>` : ''; };

// Thai PM2.5 bands / US AQI bands: fill, ink, name
export const pmLevel = v => v > 75 ? ['#F2647D', '#FFFFFF', 'กระทบสุขภาพ'] : v > 37.5 ? ['#FF9A45', '#3F1E00', 'เกินเกณฑ์'] : v > 25 ? ['#F3CF4B', '#3E3000', 'ปานกลาง'] : v > 15 ? ['#5CCB8E', '#05371F', 'ดี'] : ['#7CCBF7', '#062F52', 'ดีมาก'];
const aqLevel = v => v > 200 ? ['#A63A78', '#FFFFFF', 'แย่มาก'] : v > 150 ? ['#D93A5B', '#FFFFFF', 'กระทบสุขภาพ'] : v > 100 ? ['#FF9A45', '#3F1E00', 'เริ่มกระทบ'] : v > 50 ? ['#F3CF4B', '#3E3000', 'ปานกลาง'] : ['#5CCB8E', '#05371F', 'อากาศดี'];

const ICON = {
  drop: c => `<path d="M50 8 C50 8 18 46 18 64 A32 32 0 0 0 82 64 C82 46 50 8 50 8Z" fill="${c}"/>`,
  sun: c => `<circle cx="50" cy="50" r="22" fill="${c}"/>` + [0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M50 14 V4" transform="rotate(${a} 50 50)" stroke="${c}" stroke-width="8" stroke-linecap="round"/>`).join(''),
  cloud: c => `<path d="M26 76 A18 18 0 0 1 24 40 A24 24 0 0 1 70 34 A20 20 0 0 1 76 76 Z" fill="${c}"/>`,
  rain: c => `<path d="M26 60 A16 16 0 0 1 24 28 A22 22 0 0 1 66 22 A18 18 0 0 1 72 60 Z" fill="${c}"/><path d="M34 70 l-6 16 M52 70 l-6 16 M70 70 l-6 16" stroke="#3D8BE0" stroke-width="7" stroke-linecap="round"/>`,
  storm: c => `<path d="M26 58 A16 16 0 0 1 24 26 A22 22 0 0 1 66 20 A18 18 0 0 1 72 58 Z" fill="${c}"/><path d="M52 56 L38 78 H52 L44 98 L68 70 H54 L62 56Z" fill="#F2A900"/>`,
};
const icon = (n, x, y, size, c) => `<g transform="translate(${x} ${y}) scale(${size / 100})">${ICON[n](c)}</g>`;
export const skyIcon = c => c >= 95 ? 'storm' : c >= 51 ? 'rain' : c >= 2 ? 'cloud' : 'sun';

const T = (x, y, t, size, o = {}) => `<text x="${x}" y="${y}" font-family="Prompt" font-size="${size}" font-weight="${o.w || 400}" fill="${o.c || '#10234F'}"${o.a ? ` text-anchor="${o.a}"` : ''}>${esc(t)}</text>`;
// text with a soft outline, for words that sit on the picture
const H = (x, y, t, size, o) => `<text x="${x}" y="${y}" font-family="Prompt" font-size="${size}" font-weight="${o.w || 400}" fill="none" stroke="${o.halo}" stroke-opacity=".5" stroke-width="${Math.max(6, size * .16)}" stroke-linejoin="round">${esc(t)}</text>` + T(x, y, t, size, o);
// Thai marks above and below take no width
const wide = s => [...s].filter(c => !/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/.test(c)).length;
function wrap(s, max) { const out = ['']; for (const w of s.split(' ')) { const cur = out.at(-1), n = cur ? cur + ' ' + w : w; if (cur && wide(n) > max) out.push(w); else out[out.length - 1] = n; } if (out.length > 1 && wide(out.at(-1)) < 4) { const l = out.pop(); out[out.length - 1] += ' ' + l; } return out; }

/*
 d = { mode, greeting, dateLabel, scene: 'clear'|'rain'|'dust', mask: 'n95'|'gas'|null, hat, storm,
       headline, sub, hi, lo, feels, place,
       air: { real, aqi, pm, time }, rain: { max, label, hours:[{h,p}] },
       slots: [{ label, time, code, t, p }], footer }
*/
export function buildSVG(d) {
  const base = d.mode === 'evening' ? 'dusk' : 'dawn', bg = `card-${base}${d.scene === 'clear' ? '' : '-' + d.scene}.jpg`;
  const lightInk = d.scene === 'rain' || (d.mode === 'evening' && d.scene === 'dust'), ink = lightInk ? '#FFFFFF' : d.mode === 'evening' ? '#33113F' : '#3A1F47', halo = lightInk ? '#1B2540' : '#FFFFFF';
  const cx = 510, cy = 34;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080" viewBox="0 0 1080 1080"><defs>
<radialGradient id="glow"><stop offset="0" stop-color="#FFF6D0"/><stop offset=".18" stop-color="#FFD873" stop-opacity=".9"/><stop offset="1" stop-color="#FFB52E" stop-opacity="0"/></radialGradient>
<radialGradient id="bub" cx=".5" cy=".5" r=".5"><stop offset=".84" stop-color="#BFE6FF" stop-opacity="0"/><stop offset=".95" stop-color="#C9ECFF" stop-opacity=".5"/><stop offset=".985" stop-color="#FFFFFF" stop-opacity=".95"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>
<linearGradient id="rib" x1="0" x2="1"><stop offset="0" stop-color="#FFD873" stop-opacity="0"/><stop offset=".3" stop-color="#FFE9A8"/><stop offset=".75" stop-color="#FFD35C"/><stop offset="1" stop-color="#FFD35C" stop-opacity="0"/></linearGradient>
</defs><rect width="1080" height="1080" fill="#FFFFFF"/>${img(bg, 0, 0, 1080, 620)}`;
  if (d.scene === 'rain') { let r = 7; const n = () => ((r = (r * 9301 + 49297) % 233280) / 233280); for (let i = 0; i < 70; i++) { const x = n() * 1120, y = n() * 600, l = 22 + n() * 26; s += `<path d="M${x.toFixed(0)} ${y.toFixed(0)} l${(-l * .22).toFixed(1)} ${l.toFixed(1)}" stroke="#E6F2FF" stroke-opacity="${(.3 + n() * .4).toFixed(2)}" stroke-width="3" stroke-linecap="round"/>`; } }
  s += img('card-titan.png', cx, cy, 625, 750);
  if (d.mask) s += img(`card-${d.mask}.png`, cx, cy, 625, 750);
  if (d.hat) s += img(`card-${d.hat}.png`, cx, cy, 625, 750);
  const wx = cx + 48, wy = cy + 325; // wand tip
  s += `<circle cx="${wx}" cy="${wy}" r="70" fill="url(#glow)"/><path d="M${wx} ${wy - 46} L${wx + 7} ${wy - 7} L${wx + 46} ${wy} L${wx + 7} ${wy + 7} L${wx} ${wy + 46} L${wx - 7} ${wy + 7} L${wx - 46} ${wy} L${wx - 7} ${wy - 7}Z" fill="#FFFDF0"/>`;
  if (d.scene === 'rain') s += `<circle cx="806" cy="330" r="308" fill="url(#bub)"/>`;
  else s += `<path d="M470 470 C620 590 900 590 1080 470" fill="none" stroke="url(#rib)" stroke-opacity=".32" stroke-width="28"/><path d="M470 470 C620 590 900 590 1080 470" fill="none" stroke="url(#rib)" stroke-width="9"/>`;
  // words on the sky
  s += H(48, 82, `${d.greeting} · ${d.dateLabel}`, 29, { w: 500, c: ink, halo });
  const L = wrap(d.headline, 13), fs = L.length > 2 ? 48 : 58; let y = 82 + fs * 1.3;
  for (const l of L) { s += H(46, y, l, fs, { w: 600, c: ink, halo }); y += fs * 1.24; }
  if (d.sub) for (const l of wrap(d.sub, 27)) { s += H(48, y - 12, l, 29, { w: 500, c: ink, halo }); y += 38; }

  // sheet
  s += `<path d="M0 640 V604 Q0 560 48 560 H1032 Q1080 560 1080 604 V1080 H0Z" fill="#FFFFFF"/>`;
  // dust: AQI and PM2.5 side by side
  const top = 588, a = d.air, two = a.aqi != null, P = pmLevel(a.pm ?? 0), box = (x, w, C, label, unit, v) =>
    `<rect x="${x}" y="${top}" width="${w}" height="226" rx="36" fill="${C[0]}"/>` + T(x + 28, top + 52, label, 32, { w: 600, c: C[1] }) + (unit ? T(x + w - 22, top + 51, unit, 21, { c: C[1], a: 'end' }) : '') + T(x + 26, top + 160, v, 112, { w: 600, c: C[1] }) + T(x + 28, top + 203, C[2], 30, { w: 600, c: C[1] });
  if (two) { s += box(36, 316, P, 'PM2.5', 'มคก./ลบ.ม.', a.pm ?? '-'); s += box(368, 292, aqLevel(a.aqi), 'ฝุ่น AQI', '', a.aqi); }
  else s += box(36, 624, P, 'PM2.5 สูงสุด', 'มคก./ลบ.ม.', a.pm ?? '-');
  // rain
  const wet = d.rain.max >= 50;
  s += `<rect x="676" y="${top}" width="368" height="226" rx="36" fill="#DCEBFB"/>` + T(704, top + 52, 'ฝน', 32, { w: 600 }) + T(1020, top + 51, d.rain.label, 24, { c: '#44567E', a: 'end' }) + T(702, top + 138, `${d.rain.max}%`, 84, { w: 600, c: '#1D5FD0' });
  const hrs = d.rain.hours.filter(h => h.h >= 6 && h.h <= 21);
  hrs.forEach((h, i) => { const hh = Math.max(5, h.p * .5); s += `<rect x="${704 + i * 20}" y="${top + 206 - hh}" width="15" height="${hh}" rx="5" fill="${h.p >= 50 ? '#1D5FD0' : '#A9C9EE'}"/>`; });
  s += T(36 + 4, 852, a.note, 24, { c: '#52617F' });
  s += T(1044, 852, `${d.lo}–${d.hi}° · รู้สึกเหมือน ${d.feels}°`, 24, { c: '#52617F', a: 'end' });
  // the day's stops
  s += `<path d="M150 926 H930" stroke="#DCE6F4" stroke-width="5"/>`;
  const cw = 1008 / d.slots.length;
  d.slots.forEach((sl, i) => {
    const x = 36 + cw * i + cw / 2;
    s += `<circle cx="${x}" cy="926" r="38" fill="#164AA8"/>` + icon(skyIcon(sl.code), x - 25, 901, 50, '#FFFFFF') + T(x, 1004, `${sl.time} ${sl.label}`, 26, { a: 'middle', w: 600 }) + T(x, 1042, `${sl.t}° · ฝน ${sl.p}%`, 25, { a: 'middle', c: sl.p >= 50 ? '#1D5FD0' : '#52617F', w: sl.p >= 50 ? 600 : 400 });
  });
  if (d.footer) s += T(1064, 1072, d.footer, 17, { a: 'end', c: '#8A97B0' });
  return s + '</svg>';
}

export function renderPNG(d) {
  return new Resvg(buildSVG(d), { font: { fontFiles: ['Regular', 'Medium', 'SemiBold'].map(w => join(HERE, `Prompt-${w}.ttf`)), loadSystemFonts: false, defaultFontFamily: 'Prompt' }, fitTo: { mode: 'width', value: 1080 } }).render().asPng();
}
