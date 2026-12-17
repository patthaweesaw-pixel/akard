// Akard · ส่งแจ้งเตือนอากาศเข้าแอป ntfy (รันโดย GitHub Actions)
// MODE=morning | evening (ถ้าไม่ระบุ ดูจากเวลาไทย: ก่อนเที่ยง = morning)
const TOPIC = process.env.NTFY_TOPIC || 'akard-titan-qm77z98ijhkx';
const APP = 'https://patthaweesaw-pixel.github.io/akard/';
const PLACES = { home: { name: 'ท่าอิฐ', lat: 13.902, lon: 100.482 }, work: { name: 'บ้านใหม่', lat: 13.912, lon: 100.544 } };
const DRY = process.env.DRY_RUN === '1';

const bkkNow = () => new Date(Date.now() + 7 * 3600e3); // ใช้ getUTC* เป็นเวลาไทย
const ymd = d => d.toISOString().slice(0, 10);
const r0 = Math.round;
const band = v => v == null ? 'ไม่มีข้อมูล' : v > 75 ? 'มีผลต่อสุขภาพ' : v > 37.5 ? 'เริ่มมีผล' : v > 25 ? 'ปานกลาง' : 'ดี';
function heatIndex(t, rh) { if (t < 27) return t; const F = t * 9 / 5 + 32; const H = -42.379 + 2.04901523 * F + 10.14333127 * rh - .22475541 * F * rh - .00683783 * F * F - .05481717 * rh * rh + .00122874 * F * F * rh + .00085282 * F * rh * rh - .00000199 * F * F * rh * rh; return (H - 32) * 5 / 9; }

async function getJSON(url, tries = 3) {
  for (let k = 0; k < tries; k++) {
    try { const r = await fetch(url, { headers: { 'User-Agent': 'akard-notify' } }); if (r.ok) return await r.json(); } catch (e) { }
    await new Promise(r => setTimeout(r, 3000 * (k + 1)));
  }
  throw new Error('fetch failed: ' + url.split('?')[0]);
}

async function place(p) {
  const { lat, lon } = PLACES[p];
  const W = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,precipitation,weather_code&hourly=temperature_2m,precipitation_probability,relative_humidity_2m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,weather_code&minutely_15=precipitation&timezone=Asia%2FBangkok&past_days=3&forecast_days=2`);
  let A = null;
  try { A = await getJSON(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=pm2_5&hourly=pm2_5&timezone=Asia%2FBangkok&forecast_days=2`); } catch (e) { }
  const H = W.hourly, D = W.daily, today = ymd(bkkNow()), di = Math.max(0, D.time.indexOf(today));
  const at = (h, day = today) => { const t = `${day}T${String(h).padStart(2, '0')}:00`; const k = H.time.indexOf(t); const a = A ? A.hourly.time.indexOf(t) : -1; return k < 0 ? null : { t: r0(H.temperature_2m[k]), p: H.precipitation_probability[k], rh: H.relative_humidity_2m[k], pm: a < 0 ? null : r0(A.hourly.pm2_5[a]) }; };
  const range = (h0, h1, day = today) => { const o = []; for (let h = h0; h <= h1; h++) { const x = at(h, day); if (x) o.push({ h, ...x }); } return o; };
  // ฝนใน 2 ชม. จากข้อมูลราย 15 นาที
  let soon = null; const M = W.minutely_15;
  if (M) { const nowS = W.current.time.slice(0, 16); let m = M.time.findIndex(t => t >= nowS); if (m >= 0) { const k = M.precipitation.slice(m, m + 9).findIndex(v => v >= 0.1); if (k >= 0) soon = k === 0 ? 0 : k * 15; } }
  const prevMin = di >= 3 ? (D.temperature_2m_min[di - 1] + D.temperature_2m_min[di - 2] + D.temperature_2m_min[di - 3]) / 3 : null;
  const cold = prevMin != null && prevMin - D.temperature_2m_min[di] >= 3.5 && D.temperature_2m_min[di] <= 22 ? { min: r0(D.temperature_2m_min[di]), drop: r0(prevMin - D.temperature_2m_min[di]) } : null;
  return { p, name: PLACES[p].name, code: W.current.weather_code ?? D.weather_code[di], cur: W.current, pmNow: A?.current?.pm2_5 != null ? r0(A.current.pm2_5) : null, hi: r0(D.temperature_2m_max[di]), lo: r0(D.temperature_2m_min[di]), rainMax: D.precipitation_probability_max[di], uvMax: D.uv_index_max[di], at, range, soon, cold };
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
const sky = c => c >= 95 ? '⛈' : c >= 61 ? '🌧' : c >= 51 ? '🌦' : c >= 2 ? '⛅' : '☀️';
const IMG = n => `${APP}titan-${n}.png`;

async function main() {
  const now = bkkNow(), hour = now.getUTCHours();
  const mode = process.env.MODE || (hour < 12 ? 'morning' : 'evening');
  const [H, W, Q] = await Promise.all([place('home'), place('work'), water()]);
  const test = process.env.TEST_PREFIX ? ' (ทดสอบ)' : '';
  let title, lines = [], urgent = false, mood = 'clear';
  const waterBad = Q && (Q.now >= 1500 || Q.diff >= 300);
  const waterLine = waterBad ? `🌊 น้ำเจ้าพระยา: เขื่อนระบาย ${Q.now.toLocaleString()} ลบ.ม./วิ${Q.diff >= 300 ? ` ↑${r0(Q.diff)} ใน 24 ชม.` : ''}${Q.now >= 3000 ? ' · วิกฤต' : Q.now >= 2500 ? ' · ใกล้วิกฤต' : Q.now >= 1500 ? ' · เฝ้าระวัง' : ''}` : null;
  const code = H.code;

  if (mode === 'morning') {
    const day = H.range(7, 18), dayW = W.range(7, 18);
    const rainMax = Math.max(...day.map(x => x.p), ...dayW.map(x => x.p));
    const pms = [H.pmNow, H.at(7)?.pm, H.at(17)?.pm, W.at(17)?.pm].filter(v => v != null);
    const pmMax = pms.length ? Math.max(...pms) : null;
    const hiIdx = Math.max(...day.map(x => heatIndex(x.t, x.rh)));
    const rain = rainMax >= 50, dust = pmMax != null && pmMax > 37.5, hot = hiIdx >= 41 || H.uvMax >= 9;
    const todo = [];
    if (rain) todo.push(['☔', 'พกร่ม']);
    if (pmMax > 75) todo.push(['😷', 'ฝุ่นหนักมาก เลี่ยงอยู่กลางแจ้ง']); else if (dust) todo.push(['😷', 'ใส่หน้ากาก']);
    if (H.cold) todo.push(['🧣', 'หยิบเสื้อแขนยาว']);
    if (hot && !rain) todo.push(['🕶', hiIdx >= 42 ? 'ร้อนจัด ดื่มน้ำบ่อยๆ' : 'ทาครีมกันแดด']);
    title = todo.length ? `${todo.map(t => t[0]).join('')} ${todo.map(t => t[1]).join(' + ')}นะเมี้ยว` : '✨ ฟ้าดี ฝุ่นน้อย ลุยได้เลยเมี้ยว!';
    lines.push(`${sky(code)} ${H.lo}–${H.hi}° · ฝน ${rainMax}%${fmtWindow([...day, ...dayW])} · ฝุ่น ${dot(H.pmNow)} ${H.pmNow ?? '-'}`);
    const a7 = H.at(7), a17 = W.at(17);
    if (a7) lines.push(`🚶 ออกบ้าน 07:00 · ${a7.t}° · ฝุ่น ${dot(a7.pm)} ${a7.pm ?? '-'}`);
    if (a17) lines.push(`🏠 กลับบ้าน 17:00 · ${a17.t}° · ฝน ${a17.p}%`);
    if (H.cold) lines.push(`🧣 ลมหนาวมาแล้ว! ต่ำสุด ${H.cold.min}° เย็นลง ${H.cold.drop}°`);
    if (waterLine) lines.push(waterLine);
    lines.push(`— Titan ✦ อรุณสวัสดิ์เมี้ยว${test}`);
    mood = code >= 95 ? 'storm' : rain && dust ? 'raindust' : rain ? 'rain' : dust ? 'dust' : H.cold ? 'cold' : hot ? 'hot' : 'clear';
    urgent = rainMax >= 70 || (pmMax ?? 0) > 75;
  } else {
    const eveW = W.range(16, 19), eveH = H.range(16, 19);
    const rainMax = Math.max(...eveW.map(x => x.p), ...eveH.map(x => x.p));
    const pmMax = Math.max(...[...eveW, ...eveH].map(x => x.pm ?? 0));
    const rain = rainMax >= 50 || W.soon != null, dust = pmMax > 37.5;
    title = rain && dust ? '☔😷 ขากลับทั้งฝนทั้งฝุ่น กางร่ม + ใส่หน้ากากนะเมี้ยว'
      : rain ? (W.soon != null ? `☔ ฝนจะมาใน ~${W.soon || 0} นาที กางร่มให้พร้อมนะเมี้ยว` : '☔ ขากลับมีฝน กางร่มให้พร้อมนะเมี้ยว')
      : dust ? '😷 ขากลับฝุ่นเยอะ ใส่หน้ากากนะเมี้ยว'
      : '🌙 ขากลับฟ้าโปร่ง ฝุ่นน้อย กลับบ้านสบายๆ นะเมี้ยว';
    if (W.soon === 0) title = '🌧 ฝนตกอยู่ที่บ้านใหม่ กางร่มก่อนออกนะเมี้ยว';
    const w17 = W.at(17), h18 = H.at(18);
    lines.push(`🏢 ออกจากที่ทำงาน 17:00 · ฝน ${w17?.p ?? '-'}% · ฝุ่น ${dot(w17?.pm)} ${w17?.pm ?? '-'}`);
    lines.push(`🏠 ถึงท่าอิฐ 18:00 · ฝน ${h18?.p ?? '-'}% · ฝุ่น ${dot(h18?.pm)} ${h18?.pm ?? '-'}`);
    if (waterLine) lines.push(waterLine);
    lines.push(`— Titan ✦ เดินทางปลอดภัยนะ${test}`);
    mood = code >= 95 ? 'storm' : rain && dust ? 'raindust' : rain ? 'rain' : dust ? 'dust' : 'clear';
    urgent = rainMax >= 70 || W.soon != null;
  }
  if (test) title = title;
  const actions = [{ action: 'view', label: 'เปิด Akard', url: APP, clear: true }, { action: 'view', label: waterBad ? 'ดูระดับน้ำ' : 'ดูฝุ่นรอบบ้าน', url: APP + (waterBad ? '#water' : '#dust') }];
  const msg = { topic: TOPIC, title, message: lines.join('\n'), priority: urgent ? 4 : 3, click: APP, attach: IMG(mood), filename: `titan-${mood}.png`, actions };
  console.log(JSON.stringify(msg, null, 2));
  if (DRY) return;
  const r = await fetch('https://ntfy.sh/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(msg) });
  console.log('ntfy', r.status, await r.text());
  if (!r.ok) process.exit(1);
}

main().catch(async e => {
  console.error(e);
  if (!DRY) await fetch('https://ntfy.sh/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ topic: TOPIC, title: 'Titan: วันนี้ดูฟ้าไม่ได้', message: 'ดึงข้อมูลอากาศไม่สำเร็จ แตะเพื่อเปิดแอป Akard ดูเองนะเมี้ยว', tags: ['cat'], click: APP }) }).catch(() => { });
  process.exit(1);
});
