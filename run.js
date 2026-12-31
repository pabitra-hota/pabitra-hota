function run(plan, { root, fx, code, art }) {
  if (!root || !fx) return null;
  const W = fx.width / 2, H = fx.height / 2;
  const pen = fx.getContext('2d');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const CW = 440 / 132, RH = 5, ROWS = 120, COLS = 132, S = plan.sharp;
  const TRACE = '#3f6fd6', PAD = '#5b8df0', TAIL = '#2b8fff', HEAD = '#a9d4ff';
  const rand = (a, b) => a + Math.random() * (b - a);
  const any = (list) => list[Math.floor(Math.random() * list.length)];
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const smooth = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };
  const out = (v) => 1 - Math.pow(1 - clamp(v), 3);
  const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const m = { x: W / 2, y: H / 2, tx: W / 2, ty: H / 2, on: false, power: 0, speed: 0, at: 0, heat: 0, clicks: [], top: 0 };
  const hot = new Map();
  let wires = [], bursts = [], waves = [], glyphs = [], ghosts = [], held = false, parts = [], bent = false, touched = performance.now() / 1000;
  let mode = 'rest', t = 0, left = plan.first, turn = 0, wet = 0, dry = 0, twinkle = 0, spark = 0, pace = 1.2;
  let cells = null, heap = null, cause = '', log = [], textAt = 0, textEnd = 0, asked = false;
  let frame = 0, timer = 0, last = 0, now = 0, alive = true, ready = false, hidden = false, live = false, beat = 0, watch = 0;

  const stream = [...'Pabitra Ranjan Hota '].map((c) => c.charCodeAt(0).toString(2).padStart(8, '0')).join('');
  const level = [], sign = [];
  if (plan.face) {
    const flat = plan.face.replace(/([.0-7a-h])([A-Z]?)/g, (_, v, n) => v.repeat(n ? n.charCodeAt(0) - 64 : 1));
    const syntax = '{}<>()[]=>&&/>0;01+=';
    let b = 0, s = 0;
    for (let i = 0; i < flat.length; i++) {
      const v = '01234567abcdefgh'.indexOf(flat[i]);
      level.push(v);
      sign.push(v < 0 ? stream[i % stream.length] : v > 2 && v < 8 ? stream[b++ % stream.length] : syntax[s++ % syntax.length]);
    }
  }
  const tones = ['#00193c', '#032959', '#084081', '#0f5eb1', '#1f87e5', '#55b8ff', '#97deff', '#c9ecff', '#031759', '#082379', '#1034a1', '#1b49d1', '#2e66fc', '#608dff', '#97b8ff', '#c4d9ff'];
  const print = (tone, letter) => {
    const c = sheet(440 * S, 600 * S), p = c.getContext('2d');
    p.font = '700 ' + (CW / 0.6) * 1.12 * S + 'px Bits, monospace';
    for (let i = 0; i < level.length; i++) {
      const fill = tone(level[i]);
      if (!fill) continue;
      p.fillStyle = fill;
      p.fillText(letter(sign[i]), (i % COLS) * CW * S, (Math.floor(i / COLS) + 0.86) * RH * S);
    }
    return c;
  };
  let face, raw, lit, tint;
  const same = (c) => c, flip = (c) => (c === '0' ? '1' : c === '1' ? '0' : any('01'));
  const bloom = sheet(64, 64);
  const soft = bloom.getContext('2d');
  const halo = soft.createRadialGradient(32, 32, 0, 32, 32, 32);
  halo.addColorStop(0, 'rgba(90,170,255,.75)');
  halo.addColorStop(0.25, 'rgba(43,143,255,.3)');
  halo.addColorStop(1, 'rgba(20,80,220,0)');
  soft.fillStyle = halo;
  soft.fillRect(0, 0, 64, 64);

  const scan = () => {
    glyphs = [];
    if (!code) return;
    const box = root.getBoundingClientRect(), k = box.width / W || 1;
    const walk = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    const rise = {};
    let line = -1, top = -99;
    while (walk.nextNode()) {
      const node = walk.currentNode, el = node.parentElement, css = getComputedStyle(el);
      const kind = (el.closest('[data-k]') || { dataset: {} }).dataset.k || 'code';
      const font = css.fontWeight + ' ' + css.fontSize + ' ' + css.fontFamily;
      if (!(font in rise)) {
        pen.font = font;
        rise[font] = pen.measureText('A').fontBoundingBoxAscent;
      }
      const tone = (css.color.match(/[\d.]+/g) || [200, 220, 255]).slice(0, 3).map(Number);
      for (let i = 0; i < node.data.length; i++) {
        if (!node.data[i].trim()) continue;
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const r = range.getBoundingClientRect();
        if (!r.width) continue;
        const y = (r.top - box.top) / k;
        if (Math.abs(y - top) > 4) { line++; top = y; }
        glyphs.push({ ch: node.data[i], x: (r.left - box.left) / k, y: y + rise[font], h: r.height / k, w: r.width / k, font, tone, kind, line, at: 0, hot: -9 });
      }
    }
  };
  const rhythm = (n) => Array.from({ length: n }, () => Math.exp(rand(-0.55, 0.55)) * (Math.random() < 0.08 ? 2.4 : 1));
  const schedule = () => {
    ghosts = [];
    if (!plan.typed) { glyphs.forEach((g) => { g.at = -9; }); textEnd = 0; return; }
    const beat = rhythm(glyphs.length);
    let at = 0.25, line = -1;
    glyphs.forEach((g, i) => {
      if (g.kind === 'head' || g.kind === 'ask' || g.kind === 'num') { g.at = 0; return; }
      if (g.kind !== 'code') return;
      if (g.line !== line) { at += line < 0 ? 0.1 : rand(0.05, 0.15); line = g.line; }
      const word = glyphs.slice(i, i + 5).map((x) => x.ch).join('');
      if (word === 'study') {
        ghosts.push({ g: glyphs[i + 1], ch: 'u', from: at + 0.05, to: at + 0.42 }, { g: glyphs[i + 2], ch: 't', from: at + 0.1, to: at + 0.34 });
        g.at = at;
        at += 0.5;
        return;
      }
      at += 0.0085 * beat[i] * ('"({;=<'.includes(g.ch) ? 1.8 : 1);
      g.at = at;
    });
    at += 0.35;
    glyphs.forEach((g, i) => { if (g.kind === 'cmd') { at += 0.062 * beat[i]; g.at = at; } });
    at += 0.3;
    const names = glyphs.filter((g) => g.kind === 'name');
    const first = names.length ? names[0].line : 0;
    names.forEach((g) => { g.at = at + (g.line - first) * 0.04 + g.x * 0.00006; });
    at += names.length ? 0.72 : 0;
    glyphs.forEach((g) => { if (g.kind === 'full') { at += 0.028; g.at = at; } });
    textEnd = at + 0.3;
  };

  const spell = Array.from({ length: ROWS }, (_, r) => Math.max(0.0135, [0.72, 0.34, 0.2][r] || 0.12 * Math.pow(0.88, r - 3)));
  const ends = [];
  spell.reduce((sum, d) => { ends.push(sum + d); return sum + d; }, 0.45);
  const total = ends[ROWS - 1];
  const packets = Array.from({ length: ROWS }, () => {
    const cuts = [0];
    while (cuts[cuts.length - 1] < COLS) cuts.push(Math.min(COLS, cuts[cuts.length - 1] + Math.floor(rand(2, 15))));
    return cuts;
  });
  const written = (r) => {
    const start = ends[r] - spell[r];
    if (t >= ends[r]) return COLS;
    if (t <= start) return 0;
    const n = Math.pow((t - start) / spell[r], r ? 1 : 1.7) * COLS;
    if (r === 0 && n < 14) return Math.floor(n);
    return packets[r].filter((c) => c <= n).pop() || 0;
  };

  const wire = (ux, uy, k, far) => ({ ux, uy, k, far, grow: -rand(0, 0.4), life: rand(0.7, 1), beat: Math.random() * 1.3, long: rand(34, 70), pace: rand(120, 230), fold: null });
  const aim = (w, hub) => {
    const reach = w.far ? rand(280, 880) : w.ux ? rand(120, 330) : rand(100, 260);
    const drift = w.k * rand(20, w.far ? 74 : 36) + rand(-8, 8);
    const snap = (v) => Math.round(v / 7) * 7;
    w.ex = snap(hub.x + (w.ux ? w.ux * reach : drift));
    w.ey = snap(hub.y + (w.ux ? drift : w.uy * reach));
    w.split = rand(0.06, 0.6);
    const kind = Math.random();
    w.fold = kind < 0.24 ? { snake: Math.random() < 0.5 ? 1 : -1, at: rand(0.15, 0.4), n: Math.floor(rand(3, 6)) } : kind < 0.62 ? { by: rand(9, 24) * (Math.random() < 0.5 ? -1 : 1), at: rand(0.25, 0.6) } : null;
  };
  const route = (w, hub) => {
    const a0 = 27, c0 = w.k * 6;
    const ta = (w.ex - hub.x) * w.ux + (w.ey - hub.y) * w.uy;
    const tc = w.ux ? w.ey - hub.y : w.ex - hub.x;
    const slant = Math.abs(tc - c0);
    if (ta < a0 + slant + 14 || (!w.far && ta > 390)) return null;
    const s = a0 + (ta - a0 - slant) * w.split;
    const put = (a, c) => (w.ux ? [hub.x + w.ux * a, hub.y + c] : [hub.x + c, hub.y + w.uy * a]);
    const path = [put(a0, c0), put(s, c0), put(s + slant, tc)];
    const rest = ta - s - slant, j = s + slant + rest * (w.fold ? w.fold.at : 0);
    if (w.fold && w.fold.snake && rest > 100) {
      for (let n = 0; n < w.fold.n; n++) {
        const a = j + n * 10, c = tc + 8 * w.fold.snake;
        path.push(put(a, tc), put(a + 1.5, c), put(a + 5, c), put(a + 6.5, tc));
      }
      path.push(put(ta, tc));
    } else if (w.fold && w.fold.by && rest > 66) path.push(put(j, tc), put(j + Math.abs(w.fold.by), tc + w.fold.by), put(ta, tc + w.fold.by));
    else path.push(put(ta, tc));
    return path;
  };
  const spans = (path) => path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1]));
  const cut = (path, lens, from, to) => {
    const list = [];
    let sum = 0;
    lens.forEach((len, i) => {
      const a = Math.max(from, sum), b = Math.min(to, sum + len);
      if (b > a && len) {
        const at = (v) => [path[i][0] + ((path[i + 1][0] - path[i][0]) * (v - sum)) / len, path[i][1] + ((path[i + 1][1] - path[i][1]) * (v - sum)) / len];
        if (!list.length) list.push(at(a));
        list.push(at(b));
      }
      sum += len;
    });
    return list;
  };
  const stroke = (path, width, tone, alpha) => {
    if (path.length < 2 || alpha <= 0) return;
    pen.beginPath();
    path.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
    pen.lineWidth = width;
    pen.strokeStyle = tone;
    pen.globalAlpha = alpha;
    pen.stroke();
  };
  const touch = (x, y, wide) => {
    if (plan.face && x < 440 && x >= 0 && y >= 0 && y < 600) {
      const cx = Math.floor(x / CW), cy = Math.floor(y / RH);
      for (let j = -wide; j <= wide; j++) for (let i = -wide; i <= wide; i++) {
        const key = (cy + j) * COLS + cx + i;
        if (cx + i >= 0 && cx + i < COLS && level[key] >= 0 && Math.random() < 0.45) hot.set(key, now);
      }
    }
    glyphs.forEach((g) => { if (Math.abs(g.x + g.w / 2 - x) < g.w * 0.9 && Math.abs(g.y - g.h * 0.3 - y) < g.h * 0.6 && now - g.hot > (plan.freeze ? 1.7 : 0.7)) g.hot = now; });
  };
  const energise = (w, path, alpha, dt) => {
    const lens = spans(path), sum = lens.reduce((a, b) => a + b, 0);
    const shown = sum * out(w.grow);
    stroke(cut(path, lens, 0, shown), 1, TRACE, 0.5 * alpha);
    if (w.grow >= 1) {
      const [x, y] = path[path.length - 1];
      pen.globalAlpha = 0.8 * alpha;
      pen.strokeStyle = PAD;
      pen.lineWidth = 1.7;
      pen.beginPath();
      pen.arc(x, y, 3.1, 0, Math.PI * 2);
      pen.stroke();
    }
    w.beat += (dt * w.pace) / Math.max(90, sum);
    if (w.beat > 1.35) w.beat = -rand(0, 0.5);
    const head = w.beat * sum;
    if (head <= 0) return;
    for (let i = 0; i < 6; i++) {
      const a = head - w.long * (1 - i / 6), b = head - w.long * (1 - (i + 1) / 6);
      stroke(cut(path, lens, Math.max(0, a), Math.min(shown, b)), 1.5, TAIL, Math.pow((i + 1) / 6, 2) * alpha);
    }
    if (head > shown) return;
    const tip = cut(path, lens, 0, head).pop();
    if (!tip) return;
    pen.globalAlpha = 0.8 * alpha;
    pen.drawImage(bloom, tip[0] - 15, tip[1] - 15, 30, 30);
    pen.fillStyle = HEAD;
    pen.globalAlpha = alpha;
    pen.fillRect(tip[0] - 1, tip[1] - 1, 2, 2);
    if (alpha > 0.4) touch(tip[0], tip[1], 1);
  };
  const chip = (alpha) => {
    const glow = pen.createRadialGradient(m.x, m.y, 0, m.x, m.y, 330);
    glow.addColorStop(0, 'rgba(14,52,150,.42)');
    glow.addColorStop(0.5, 'rgba(8,28,96,.24)');
    glow.addColorStop(1, 'rgba(4,14,60,0)');
    pen.globalAlpha = alpha;
    pen.fillStyle = glow;
    pen.fillRect(m.x - 330, m.y - 330, 660, 660);
    [[1, 0, 4], [-1, 0, 4], [0, 1, 3], [0, -1, 3]].forEach(([ux, uy, n]) => {
      for (let k = -n; k <= n; k++) {
        const c = k * 6;
        stroke(ux ? [[m.x + ux * 20, m.y + c], [m.x + ux * 27, m.y + c]] : [[m.x + c, m.y + uy * 20], [m.x + c, m.y + uy * 27]], 2.6, PAD, (0.55 + 0.35 * m.heat) * alpha);
      }
    });
  };
  const pull = (x, y) => {
    let dx = 0, dy = 0, glow = 0;
    if (m.power > 0.01) {
      const ax = x - m.x, ay = y - m.y;
      const near = Math.exp(-(ax * ax) / 16000 - (ay * ay) / 5200) * m.power;
      dx += Math.sin(now * 11 + y * 0.12) * (2.6 + Math.min(18, m.speed * 0.006) + m.heat * 9) * near;
      glow += near * 0.55;
    }
    waves.forEach((w) => {
      const ax = x - w.x, ay = y - w.y, d = Math.hypot(ax, ay) || 1;
      const ring = Math.exp(-Math.pow((d - w.t * 640) / 24, 2)) * (1 - w.t / 1.15);
      dx += (ax / d) * 13 * ring + Math.sin(y * 0.4) * 16 * ring;
      dy += (ay / d) * 9 * ring;
      glow += ring * 0.9;
    });
    if (m.heat > 0.45) dx += Math.sin(Math.floor(now * 16) * 7.3 + Math.floor(y / 9) * 2.1) * (m.heat - 0.45) * 22 * (Math.sin(Math.floor(y / 26) + Math.floor(now * 9)) > 0.4 ? 1 : 0.12);
    return [dx, dy, glow];
  };

  const slab = (img, x, y, w, h, dx, dy, dw, dh) => pen.drawImage(img, x * S, y * S, w * S, h * S, dx, dy, dw, dh);
  const portrait = (alpha) => {
    if (!plan.face || alpha <= 0) return;
    const busy = waves.length > 0 || m.heat > 0.45;
    const near = m.power > 0.01 && m.x < 620;
    for (let r = 0; r < ROWS; r++) {
      const y = r * RH;
      pen.globalAlpha = alpha;
      if (!busy && !(near && Math.abs(y - m.y) < 190)) {
        slab(face, 0, y, 440, RH, 0, y, 440, RH);
        continue;
      }
      for (let c = 0; c < 11; c++) {
        const [dx, dy, glow] = pull(c * 40 + 20, y);
        const blue = Math.min(0.88, glow * 1.7);
        pen.globalAlpha = alpha * (1 - blue);
        slab(face, c * 40, y, 40, RH, c * 40 + dx, y + dy, 40, RH);
        if (blue > 0.04) {
          pen.globalCompositeOperation = 'lighter';
          pen.globalAlpha = blue * alpha;
          slab(tint, c * 40, y, 40, RH, c * 40 + dx, y + dy, 40, RH);
          pen.globalCompositeOperation = 'source-over';
        }
      }
    }
    hot.forEach((at, key) => {
      const age = now - at;
      if (age > 0.5) { hot.delete(key); return; }
      const cx = key % COLS, cy = Math.floor(key / COLS), x = cx * CW, y = cy * RH;
      const [dx, dy] = busy || near ? pull(x, y) : [0, 0];
      if (!busy && age < 0.2) {
        pen.clearRect(x + dx, y + dy, CW, RH);
        pen.globalAlpha = alpha;
        slab(lit, x, y, CW, RH, x + dx, y + dy, CW, RH);
      }
      pen.globalCompositeOperation = 'lighter';
      pen.globalAlpha = alpha * (1 - age / 0.5) * 0.4;
      slab(lit, x, y, CW, RH, x + dx, y + dy, CW, RH);
      pen.globalCompositeOperation = 'source-over';
    });
  };
  const words = (clock, alpha) => {
    if (!glyphs.length || alpha <= 0) return;
    let tail = null, font = '';
    const live = m.power > 0.01 || waves.length > 0 || m.heat > 0.45;
    glyphs.forEach((g) => {
      if (clock < g.at) return;
      if (g.kind === 'code' || g.kind === 'cmd' || g.kind === 'full') if (!tail || g.at >= tail.at) tail = g;
      const fresh = plan.typed ? clamp(1 - (clock - g.at) / 0.32) : 0;
      const [dx, dy, glow] = live ? pull(g.x, g.y) : [0, 0, 0];
      const spike = clamp(1 - (now - g.hot) / 0.4);
      const blue = Math.min(0.9, glow * 1.5 + spike), pale = fresh * 0.8 * (1 - blue);
      const mix = (own, cold, warm) => Math.round(own + (cold - own) * blue + (warm - own) * pale);
      const [r, gr, b] = g.tone;
      if (g.font !== font) { font = g.font; pen.font = font; }
      pen.globalAlpha = alpha;
      pen.fillStyle = 'rgb(' + mix(r, 74, 169) + ',' + mix(gr, 154, 212) + ',' + mix(b, 255, 255) + ')';
      if (now - g.hot < 0.15 && g.ch !== ' ') {
        const digit = g.w < g.h * 0.36 ? '1' : stream[(g.line * 31 + Math.floor(g.x + now * 20)) % stream.length];
        pen.textAlign = 'center';
        pen.fillText(digit, g.x + g.w / 2 + dx, g.y + dy, g.w);
        pen.textAlign = 'left';
      } else pen.fillText(g.ch, g.x + dx, g.y + dy);
    });
    ghosts.forEach((s) => {
      if (clock < s.from || clock > s.to) return;
      pen.font = s.g.font;
      pen.fillStyle = '#a9d4ff';
      pen.fillText(s.ch, s.g.x, s.g.y);
      tail = s.g;
    });
    if (!plan.typed) return;
    const done = clock > textEnd;
    const cmd = glyphs.filter((g) => g.kind === 'cmd');
    const spot = done || (tail && tail.kind === 'full') ? cmd[cmd.length - 1] : tail;
    if (spot && !(done && now % 1.06 > 0.53)) {
      pen.globalAlpha = alpha;
      pen.fillStyle = '#a9d4ff';
      pen.fillRect(spot.x + spot.w + 1, spot.y - spot.h * 0.72, spot.w * 0.92, spot.h * 0.94);
    }
  };

  const writing = () => {
    const zoom = W > 440 ? 2 : 1;
    const back = smooth((t - 2.7) / (total + 0.55 - 2.7));
    const z = Math.pow(zoom, 1 - back);
    let row = ends.findIndex((e) => t < e);
    if (row < 0) row = ROWS - 1;
    const oy = Math.min(0, H * 0.78 - row * RH * z) * (1 - back);
    const dim = clamp(t / 0.6);
    pen.globalAlpha = 0.5 * dim;
    slab(tint, 0, 0, 440, 600, 0, oy, 440 * z, 600 * z);
    pen.globalAlpha = 0.3 * dim;
    slab(face, 0, 0, 440, 600, 0, oy, 440 * z, 600 * z);
    for (let r = 0; r <= row; r++) {
      const y = oy + r * RH * z, h = RH * z;
      if (y > H || y + h < 0) continue;
      const n = written(r), age = t - ends[r];
      const turnUp = smooth((age - 0.3) / 0.9);
      if (turnUp < 1) {
        pen.globalAlpha = 0.62 * (1 - turnUp);
        slab(raw, 0, r * RH, n * CW, RH, 0, y, n * CW * z, h);
      }
      if (turnUp > 0) {
        pen.globalAlpha = turnUp;
        slab(face, 0, r * RH, 440, RH, 0, y, 440 * z, h);
      }
      const fresh = clamp(1 - Math.max(0, age) / 0.3);
      if (fresh > 0 && n > 0) {
        const from = age < 0 ? Math.max(0, n - 26) : 0, parts = age < 0 ? 13 : 1, step = (n - from) / parts;
        for (let i = 0; i < parts; i++) {
          pen.globalAlpha = age < 0 ? Math.pow((i + 1) / parts, 1.6) : fresh * 0.4;
          const a = Math.round(from + i * step), b = Math.round(from + (i + 1) * step);
          if (b > a) slab(lit, a * CW, r * RH, (b - a) * CW, RH, a * CW * z, y, (b - a) * CW * z, h);
        }
      }
      if (r === row && t < total) {
        pen.globalAlpha = 1;
        pen.fillStyle = '#a9d4ff';
        pen.fillRect(n * CW * z + 0.5, y + h * 0.08, CW * z * 0.9, h * 0.84);
      }
    }
    if (back >= 1 && !textAt) textAt = t;
    if (t > total + 1.8) { pen.clearRect(0, 0, W, H); portrait(1); }
    if (textAt) words(t - textAt, 1);
  };
  const drops = Array.from({ length: 74 }, (_, i) => ({ c: (i * 17) % 44, v: rand(150, 430), h: rand(90, 250), y: rand(-600, 600), k: rand(0.45, 1) }));
  const raining = (dt) => {
    const top = Math.floor(dry * ROWS) * RH, low = Math.floor(wet * ROWS) * RH;
    pen.save();
    pen.beginPath();
    pen.rect(0, 0, W, top);
    pen.rect(0, low, W, H - low);
    pen.clip();
    portrait(1);
    pen.restore();
    pen.save();
    pen.beginPath();
    pen.rect(0, top, 440, Math.max(0, low - top));
    pen.clip();
    pen.globalAlpha = 0.6;
    slab(tint, 0, 0, 440, 600, 0, 0, 440, 600);
    const bits = [];
    drops.forEach((d) => {
      d.y += d.v * dt;
      if (d.y - d.h > H) { d.y = rand(-160, 0); d.v = rand(150, 430); }
      const x = d.c * 10, head = Math.floor(d.y / RH) * RH, step = Math.round(d.h / 8 / RH) * RH;
      for (let i = 0; i < 8; i++) {
        const y = head - (i + 1) * step;
        if (y + step > top && y < low) bits.push([x, y, step, Math.pow(1 - i / 8, 1.5) * d.k]);
      }
      if (head >= top && head < low) {
        pen.globalAlpha = d.k;
        slab(lit, x, head, 10, RH, x, head, 10, RH);
      }
    });
    bits.forEach(([x, y, step, k]) => { pen.globalAlpha = k; slab(face, x, y, 10, step, x, y, 10, step); });
    pen.globalCompositeOperation = 'lighter';
    bits.forEach(([x, y, step, k]) => {
      pen.globalAlpha = k * 0.7;
      slab(tint, x, y, 10, step, x, y, 10, step);
      pen.globalAlpha = k * 0.3;
      slab(raw, x, y, 10, step, x, y, 10, step);
    });
    pen.restore();
    [[wet, low], [dry, top]].forEach(([k, y], n) => {
      if (k <= 0 || k >= 1) return;
      pen.font = '700 ' + (CW / 0.6) * 1.12 + 'px Bits, monospace';
      pen.globalAlpha = 1;
      pen.clearRect(0, y, 440, RH * 2);
      [0, 1].forEach((j) => {
        pen.fillStyle = j ? '#a9d4ff' : '#4a9aff';
        for (let c = 0; c < COLS; c++) pen.fillText(stream[(c * 7 + n * 13 + Math.floor(y / RH + j) * 31) % stream.length], c * CW, y + (j + 0.86) * RH);
      });
    });
  };
  const breakUp = () => {
    const list = [], piles = {};
    if (plan.face) for (let c = 0; c < COLS; c++) for (let r = ROWS - 1, n = 0; r >= 0; r--) {
      if (level[r * COLS + c] < 0) continue;
      list.push({ sx: c * CW, sy: r * RH, x: c * CW, y: r * RH, to: H - RH - n++ * 1.15, wait: rand(0, 0.34) + (1 - r / ROWS) * 0.3, drift: rand(-5, 5) });
    }
    glyphs.forEach((g) => {
      const k = Math.round(g.x / 9);
      piles[k] = (piles[k] || 0) + 1;
      list.push({ g, x: g.x, y: g.y, to: H - 4 - piles[k] * 1.6, wait: rand(0, 0.34) + (1 - g.y / H) * 0.3, drift: rand(-7, 7) });
    });
    cells = list;
    heap = null;
  };
  const tumble = (at) => {
    if (!heap) {
      const image = sheet(W * 2, H * 2);
      const p = image.getContext('2d');
      p.scale(2, 2);
      heap = { image, p, done: 0 };
    }
    pen.globalAlpha = clamp(1.25 - at * 0.55) * 0.72 + 0.28;
    pen.drawImage(heap.image, 0, 0, W, H);
    cells.forEach((c) => {
      if (c.down) return;
      const f = Math.max(0, at - c.wait), y = Math.min(c.to, c.y + 760 * f * f), x = c.x + c.drift * Math.min(1, f * 2);
      const landed = y >= c.to;
      const p = landed ? heap.p : pen;
      p.globalAlpha = 1;
      if (c.g) {
        p.font = c.g.font;
        p.fillStyle = 'rgb(' + c.g.tone.join(',') + ')';
        p.fillText(c.g.ch, x, y);
      } else p.drawImage(face, c.sx * S, c.sy * S, CW * S, RH * S, x, y, CW, RH);
      c.down = landed;
    });
  };
  const report = (why) => (W > 440 ? ['#', '# A fatal error has been detected by the Java Runtime Environment:', '#', '#  SIGSEGV (0xb) at pc=0x00007f3a5c1e90d4, pid=2112, tid=2113', '#', '# Problematic frame:', '# j  Pabitra.print()V+15', '#', '# Cause: ' + why, '#', '# An error report file with more information is saved as:', '# hs_err_pid2112.log', '#'] : ['#', '# A fatal error has been detected', '# by the Java Runtime Environment:', '#', '#  SIGSEGV (0xb) at pc=0x00007f3a', '#', '# Problematic frame:', '# j  Pabitra.print()V+15', '#', '# Cause:', '# ' + why, '#']);
  let shot = null;
  const capture = () => {
    const clean = sheet(W * 2, H * 2), p = clean.getContext('2d');
    p.scale(2, 2);
    if (plan.face) p.drawImage(face, 0, 0, 440, 600);
    glyphs.forEach((g) => {
      p.font = g.font;
      p.fillStyle = 'rgb(' + g.tone.join(',') + ')';
      p.fillText(g.ch, g.x, g.y);
    });
    const stain = (tone) => {
      const c = sheet(W * 2, H * 2), q = c.getContext('2d');
      q.drawImage(clean, 0, 0);
      q.globalCompositeOperation = 'source-atop';
      q.fillStyle = tone;
      q.fillRect(0, 0, W * 2, H * 2);
      return c;
    };
    shot = { clean, deep: stain('#1450e0'), pale: stain('#6fc4ff') };
  };
  const hits = [1, 0.4, 0, 0, 0.6, 0, 0, 0, 1, 0.7, 0.2, 0, 0.5, 0, 0.8, 1, 0.9, 1, 1, 1];
  const glitch = (at) => {
    if (!shot) capture();
    const beat = Math.min(hits.length - 1, Math.floor(at * 18)), force = hits[beat];
    const noise = (n, b = beat) => { const v = Math.sin(n * 127.1 + b * 311.7 + 17) * 43758.5453; return v - Math.floor(v); };
    const copy = (img, x, y, w, h, dx, dy, dw = w, dh = h) => pen.drawImage(img, x * 2, y * 2, w * 2, h * 2, dx, dy, dw, dh);
    pen.globalAlpha = 1;
    if (!force) { copy(shot.clean, 0, 0, W, H, 0, 0); return; }
    for (let y = 0, i = 1; y < H; i++) {
      const h = Math.min(H - y, RH * (1 + Math.floor(Math.pow(noise(i), 3) * 20)));
      const torn = noise(i + 200) < 0.2 + force * 0.35;
      const dx = torn ? Math.round((noise(i + 400) - 0.5) * 34 * force) * 10 : 0;
      if (torn) {
        const gap = 3 + Math.round(noise(i + 600) * 9 * force);
        [[shot.deep, -gap], [shot.pale, gap], [shot.clean, 0]].forEach(([img, off]) => {
          copy(img, 0, y, W, h, dx + off, y);
          if (dx) copy(img, 0, y, W, h, dx + off - Math.sign(dx) * W, y);
        });
      } else copy(shot.clean, 0, y, W, h, 0, y);
      y += h;
    }
    const slow = beat >> 1, count = Math.round(force * W / 28);
    for (let i = 1; i <= count; i++) {
      const n = (k) => noise(i * 7 + k, slow);
      const w = 20 * (1 + Math.floor(n(1) * 6)), h = RH * (1 + Math.floor(n(2) * 5));
      const x = Math.floor(n(3) * W / 20) * 20 - 20, y = Math.floor(n(4) * H / 10) * 10;
      const sx = Math.floor(n(5) * (W - w) / 20) * 20, sy = Math.floor(n(6) * (H - h) / 10) * 10;
      pen.clearRect(x, y, w, h);
      if (n(7) < 0.3) copy(shot.clean, sx, sy, 2, h, x, y, w, h);
      else if (n(7) < 0.9) copy(n(7) < 0.5 ? shot.deep : shot.clean, sx, sy, w, h, x, y);
    }
  };
  const falling = (t) => {
    if (t < 0.6) { glitch(t + 0.5); return; }
    if (!cells) breakUp();
    tumble(t - 0.6);
    const size = W > 440 ? 17 : 15, high = W > 440 ? 23 : 21, x0 = W > 440 ? 52 : 26, y0 = W > 440 ? 66 : 60;
    let left = Math.floor(Math.max(0, t - 1.7) * 520);
    left -= left % 7;
    pen.font = '400 ' + size + 'px Term, monospace';
    pen.fillStyle = '#9dbdf0';
    pen.globalAlpha = 1;
    let x = x0, y = y0;
    log.forEach((text, i) => {
      if (left <= 0) return;
      const part = text.slice(0, left);
      x = x0 + part.length * size * 0.54;
      y = y0 + i * high;
      pen.fillText(part, x0, y);
      left -= text.length;
    });
    const again = '$ java Pabitra.java';
    const typed = t - 4.4;
    if (typed > 0) {
      y = y0 + (log.length + 1) * high;
      const n = Math.max(2, Math.min(again.length, 2 + Math.floor(Math.max(0, typed - 0.35) / 0.068)));
      pen.fillStyle = '#dbe9ff';
      pen.fillText(again.slice(0, n), x0, y);
      x = x0 + n * size * 0.54;
    }
    if (t > 1.7) pen.fillRect(x + 1, y - size * 0.76, size * 0.5, size * 0.98);
  };

  const start = (next) => {
    mode = next;
    t = 0;
    hot.clear();
    if (next === 'write') { textAt = 0; schedule(); }
    if (next === 'rain') { wet = 0.001; dry = 0; }
    if (next === 'fall') {
      cells = null;
      shot = null;
      asked = Boolean(cause);
      log = report(cause || 'nobody touched it for ' + Math.max(1, Math.round(now - touched)) + ' seconds');
      cause = '';
      wires = [];
      bursts = [];
      waves = [];
    }
  };
  const direct = (dt) => {
    t += dt * (mode === 'write' ? pace : 1) * (asked || mode === 'rain' ? 1 : m.on ? 2 : mode === 'fall' ? 1.35 : 1);
    if (mode === 'write') {
      const done = plan.typed ? textAt && t - textAt > textEnd : t > total + 1.6;
      if (done) { mode = 'rest'; left = m.on ? plan.pause : plan.calm; pace = 1.35; asked = false; }
    } else if (mode === 'rain') {
      const stop = m.on || t > 8.5;
      if (!stop || wet >= 1) wet = Math.min(1, wet + dt / 1.7);
      if (stop) dry += dt / (m.on ? 0.7 : 2.2);
      if (dry >= (wet >= 1 ? 1 : wet)) { mode = 'rest'; left = m.on ? plan.pause : plan.calm; }
    } else if (mode === 'fall') {
      if (t > 6.9) { m.heat = 0; start('write'); }
    } else if (plan.loop.length) {
      if (m.on) left = plan.pause;
      else {
        left -= dt;
        if (left <= 0) start(plan.loop[turn++ % plan.loop.length]);
      }
    }
  };
  const hold = () => {
    if (!plan.freeze || !root.getAnimations) return;
    const list = root.getAnimations({ subtree: true }).filter((a) => a.effect.getTiming().iterations === Infinity);
    if (!list.length) return;
    if (m.on || left > 0) {
      if (held) return;
      const times = list.map((a) => a.effect.getTiming());
      const first = Math.min(...times.map((x) => x.delay)), clock = list[0].currentTime || 0;
      const at = ((clock - first) / times[0].duration) % 1;
      if (at > 0.84 && at < 0.9) {
        held = true;
        list.forEach((a) => { a.pause(); a.currentTime = clock; });
      } else list.forEach((a) => { a.playbackRate = 4; });
    } else {
      held = false;
      list.forEach((a) => { a.playbackRate = 1; a.play(); });
    }
  };
  const bend = () => {
    if (!parts.length) return;
    const calm = m.power < 0.01 && !waves.length;
    if (calm && !bent) return;
    bent = !calm;
    parts.forEach((p) => {
      const [dx, dy] = calm ? [0, 0] : pull(Math.max(p.x, Math.min(p.x + p.w, m.x)), p.y + p.h / 2);
      const near = Math.abs(dx) + Math.abs(dy) > 0.15;
      if (near) p.el.style.translate = dx.toFixed(1) + 'px ' + dy.toFixed(1) + 'px';
      else if (p.on) p.el.style.translate = '';
      p.on = near;
    });
  };
  const paint = (dt) => {
    pen.setTransform(2, 0, 0, 2, 0, 0);
    pen.globalAlpha = 1;
    pen.globalCompositeOperation = 'source-over';
    pen.clearRect(0, 0, W, H);
    pen.lineCap = 'butt';
    pen.lineJoin = 'round';
    if (mode === 'write') writing();
    else if (mode === 'fall') { falling(t - 0.5); return; }
    else {
      if (mode === 'rain') raining(dt);
      else portrait(1);
      if (!plan.freeze || m.power > 0.02) words(1e6, 1);
    }
    if (m.power > 0.02 || bursts.length) {
      pen.globalCompositeOperation = 'lighter';
      if (m.power > 0.02) {
        chip(m.power);
        wires.forEach((w) => {
          w.grow = Math.min(1, w.grow + dt * 3);
          let path = route(w, m);
          if (!path) {
            aim(w, m);
            w.grow = -rand(0, 0.35);
            path = route(w, m);
          }
          if (path && w.grow > 0) energise(w, path, m.power * w.life, dt);
        });
      }
      bursts.forEach((b) => {
        b.t += dt;
        const fade = clamp(1.6 - b.t / 0.75);
        b.wires.forEach((w) => {
          w.grow = Math.min(1, w.grow + dt * 3.4);
          const path = route(w, b);
          if (path && w.grow > 0) energise(w, path, fade * w.life, dt);
        });
      });
      bursts = bursts.filter((b) => b.t < 1.2);
      pen.globalCompositeOperation = 'source-over';
    }
  };
  const tick = (stamp) => {
    frame = 0;
    if (!alive) return;
    const dt = Math.min(0.1, (stamp - last) / 1000);
    last = stamp;
    now = stamp / 1000;
    m.x += (m.tx - m.x) * 0.28;
    m.y += (m.ty - m.y) * 0.28;
    m.speed *= 0.88;
    const quiet = mode === 'fall';
    m.power += ((m.on && !quiet ? 1 : 0) - m.power) * 0.13;
    if (m.power < 0.004 && !m.on) m.power = 0;
    if (!quiet) {
      m.heat = Math.max(0, m.heat - dt * 0.22);
      if (m.on && m.speed > 2300) {
        m.top = Math.max(m.top, m.speed);
        warm(dt * 1.7, () => 'cursor moved at ' + Math.round(m.top).toLocaleString('en-US') + ' pixels per second');
      } else if (m.heat < 0.2) m.top = 0;
    }
    waves.forEach((w) => { w.t += dt; });
    waves = waves.filter((w) => w.t < 1.1);
    if (plan.freeze && !m.on) left = Math.max(0, left - dt);
    hold();
    direct(dt);
    if (mode === 'rest' && !m.on && plan.face && now > twinkle) {
      twinkle = now + 0.07;
      for (let i = 0; i < 3; i++) { const key = Math.floor(rand(0, level.length)); if (level[key] > 3 && level[key] < 8) hot.set(key, now); }
    }
    if (m.power > 0.4 && now > spark) {
      spark = now + 0.045;
      for (let i = 0; i < 3; i++) touch(m.x + rand(-60, 60), m.y + rand(-50, 50), 0);
    }
    if (code && plan.freeze) {
      const hide = m.power > 0.02;
      if (hide !== hidden) { hidden = hide; code.style.opacity = hide ? '0' : ''; }
    }
    paint(dt);
    bend();
    beat = performance.now();
    show(true);
    const idle = !m.on && !m.power && !waves.length && !bursts.length && m.heat < 0.02;
    if (plan.freeze && idle && left <= 0) { hold(); return; }
    if (mode === 'rest' && idle) timer = setTimeout(() => { if (!frame && alive) frame = requestAnimationFrame(tick); }, 70);
    else frame = requestAnimationFrame(tick);
  };
  const show = (on) => {
    if (plan.freeze || (on === live && root.hasAttribute('data-live') === on)) return;
    live = on;
    root.toggleAttribute('data-live', on);
    fx.style.opacity = on ? '' : '0';
  };
  const wake = () => {
    if (frame || !ready) return;
    clearTimeout(timer);
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };
  const warm = (by, why) => {
    m.heat += by;
    if (m.heat < 1 || mode === 'fall' || mode === 'write') { m.heat = Math.min(m.heat, 1.2); return; }
    if (plan.freeze) { m.heat = 0.95; return; }
    cause = why();
    m.heat = 0;
    wet = 0;
    dry = 0;
    start('fall');
  };
  const spread = () => {
    wires = [];
    [[1, 0, 4], [-1, 0, 4], [0, 1, 3], [0, -1, 3]].forEach(([ux, uy, n]) => { for (let k = -n; k <= n; k++) wires.push(wire(ux, uy, k, false)); });
    wires.forEach((w) => aim(w, m));
  };
  const quietly = () => {
    pen.setTransform(2, 0, 0, 2, 0, 0);
    pen.clearRect(0, 0, W, H);
    if (!m.on) return;
    m.x = m.tx;
    m.y = m.ty;
    spread();
    wires.forEach((w) => { const path = route(w, m); if (path) stroke(path, 1, TRACE, 0.8); });
    chip(0.8);
  };
  const track = (e) => {
    const box = root.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * W, y = ((e.clientY - box.top) / box.height) * H, at = performance.now();
    if (m.on) m.speed = m.speed * 0.6 + Math.min(9000, (Math.hypot(x - m.tx, y - m.ty) / Math.max(4, at - m.at)) * 1000) * 0.4;
    else {
      m.x = x;
      m.y = y;
      m.speed = 0;
      spread();
    }
    m.at = at;
    touched = at / 1000;
    m.tx = x;
    m.ty = y;
    m.on = true;
  };
  const api = {
    move: (e) => { track(e); if (still.matches) quietly(); else wake(); },
    press: (e) => {
      track(e);
      if (still.matches) { quietly(); return; }
      wake();
      if (!ready || mode === 'fall') return;
      const list = [], hub = { x: m.tx, y: m.ty, t: 0, wires: list };
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([ux, uy]) => { for (let k = -4; k <= 4; k++) list.push(wire(ux, uy, k, true)); });
      list.forEach((w) => { aim(w, hub); w.grow = -rand(0, 0.12); w.beat = 0; w.pace = rand(620, 980); w.long = rand(60, 120); });
      bursts = [...bursts.slice(-1), hub];
      waves = [...waves.slice(-2), { x: m.tx, y: m.ty, t: 0 }];
      const at = performance.now() / 1000;
      m.clicks = [...m.clicks.filter((c) => at - c < 3), at];
      warm(0.34, () => m.clicks.length + ' clicks in ' + (at - m.clicks[0]).toFixed(1) + ' seconds');
    },
    leave: () => {
      m.on = false;
      left = Math.max(left, plan.pause);
      if (still.matches) quietly();
    },
    stop: () => { alive = false; cancelAnimationFrame(frame); clearTimeout(timer); clearInterval(watch); show(false); }
  };
  const begin = () => {
    if (!alive) return;
    scan();
    if (plan.face) {
      face = print((v) => (v < 0 ? null : tones[v]), same);
      tint = print((v) => {
        if (v < 0) return null;
        const p = sheet(1, 1).getContext('2d');
        p.fillStyle = tones[v];
        p.fillRect(0, 0, 1, 1);
        const [x, y, z] = p.getImageData(0, 0, 1, 1).data;
        return 'rgb(' + Math.round(x * 0.14) + ',' + Math.round(y * 0.6) + ',' + Math.min(255, Math.round(z * 1.12)) + ')';
      }, same);
      raw = print(() => '#2b64ab', (c) => (c === '0' || c === '1' ? c : any('01')));
      lit = print((v) => (v < 0 ? '#5f9be6' : v < 3 || v > 7 ? '#3f8df0' : '#7fc0ff'), flip);
    }
    if (plan.freeze && art) {
      const box = root.getBoundingClientRect(), k = box.width / W || 1;
      parts = [...art.querySelectorAll('text, rect, path')].filter((el) => !el.closest('clipPath') && !el.matches('.u *, .o, .g')).map((el) => { const b = el.getBoundingClientRect(); return { el, x: (b.left - box.left) / k, y: (b.top - box.top) / k, w: b.width / k, h: b.height / k, on: false }; }).filter((p) => p.w && p.w < W * 0.72 && p.h < 60);
    }
    ready = true;
    if (still.matches) return;
    if (plan.face) {
      const p = face.getContext('2d').getImageData(150 * S, 170 * S, 40, 40).data;
      if (!p.some((v) => v > 60)) return;
    }
    watch = setInterval(() => { if (performance.now() - beat > 700) show(false); }, 350);
    if (plan.loop.length) {
      if (plan.open) start(plan.open);
      wake();
    }
  };
  const fonts = document.fonts ? Promise.all(['700 12px Bits', '400 16px Term'].concat(plan.fonts || []).map((f) => document.fonts.load(f))).catch(() => null) : Promise.resolve();
  fonts.then(() => requestAnimationFrame(begin));
  return api;
}

const pick = (box) => Object.fromEntries(['root', 'fx', 'code', 'art'].map((name) => [name, box.querySelector(`[data-ref="${name}"]`)]));

const listen = (parts, plan) => {
  const live = run(plan, parts);
  const on = { pointermove: live.move, pointerdown: live.press, pointerleave: live.leave, pointercancel: live.leave };
  Object.entries(on).forEach(([name, act]) => parts.root.addEventListener(name, act));
  return () => {
    live.stop();
    Object.entries(on).forEach(([name, act]) => parts.root.removeEventListener(name, act));
  };
};

const card = { face: '', typed: false, sharp: 1, first: 0, calm: 0, pause: 2.5, freeze: true, loop: [], fonts: ['800 76px Rokkitt', '600 29px "Archivo Narrow"'] };

document.querySelectorAll('.card').forEach((stage) => listen(pick(stage.shadowRoot), card));

const fit = new ResizeObserver((list) => list.forEach(({ target, contentRect }) => {
  target.style.setProperty('--k', contentRect.width / target.dataset.width);
}));
document.querySelectorAll('.stage').forEach((stage) => fit.observe(stage));
