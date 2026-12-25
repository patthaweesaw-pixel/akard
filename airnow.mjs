// ค่าอากาศ "ตอนนี้" จาก AirVisual (IQAir) แบบฟรี: ได้ US AQI + มลพิษหลัก ระดับเมือง
// ต้องมี secret ชื่อ IQAIR_KEY ใน GitHub (ห้ามเขียน key ลงไฟล์)
import { PLACES } from './config.mjs';
export async function airNow(p, key = process.env.IQAIR_KEY) {
  if (!key) return null;
  const { lat, lon } = PLACES[p];
  try {
    const r = await fetch(`https://api.airvisual.com/v2/nearest_city?lat=${lat}&lon=${lon}&key=${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(15000) });
    const j = await r.json(), q = j?.data?.current?.pollution;
    if (j.status !== 'success' || !Number.isFinite(q?.aqius)) { console.error('airvisual', r.status, String(j?.data?.message || j.status).slice(0, 60)); return null; }
    return { aqi: q.aqius, main: q.mainus, ts: q.ts };
  } catch (e) { console.error('airvisual', e.name); return null; } // ไม่พิมพ์ URL เพราะมี key
}

// US AQI -> PM2.5 (µg/m³) ตามเกณฑ์ EPA 2024 ที่ AirVisual ใช้ · ใช้ได้เมื่อมลพิษหลักคือ PM2.5
export const aqiToPm = a => { const T = [[0, 50, 0, 9], [51, 100, 9.1, 35.4], [101, 150, 35.5, 55.4], [151, 200, 55.5, 125.4], [201, 300, 125.5, 225.4], [301, 500, 225.5, 325.4]], b = T.find(r => a <= r[1]) || T[5]; return b[2] + (Math.min(a, 500) - b[0]) / (b[1] - b[0]) * (b[3] - b[2]); };
