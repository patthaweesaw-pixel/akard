// อ่านสถานที่และเวลาจาก GitHub secret ชื่อ AKARD_CFG (รหัสเดียวกับที่วางในแอป)
// ห้ามเขียนสถานที่ เวลา หรือชื่อช่องแจ้งเตือนลงไฟล์ และห้ามพิมพ์ออก log เพราะ repo นี้เป็นสาธารณะ
const m = /AK1\.([\w-]+)/.exec(process.env.AKARD_CFG || '');
if (!m) { console.error('ยังไม่ได้ใส่ secret AKARD_CFG หรือรหัสไม่ถูกต้อง'); process.exit(1); }
let c; try { c = JSON.parse(Buffer.from(m[1], 'base64url').toString('utf8')); } catch { console.error('อ่าน AKARD_CFG ไม่ได้'); process.exit(1); }
export const CFG = c;
export const PLACES = Object.fromEntries(c.places.map(p => [p.id, p]));
