// เขียน air-now.json ให้แอปอ่าน (รันทุกชั่วโมงโดย airnow.yml)
import { writeFileSync } from 'node:fs';
import { airNow } from './airnow.mjs';
import { PLACES } from './config.mjs';
if (!process.env.IQAIR_KEY) { console.error('ยังไม่ได้ใส่ secret IQAIR_KEY'); process.exit(1); }
const places = {};
for (const p of Object.keys(PLACES)) { const a = await airNow(p); if (a) places[p] = a; }
if (!Object.keys(places).length) process.exit(1);
writeFileSync(process.env.OUT || 'air-now.json', JSON.stringify({ at: new Date().toISOString(), places }));
console.log('saved', Object.keys(places).length);
