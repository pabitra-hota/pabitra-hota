(() => {
  const pic = document.querySelector('.pic'), stage = pic.parentElement;
  const part = (name) => pic.querySelector(`[data-ref="${name}"]`);
  const scene = part('scene'), log = part('log'), hand = part('hand'), fx = part('fx');
  const plates = [...scene.querySelectorAll('.plate')];
  const [down, up, spark] = ['.down', '.up', '.spark'].map((name) => scene.querySelector(name));
  const wires = [...part('wires').children];
  const tray = part('tray');
  const cuts = [...tray.children].map((node) => ({ node, layer: +node.dataset.layer, letter: +node.dataset.letter, fall: null }));
  const marks = Object.fromEntries([...pic.querySelectorAll('[data-mark]')].map((mark) => [mark.dataset.mark, mark]));
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const narrow = window.matchMedia('(max-width: 700px)');

  const W = 320, H = 200, GAP = 85, BUTTON = [60, 77], RESULT = [222, 112];
  const LINE = [12, 13, 14, 15, 16];
  const view = { tilt: 0, turn: 0, size: 1.29, open: 0 };
  const want = { tilt: 0, turn: 0, size: 1.29, open: 0 };
  const lift = plates.map(() => 0), drop = plates.map(() => null);
  const word = Array.from({ length: 7 }, () => ({ open: 0, from: 0 }));
  const near = Array(7).fill(0);
  let inside = false, opened = Infinity;
  let over = -1, active = -1, busy = false, dead = false, touched = false, clicks = [], heat = 0, start = null, quit = null;

  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const height = (k) => (2 - k) * GAP * view.open + lift[k] * 46;
  const place = (x, y, z) => {
    const t = (view.tilt * Math.PI) / 180, p = (view.turn * Math.PI) / 180;
    const a = (x - W / 2) * Math.cos(p) - (y - H / 2) * Math.sin(p), b = (x - W / 2) * Math.sin(p) + (y - H / 2) * Math.cos(p);
    return [216 + view.size * a, 300 + view.size * (b * Math.cos(t) - z * Math.sin(t))];
  };

  const draw = () => {
    scene.style.transform = `scale(${view.size}) rotateX(${view.tilt}deg) rotateZ(${view.turn}deg)`;
    plates.forEach((plate, k) => {
      const fall = drop[k];
      const z = fall ? fall.z : height(k);
      plate.style.transform = `translateZ(${z}px)${fall ? ` rotateZ(${fall.spin}deg)` : ''} scale(.5)`;
      plate.style.visibility = k && view.open < 0.004 ? 'hidden' : '';
    });
    tray.style.transform = `scale(.93) rotateX(${view.tilt}deg) rotateZ(${9 * view.open + (view.turn - 45 * view.open) * 0.4}deg)`;
    cuts.forEach(({ node, layer, letter, fall }) => {
      const gap = word[letter].open;
      const z = fall ? fall.z : (2 - layer) * 24.7 * gap + near[letter] * 16;
      node.style.transform = `translate3d(${fall ? fall.side : 0}px, 0, ${z}px)${fall ? ` rotateZ(${fall.spin}deg)` : ''} scale(.5)`;
      node.style.visibility = layer && gap < 0.004 && !fall ? 'hidden' : '';
    });
    const open = view.open > 0.9 && !dead;
    LINE.forEach((line, k) => {
      const [x, y] = place(W, 0, height(k)), end = 42 + 31 + (line - 5) * 19.6 + 9, gap = end - y;
      const s = Math.sign(gap) || 1, c = Math.min(7, Math.abs(gap) / 2), lane = 447 - (gap > 0 ? k : 4 - k) * 6;
      const d = `M${x} ${y}H${lane - c}l${c} ${s * c}V${end - s * c}l${c} ${s * c}H455`;
      [wires[k], wires[k + 5]].forEach((wire, hot) => {
        wire.setAttribute('d', d);
        wire.classList.toggle('show', open && x < lane - c && (!hot || active === k || over === k));
      });
    });
    plates.forEach((plate, k) => { plate.style.opacity = active !== 9 && active > k ? 0.16 : over >= 0 && over !== k && active < 0 ? (k < over ? 0.22 : 0.6) : 1; });
    Object.entries(marks).forEach(([line, mark]) => mark.classList.toggle('show', !dead && (LINE[active] === +line || (active < 0 && LINE[over] === +line) || (active === 9 && line === '17'))));
  };

  const face = () => `rotateZ(${-view.turn}deg)`;
  const beam = (node, [x, y], from, to) => {
    node.style.height = Math.abs(from - to) + 'px';
    node.style.transform = `translate3d(${x - W / 2}px, ${y - H / 2}px, ${Math.max(from, to)}px) ${face()} rotateX(-90deg)`;
  };
  const glow = ([x, y], z, show) => {
    spark.style.opacity = show ? 1 : 0;
    spark.style.transform = `translate3d(${x - W / 2}px, ${y - H / 2}px, ${z}px) ${face()} rotateX(${-view.tilt}deg)`;
  };

  const path = { down: null, up: null };
  let last = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000), ease = 1 - Math.exp(-dt * 5.5);
    last = now;
    heat = Math.max(0, heat - dt * 0.22);
    Object.keys(view).forEach((name) => { view[name] += (want[name] - view[name]) * ease; });
    plates.forEach((_, k) => { lift[k] += ((over === k && active < 0 && view.open > 0.9 ? 1 : 0) - lift[k]) * (1 - Math.exp(-dt * 9)); });
    word.forEach((letter, i) => {
      const go = want.open && now > opened + i * 75;
      const wave = inside || busy ? 0 : 0.13 * (1 + Math.sin(now / 620 - i * 0.75));
      letter.open += ((go ? 1 + near[i] * 0.75 + wave : 0) - letter.open) * ease;
      near[i] += ((dead ? 0 : letter.from) - near[i]) * (1 - Math.exp(-dt * 10));
    });
    cuts.forEach(({ fall }) => {
      if (!fall || now < fall.at) return;
      fall.speed += dt * 1500;
      fall.z = Math.max(fall.floor, fall.z - fall.speed * dt);
      if (fall.z === fall.floor && fall.speed > 200) { fall.speed *= -0.28; fall.z += 1; }
      fall.spin += (fall.aim - fall.spin) * ease;
      fall.side += (fall.to - fall.side) * ease;
    });
    drop.forEach((fall, k) => {
      if (!fall || now < fall.at) return;
      fall.speed += dt * 1900;
      fall.z = Math.max(fall.floor, fall.z - fall.speed * dt);
      if (fall.z === fall.floor && fall.speed > 220) { fall.speed *= -0.24; fall.z += 1; }
      fall.spin += (fall.aim - fall.spin) * ease;
    });
    if (path.down) beam(down, BUTTON, height(0), path.down.z);
    if (path.up) beam(up, RESULT, height(4), path.up.z);
    if (path.spot) glow(path.spot.at, path.spot.z, path.spot.show);
    draw();
    requestAnimationFrame(tick);
  };

  const slide = async (from, to, ms, act) => {
    const begin = performance.now();
    for (;;) {
      const t = Math.min(1, (performance.now() - begin) / ms);
      act(from() + (to() - from()) * t * t * (3 - 2 * t));
      if (t === 1 || dead) return;
      await new Promise(requestAnimationFrame);
    }
  };
  const clear = () => {
    plates.forEach((plate) => plate.classList.remove('on', 'lit'));
    cuts.forEach(({ node }) => node.classList.remove('lit'));
    path.down = path.up = path.spot = null;
    [down, up].forEach((node) => { node.style.height = 0; });
    spark.style.opacity = 0;
    active = -1;
  };
  const hit = (k) => {
    plates[k].classList.remove('lit');
    void plates[k].getBoundingClientRect();
    plates[k].classList.add('on', 'lit');
    cuts.filter((cut) => cut.layer === k).forEach(({ node }) => {
      node.classList.remove('lit');
      void node.getBoundingClientRect();
      node.classList.add('lit');
    });
  };

  const ask = async () => {
    if (busy || dead) return;
    busy = true;
    clear();
    plates[0].classList.add('push');
    await wait(160);
    plates[0].classList.remove('push');
    if (want.open < 1) {
      Object.assign(want, { tilt: 60, turn: 45, size: 1.115, open: 1 });
      opened = performance.now();
      await wait(1150);
    }
    path.down = { z: height(0) };
    path.spot = { at: BUTTON, z: height(0), show: true };
    active = 0;
    await wait(260);
    for (let k = 1; k < 5 && !dead; k++) {
      await slide(() => height(k - 1), () => height(k), 380, (z) => { path.down.z = path.spot.z = z; });
      if (dead) return;
      active = k;
      hit(k);
      await wait(k === 4 ? 1250 : 720);
    }
    if (dead) return;
    active = 9;
    path.up = { z: height(4) };
    path.spot = { at: RESULT, z: height(4), show: true };
    plates.forEach((plate) => { plate.style.opacity = 1; });
    await slide(() => height(4), () => height(0), 620, (z) => { path.up.z = path.spot.z = z; });
    if (dead) return;
    hit(0);
    path.spot.show = false;
    await wait(1900);
    if (dead) return;
    path.down = path.up = null;
    [down, up].forEach((node) => { node.style.height = 0; });
    active = -1;
    busy = false;
  };

  const type = async (text, ms) => {
    for (const ch of text) {
      log.textContent += ch;
      if (ms) await wait(ms);
    }
  };
  const crash = async (cause) => {
    dead = true;
    over = -1;
    clear();
    pic.classList.add('dead');
    Object.assign(want, { tilt: 62, turn: 45, size: 1.115, open: 1 });
    const now = performance.now();
    [4, 3, 2, 1, 0].forEach((k, i) => { drop[k] = { z: height(k), floor: -215 + i * 9, speed: 0, spin: 0, aim: (Math.random() - 0.5) * 46, at: now + i * 90 }; });
    if (opened > now) opened = now;
    cuts.forEach((cut) => {
      cut.fall = { z: (2 - cut.layer) * 24.7 * word[cut.letter].open, floor: -74 + (4 - cut.layer) * 5, speed: 0, spin: 0, side: 0, aim: (Math.random() - 0.5) * 90, to: (Math.random() - 0.5) * 44, at: now + 120 + cut.letter * 70 + (4 - cut.layer) * 45 };
    });
    await wait(900);
    const lines = ['#', '# A fatal error has been detected', '# by the Java Runtime Environment:', '#', '#  SIGSEGV (0xb) at pc=0x00007f3a', '#', '# Problematic frame:', '# j  Pabitra.click(LButton;)LPage;', '#', `# Cause: ${cause}`, '#', ''];
    for (const line of lines) {
      log.textContent += line + '\n';
      await wait(45);
    }
    await wait(1300);
    await type('$ ', 0);
    await wait(300);
    await type('java Pabitra.java', 60);
    await wait(500);
    log.textContent = '';
    drop.fill(null);
    cuts.forEach((cut) => { cut.fall = null; });
    word.forEach((letter) => { letter.open = 0; });
    opened = Infinity;
    Object.assign(view, { tilt: 0, turn: 0, size: 1.29, open: 0 });
    Object.assign(want, view);
    pic.classList.remove('dead');
    pic.querySelectorAll('.src').forEach((line) => { line.style.animation = 'none'; void line.offsetWidth; line.style.animation = ''; });
    clicks = [];
    heat = 0;
    dead = busy = false;
    await wait(700);
    ask();
  };

  const move = (e) => {
    const box = pic.getBoundingClientRect(), x = (e.clientX - box.left) / box.width, y = (e.clientY - box.top) / box.height;
    touched = true;
    hand.style.opacity = 0;
    if (dead) return;
    if (want.open) {
      want.turn = 45 + (narrow.matches ? x - 0.5 : x - 0.25) * 70;
      want.tilt = 60 - (y - 0.5) * (narrow.matches ? 12 : 22);
    }
    const plate = e.pointerType === 'touch' ? null : e.target.closest('.plate');
    over = plate && view.open > 0.9 ? +plate.dataset.layer : -1;
    inside = e.pointerType !== 'touch';
    const [left, top] = narrow.matches ? [216, 1031] : [656, 459];
    const dx = x * pic.offsetWidth - left, dy = y * pic.offsetHeight - top;
    cuts.forEach(({ node, layer, letter }) => {
      if (layer) return;
      const at = (parseFloat(node.style.left) + node.width.baseVal.value / 2) * 0.93;
      word[letter].from = Math.abs(dy) < 92 && view.open > 0.9 ? Math.exp(-(((dx - at) / 44) ** 2)) : 0;
    });
  };
  const press = (e) => {
    move(e);
    if (dead) return;
    const now = performance.now() / 1000;
    clicks = [...clicks.filter((at) => now - at < 3), now];
    heat += 0.34;
    if (heat >= 1) {
      crash(`${clicks.length} clicks in ${(now - clicks[0]).toFixed(1)} s`);
      return;
    }
    ask();
  };
  const leave = () => {
    over = -1;
    inside = false;
    word.forEach((letter) => { letter.from = 0; });
    if (want.open && !dead) Object.assign(want, { tilt: 60, turn: 45 });
  };
  pic.addEventListener('pointermove', move);
  pic.addEventListener('pointerdown', press);
  pic.addEventListener('pointerleave', leave);
  pic.addEventListener('pointercancel', leave);

  const layout = () => {
    if (quit) quit();
    stage.dataset.width = pic.offsetWidth;
    stage.style.setProperty('--k', stage.clientWidth / pic.offsetWidth);
    fx.width = pic.offsetWidth * 2;
    fx.height = pic.offsetHeight * 2;
    fx.style.width = pic.offsetWidth + 'px';
    fx.style.height = pic.offsetHeight + 'px';
    Object.entries(marks).forEach(([line, mark]) => { mark.style.top = (narrow.matches ? 608 : 42) + 31 + (line - 5) * 19.6 + 'px'; });
    quit = listen({ root: pic, fx, code: part('code'), art: null }, { ...card, fonts: [] });
  };
  narrow.addEventListener('change', layout);
  layout();

  if (still) {
    Object.assign(want, { tilt: 60, turn: 45, size: 1.115, open: 1 });
    Object.assign(view, want);
    plates.forEach((plate) => plate.classList.add('on'));
    word.forEach((letter) => { letter.open = 1; });
    draw();
    return;
  }
  requestAnimationFrame(tick);
  start = async () => {
    await wait(1100);
    if (touched) return;
    hand.style.opacity = 1;
    await slide(() => 0, () => 1, 900, (t) => { hand.style.transform = `translate(${250 - t * 163}px, ${420 - t * 148}px)`; });
    plates[0].classList.add('aim');
    await wait(250);
    plates[0].classList.remove('aim');
    hand.style.opacity = 0;
    ask();
  };
  start();
})();
