/* Akard 3D scene: castle, sky, magic and Titan. Drawn on canvas layers, paused when off screen. */
const RIG={"piv":{"head":[231.73,323.48],"armL":[180.31,380.56],"tail":[328.69,476.71],"tag":[231.68,350.15],"body":[240.0,520.78],"tip":[36.99,249.53]},"art":{"head":[0,0,678,636,59.0,40.0],"body":[682,0,586,532,94.0,282.0],"tail":[0,640,304,488,311.0,292.0],"armL":[308,640,354,420,29.0,242.0],"lid0":[666,640,366,164,136.0,179.0],"lid1":[1036,640,366,164,136.0,179.0],"lid2":[0,1132,366,164,136.0,179.0],"lid3":[370,1132,366,164,136.0,179.0],"tag":[740,1132,130,156,198.0,344.0]},"hat":{"santa":[156.0,21.0,208.0,148.0],"wizard":[155.0,23.0,181.0,133.0],"party":[208.0,16.0,77.0,125.0],"straw":[142.0,90.0,207.0,69.0],"astro":[53.0,40.0,384.0,325.0],"n95":[95.0,228.0,286.0,95.0],"gas":[97.0,176.0,284.0,154.0],"robe":[131.0,34.0,228.0,128.0]},"robe":{"body":[0,0,602,540,90.0,279.0],"armL":[606,0,348,448,29.0,242.0],"neck":[0,544,414,122,137.0,315.0]}};
class Scene {
  constructor() {
    const $ = i => document.getElementById(i); this.E = {}; ['l0','l1','l2','l3','far','back','cat','front'].forEach(k => { this.E[k] = $('s-' + k); }); this.E.scene = $('hero');
    this.ov = {}; this.on = true; this.hat = null; this.mask = null;
    const I = this.I = {}; const im = (k, src) => { const i = new Image(); i.decoding = 'async'; i.src = src; this.E[k] = i; }; im('iP', 'titan-robe-still.webp?v=5'); im('iT', 'titan-hd.webp?v=5'); im('iR', 'titan-robe.webp?v=5'); this.robe = true; im('iL', 'lantern.webp'); im('iS', 'star.webp'); im('iB', 'books.webp'); im('iF', 'fish.webp');
    this.blinkAt = 2.5; this.pw = 0; this.sp = []; this.rb = [[4.2, '#FF9E1F', .18], [2, '#FFC23D', .45], [.8, '#FFF6CF', .95]]; this.th = [[2.4, '#FFB52E', .4], [.9, '#FFF6CF', .9]]; this.mx = 0; this.my = 0; this.tx = 0; this.ty = 0;
    this.mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const rnd = (a, b) => a + Math.random() * (b - a);
    this.stars = Array.from({ length: 120 }, () => ({ x: rnd(0, 390), y: rnd(0, 360), z: rnd(.3, 1), p: rnd(0, 6) }));
    this.lan = Array.from({ length: 14 }, (_, i) => ({ x: (i * 61) % 400 - 5, z: [.2, .55, .3, .8, .42, 1.1, .25, .65, .35, .9, .5, .28, .72, .4][i], u: (i * .37) % 1, s: rnd(.03, .055), w: rnd(0, 6) }));
    this.fly = Array.from({ length: 30 }, () => ({ x: rnd(0, 390), y: rnd(420, 560), p: rnd(0, 9), z: rnd(.5, 1.5) }));
    this.drops = Array.from({ length: 150 }, () => ({ x: rnd(-20, 410), y: rnd(-40, 580), z: rnd(.35, 1.6) }));
    this.mote = Array.from({ length: 90 }, () => ({ x: rnd(0, 390), y: rnd(120, 570), z: rnd(.4, 2), p: rnd(0, 6) }));
    this.glint = Array.from({ length: 46 }, () => ({ x: rnd(0, 250), y: rnd(476, 560), p: rnd(0, 6), w: rnd(4, 14) }));
    this.books = [{ y: 262, z: .78, s: 15, o: .1 }, { y: 270, z: .48, s: 22, o: .55 }, { y: 392, z: .92, s: 13, o: .8 }];
    this.boke = Array.from({ length: 7 }, () => ({ x: rnd(0, 390), y: rnd(80, 560), r: rnd(9, 24), p: rnd(0, 6) }));
    const sc = this.E.scene;
    if (sc) sc.addEventListener('pointermove', e => { const b = sc.getBoundingClientRect(); this.tx = ((e.clientX - b.left) / b.width - .5) * 2; this.ty = ((e.clientY - b.top) / b.height - .5) * 2; this.lastP = performance.now(); });
    if ('IntersectionObserver' in window) new IntersectionObserver(v => { this.vis = v[0].isIntersecting; this.kick(); }).observe(sc); else this.vis = true;
    document.addEventListener('visibilitychange', () => this.kick());
  }
  kick() {
    if (this.run || !this.vis || !this.on || document.hidden) return; this.run = true; this.pt = 0; this.ln = 0; let slow = 0;
    const loop = n => {
      if (!this.vis || !this.on || document.hidden) { this.run = false; return; }
      if (this.mq.matches) { this.draw(n / 1000); setTimeout(() => loop(performance.now()), 800); return; }
      if (this.half && n - this.ln < 30) { requestAnimationFrame(loop); return; }
      if (this.ln && !this.half) { slow += n - this.ln > 24 ? 1 : slow > 0 ? -.5 : 0; if (slow > 45) this.half = true; }
      this.ln = n; this.draw(n / 1000); requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  overlay(k) { if (!this.ov[k]) { const i = new Image(); i.src = 'hat-' + k + '.webp?v=5'; this.ov[k] = i; } return this.ov[k]; }
  fire() {
    this.pw = 1; this.ring = performance.now() / 1000;
    for (let i = 0; i < 70; i++) { const a = Math.random() * 6.283, b = Math.random() * 2 - 1, v = 60 + Math.random() * 150; this.sp.push({ x: 262, y: 400, z: 1, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, vz: b * .75, l: 1, k: .45 + Math.random() * .4, star: i % 3 === 0, h: i % 4, r: Math.random() * 6 }); }
  }
  dot(g, x, y, r, col, a) { if (!this.gl) this.gl = {}; let s = this.gl[col]; if (!s) { s = document.createElement('canvas'); s.width = s.height = 64; const q = s.getContext('2d'), d = q.createRadialGradient(32, 32, 0, 32, 32, 32); const m = col[0] === '~', k = m ? col.slice(1) : col; d.addColorStop(0, m ? k : '#FFFFFF'); d.addColorStop(m ? .2 : .18, m ? k + 'CC' : k); d.addColorStop(.45, k + '55'); d.addColorStop(1, k + '00'); q.fillStyle = d; q.fillRect(0, 0, 64, 64); this.gl[col] = s; } g.globalAlpha = Math.max(0, Math.min(1, a)); g.drawImage(s, x - r, y - r, r * 2, r * 2); }
  pic(g, im, x, y, w, rot, a) { if (!im || !im.naturalWidth) return; const h = w * im.naturalHeight / im.naturalWidth; g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(rot); g.drawImage(im, -w / 2, -h / 2, w, h); g.restore(); }
  cat(t, still, S) {
    const E = this.E, cv = E.cat, dpr = Math.min(3, window.devicePixelRatio || 1), cw = Math.round((cv.clientWidth || 256) * this.k() * dpr), ch = Math.round(cw * 580 / 480);
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    const g = cv.getContext('2d'), K = cw / 480, sin = Math.sin, D = Math.PI / 180, a = still ? 0 : t * 1.5708, q = Math.min(1, this.pw), V = RIG.piv, foot = 540;
    const b = still ? 0 : .007 * sin(2 * a), up = y => -b * (foot - y);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, cw, ch); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    // pose: rotation in degrees around each joint
    const pose = { tail: 4.5 * sin(2 * a + 1), tag: 4 * sin(2 * a + .6) + 1.6 * sin(3.4 * a) + 9 * q * sin(9 * t), armL: 3.6 * sin(2 * a) - 7 * q, head: 2.6 * sin(a) - 2.5 * q };
    if (still) for (const n in pose) pose[n] = 0;
    const at = n => { const p = V[n]; let r = pose[n] * D, x = p[0], y = p[1] + up(p[1]); if (n === 'head' && !still) { x += 1.8 * sin(a + .8); y += .9 * sin(2 * a + .5); } return [Math.cos(r), sin(r), x, y, p]; };
    const joint = n => { const [c, s, x, y, p] = at(n); g.setTransform(K * c, K * s, -K * s, K * c, K * (x - c * p[0] + s * p[1]), K * (y - s * p[0] - c * p[1])); };
    const body = () => g.setTransform(K * (1 + b * .5), 0, 0, K * (1 + b), -K * 240 * b * .5, -K * foot * b);
    const robe = this.robe && E.iR.complete && E.iR.naturalWidth > 0, wait = this.robe && !E.iR.complete; // the robe has its own body, sleeve and scarf
    const put = (n, R) => { const r = (R ? RIG.robe : RIG.art)[n]; g.drawImage(R ? E.iR : E.iT, r[0], r[1], r[2], r[3], r[4], r[5], r[2] / 2, r[3] / 2); };
    if (E.iT.complete && E.iT.naturalWidth && !wait) {
      joint('tail'); put('tail'); body(); put('body', robe); joint('armL'); put('armL', robe); if (robe) { body(); put('neck', true); } joint('tag'); put('tag'); joint('head'); put('head');
      if (!still) { const u = t - this.blinkAt; if (u > .3) this.blinkAt = t + 2.2 + Math.random() * 3.2; else if (u > 0) put('lid' + [0, 1, 2, 3, 3, 2, 1, 0][Math.min(7, Math.floor(u / .0375))]); }
      for (const n of [this.mask, this.hat]) if (n) { const o = this.overlay(n), r = RIG.hat[n]; if (r && o.naturalWidth) g.drawImage(o, r[0], r[1], r[2], r[3]); }
    } else if (E.iP.naturalWidth) { g.setTransform(K, 0, 0, K, 0, 0); g.drawImage(E.iP, 0, 0, 480, 580); }
    // light of the hour, painted on the cat only (a CSS filter would soften the picture)
    const tint = S.X === 3 ? 'rgba(20,28,64,.24)' : S.T === 3 ? 'rgba(16,30,92,.13)' : S.T === 2 ? 'rgba(255,128,60,.09)' : S.T === 0 ? 'rgba(255,150,190,.05)' : '';
    if (tint) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = tint; g.fillRect(0, 0, cw, ch); g.globalCompositeOperation = 'source-over'; }
    const [c, s, x, y, p] = at('armL'), dx = V.tip[0] - p[0], dy = V.tip[1] - p[1]; return [134 + (x + c * dx - s * dy) / 480 * 256, 250 + (y + s * dx + c * dy) / 580 * 310];
  }
  k() { return parseFloat(document.documentElement.style.getPropertyValue('--s')) || 1; }
  draw(t) {
    const E = this.E, S = this.sim; if (!S || !E.front || !E.cat) return;
    const dt = Math.min(.05, t - (this.pt || t)); this.pt = t; const still = this.mq.matches;
    if (!this.lastP || performance.now() - this.lastP > 1600) { this.tx = still ? 0 : Math.sin(t * .45) * .8; this.ty = still ? 0 : Math.sin(t * .31) * .35; }
    this.mx += (this.tx - this.mx) * .05; this.my += (this.ty - this.my) * .05; this.pw *= Math.pow(.32, dt);
    const mv = (n, k) => { if (E[n]) E[n].style.transform = `translate3d(${(-this.mx * k).toFixed(2)}px,${(-this.my * k * .5).toFixed(2)}px,0)`; };
    mv('l0', 2); mv('l1', 5); mv('far', 6); mv('l2', 7); mv('back', 10); { const z = this.k() * (window.devicePixelRatio || 1), n = v => Math.round(v * z) / z; E.l3.style.transform = `translate3d(${n(-this.mx * 13)}px,${n(-this.my * 6.5)}px,0)`; } mv('front', 20);
    const ctx = n => { const g = E[n].getContext('2d'); g.setTransform(2, 0, 0, 2, 48, 48); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(-24, -24, 438, 628); return g; };
    const F = ctx('far'), B = ctx('back'), G = ctx('front'), sin = Math.sin, cos = Math.cos, C = [S.orb, '#FFD35E', '#FF8FC0', '#8FE9FF'], add = S.T < 2 && !S.wet ? 'source-over' : 'lighter';
    // far sky: stars, shooting stars, aurora from the crystal ball
    if (S.night && !S.wet) { const k = S.clear ? 1 : .25; for (const s of this.stars) this.dot(F, s.x, s.y, 1.2 + s.z * 3, s.z > .8 ? '#BFE0FF' : '#FFF1C4', k * s.z * (.55 + .45 * sin(t * 2 + s.p * 3)));
      for (let i = 0; i < 2; i++) { const u = (t * .16 + i * .5) % 1; if (u < .16 && S.clear) { const q = u / .16, x = 360 - i * 90 - q * 230, y = 40 + i * 60 + q * 105; for (let j = 0; j < 16; j++) this.dot(F, x + j * 5, y - j * 2.3, 6 - j * .33, '#DDEBFF', (1 - j / 16) * sin(q * 3.14)); } } }
    F.globalCompositeOperation = 'lighter';
    const ak = S.night ? .5 : S.T === 1 ? .1 : .26; for (let j = 0; j < 3; j++) for (let i = 0; i < 46; i++) { const u = i / 46, x = 121 + u * 300 - 40 * j * u + sin(u * 7 + t * .7 + j * 1.7) * 34 * u, y = 236 - u * 260 + cos(u * 5 + t * .5 + j) * 22 * u; this.dot(F, x, y, 8 + 22 * u, C[(j + 3) % 4], (ak + this.pw * .5) * (1 - u) * .42 * (.7 + .3 * sin(i * .6 - t * 4))); }
    // crystal ball
    B.globalCompositeOperation = 'lighter'; const op = .55 + .25 * sin(t * 2); this.dot(B, 121, 262, 58 + 14 * op + this.pw * 60, S.orb, (S.night ? .55 : .3) + this.pw * .5);
    for (let i = 0; i < 18; i++) { const a = t * (1.1 + this.pw * 3) + i * .349 * 2, r = 34 + 8 * sin(i * 2 + t), z = sin(a); this.dot(B, 121 + cos(a) * r, 262 + sin(a * .5 + i) * 16, 2 + (z + 1) * 1.8, C[i % 4], .35 + .35 * z + .2); }
    // water glints
    if (!S.wet) for (const q of this.glint) { const a = Math.pow(.5 + .5 * sin(t * 1.8 + q.p * 4), 6); if (a > .05) { B.globalAlpha = a * (S.night ? .55 : .8); B.fillStyle = S.night ? '#9CC8FF' : '#FFFFFF'; B.beginPath(); B.ellipse(q.x + sin(t + q.p) * 4, q.y, q.w * .5, .9, 0, 0, 7); B.fill(); } }
    // light-fish leaping
    { const u = (t * .17) % 1; if (u < .34 && !S.wet) { const q = u / .34, x = 36 + q * 120, y = 512 - sin(q * 3.14) * 92; B.globalCompositeOperation = 'lighter'; for (let j = 1; j < 9; j++) { const w = q - j * .025; if (w > 0) this.dot(B, 36 + w * 120, 512 - sin(w * 3.14) * 92, 7 - j * .6, '#8FE9FF', .5 - j * .05); } B.globalCompositeOperation = 'source-over'; this.pic(B, E.iF, x, y, 40, -1 + q * 2, sin(q * 3.14) > .12 ? 1 : 0); } }
    // floating lanterns with depth
    if (!S.wet) { const la = S.T === 1 ? .0 : 1; if (la) for (const l of this.lan.slice().sort((a, b) => a.z - b.z)) { l.u = (l.u + dt * l.s * (.6 + l.z * .6)) % 1; const g = l.z > .5 ? B : F, y = 480 + l.z * 70 - l.u * (420 + 260 * l.z), x = l.x + sin(t * .6 + l.w) * 16 * l.z, w = 9 + 25 * l.z, a = Math.min(1, l.u * 7) * Math.min(1, (1 - l.u) * 5) * (l.z < .5 ? .85 : 1) * (x < 225 ? Math.max(.0, Math.min(1, (y - 205) / 70)) : 1); g.globalCompositeOperation = 'lighter'; this.dot(g, x, y + 2, w * 1.9, '#FFA53D', .5 * a); g.globalCompositeOperation = 'source-over'; this.pic(g, E.iL, x, y, w, sin(t * .8 + l.w) * .12, a); } }
    // flying books
    for (const b of this.books) { const u = (t / b.s + b.o) % 1, x = -70 + u * 530, y = b.y + sin(u * 9) * 26 * b.z - u * 40, g = b.z > 1 ? G : b.z > .7 ? B : F, im = E.iB, w = 74 * b.z; g.globalCompositeOperation = 'lighter'; for (let j = 0; j < 7; j++) this.dot(g, x - w * .3 - j * 9 * b.z, y + sin(j + t * 5) * 5, (5 - j * .5) * b.z, C[1], .55 - j * .07); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; if (im && im.naturalWidth) g.drawImage(im, (Math.floor(t * 9 + b.o * 8) % 8) * 130, 0, 130, 100, x - w / 2, y - w * .38, w, w * .77); }
    // Titan sprite (40 frames, blended)
    // Titan: sharp still parts (2x art) posed live, so every frame is as crisp as the screen allows
    const [wx, wy] = this.cat(t, still, S);

    // golden ribbon of light: leaves the wand tip, loops, then spirals down around Titan (far half behind, near half in front)
    const N = 96, spin = t * .55 + this.pw * 1.2, pt = (u, o) => { const k = Math.min(1, u / .2), e = k * k * (3 - 2 * k), a = -1.2 - u * 15.5 + spin * (1 - e) * .0 + o + sin(t * .5 + u * 4) * .22, R = (24 + 26 * k) * (1 - e) + e * (82 + 32 * sin(u * 3.1) + this.pw * 10), cx = wx * (1 - e) + 262 * e, cy = wy + (u < .2 ? sin(k * 6.28) * 10 : 0) * (1 - e) + (532 - wy) * Math.pow(u, 1.05), z = sin(a); return [cx + cos(a) * R * Math.min(1, u * 14), cy + z * (9 + 15 * e) * Math.min(1, u * 14), z]; };
    for (const [o, wd, al] of [[0, 1, 1], [.5, .42, .6]]) { let p = pt(0, o); for (let i = 1; i <= N; i++) { const u = i / N, q = pt(u, o), g = q[2] > 0 ? G : B, d = .55 + .45 * q[2], h = Math.pow(.5 + .5 * sin(u * 19 - t * 3.4 + o * 5), 2), fa = Math.min(1, (1 - u) * 6), w = wd * (.8 + 3.4 * h) * (.55 + .6 * d) * (1 + this.pw);
      const face = q[2] > 0 && q[1] > 272 && q[1] < 424 && q[0] > 184 && q[0] < 338 ? .12 : 1; g.lineCap = 'butt'; g.globalCompositeOperation = add;
      for (const [m, c, k] of o ? this.th : this.rb) { g.globalAlpha = Math.min(1, k * al * fa * face * (.35 + .65 * h + this.pw * .3) * (.5 + .5 * d)); g.strokeStyle = c; g.lineWidth = w * m; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); }
      if ((i * 7) % 5 < 2 && face === 1) { const js = sin(i * 12.9 + Math.floor(t * 1.5 + i)) , jc = cos(i * 7.7 + Math.floor(t * 1.5 + i)), tw = Math.abs(sin(t * 3 + i * 1.7)); this.dot(g, q[0] + js * 13, q[1] + jc * 11, 1.4 + 2.6 * tw * d, '#FFC23D', tw * fa * .95); }
      p = q; } }
    for (let i = 0; i < 9; i++) { const u = ((i / 9) + t * .05) % 1, q = pt(u, 0), g = q[2] > 0 ? G : B; if (q[2] > 0 && q[1] > 262 && q[1] < 392) continue; g.globalCompositeOperation = 'source-over'; this.pic(g, E.iS, q[0], q[1], 8 + 8 * (.5 + .5 * q[2]), t + i, sin(u * 3.14)); }
    // wand sparks
    if (!still) for (let n = 0; n < 2; n++) this.sp.push({ x: wx, y: wy, z: 1, vx: -20 + Math.random() * 60 - 40, vy: -40 + Math.random() * 40, vz: (Math.random() - .5) * .8, l: 1, k: .7 + Math.random() * .5, star: Math.random() < .12, h: Math.floor(Math.random() * 4), r: Math.random() * 6 });
    G.globalCompositeOperation = 'lighter'; this.dot(G, wx, wy, 38 + 6 * sin(t * 9) + this.pw * 46, '#FFB52E', .9); this.dot(G, wx, wy, 17, '#FFF0B0', 1); for (let i = 0; i < 6; i++) { const a = i * 1.047 + t * .4, l = (15 + 6 * sin(t * 7 + i * 2)) * (1 + this.pw); G.globalAlpha = .75; G.strokeStyle = '#FFF3C4'; G.lineWidth = 1; G.beginPath(); G.moveTo(wx + cos(a) * 4, wy + sin(a) * 4); G.lineTo(wx + cos(a) * l, wy + sin(a) * l); G.stroke(); }
    this.sp = this.sp.filter(p => p.l > 0).slice(-260);
    for (const p of this.sp) { p.l -= dt * p.k; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 46 * dt; p.z = Math.max(.3, p.z - p.vz * dt); const s = 1 / p.z, x = 262 + (p.x - 262) * s, y = 400 + (p.y - 400) * s; if (p.star) { G.globalCompositeOperation = 'source-over'; this.pic(G, E.iS, x, y, 13 * s, p.r + t * 3, Math.max(0, p.l)); } else { G.globalCompositeOperation = add; this.dot(G, x, y, 5 * s, p.h ? '#FFC23D' : C[0], p.l); } }
    if (this.ring && t - this.ring < 1.2) { const q = (t - this.ring) / 1.2; for (let j = 0; j < 3; j++) { const e = Math.max(0, q - j * .12); G.globalCompositeOperation = 'lighter'; G.globalAlpha = (1 - q) * .9; G.lineWidth = 7 * (1 - q) + 1; G.strokeStyle = C[j + 1]; G.beginPath(); G.ellipse(262, 526 - j * 60 * q, 30 + e * 260, (30 + e * 260) * .3, 0, 0, 7); G.stroke(); } }
    // fireflies and foreground bokeh
    if (!S.wet && S.T !== 1) for (const p of this.fly) { G.globalCompositeOperation = 'lighter'; this.dot(G, p.x + sin(t * .5 + p.p) * 24, p.y + cos(t * .7 + p.p * 2) * 16, 5 * p.z, '#D8FF7A', Math.pow(.5 + .5 * sin(t * 1.5 + p.p * 3), 2) * .8); }
    if (S.clear) for (const b of this.boke) { G.globalCompositeOperation = 'lighter'; this.dot(G, b.x + sin(t * .2 + b.p) * 40, b.y - ((t * 9 + b.p * 90) % 640) + 80, b.r, C[1], .16 + .1 * sin(t + b.p)); }
    // weather
    if (S.wet) for (const d of this.drops) { d.y += dt * (420 + 420 * d.z); d.x -= dt * 46 * d.z; if (d.y > 590) { d.y = -30; d.x = Math.random() * 430; } const g = d.z > 1 ? G : B, cx = (d.x - 262) / 150, cy = (d.y - 397) / 156; if (d.z > 1 && cx * cx + cy * cy < 1) continue; g.globalCompositeOperation = 'source-over'; g.globalAlpha = .25 + .35 * d.z; g.strokeStyle = '#E3F0FF'; g.lineWidth = .7 + d.z; g.beginPath(); g.moveTo(d.x, d.y); g.lineTo(d.x - 2.4 * d.z, d.y + 13 + 14 * d.z); g.stroke(); }
    if (S.dust) { for (let i = 0; i < 9; i++) this.dot(i % 2 ? G : B, ((i * 71 + t * (6 + i * 2)) % 560) - 85, 200 + i * 42, 130, '~#C08B4E', .3); for (const m of this.mote) this.dot(m.z > 1.2 ? G : B, (m.x + t * 14 * m.z) % 450 - 25, m.y + sin(t + m.p) * 9, 2.6 * m.z, '~#8E5F2C', .7); }
  }

}
