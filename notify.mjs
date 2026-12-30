// Akard · ส่งแจ้งเตือนอากาศเข้าแอป ntfy (รันโดย GitHub Actions)
// MODE=morning | evening (ถ้าไม่ระบุ ดูจากเวลาไทย: ก่อนเที่ยง = morning)
import { airNow, aqiToPm } from './airnow.mjs';
import { CFG, PLACES } from './config.mjs';
const TOPIC = process.env.NTFY_TOPIC || '';
if (!/^[\w-]{8,64}$/.test(TOPIC)) { console.error('ยังไม่ได้ใส่ secret NTFY_TOPIC'); process.exit(1); }
const APP = 'https://patthaweesaw-pixel.github.io/akard/';
// a = บ้าน, b = ที่ทำงาน · จุดแวะแต่ละวันมาจาก CFG.am / CFG.pm: [เวลา, รหัสสถานที่, ข้อความ]
const HOME = CFG.places[0].id, WORK = (CFG.places[1] ?? CFG.places[0]).id;
const hr = t => +t.slice(0, 2);
const POL = { p2: 'PM2.5', p1: 'PM10', o3: 'โอโซน', n2: 'NO₂', s2: 'SO₂', co: 'CO' };
const DRY = process.env.DRY_RUN === '1';

const bkkNow = () => new Date(Date.now() + 7 * 3600e3); // ใช้ getUTC* เป็นเวลาไทย
const ymd = d => d.toISOString().slice(0, 10);
const r0 = Math.round;
const band = v => v == null ? 'ไม่มีข้อมูล' : v > 75 ? 'มีผลต่อสุขภาพ' : v > 37.5 ? 'เริ่มมีผล' : v > 25 ? 'ปานกลาง' : 'ดี';
function heatIndex(t, rh) { if (t < 27) return t; const F = t * 9 / 5 + 32; const H = -42.379 + 2.04901523 * F + 10.14333127 * rh - .22475541 * F * rh - .00683783 * F * F - .05481717 * rh * rh + .00122874 * F * F * rh + .00085282 * F * rh * rh - .00000199 * F * F * rh * rh; return (H - 32) * 5 / 9; }

// Open-Meteo ล่มเป็นช่วงสั้นๆ ได้: ลองซ้ำห่างขึ้นเรื่อยๆ รวมไม่เกินราว 3.5 นาที (งานใน GitHub จำกัด 5 นาที)
const WAIT = [3, 10, 20, 40, 60];
async function getJSON(url, tries = WAIT.length + 1) {
  let why = '';
  for (let k = 0; k < tries; k++) {
    try { const r = await fetch(url, { headers: { 'User-Agent': 'akard-notify' }, signal: AbortSignal.timeout(15000) }); if (r.ok) return await r.json(); why = r.status; } catch (e) { why = e.name; }
    console.error('retry', k + 1, new URL(url).host, why);
    if (k < tries - 1) await new Promise(r => setTimeout(r, WAIT[k] * 1000));
  }
  throw new Error(`fetch failed (${why}): ` + url.split('?')[0]);
}

async function place(p) {
  const { lat, lon } = PLACES[p];
  const W = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,precipitation,weather_code&hourly=temperature_2m,precipitation_probability,relative_humidity_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,weather_code&minutely_15=precipitation&timezone=Asia%2FBangkok&past_days=3&forecast_days=2`);
  let A = null;
  try { A = await getJSON(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=pm2_5&hourly=pm2_5&timezone=Asia%2FBangkok&forecast_days=2`, 3); } catch (e) { }
  const H = W.hourly, D = W.daily, today = ymd(bkkNow()), di = Math.max(0, D.time.indexOf(today));
  const at = (h, day = today) => { const t = `${day}T${String(h).padStart(2, '0')}:00`; const k = H.time.indexOf(t); const a = A ? A.hourly.time.indexOf(t) : -1; return k < 0 ? null : { t: r0(H.temperature_2m[k]), p: H.precipitation_probability[k], rh: H.relative_humidity_2m[k], code: H.weather_code[k], pm: a < 0 ? null : r0(A.hourly.pm2_5[a]) }; };
  const range = (h0, h1, day = today) => { const o = []; for (let h = h0; h <= h1; h++) { const x = at(h, day); if (x) o.push({ h, ...x }); } return o; };
  // ฝนใน 2 ชม. จากข้อมูลราย 15 นาที
  let soon = null; const M = W.minutely_15;
  if (M) { const nowS = W.current.time.slice(0, 16); let m = M.time.findIndex(t => t >= nowS); if (m >= 0) { const k = M.precipitation.slice(m, m + 9).findIndex(v => v >= 0.1); if (k >= 0) soon = k === 0 ? 0 : k * 15; } }
  const prevMin = di >= 3 ? (D.temperature_2m_min[di - 1] + D.temperature_2m_min[di - 2] + D.temperature_2m_min[di - 3]) / 3 : null;
  const cold = prevMin != null && prevMin - D.temperature_2m_min[di] >= 3.5 && D.temperature_2m_min[di] <= 22 ? { min: r0(D.temperature_2m_min[di]), drop: r0(prevMin - D.temperature_2m_min[di]) } : null;
  return { p, name: PLACES[p].name, code: W.current.weather_code ?? D.weather_code[di], cur: W.current, pmNow: A?.current?.pm2_5 != null ? r0(A.current.pm2_5) : null, dcode: D.weather_code[di], hi: r0(D.temperature_2m_max[di]), lo: r0(D.temperature_2m_min[di]), rainMax: D.precipitation_probability_max[di], uvMax: D.uv_index_max[di], at, range, soon, cold };
}

async function water() {
  try {
    const t = ymd(bkkNow()), y = ymd(new Date(bkkNow() - 2 * 864e5));
    const j = await getJSON(`https://api-v3.thaiwater.net/api/v1/thaiwater30/public/waterlevel_graph?station_type=tele_waterlevel&station_id=2744&start_date=${y}&end_date=${t}`, 2);
    const q = j.data.graph_data.filter(x => x.discharge != null);
    if (!q.length) return null;
    const now = +q.at(-1).discharge, before = +(q[Math.max(0, q.length - 25)].discharge);
    return { now, diff: now - before };
  } catch (e) { return null; }
}

const fmtWindow = rows => { const wet = rows.filter(x => x.p >= 50); if (!wet.length) return ''; const h = wet[0].h; return h < 12 ? ' ช่วงเช้า' : h < 16 ? ' ช่วงบ่าย' : ' ช่วงเย็น'; };
const dot = v => v == null ? '⚪' : v > 75 ? '🔴' : v > 37.5 ? '🟠' : v > 25 ? '🟡' : '🟢';
// วัดจาก PM2.5 อย่างเดียว (เกณฑ์เดียวกับในแอป): ไม่เกิน 30 ไม่ใส่ · เกิน 30 = N95 · เกิน 50 = หน้ากากกันแก๊ส
const maskFor = pm => pm > 50 ? 'gas' : pm > 30 ? 'n95' : null;
const midWord = pm => pm > 37.5 ? 'ฝุ่นเริ่มเยอะ' : 'ฝุ่นปานกลาง';
const realPm = a => a && a.main === 'p2' ? r0(aqiToPm(a.aqi)) : null;
const sky = c => c >= 95 ? '⛈' : c >= 61 ? '🌧' : c >= 51 ? '🌦' : c >= 2 ? '⛅' : '☀️';
const IMG = () => `${APP}icon-512.png?v=5`;

async function main() {
  const now = bkkNow(), hour = now.getUTCHours();
  const mode = process.env.MODE || (hour < 12 ? 'morning' : 'evening');
  const stops = mode === 'morning' ? CFG.am : CFG.pm;
  const ids = [...new Set([HOME, WORK, ...stops.map(x => x[1])])];
  const [Q, ...got] = await Promise.all([water(), ...ids.map(p => place(p))]);
  const AT = Object.fromEntries(ids.map((p, k) => [p, got[k]])), H = AT[HOME], W = AT[WORK];
  // ค่าตอนนี้จาก AirVisual: เช้าดูที่บ้าน เย็นดูที่ทำงาน (ถ้าเก่าเกิน 4 ชม. ไม่ใช้)
  const spot = mode === 'morning' ? H : W;
  let aq = await airNow(spot.p);
  if (aq && !(Date.now() - new Date(aq.ts) < 4 * 3600e3)) aq = null;
  // PM2.5 ตอนนี้: คำนวณกลับจาก AQI เมื่อ PM2.5 เป็นมลพิษหลัก ไม่งั้นใช้ค่าแบบจำลอง
  const pmReal = realPm(aq);
  const pmShow = pmReal ?? (aq && spot.pmNow != null ? Math.min(spot.pmNow, r0(aqiToPm(aq.aqi))) : spot.pmNow);
  const aqLine = aq ? `😷 ฝุ่นตอนนี้ที่${spot.name} ${dot(pmShow)} PM2.5 ${pmShow ?? '-'} · AQI ${aq.aqi}${aq.main !== 'p2' ? ` (${POL[aq.main] ?? aq.main} เด่น)` : ''}` : null;
  // ค่าฝุ่นของสถานที่อื่นในเส้นทาง (เช่น ที่ทำงานของอีกคน)
  const extra = {};
  for (const p of ids) if (p !== HOME && p !== WORK && mode === 'evening') { const x = await airNow(p); if (x && Date.now() - new Date(x.ts) < 4 * 3600e3) extra[p] = x; }
  const test = process.env.TEST_PREFIX ? ' (ทดสอบ)' : '';
  let title, lines = [], urgent = false, mood = 'clear';
  const waterBad = Q && (Q.now >= 1500 || Q.diff >= 300);
  const waterLine = waterBad ? `🌊 น้ำเจ้าพระยา: เขื่อนระบาย ${Q.now.toLocaleString()} ลบ.ม./วิ${Q.diff >= 300 ? ` ↑${r0(Q.diff)} ใน 24 ชม.` : ''}${Q.now >= 3000 ? ' · วิกฤต' : Q.now >= 2500 ? ' · ใกล้วิกฤต' : Q.now >= 1500 ? ' · เฝ้าระวัง' : ''}` : null;
  const code = H.code;

  if (mode === 'morning') {
    const day = H.range(7, 18), dayW = W.range(7, 18);
    const rainMax = Math.max(...day.map(x => x.p), ...dayW.map(x => x.p));
    const pms = H.range(6, 18).map(x => x.pm).filter(v => v != null);
    const pmMax = Math.max(pmReal ?? 0, ...pms) || null;
    const hiIdx = Math.max(...day.map(x => heatIndex(x.t, x.rh)));
    const rain = rainMax >= 50, dust = maskFor(pmMax) === 'gas', hot = hiIdx >= 41 || H.uvMax >= 9;
    const todo = [];
    if (rain) todo.push(['☔', 'พกร่ม']);
    if (pmMax > 75) todo.push(['😷', 'ฝุ่นหนักมาก เลี่ยงอยู่กลางแจ้ง']); else if (dust) todo.push(['😷', 'ใส่หน้ากาก']);
    else if (maskFor(pmMax)) todo.push(['😷', `${midWord(pmMax)} พก N95 ไว้`]);
    if (H.cold) todo.push(['🧣', 'หยิบเสื้อแขนยาว']);
    if (hot && !rain) todo.push(['🕶', hiIdx >= 42 ? 'ร้อนจัด ดื่มน้ำบ่อยๆ' : 'ทาครีมกันแดด']);
    title = todo.length ? `${todo.map(t => t[0]).join('')} ${todo.map(t => t[1]).join(' + ')}นะเมี้ยว` : '✨ ฟ้าดี ฝุ่นน้อย ลุยได้เลยเมี้ยว!';
    lines.push(`${sky(rainMax >= 50 ? code : Math.min(code, 3))} ${H.lo}° ถึง ${H.hi}° · ฝน ${rainMax}%${fmtWindow([...day, ...dayW])}${aqLine && maskFor(pmShow) === maskFor(pmMax) ? '' : ` · PM2.5 สูงสุด ${dot(pmMax)} ${pmMax ?? '-'}`}`);
    if (aqLine) lines.push(aqLine);
    if (H.cold) lines.push(`🧣 ลมหนาวมาแล้ว! ต่ำสุด ${H.cold.min}° เย็นลง ${H.cold.drop}°`);
    if (waterLine) lines.push(waterLine);
    lines.push(`กดค้างเพื่อดูการ์ดเต็ม ✦${test}`);
    mood = code >= 95 ? 'storm' : rain && dust ? 'raindust' : rain ? 'rain' : dust ? 'dust' : H.cold ? 'cold' : hot ? 'hot' : 'clear';
    urgent = rainMax >= 70 || (pmMax ?? 0) > 75;
  } else {
    const eveW = W.range(16, 19), eveH = H.range(16, 19), eveS = stops.flatMap(([t, p]) => AT[p].range(hr(t), hr(t) + 1));
    const rainMax = Math.max(...eveW.map(x => x.p), ...eveH.map(x => x.p), ...eveS.map(x => x.p));
    const pmMax = Math.max(pmReal ?? 0, ...Object.values(extra).map(a => realPm(a) ?? 0), ...[...eveW, ...eveH, ...eveS].map(x => x.pm ?? 0));
    const rain = rainMax >= 50 || W.soon != null, dust = maskFor(pmMax) === 'gas';
    title = rain && dust ? '☔😷 ขากลับทั้งฝนทั้งฝุ่น กางร่ม + ใส่หน้ากากนะเมี้ยว'
      : rain ? (W.soon != null ? `☔ ฝนจะมาใน ~${W.soon || 0} นาที กางร่มให้พร้อมนะเมี้ยว` : '☔ ขากลับมีฝน กางร่มให้พร้อมนะเมี้ยว')
      : dust ? '😷 ขากลับฝุ่นเยอะ ใส่หน้ากากนะเมี้ยว'
      : maskFor(pmMax) ? `😷 ขากลับ${midWord(pmMax)} ใส่ N95 นะเมี้ยว`
      : '🌙 ขากลับฟ้าโปร่ง ฝุ่นน้อย กลับบ้านสบายๆ นะเมี้ยว';
    if (W.soon === 0) title = `🌧 ฝนตกอยู่ที่${W.name} กางร่มก่อนออกนะเมี้ยว`;
    if (aqLine) lines.push(aqLine);
    for (const [t, p, label] of stops) {
      const x = AT[p].at(hr(t)), a = extra[p];
      lines.push(`${p === HOME ? '🏠' : p === WORK ? '🏢' : '💼'} ${t} ${label} · ฝน ${x?.p ?? '-'}%${realPm(a) != null ? ` · ${dot(realPm(a))} PM2.5 ${realPm(a)}` : a ? ` · AQI ${a.aqi}` : aqLine ? '' : ` · ฝุ่น ${dot(x?.pm)} ${x?.pm ?? '-'}`}`);
    }
    if (waterLine) lines.push(waterLine);
    lines.push(`เดินทางปลอดภัยนะ ✦${test}`);
    mood = code >= 95 ? 'storm' : rain && dust ? 'raindust' : rain ? 'rain' : dust ? 'dust' : 'clear';
    urgent = rainMax >= 70 || W.soon != null;
  }
  const actions = [{ action: 'view', label: 'เปิด Akard', url: APP, clear: true }, { action: 'view', label: waterBad ? 'ดูระดับน้ำ' : 'ดูฝุ่นรอบบ้าน', url: APP + (waterBad ? '#water' : '#dust') }];
  const message = lines.join('\n');
  if (DRY) console.log(title + '\n' + message);

  // ---- การ์ดภาพ ----
  let png = null;
  try {
    const { renderPNG } = await import('./card.mjs');
    // การ์ดโชว์ค่าของที่ที่ฝุ่นแย่สุดในเส้นทาง จะได้ตรงกับคำเตือน
    const [wp, wx] = Object.entries(extra).sort((m, n) => (realPm(n[1]) ?? 0) - (realPm(m[1]) ?? 0))[0] ?? [], worse = maskFor(realPm(wx)) && realPm(wx) > (pmShow ?? 0);
    const air = worse ? { aq: wx, pmReal: realPm(wx), pmShow: realPm(wx), spot: AT[wp] } : { aq, pmReal, pmShow, spot };
    const card = buildCard(mode, H, W, AT, stops, test, { extra, ...air });
    png = renderPNG(card);
    if (DRY) { (await import('node:fs')).writeFileSync(`card-${mode}.png`, png); }
  } catch (e) { console.error('card failed', e.message); }
  if (DRY) return;

  // อัปโหลดการ์ดไปหัวข้อสำรองก่อน แล้วส่งแจ้งเตือนจริงแบบ JSON + ลิงก์รูป (iPhone รับแบบนี้ได้ชัวร์)
  let attach = IMG(mood), filename = `titan-${mood}.png`;
  if (png) {
    try {
      const up = await fetch(`https://ntfy.sh/${TOPIC}-img`, { method: 'PUT', headers: { Filename: 'akard.png' }, body: png });
      const j = await up.json();
      if (up.ok && j.attachment?.url) { attach = j.attachment.url; filename = 'akard.png'; }
      console.log('card upload', up.status);
    } catch (e) { console.error('card upload failed', e.name); }
  }
  const r = await fetch('https://ntfy.sh/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ topic: TOPIC, title, message, priority: urgent ? 5 : 4, click: APP, attach, filename, actions }) });
  console.log('ntfy', r.status);
  if (!r.ok) process.exit(1);
}

const TH_DAY = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัส', 'ศุกร์', 'เสาร์'];
const TH_MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const hh = h => String(h).padStart(2, '0') + ':00';
const when = h => h < 12 ? 'ช่วงเช้า' : h < 15 ? 'ช่วงเที่ยง' : h < 18 ? 'ช่วงบ่าย' : 'ช่วงค่ำ';

// หมวกตามเทศกาล (ตรงกับในแอป)
const festHat = d => { const m = d.getUTCMonth() + 1, x = d.getUTCDate(); return m === 12 && x >= 20 && x <= 26 ? 'santa' : (m === 12 && x >= 30) || (m === 1 && x <= 2) ? 'party' : m === 4 && x >= 12 && x <= 16 ? 'straw' : null; };

function buildCard(mode, H, W, AT, stops, test, air) {
  const now = bkkNow();
  const hours = [];
  for (let h = 0; h < 24; h++) { const a = H.at(h), b = W.at(h); hours.push({ h, p: Math.max(a?.p ?? 0, b?.p ?? 0, ...stops.filter(x => hr(x[0]) === h).map(x => AT[x[1]].at(h)?.p ?? 0)) }); }
  const span = mode === 'morning' ? [6, 21] : [15, 21];
  const inSpan = hours.filter(x => x.h >= span[0] && x.h <= span[1]);
  const rainMax = Math.max(...inSpan.map(x => x.p));
  const first = inSpan.find(x => x.p >= 50);
  const startLabel = first ? `เริ่ม ~${hh(first.h)}` : rainMax < 20 ? 'ไม่มีฝน' : 'ฝนเล็กน้อย';
  const pmRows = (mode === 'morning' ? H.range(6, 18) : [...W.range(16, 19), ...H.range(16, 19), ...stops.flatMap(([t, p]) => AT[p].range(hr(t), hr(t)))]).filter(x => x.pm != null);
  let pmTop = pmRows.reduce((m, x) => (!m || x.pm > m.pm ? x : m), null);
  const pmMax = Math.max(air.pmReal ?? 0, pmTop ? pmTop.pm : (H.pmNow ?? 0));
  // ถ้าช่วงอื่นของวันฝุ่นหนักกว่าตอนนี้ บอกค่าสูงสุดแทน จะได้ตรงกับหน้ากากที่ Titan ใส่
  const nowTxt = air.aq && maskFor(air.pmShow) === maskFor(pmMax) ? `${air.spot.p !== HOME && air.spot.p !== WORK ? air.spot.name : 'ตอนนี้'} PM2.5 ${air.pmShow} · AQI ${air.aq.aqi}` : `PM2.5 สูงสุด ${pmMax} ราว ${hh(pmTop?.h ?? 7)}`;
  const dayRows = H.range(10, 17);
  const feels = r0(Math.max(H.hi, ...dayRows.map(x => heatIndex(x.t, x.rh))));
  const rain = rainMax >= 50, dust = maskFor(pmMax) === 'gas', storm = H.dcode >= 95 || W.dcode >= 95;
  const mid = maskFor(pmMax) === 'n95';
  let headline, sub;
  if (mode === 'morning') {
    if (rain && dust) { headline = 'ทั้งฝนทั้งฝุ่น เตรียมพร้อม'; sub = `ฝน${when(first.h)} · ${nowTxt}`; }
    else if (rain) { headline = storm ? 'มีพายุ พกร่มคันใหญ่นะ' : `${when(first.h).replace('ช่วง', '')}นี้ฝนมา พกร่มนะ`; sub = `ฝนเริ่มราว ${hh(first.h)}${first.h <= 17 && hours[17].p >= 50 ? ' ตอนกลับบ้านเปียกแน่' : ''}`; }
    else if (dust) { headline = pmMax > 75 ? 'ฝุ่นหนักมาก ระวังนะ' : 'ฝุ่นเยอะ ใส่หน้ากากนะ'; sub = nowTxt; }
    else if (H.cold) { headline = 'ลมหนาวมา หยิบเสื้อนะ'; sub = `ต่ำสุด ${H.cold.min}° เย็นลง ${H.cold.drop}° จากเมื่อวาน`; }
    else if (feels >= 41) { headline = 'ร้อนจัด ดื่มน้ำเยอะๆ'; sub = `รู้สึกเหมือน ${feels}° ช่วงบ่าย`; }
    else if (mid) { headline = `${midWord(pmMax)} พก\u00a0N95 นะ`; sub = nowTxt; }
    else { headline = 'ฟ้าดี ฝุ่นน้อย ลุยเลย'; sub = 'วันนี้ไม่ต้องพกร่ม ไม่ต้องใส่หน้ากาก'; }
  } else {
    if (W.soon === 0) { headline = `ฝนตกอยู่ที่${W.name}`; sub = 'กางร่มก่อนออกจากที่ทำงานนะ'; }
    else if (W.soon != null) { headline = `ฝนมาใน ~${W.soon} นาที`; sub = 'เตรียมร่มให้พร้อมก่อนออก'; }
    else if (rain && storm) { headline = 'พายุเข้า รอให้ซาก่อน'; sub = `ฝนหนักราว ${hh(first.h)}`; }
    else if (rain && dust) { headline = 'ขากลับทั้งฝนทั้งฝุ่น'; sub = 'กางร่ม + ใส่หน้ากากนะ'; }
    else if (rain) { headline = 'ขากลับมีฝน กางร่มนะ'; sub = `ฝนราว ${hh(first.h)}`; }
    else if (dust) { headline = 'ขากลับฝุ่นเยอะ ใส่หน้ากากนะ'; sub = nowTxt; }
    else if (mid) { headline = `ขากลับ${midWord(pmMax)} ใส่ N95 นะ`; sub = nowTxt; }
    else { headline = 'กลับบ้านสบายๆ นะ'; sub = 'ฟ้าโปร่ง ฝุ่นน้อย'; }
  }
  const slot = (label, time, src, h) => { const x = src.at(h) || {}; return { label, time, code: x.code ?? H.dcode, t: x.t ?? '-', p: x.p ?? 0 }; };
  const slots = stops.map(([t, p, label]) => slot(label, t, AT[p], hr(t)));
  return {
    mode, greeting: mode === 'morning' ? 'อรุณสวัสดิ์' : 'ก่อนกลับบ้าน',
    dateLabel: `${TH_DAY[now.getUTCDay()]} ${now.getUTCDate()} ${TH_MON[now.getUTCMonth()]}`,
    scene: rain ? 'rain' : dust ? 'dust' : 'clear', mask: maskFor(pmMax), hat: festHat(now) || 'robe',
    headline, sub, hi: H.hi, lo: H.lo, feels,
    air: air.aq ? { aqi: air.aq.aqi, pm: air.pmShow, note: `ฝุ่นที่${air.spot.name} · AirVisual ${new Date(new Date(air.aq.ts).getTime() + 7 * 3600e3).toISOString().slice(11, 16)}` } : { aqi: null, pm: pmMax, note: 'ฝุ่นเป็นค่าพยากรณ์ (Open-Meteo)' },
    rain: { max: rainMax, label: startLabel, hours },
    slots, footer: test ? 'ทดสอบ' : '',
  };
}

// พยากรณ์ดึงไม่ได้จริงๆ: ส่งค่าฝุ่นจาก AirVisual ไปก่อน จะได้รู้ว่าต้องใส่หน้ากากไหม
async function dustOnly() {
  const mode = process.env.MODE || (bkkNow().getUTCHours() < 12 ? 'morning' : 'evening'), p = mode === 'morning' ? HOME : WORK;
  let a = await airNow(p); if (a && !(Date.now() - new Date(a.ts) < 4 * 3600e3)) a = null;
  const pm = realPm(a), m = maskFor(pm);
  const title = pm == null ? 'Titan: วันนี้ดูฟ้าไม่ได้' : m === 'gas' ? `😷 ${pm > 75 ? 'ฝุ่นหนักมาก เลี่ยงอยู่กลางแจ้ง' : 'ฝุ่นเยอะ ใส่หน้ากาก'}นะเมี้ยว` : m ? `😷 ${midWord(pm)} ใส่ N95 นะเมี้ยว` : '✨ ตอนนี้ฝุ่นยังไม่เยอะนะเมี้ยว';
  const message = [a ? `😷 ฝุ่นตอนนี้ที่${PLACES[p].name} ${pm != null ? `${dot(pm)} PM2.5 ${pm} · ` : ''}AQI ${a.aqi}` : null, '⛅ ดึงพยากรณ์ฝนไม่ได้ชั่วคราว แตะเพื่อดูในแอปนะเมี้ยว'].filter(Boolean).join('\n');
  if (DRY) { console.log(title + '\n' + message); return true; }
  const r = await fetch('https://ntfy.sh/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ topic: TOPIC, title, message, priority: pm > 75 ? 5 : 4, click: APP }) });
  console.log('ntfy dust only', r.status); return r.ok;
}

main().catch(async e => {
  console.error('failed:', e.message);
  const ok = await dustOnly().catch(() => false);
  process.exit(ok ? 0 : 1);
});
